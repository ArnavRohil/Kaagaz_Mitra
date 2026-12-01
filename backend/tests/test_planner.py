"""Unit and integration tests for the correction path planner (backend/app/planner.py)."""

from fastapi.testclient import TestClient

from app.main import app
from app.planner import build_correction_path
from app.schemas import (
    CheckResponse,
    CorrectionRule,
    Mismatch,
    MismatchStatus,
    VerificationStatus,
)

client = TestClient(app)


def _rule(rule_id, fixes="full_name", depends_on=None, status=VerificationStatus.VERIFIED, urls=None):
    return CorrectionRule(
        rule_id=rule_id,
        fixes=fixes,
        depends_on=depends_on or [],
        proof_needed=f"Proof for {rule_id}",
        source_urls=urls or [f"https://example.gov/{rule_id}"],
        verification_status=status,
    )


def _name_mismatch(status=MismatchStatus.DIFFERENCE):
    return Mismatch(
        field="name",
        document_ids=["d1", "d2"],
        values={"d1": "Anita Sharma", "d2": "Anita Verma"},
        status=status,
        explanation="Name differs across documents.",
    )


def test_topological_ordering_respects_dependencies_even_when_reversed():
    # Dependent rules appear before their dependency in the input list.
    rules = [
        _rule("corr_bank_name_update", depends_on=["corr_name_gazette"]),
        _rule("corr_pan_name_update", depends_on=["corr_bank_name_update"]),
        _rule("corr_name_gazette", depends_on=[]),
    ]
    steps, dot, sources = build_correction_path([_name_mismatch()], rules=rules)

    assert [s.rule_id for s in steps] == [
        "corr_name_gazette",
        "corr_bank_name_update",
        "corr_pan_name_update",
    ]
    assert [s.order for s in steps] == [1, 2, 3]
    assert all(s.is_deadlock is False for s in steps)
    assert dot.startswith("digraph correction_path {")
    assert '"corr_name_gazette" -> "corr_bank_name_update";' in dot
    assert '"corr_bank_name_update" -> "corr_pan_name_update";' in dot
    assert len(sources) == 3


def test_circular_dependency_marks_deadlock():
    rules = [
        _rule("corr_root", depends_on=[]),
        _rule("corr_a", depends_on=["corr_b", "corr_root"]),
        _rule("corr_b", depends_on=["corr_a"]),
    ]
    steps, dot, _ = build_correction_path([_name_mismatch()], rules=rules)

    by_id = {s.rule_id: s for s in steps}
    assert by_id["corr_root"].is_deadlock is False
    assert by_id["corr_root"].order == 1
    assert by_id["corr_a"].is_deadlock is True
    assert by_id["corr_b"].is_deadlock is True
    assert '"corr_a" -> "corr_b";' in dot
    assert '"corr_b" -> "corr_a";' in dot
    assert "deadlock" in dot.lower()


def test_unverified_rules_and_match_only_are_excluded():
    rules = [
        _rule("corr_unverified", status=VerificationStatus.UNVERIFIED),
        _rule("corr_verified", status=VerificationStatus.VERIFIED),
    ]
    # MATCH-only produces no steps.
    steps_match, dot_match, sources_match = build_correction_path(
        [_name_mismatch(status=MismatchStatus.MATCH)], rules=rules
    )
    assert steps_match == []
    assert dot_match == "digraph correction_path {\n}\n"
    assert sources_match == []

    # Discrepancy includes only VERIFIED rules.
    steps_diff, _, _ = build_correction_path([_name_mismatch()], rules=rules)
    assert [s.rule_id for s in steps_diff] == ["corr_verified"]


def test_live_check_populates_correction_path_and_dot(monkeypatch):
    import app.main as main

    monkeypatch.setattr(main, "USE_MOCK", False)
    payload = {
        "service_id": "passport",
        "life_events": [],
        "documents": [
            {
                "id": "d1",
                "document_type": "aadhaar",
                "filename": "d1.jpg",
                "fields": [
                    {
                        "name": "full_name",
                        "raw_value": "Rahim Khan",
                        "normalized_value": "Rahim Khan",
                        "evidence": "test",
                    }
                ],
            },
            {
                "id": "d2",
                "document_type": "pan",
                "filename": "d2.jpg",
                "fields": [
                    {
                        "name": "full_name",
                        "raw_value": "Rahman Khan",
                        "normalized_value": "Rahman Khan",
                        "evidence": "test",
                    }
                ],
            },
        ],
    }
    response = client.post("/api/check", json=payload)
    assert response.status_code == 200
    result = CheckResponse.model_validate(response.json())
    assert len(result.correction_path) == 3
    assert result.correction_path[0].rule_id == "corr_name_gazette"
    assert result.correction_path[0].order == 1
    assert '"corr_name_gazette" -> "corr_bank_name_update";' in result.correction_path_dot
    assert result.sources
    assert any(s.operation == "plan_correction_path" for s in result.trace)
