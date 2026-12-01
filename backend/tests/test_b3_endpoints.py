"""B3 tests: live /api/decode-rejection, /api/translate, /api/report, and runtime rulebooks.

Gemini is never contacted in these tests: live calls are simulated by
monkeypatching ``google.genai.Client``.
"""

from types import SimpleNamespace

from fastapi.testclient import TestClient

from app import extraction, language
from app.main import app
from app.schemas import (
    CheckResponse,
    CorrectionStep,
    DecodeRejectionResponse,
    Finding,
    FindingClassification,
    ReadinessResult,
    ReadinessStatus,
    ReportResponse,
    TranslateResponse,
)

client = TestClient(app)


class _FakeDecodeClient:
    def __init__(self, *args, **kwargs):
        self.models = SimpleNamespace(
            generate_content=lambda **kwargs: SimpleNamespace(
                text=(
                    '{"plain_language": "The name on your bank account differs from Aadhaar.", '
                    '"category": "name_mismatch", '
                    '"possible_reasons": ["Bank passbook includes a prefix."], '
                    '"suggested_next_steps": ["Carry a bank confirmation letter."]}'
                )
            )
        )


class _FakeTranslateClient:
    def __init__(self, *args, **kwargs):
        self.models = SimpleNamespace(
            generate_content=lambda **kwargs: SimpleNamespace(
                text='{"translated_text": "⟦KM0⟧ के लिए ⟦KM1⟧ की जाँच करें।"}'
            )
        )


class _CorruptTranslateClient:
    def __init__(self, *args, **kwargs):
        self.models = SimpleNamespace(
            generate_content=lambda **kwargs: SimpleNamespace(
                text='{"translated_text": "Placeholder dropped"}'
            )
        )


class _RaisingClient:
    def __init__(self, *args, **kwargs):
        raise RuntimeError("simulated Gemini outage")


def test_default_model_is_gemini_3_5_flash_lite(monkeypatch):
    monkeypatch.delenv("GEMINI_MODEL", raising=False)
    assert extraction._get_model() == "gemini-3.5-flash-lite"
    assert language._get_model() == "gemini-3.5-flash-lite"


def test_decode_rejection_mock_and_live(monkeypatch):
    import app.main as main

    # USE_MOCK=1
    monkeypatch.setattr(main, "USE_MOCK", True)
    mock_resp = client.post(
        "/api/decode-rejection",
        json={"rejection_text": "Name mismatch", "language": "en"},
    )
    assert mock_resp.status_code == 200
    DecodeRejectionResponse.model_validate(mock_resp.json())

    # USE_MOCK=0 without key -> 503
    monkeypatch.setattr(main, "USE_MOCK", False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    no_key_resp = client.post(
        "/api/decode-rejection",
        json={"rejection_text": "Name mismatch", "language": "en"},
    )
    assert no_key_resp.status_code == 503

    # USE_MOCK=0 with mocked Gemini -> 200
    from google import genai

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(genai, "Client", _FakeDecodeClient)
    live_resp = client.post(
        "/api/decode-rejection",
        json={"rejection_text": "Name mismatch with bank account", "language": "en"},
    )
    assert live_resp.status_code == 200
    parsed = DecodeRejectionResponse.model_validate(live_resp.json())
    assert parsed.category == "name_mismatch"

    # USE_MOCK=0 with Gemini failure -> 502
    monkeypatch.setattr(genai, "Client", _RaisingClient)
    err_resp = client.post(
        "/api/decode-rejection",
        json={"rejection_text": "Name mismatch", "language": "en"},
    )
    assert err_resp.status_code == 502


def test_translate_mock_and_live_preserves_placeholders(monkeypatch):
    import app.main as main

    # USE_MOCK=1
    monkeypatch.setattr(main, "USE_MOCK", True)
    mock_resp = client.post(
        "/api/translate",
        json={"text": "Check ⟦KM0⟧ for ⟦KM1⟧.", "target_language": "hi"},
    )
    assert mock_resp.status_code == 200
    TranslateResponse.model_validate(mock_resp.json())

    # USE_MOCK=0 without key -> 503
    monkeypatch.setattr(main, "USE_MOCK", False)
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)
    no_key_resp = client.post(
        "/api/translate",
        json={"text": "Check ⟦KM0⟧ for ⟦KM1⟧.", "target_language": "hi"},
    )
    assert no_key_resp.status_code == 503

    # USE_MOCK=0 with mocked Gemini preserving ⟦KM0⟧ and ⟦KM1⟧ -> 200
    from google import genai

    monkeypatch.setenv("GEMINI_API_KEY", "test-key")
    monkeypatch.setattr(genai, "Client", _FakeTranslateClient)
    live_resp = client.post(
        "/api/translate",
        json={"text": "Check ⟦KM0⟧ for ⟦KM1⟧.", "target_language": "hi"},
    )
    assert live_resp.status_code == 200
    parsed = TranslateResponse.model_validate(live_resp.json())
    assert "⟦KM0⟧" in parsed.translated_text
    assert "⟦KM1⟧" in parsed.translated_text

    # USE_MOCK=0 when Gemini drops placeholders -> 502
    monkeypatch.setattr(genai, "Client", _CorruptTranslateClient)
    bad_resp = client.post(
        "/api/translate",
        json={"text": "Check ⟦KM0⟧ for ⟦KM1⟧.", "target_language": "hi"},
    )
    assert bad_resp.status_code == 502


