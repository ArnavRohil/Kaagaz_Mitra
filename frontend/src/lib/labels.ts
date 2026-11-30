// Plain-language display labels shared by the Review and Results steps.
import { translateLabel, type Language } from "@/i18n";

import type {
  Document,
  DocumentType,
  FindingClassification,
  ReadinessStatus,
} from "@/types/api";

/** Plain-language readiness verdicts. Hedged: never guarantees approval. */
export const READINESS_TEXT: Record<
  ReadinessStatus,
  { title: string; body: string; className: string }
> = {
  READY: {
    title: "Your documents look ready",
    body: "We didn't find anything that should stop your application. The office makes the final decision.",
    className: "border-green-300 bg-green-50",
  },
  NEEDS_DOCUMENTS: {
    title: "Almost there: a few things to sort out",
    body: "Some details differ between your documents. The steps below can help before you apply.",
    className: "border-yellow-300 bg-yellow-50",
  },
  BLOCKED: {
    title: "Something needs fixing first",
    body: "One difference may stop the application. Start with the first step below.",
    className: "border-red-300 bg-red-50",
  },
  UNVERIFIED: {
    title: "We couldn't confirm everything",
    body: "Some details could not be read or checked. Please confirm them at the office.",
    className: "border-gray-300 bg-gray-100",
  },
};

/**
 * F3 readiness hero wording (ReadinessCard). Hedged: never guarantees
 * approval. BLOCKED is only shown when backed by a verified rule; see
 * ReadinessCard for the fallback.
 */
export const READINESS_HERO: Record<ReadinessStatus, { title: string; body: string }> = {
  READY: {
    title: "Your documents look ready for the checks we could verify.",
    body: "We didn't find anything in the verified rules that should stop your application.",
  },
  NEEDS_DOCUMENTS: {
    title: "Some supporting documents may be needed.",
    body: "A few details differ between your documents. The guidance below explains what may help.",
  },
  BLOCKED: {
    title: "An issue needs attention before applying.",
    body: "A verified rule for this service applies to one of the differences below. Start with the steps on this page.",
  },
  UNVERIFIED: {
    title: "We couldn't verify every requirement yet.",
    body: "Some details could not be checked against verified rules. Please confirm them at the issuing office.",
  },
};

const DOCUMENT_TYPE_LABELS: Record<DocumentType, string> = {
  aadhaar: "Aadhaar",
  pan: "PAN card",
  bank_passbook: "Bank passbook",
  class10_marksheet: "Class 10 marksheet",
  marriage_certificate: "Marriage certificate",
  other: "Other document",
};

export function documentTypeLabel(type: DocumentType, language: Language = "en"): string {
  return translateLabel(DOCUMENT_TYPE_LABELS[type] ?? "Document", language);
}

/**
 * Label for a document id used in Mismatch.values (falls back to the id).
 * Adds the file name when several documents share a type, so rows can be
 * told apart.
 */
export function documentLabelById(documents: Document[], id: string, language: Language = "en"): string {
  const matches = documents.filter((d) => d.id === id);
  if (matches.length === 0) return id;
  const doc = matches[0];
  const label = documentTypeLabel(doc.document_type, language);
  const sameType = documents.filter((d) => d.document_type === doc.document_type).length;
  if (matches.length > 1) return `${label} (${matches.length} · ${id})`;
  return sameType > 1 ? `${label} · ${doc.filename}` : label;
}

/** Plain-language labels for how a finding affects readiness. */
export const FINDING_TEXT: Record<FindingClassification, string> = {
  LIKELY_BLOCKER: "May stop the application",
  NEEDS_SUPPORTING_DOC: "Needs a supporting document",
  VERIFY_AT_OFFICE: "Confirm at the office",
  NOT_RELEVANT: "Not relevant for this service",
};
