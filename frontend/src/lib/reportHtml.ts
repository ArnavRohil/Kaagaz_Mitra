import type { CheckResponse, Document, ReportResponse } from "@/types/api";
import { translateLabel, type Language } from "@/i18n";
import { READINESS_HERO, FINDING_TEXT } from "@/lib/labels";
import { fieldLabel } from "@/lib/contractGaps";
import { redactCheck, redactIdentity } from "@/lib/protectText";

export const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
export function safeSourceUrl(text: string): string | null {
  try { const url = new URL(text); return /^https?:$/.test(url.protocol) && !url.username && !url.password ? text : null; }
  catch { return null; }
}

/** Only escaped JSON text is used. No server-provided HTML is accepted. The
 * standalone Blob has no scripts, forms, external assets, or opener access. */
export function buildReportHtml(input: {
  check: CheckResponse; documents: Document[]; report: ReportResponse;
  language: Language; demo: boolean; sample: boolean; date?: Date;
}): string {
  const check = redactCheck(input.check, input.documents);
  const t = (label: string) => translateLabel(label, input.language);
  const e = (text: string) => escapeHtml(redactIdentity(text));
  const list = (items: string[]) => items.length ? `<ul>${items.map((s) => `<li>${e(s)}</li>`).join("")}</ul>` : `<p>${e(t("No information returned."))}</p>`;
  const heading = (label: string) => `<h2>${e(t(label))}</h2>`;
  let status = check.readiness.status;
  if (status === "BLOCKED" && !check.readiness.findings.some((f) => f.classification === "LIKELY_BLOCKER" && f.rule_id)) status = "UNVERIFIED";
  const comparisons = check.mismatches.map((m) => `<article><h3>${e(t(fieldLabel(m.field)))} — ${e(m.status)}</h3>
    ${list(Object.entries(m.values).map(([id, value]) => `${id}: ${value}`))}
    <p>${e(m.explanation)}</p>${list(m.differences_explained ?? [])}</article>`).join("");
  const findings = check.readiness.findings.map((f) => `${t(fieldLabel(f.mismatch_field))}: ${t(FINDING_TEXT[f.classification])}. ${f.reason}${f.rule_id ? ` (${f.rule_id})` : ""}`);
  const steps = [...check.correction_path].sort((a, b) => a.order - b.order).map((s) =>
    `${s.order}. ${s.action} (${s.rule_id}). ${t("Prerequisites:")} ${s.depends_on.join(", ") || t("None")}${s.is_deadlock ? ` — ${t("The order for this step is not certain.")}` : ""}`);
  const sources = [...new Set(check.sources)].map((url) => safeSourceUrl(url)
    ? `<li><a href="${escapeHtml(url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(url)}</a></li>`
    : `<li>${e(url)}</li>`).join("");
  // Known identity values may occur in the returned free-text summary too.
  const reportCheck = redactCheck({ ...check, readiness: { ...check.readiness,
    next_steps: [input.report.summary, ...input.report.key_findings, ...input.report.next_steps],
  } }, input.documents);
  const [summary, ...reportItems] = reportCheck.readiness.next_steps;
  return `<!doctype html><html lang="${input.language}"><head><meta charset="UTF-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<meta name="referrer" content="no-referrer"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>KaagazMitra — ${e(t("Action plan"))}</title>
<style>body{font:17px/1.65 system-ui,sans-serif;max-width:800px;margin:0 auto;padding:24px;color:#163b30;overflow-wrap:anywhere}h1,h2,h3{line-height:1.4}article{border:1px solid #ccc;padding:16px;margin:12px 0}a{color:#155e4b}.notice{background:#fff4d9;padding:16px}li{margin:8px 0}@media print{body{padding:0;color:#000;font-size:11pt}h2,h3{break-after:avoid}.screen{display:none}a{color:#000}article{break-inside:avoid}}</style></head><body>
<h1>KaagazMitra — ${e(t("Action plan"))}</h1>
<p>${e(t("Date"))}: ${escapeHtml((input.date ?? new Date()).toISOString().slice(0, 10))} (UTC)</p>
<p class="screen">${e(t("Use your browser's Print menu to print or Save as PDF. Review the report before sharing it."))}</p>
${input.sample ? `<p class="notice">${e(t("Sample check — not a live assessment."))}</p>` : ""}
${heading("Readiness summary")}<p>${e(t(READINESS_HERO[status].title))}</p><p>${e(t(READINESS_HERO[status].body))}</p>
${heading("Server summary")}${input.demo ? `<p class="notice">${e(t("Demo report — the server summary is a fixed Rahim example and may not match this check."))}</p>` : ""}
<p>${e(summary)}</p>${list(reportItems)}
${heading("Current check")}${heading("Findings and evidence")}${comparisons || list([])}${list(findings)}
${heading("What you can do next")}${list(check.readiness.next_steps)}${heading("Correction steps")}${list(steps)}
${heading("Unresolved questions")}${list(check.readiness.unresolved_questions)}
${heading("Official sources")}${sources ? `<ul>${sources}</ul>` : list([])}
${heading("Disclaimer")}<p>${e(t("This is guidance, not a guarantee. The office makes the final decision."))}</p>
</body></html>`;
}