def test_report_mock_and_live_with_and_without_check(monkeypatch):
    import app.main as main

    # USE_MOCK=1
    monkeypatch.setattr(main, "USE_MOCK", True)
    mock_resp = client.post(
        "/api/report",
        json={"service_id": "old_age_pension", "check": None},
    )
    assert mock_resp.status_code == 200
    ReportResponse.model_validate(mock_resp.json())

    # USE_MOCK=0 with check=None (runs readiness + planner)
    monkeypatch.setattr(main, "USE_MOCK", False)
    live_null_resp = client.post(
        "/api/report",
        json={"service_id": "old_age_pension", "check": None},
    )
    assert live_null_resp.status_code == 200
    null_report = ReportResponse.model_validate(live_null_resp.json())
    assert "not a guarantee" in null_report.summary.lower()
    assert null_report.key_findings

    # USE_MOCK=0 with explicit CheckResponse
    check_obj = CheckResponse(
        mismatches=[],
        readiness=ReadinessResult(
            service_id="passport_reissue",
            status=ReadinessStatus.NEEDS_DOCUMENTS,
            findings=[
                Finding(
                    mismatch_field="name",
                    classification=FindingClassification.NEEDS_SUPPORTING_DOC,
                    reason="Carry supporting proof.",
                    rule_id="rule_test",
                )
            ],
            unresolved_questions=["Confirm office requirement."],
            next_steps=["Carry original documents."],
        ),
        correction_path=[
            CorrectionStep(
                order=1,
                rule_id="corr_name_gazette",
                action="Publish gazette notice.",
                depends_on=[],
                is_deadlock=False,
            )
        ],
        correction_path_dot="digraph correction_path {\n}\n",
        sources=["https://egazette.gov.in/"],
    )
    live_with_check = client.post(
        "/api/report",
        json={"service_id": "passport_reissue", "check": check_obj.model_dump(mode="json")},
    )
    assert live_with_check.status_code == 200
    with_check_report = ReportResponse.model_validate(live_with_check.json())
    assert any("corr_name_gazette" in step for step in with_check_report.next_steps)
    assert "not a guarantee" in with_check_report.summary.lower()


def test_runtime_services_include_frontend_catalog(monkeypatch):
    import app.main as main

    monkeypatch.setattr(main, "USE_MOCK", False)
    resp = client.get("/api/services")
    assert resp.status_code == 200
    services = {item["service"] for item in resp.json()}
    for expected in {
        "passport_reissue",
        "bank_kyc",
        "nsp_scholarship",
        "pm_kisan",
        "udyam",
        "old_age_pension",
    }:
        assert expected in services
