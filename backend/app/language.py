"""Gemini language helpers for KaagazMitra: rejection decoding and translation.

Safety (per AGENTS.md):
- Never invent government rules, deadlines, or correction procedures.
- Ground rejection explanations in verified rulebooks only.
- Preserve proper names, original scripts, and ``⟦KM<n>⟧`` placeholders from
  ``frontend/src/lib/protectText.ts`` verbatim during translation.
- Return clean HTTP 503 (missing API key) or 502 (upstream/parse failure).
"""

from __future__ import annotations

import json
import os
import re
from typing import List

from fastapi import HTTPException

from .planner import load_correction_rules
from .readiness import list_all_service_rules
from .schemas import (
    DecodeRejectionRequest,
    DecodeRejectionResponse,
    TranslateRequest,
    TranslateResponse,
    VerificationStatus,
)

_PLACEHOLDER_RE = re.compile(r"⟦KM\d+⟧")


def _get_model() -> str:
    """Return the Gemini model id from the environment (GEMINI_MODEL)."""
    return os.getenv("GEMINI_MODEL") or "gemini-3.5-flash-lite"


def _require_api_key() -> str:
    api_key = os.getenv("GEMINI_API_KEY")
    if not api_key:
        raise HTTPException(
            status_code=503,
            detail="Gemini API key is not configured for live language features.",
        )
    return api_key


def _verified_rule_context() -> str:
    """Summarize verified service and correction rules for grounded explanations."""
    service_rules = [
        r for r in list_all_service_rules()
        if r.verification_status == VerificationStatus.VERIFIED
    ]
    correction_rules = [
        r for r in load_correction_rules()
        if r.verification_status == VerificationStatus.VERIFIED
    ]

    lines: List[str] = []
    for r in service_rules[:15]:
        lines.append(f"- [{r.rule_id}] ({r.service}/{r.topic}): {r.requirement}")
    for c in correction_rules[:10]:
        lines.append(f"- [{c.rule_id}] (fixes {c.fixes}): {c.proof_needed}")
    return "\n".join(lines) if lines else "No verified rules loaded."


def decode_rejection(request: DecodeRejectionRequest) -> DecodeRejectionResponse:
    """Explain an application rejection reason in calm, plain language."""
    api_key = _require_api_key()
    verified_context = _verified_rule_context()

    prompt = f"""
You are a calm, helpful assistant explaining an Indian government application
rejection message in plain language (target language code: {request.language}).

Safety rules:
- Use ONLY the rejection message below and the verified rules listed below.
- Do NOT invent government rules, deadlines, fees, or correction procedures.
- Do NOT guarantee application approval.
- Keep the tone calm, reassuring, and easy to understand.
- Preserve any names or original scripts as written.

Verified rules (reference only):
{verified_context}

Rejection message:
{request.rejection_text}

Return STRICT JSON with this exact shape:
{{
  "plain_language": "<calm plain-language explanation>",
  "category": "<short snake_case category, e.g. name_mismatch or missing_document>",
  "possible_reasons": ["<possible reason 1>"],
  "suggested_next_steps": ["<safe next step 1>"]
}}
""".strip()

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=_get_model(),
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.0,
            ),
        )
        data = json.loads(response.text or "{}")
        return DecodeRejectionResponse.model_validate(data)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Unable to decode the rejection message right now.",
        ) from exc


def _placeholders_preserved(source: str, translated: str) -> bool:
    """Verify every ⟦KM<n>⟧ token from source appears with the same count."""
    expected = _PLACEHOLDER_RE.findall(source)
    actual = _PLACEHOLDER_RE.findall(translated)
    if len(expected) != len(actual):
        return False
    return all(expected.count(tok) == actual.count(tok) for tok in set(expected))


def translate_text(request: TranslateRequest) -> TranslateResponse:
    """Translate guidance text while preserving names, scripts, and ⟦KM<n>⟧ tokens."""
    api_key = _require_api_key()

    prompt = f"""
Translate the following guidance text into language code "{request.target_language}"
in calm, plain language.

Strict rules:
- Preserve every placeholder token like ⟦KM0⟧, ⟦KM1⟧, etc. EXACTLY as written,
  with the exact same spelling, brackets, and count.
- Preserve proper names, document numbers, and any non-Latin original scripts.
- Do not add or remove facts.

Text to translate:
{request.text}

Return STRICT JSON only:
{{"translated_text": "<translated text>"}}
""".strip()

    try:
        from google import genai
        from google.genai import types

        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=_get_model(),
            contents=prompt,
            config=types.GenerateContentConfig(
                response_mime_type="application/json",
                temperature=0.0,
            ),
        )
        data = json.loads(response.text or "{}")
        translated = str(data.get("translated_text") or "").strip()
        if not translated:
            raise ValueError("Empty translation returned.")
        if not _placeholders_preserved(request.text, translated):
            raise ValueError("Protected placeholders were modified.")
        return TranslateResponse(
            source_text=request.text,
            translated_text=translated,
            target_language=request.target_language,
        )
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(
            status_code=502,
            detail="Unable to translate the guidance text right now.",
        ) from exc
