import type { CheckResponse, Document } from "@/types/api";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
export const isIdentityField = (field: string) => /number|(?:^|_)id(?:$|_)|aadhaar|aadhar|pan|passport|phone|mobile|email/i.test(field);

/** Values stay on the device. Include individual name components as well as
 * full names, because explanations often discuss a prefix or middle name. */
export function protectedValues(documents: Document[], check?: CheckResponse): string[] {
  const values = documents.flatMap((doc) => [doc.id, doc.filename, ...doc.fields.flatMap((field) => [
    field.raw_value, field.normalized_value, field.transliterated_value ?? "",
    ...(/name/.test(field.name) ? `${field.raw_value} ${field.normalized_value}`.split(/\s+/) : []),
  ])]);
  if (check) values.push(check.readiness.service_id, ...check.sources,
    ...check.mismatches.flatMap((m) => [m.field, ...m.document_ids, ...Object.values(m.values)]),
    ...check.correction_path.map((s) => s.rule_id));
  return [...new Set(values.filter((v) => v.trim()))].sort((a, b) => b.length - a.length);
}

export function protectText(text: string, values: string[] = []) {
  // One pass, longest exact value first. Never re-process our own tokens.
  const alternatives = values.filter(Boolean).sort((a, b) => b.length - a.length).map(escapeRegex);
  const pattern = new RegExp([
    String.raw`https?:\/\/[^\s<>"']+`,
    String.raw`[\w.+-]+@[\w.-]+\.[A-Za-z]{2,}`,
    ...alternatives,
    String.raw`["“][^"”\n]+["”]|(?<!\p{L})['‘][^'’\n]+['’]`,
    String.raw`\b[A-Za-z]+(?:_[A-Za-z0-9]+)+\b`,
    String.raw`\b[A-Z]{2,}[A-Z0-9-]*\b`,
    String.raw`\b[A-Z][a-z]+(?:\s+[A-Z][a-z]+)+\b`,
    String.raw`\b[A-Za-z]*\d+[A-Za-z0-9-]*\b`,
    String.raw`\b[A-Z][a-z]+\b`,
    String.raw`\p{N}+(?:[ ./,:-]\p{N}+)*`,
    String.raw`⟦[^⟧]*⟧`,
  ].join("|"), "gu");
  const originals: string[] = [];
  const protectedText = text.replace(pattern, (value) => {
    originals.push(value);
    return `⟦KM${originals.length - 1}⟧`;
  });
  return {
    text: protectedText,
    restore(translated: string) {
      const tokens = translated.match(/⟦KM\d+⟧/g) ?? [];
      if (tokens.length !== originals.length || originals.some((_, i) => tokens.filter((s) => s === `⟦KM${i}⟧`).length !== 1)) {
        throw new Error("Translation changed protected tokens");
      }
      return translated.replace(/⟦KM(\d+)⟧/g, (_, index: string) => originals[Number(index)]);
    },
  };
}

/** Remove whole identifiers, not just prefixes. Dates and ordinary small
 * numbers remain useful. This is a safeguard, not a general PII detector. */
export function redactIdentity(text: string, known: string[] = []): string {
  let result = text;
  for (const value of known.filter(Boolean).sort((a, b) => b.length - a.length)) result = result.split(value).join("[hidden]");
  return result.replace(/\b[A-Z]{5}\d{4}[A-Z]\b/gi, "[hidden]")
    .replace(/(?:[Xx*]{2,}[ -]*)+\d{2,}/g, "[hidden]")
    .replace(/\b\d(?:[ -]?\d){8,}\b/g, "[hidden]")
    .replace(/\b[A-Z]{1,3}\d{6,}\b/gi, "[hidden]");
}

export function redactCheck(check: CheckResponse, documents: Document[]): CheckResponse {
  const known = documents.flatMap((d) => d.fields.filter((f) => isIdentityField(f.name))
    .flatMap((f) => [f.raw_value, f.normalized_value]));
  known.push(...check.mismatches.filter((m) => isIdentityField(m.field)).flatMap((m) => Object.values(m.values)));
  const clean = (s: string) => redactIdentity(s, known);
  return {
    ...check,
    mismatches: check.mismatches.map((m) => ({ ...m,
      values: Object.fromEntries(Object.entries(m.values).map(([id, value]) => [id, isIdentityField(m.field) ? "[hidden]" : clean(value)])),
      explanation: clean(m.explanation), differences_explained: m.differences_explained?.map(clean),
    })),
    readiness: { ...check.readiness,
      findings: check.readiness.findings.map((f) => ({ ...f, reason: clean(f.reason) })),
      next_steps: check.readiness.next_steps.map(clean), unresolved_questions: check.readiness.unresolved_questions.map(clean),
    },
    correction_path: check.correction_path.map((s) => ({ ...s, action: clean(s.action) })),
    correction_path_dot: "", // opaque graph is unnecessary for this report
    sources: check.sources.map(clean), trace: undefined,
  };
}