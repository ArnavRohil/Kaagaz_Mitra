import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ServerNotice } from "@/components/ServerNotice";
import { useI18n } from "@/i18n";
import { generateReport, describeApiError, isAbortError } from "@/lib/api";
import { redactCheck } from "@/lib/protectText";
import { buildReportHtml } from "@/lib/reportHtml";
import { useServerMode } from "@/lib/useServerMode";
import type { CheckResponse, Document } from "@/types/api";

export function ActionPlanDownload({ check, documents, sample }: { check: CheckResponse; documents: Document[]; sample: boolean }) {
  const { lang, t } = useI18n();
  const server = useServerMode();
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [url, setUrl] = useState("");
  const controller = useRef<AbortController | null>(null);
  useEffect(() => () => controller.current?.abort(), []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { controller.current?.abort(); controller.current = null; setBusy(false); setUrl(""); setError(""); }, [check, documents, lang]);

  async function create() {
    if (!consent || !server.available || busy || controller.current) return;
    const run = new AbortController(); controller.current = run;
    setBusy(true); setUrl(""); setError("");
    try {
      const redacted = redactCheck(check, documents);
      const report = await generateReport({ service_id: check.readiness.service_id, check: redacted }, run.signal);
      if (run.signal.aborted) return;
      const html = buildReportHtml({ check: redacted, documents, report, language: lang, demo: server.mode === "mock", sample });
      setUrl(URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" })));
    } catch (err) { if (!isAbortError(err) && !run.signal.aborted) setError(describeApiError(err)); }
    finally { if (controller.current === run) { controller.current = null; setBusy(false); } }
  }
  return <section className="space-y-4 rounded-2xl border-2 border-border bg-card p-4 sm:p-5">
    <h3 className="text-xl font-semibold">{t("Action plan")}</h3>
    <ServerNotice server={server} />
    {server.mode === "mock" && <p className="rounded-lg bg-accent p-3 text-sm">{t("Demo report — the server summary is a fixed Rahim example and may not match this check.")}</p>}
    <label className="flex min-h-11 items-start gap-3"><input type="checkbox" className="mt-1 size-6 shrink-0" checked={consent}
      onChange={(e) => { setConsent(e.target.checked); if (!e.target.checked) { controller.current?.abort(); controller.current = null; setBusy(false); setUrl(""); } }} />
      <span>{t("I agree to send a copy of this check, with identity numbers hidden, to the server to make a report. Cloud AI may process the remaining text.")}</span></label>
    <Button type="button" size="lg" onClick={() => void create()} disabled={!consent || !server.available || busy}>{t(busy ? "Working…" : "Download my action plan")}</Button>
    {error && <p role="alert">{t(error)}</p>}
    {url && <div className="space-y-3" role="status">
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline"><a href={url} target="_blank" rel="noopener noreferrer">{t("Open in new tab")}</a></Button>
        <Button asChild variant="outline"><a href={url} download="KaagazMitra-action-plan.html">{t("Download HTML file")}</a></Button>
      </div><p className="text-sm">{t("Use your browser's Print menu to print or Save as PDF. Review the report before sharing it.")}</p>
    </div>}
  </section>;
}