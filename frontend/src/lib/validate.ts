// Runtime shape checks for backend responses used by the wizard.
//
// These checks DO NOT repair or reshape data. If a response does not match
// src/types/api.ts, they throw a ContractError naming the exact field path so
// the mismatch is reported instead of being silently hidden (AGENTS.md:
// "Never silently change shared API contracts").

import type {
  CheckResponse,
  Document,
  DocumentType,
  FindingClassification,
  MismatchStatus,
  ReadinessStatus,
} from "@/types/api";

/** A backend response that does not match the TypeScript contract. */
export class ContractError extends Error {
  readonly path: string;

  constructor(path: string, expected: string, actual: unknown) {
    const shown = actual === undefined ? "undefined" : JSON.stringify(actual);
    super(`API contract mismatch at ${path}: expected ${expected}, got ${shown?.slice(0, 80)}`);
    this.name = "ContractError";
    this.path = path;
  }
}

const DOCUMENT_TYPES: DocumentType[] = [
  "aadhaar",
  "pan",
  "bank_passbook",
  "class10_marksheet",
  "marriage_certificate",
  "other",
];
const MISMATCH_STATUSES: MismatchStatus[] = ["MATCH", "DIFFERENCE", "POSSIBLE_VARIANT", "UNKNOWN"];
const READINESS_STATUSES: ReadinessStatus[] = ["READY", "NEEDS_DOCUMENTS", "BLOCKED", "UNVERIFIED"];
const CLASSIFICATIONS: FindingClassification[] = [
  "NOT_RELEVANT",
  "NEEDS_SUPPORTING_DOC",
  "LIKELY_BLOCKER",
  "VERIFY_AT_OFFICE",
];

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function obj(value: unknown, path: string): Record<string, unknown> {
  if (!isObject(value)) throw new ContractError(path, "object", value);
  return value;
}

function str(value: unknown, path: string): void {
  if (typeof value !== "string") throw new ContractError(path, "string", value);
}

function optStr(value: unknown, path: string): void {
  if (value !== undefined && value !== null) str(value, path);
}

function bool(value: unknown, path: string): void {
  if (typeof value !== "boolean") throw new ContractError(path, "boolean", value);
}

function num(value: unknown, path: string): void {
  if (typeof value !== "number" || Number.isNaN(value)) {
    throw new ContractError(path, "number", value);
  }
}

function arr(value: unknown, path: string): unknown[] {
  if (!Array.isArray(value)) throw new ContractError(path, "array", value);
  return value;
}

function strArr(value: unknown, path: string): void {
  arr(value, path).forEach((item, i) => str(item, `${path}[${i}]`));
}

function oneOf<T extends string>(value: unknown, allowed: T[], path: string): void {
  if (typeof value !== "string" || !allowed.includes(value as T)) {
    throw new ContractError(path, allowed.join(" | "), value);
  }
}

/** Throw ContractError unless `value` matches the Document type. */
export function assertDocument(value: unknown, path = "Document"): asserts value is Document {
  const doc = obj(value, path);
  str(doc.id, `${path}.id`);
  oneOf(doc.document_type, DOCUMENT_TYPES, `${path}.document_type`);
  str(doc.filename, `${path}.filename`);
  arr(doc.fields, `${path}.fields`).forEach((raw, i) => {
    const p = `${path}.fields[${i}]`;
    const field = obj(raw, p);
    str(field.name, `${p}.name`);
    str(field.raw_value, `${p}.raw_value`);
    str(field.normalized_value, `${p}.normalized_value`);
    if (field.confidence !== null) num(field.confidence, `${p}.confidence`);
    str(field.evidence, `${p}.evidence`);
    // Optional fields pending the merge of origin/feat/backend.
    optStr(field.transliterated_value, `${p}.transliterated_value`);
    if (field.needs_confirmation !== undefined) bool(field.needs_confirmation, `${p}.needs_confirmation`);
  });
}

/** Throw ContractError unless `value` matches the CheckResponse type. */
export function assertCheckResponse(
  value: unknown,
  path = "CheckResponse",
): asserts value is CheckResponse {
  const res = obj(value, path);

  arr(res.mismatches, `${path}.mismatches`).forEach((raw, i) => {
    const p = `${path}.mismatches[${i}]`;
    const m = obj(raw, p);
    str(m.field, `${p}.field`);
    strArr(m.document_ids, `${p}.document_ids`);
    const values = obj(m.values, `${p}.values`);
    Object.entries(values).forEach(([key, v]) => str(v, `${p}.values.${key}`));
    oneOf(m.status, MISMATCH_STATUSES, `${p}.status`);
    str(m.explanation, `${p}.explanation`);
    if (m.differences_explained !== undefined) {
      strArr(m.differences_explained, `${p}.differences_explained`);
    }
  });

  const rp = `${path}.readiness`;
  const readiness = obj(res.readiness, rp);
  str(readiness.service_id, `${rp}.service_id`);
  oneOf(readiness.status, READINESS_STATUSES, `${rp}.status`);
  arr(readiness.findings, `${rp}.findings`).forEach((raw, i) => {
    const p = `${rp}.findings[${i}]`;
    const f = obj(raw, p);
    str(f.mismatch_field, `${p}.mismatch_field`);
    oneOf(f.classification, CLASSIFICATIONS, `${p}.classification`);
    str(f.reason, `${p}.reason`);
    optStr(f.rule_id, `${p}.rule_id`);
  });
  strArr(readiness.unresolved_questions, `${rp}.unresolved_questions`);
  strArr(readiness.next_steps, `${rp}.next_steps`);

  arr(res.correction_path, `${path}.correction_path`).forEach((raw, i) => {
    const p = `${path}.correction_path[${i}]`;
    const s = obj(raw, p);
    num(s.order, `${p}.order`);
    str(s.rule_id, `${p}.rule_id`);
    str(s.action, `${p}.action`);
    strArr(s.depends_on, `${p}.depends_on`);
    bool(s.is_deadlock, `${p}.is_deadlock`);
  });
  str(res.correction_path_dot, `${path}.correction_path_dot`);
  strArr(res.sources, `${path}.sources`);

  if (res.trace !== undefined) {
    arr(res.trace, `${path}.trace`).forEach((raw, i) => {
      const p = `${path}.trace[${i}]`;
      const t = obj(raw, p);
      str(t.operation, `${p}.operation`);
      num(t.duration_ms, `${p}.duration_ms`);
    });
  }
}
