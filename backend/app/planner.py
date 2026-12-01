"""Correction path planner for KaagazMitra.

Builds a dependency graph from verified correction rules (``depends_on``),
topologically orders the steps, detects circular deadlocks (``is_deadlock=True``),
and emits a valid Graphviz DOT representation.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Dict, List, Optional, Set, Tuple

from .matching import FIELD_ALIASES
from .schemas import (
    CorrectionRule,
    CorrectionStep,
    Mismatch,
    MismatchStatus,
    VerificationStatus,
)

CORRECTION_RULES_PATH = Path(__file__).resolve().parent.parent / "rulebooks" / "correction_rules.json"
_MOCK_CORRECTION_RULES_PATH = Path(__file__).resolve().parent.parent / "mock" / "correction_rules.json"

_DISCREPANCY_STATUSES = {
    MismatchStatus.DIFFERENCE,
    MismatchStatus.POSSIBLE_VARIANT,
    MismatchStatus.UNKNOWN,
}

# Build reverse lookup from any field alias (e.g. "full_name") to its canonical
# comparison field (e.g. "name").
_ALIAS_TO_CANONICAL: Dict[str, str] = {
    alias.lower(): canonical
    for canonical, aliases in FIELD_ALIASES.items()
    for alias in aliases
}


def _canonical_field(field_name: str) -> str:
    lowered = field_name.strip().lower()
    return _ALIAS_TO_CANONICAL.get(lowered, lowered)


def load_correction_rules(path: Optional[Path] = None) -> List[CorrectionRule]:
    """Load and validate correction rules from JSON; returns [] if missing."""
    target = path or CORRECTION_RULES_PATH
    if not target.exists() and path is None and _MOCK_CORRECTION_RULES_PATH.exists():
        target = _MOCK_CORRECTION_RULES_PATH
    if not target.exists():
        return []
    data = json.loads(target.read_text(encoding="utf-8"))
    items = data["rules"] if isinstance(data, dict) else data
    return [CorrectionRule.model_validate(item) for item in items]


def _select_applicable_rules(
    mismatches: List[Mismatch],
    rules: List[CorrectionRule],
) -> List[CorrectionRule]:
    """Select verified rules matching discrepancy fields plus their dependencies."""
    discrepancy_fields = {
        _canonical_field(m.field)
        for m in mismatches
        if m.status in _DISCREPANCY_STATUSES
    }
    if not discrepancy_fields:
        return []

    verified_by_id: Dict[str, CorrectionRule] = {
        r.rule_id: r
        for r in rules
        if r.verification_status == VerificationStatus.VERIFIED
    }

    selected_ids: Set[str] = set()
    queue: List[str] = [
        r.rule_id
        for r in rules
        if r.rule_id in verified_by_id
        and _canonical_field(r.fixes) in discrepancy_fields
    ]

    while queue:
        rule_id = queue.pop(0)
        if rule_id in selected_ids:
            continue
        selected_ids.add(rule_id)
        rule = verified_by_id[rule_id]
        for dep in rule.depends_on:
            if dep in verified_by_id and dep not in selected_ids:
                queue.append(dep)

    # Preserve original rulebook order for deterministic tie-breaking.
    return [r for r in rules if r.rule_id in selected_ids]


def _topological_order(
    selected: List[CorrectionRule],
) -> Tuple[List[CorrectionRule], Set[str]]:
    """Topologically sort rules via Kahn's algorithm; return (ordered, deadlocked_ids)."""
    if not selected:
        return [], set()

    rule_map: Dict[str, CorrectionRule] = {r.rule_id: r for r in selected}
    index_of: Dict[str, int] = {r.rule_id: idx for idx, r in enumerate(selected)}

    in_degree: Dict[str, int] = {r.rule_id: 0 for r in selected}
    dependents: Dict[str, List[str]] = {r.rule_id: [] for r in selected}

    for rule in selected:
        seen_deps: Set[str] = set()
        for dep in rule.depends_on:
            if dep in rule_map and dep not in seen_deps:
                seen_deps.add(dep)
                dependents[dep].append(rule.rule_id)
                in_degree[rule.rule_id] += 1

    ready = sorted(
        [rid for rid, deg in in_degree.items() if deg == 0],
        key=lambda rid: index_of[rid],
    )
    ordered_ids: List[str] = []

    while ready:
        current = ready.pop(0)
        ordered_ids.append(current)
        for dep_id in dependents[current]:
            in_degree[dep_id] -= 1
            if in_degree[dep_id] == 0:
                ready.append(dep_id)
                ready.sort(key=lambda rid: index_of[rid])

    visited = set(ordered_ids)
    deadlocked_ids: Set[str] = {
        r.rule_id for r in selected if r.rule_id not in visited
    }
    if deadlocked_ids:
        remaining = sorted(deadlocked_ids, key=lambda rid: index_of[rid])
        ordered_ids.extend(remaining)

    return [rule_map[rid] for rid in ordered_ids], deadlocked_ids


def _escape_dot(value: str) -> str:
    return value.replace("\\", "\\\\").replace('"', '\\"')


def _render_dot(steps: List[CorrectionStep]) -> str:
    """Emit a valid Graphviz DOT digraph for the ordered correction steps."""
    if not steps:
        return "digraph correction_path {\n}\n"

    step_ids = {s.rule_id for s in steps}
    lines = [
        "digraph correction_path {",
        "  rankdir=LR;",
        "  node [shape=box, style=rounded];",
    ]

    for step in steps:
        node_id = _escape_dot(step.rule_id)
        label = _escape_dot(f"{step.order}. {step.rule_id}")
        if step.is_deadlock:
            lines.append(
                f'  "{node_id}" [label="{label} (deadlock)", color=red, style="rounded,dashed"];'
            )
        else:
            lines.append(f'  "{node_id}" [label="{label}"];')

    for step in steps:
        target_id = _escape_dot(step.rule_id)
        for dep in step.depends_on:
            if dep in step_ids:
                lines.append(f'  "{_escape_dot(dep)}" -> "{target_id}";')

    lines.append("}")
    return "\n".join(lines) + "\n"


def build_correction_path(
    mismatches: List[Mismatch],
    rules: Optional[List[CorrectionRule]] = None,
) -> Tuple[List[CorrectionStep], str, List[str]]:
    """Build ordered ``CorrectionStep`` items, Graphviz DOT, and source URLs."""
    all_rules = rules if rules is not None else load_correction_rules()
    selected = _select_applicable_rules(mismatches, all_rules)
    ordered_rules, deadlocked_ids = _topological_order(selected)

    steps: List[CorrectionStep] = []
    sources: List[str] = []
    seen_sources: Set[str] = set()

    for idx, rule in enumerate(ordered_rules, start=1):
        steps.append(
            CorrectionStep(
                order=idx,
                rule_id=rule.rule_id,
                action=rule.proof_needed,
                depends_on=list(rule.depends_on),
                is_deadlock=rule.rule_id in deadlocked_ids,
            )
        )
        for url in rule.source_urls:
            if url not in seen_sources:
                seen_sources.add(url)
                sources.append(url)

    return steps, _render_dot(steps), sources
