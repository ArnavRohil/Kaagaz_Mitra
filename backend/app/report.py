"""Plain-language readiness report generator for KaagazMitra.

Builds a calm ``ReportResponse`` from a ``CheckResponse`` (or runs the live
readiness + planner pipeline when ``request.check`` is omitted). Never guarantees
government approval.
"""

from __future__ import annotations

from typing import List

from .planner import build_correction_path
from .readiness import check_readiness
from .schemas import (
    CheckResponse,
    ReadinessStatus,
    ReportRequest,
    ReportResponse,
)

_STATUS_SUMMARY = {
    ReadinessStatus.READY: (
        "All verified document checks passed for {service}. "
        "This is preparation guidance only and is not a guarantee of application approval."
    ),
    ReadinessStatus.NEEDS_DOCUMENTS: (
        "Your {service} application needs supporting documents or clarifications before you apply. "
        "This is preparation guidance only and is not a guarantee of application approval."
    ),
    ReadinessStatus.BLOCKED: (
        "There is a likely issue to resolve before submitting your {service} application. "
        "This is preparation guidance only and is not a guarantee of application approval."
    ),
    ReadinessStatus.UNVERIFIED: (
        "Readiness for {service} could not be fully confirmed automatically; please verify "
        "the open items with the office. This is preparation guidance only and is not a "
        "guarantee of application approval."
    ),
}


def generate_report(request: ReportRequest) -> ReportResponse:
    """Generate a calm, plain-language ``ReportResponse``."""
    check: CheckResponse
    if request.check is not None:
        check = request.check
    else:
        readiness = check_readiness(
            service_id=request.service_id,
            life_events=[],
            documents=[],
            mismatches=[],
        )
        correction_path, correction_path_dot, sources = build_correction_path(
            mismatches=[]
        )
        check = CheckResponse(
            mismatches=[],
            readiness=readiness,
            correction_path=correction_path,
            correction_path_dot=correction_path_dot,
            sources=sources,
        )

    readiness = check.readiness
    summary_template = _STATUS_SUMMARY.get(
        readiness.status, _STATUS_SUMMARY[ReadinessStatus.UNVERIFIED]
    )
    summary = summary_template.format(service=request.service_id)

    key_findings: List[str] = [f"Readiness status: {readiness.status.value}."]
    for finding in readiness.findings:
        key_findings.append(
            f"{finding.mismatch_field}: {finding.classification.value} — {finding.reason}"
        )
    for question in readiness.unresolved_questions:
        key_findings.append(f"Open question: {question}")

    next_steps: List[str] = list(readiness.next_steps)
    for step in check.correction_path:
        label = f"Step {step.order} ({step.rule_id}): {step.action}"
        if step.is_deadlock:
            label += " [circular dependency — confirm order at office]"
        next_steps.append(label)

    if not any("guarantee" in s.lower() for s in next_steps):
        next_steps.append(
            "This report is for document preparation only; the receiving office makes the final decision."
        )

    return ReportResponse(
        service_id=request.service_id,
        summary=summary,
        key_findings=key_findings,
        next_steps=next_steps,
    )
