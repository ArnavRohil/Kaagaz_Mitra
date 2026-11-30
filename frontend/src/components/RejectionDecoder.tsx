import { useEffect, useId, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { ServerNotice } from "@/components/ServerNotice";
import { TranslatedText } from "@/components/TranslatedText";
import { useI18n } from "@/i18n";
import { decodeRejection, describeApiError, isAbortError } from "@/lib/api";
import { redactIdentity } from "@/lib/protectText";
import { useServerMode } from "@/lib/useServerMode";
import type { DecodeRejectionResponse } from "@/types/api";

// UI-only category hint, NOT an official field/finding association. The current
// contract supplies no linked comparison finding, evidence or uncertainty flag.
const CATEGORY_FIELD: Record<string, string> = {
  name_mismatch: "Name", dob_mismatch: "Date of birth", date_of_birth_mismatch: "Date of birth",
  address_mismatch: "Address", gender_mismatch: "Gender",
};

export function RejectionDecoder() {
  const { lang, t } = useI18n();
  const server = useServerMode();
  const id = useId();
  const [text, setText] = useState("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [reply, setReply] = useState<{ data: DecodeRejectionResponse; demo: boolean; language: string } | null>(null);
  const controller = useRef<AbortController | null>(null);
  const preview = redactIdentity(text.trim());
  useEffect(() => () => controller.current?.abort(), []);

  function invalidate() {
    controller.current?.abort(); controller.current = null;
    setBusy(false); setReply(null); setError("");
  }
  async function submit() {
    if (!preview || !consent || busy || !server.available || controller.current) return;
    const run = new AbortController(); controller.current = run;
    setBusy(true); setReply(null); setError("");
    try {
      const data = await decodeRejection({ rejection_text: preview, language: lang }, run.signal);
      if (!run.signal.aborted) setReply({ data, demo: server.mode === "mock", language: server.mode === "mock" ? "en" : lang });
    } catch (err) { if (!isAbortError(err) && !run.signal.aborted) setError(describeApiError(err)); }
    finally { if (controller.current === run) { controller.current = null; setBusy(false); } }
  }
  const field = reply ? CATEGORY_FIELD[reply.data.category] : undefined;
  return <section className="space-y-4 rounded-2xl border-2 border-border bg-card p-4 sm:p-5" aria-labelledby={`${id}-heading`}>
    <h3 id={`${id}-heading`} className="text-xl font-semibold">{t("Got a rejection message?")}</h3>
    <ServerNotice server={server} />
    <p id={`${id}-help`} className="text-sm text-muted-foreground">{t("Remove names, addresses and contact details before sending. Common identity numbers are hidden below; check the preview yourself.")}</p>
    <label htmlFor={`${id}-text`} className="block font-medium">{t("Paste the message")}</label>
    <textarea id={`${id}-text`} aria-describedby={`${id}-help`} maxLength={4000} rows={4}
      className="w-full rounded-lg border-2 border-input bg-background p-3 text-base" value={text}
      onChange={(e) => { invalidate(); setConsent(false); setText(e.target.value); }} />
    {preview && <div className="break-words rounded-lg bg-muted p-3"><p className="text-sm font-semibold">{t("Text that will be sent")}</p><p className="whitespace-pre-wrap">{preview}</p></div>}
    <label className="flex min-h-11 items-start gap-3"><input type="checkbox" checked={consent} className="mt-1 size-6 shrink-0"
      onChange={(e) => { invalidate(); setConsent(e.target.checked); }} />
      <span>{t("I agree to send the preview text to the server, which may use cloud AI to explain it.")}</span></label>
    <Button type="button" size="lg" onClick={() => void submit()} disabled={!consent || !preview || busy || !server.available}>
      {t(busy ? "Working…" : "Explain this message")}</Button>
    {error && <p role="alert">{t(error)}</p>}
    {reply && <div className="space-y-3 break-words" aria-live="polite">
      {reply.demo && <p role="note" className="rounded-lg bg-accent p-3 font-semibold">{t("Demo response — canned example, not an analysis of your message.")}</p>}
      <p className="rounded-lg border-2 border-accent p-3">{t("This is an interpretation, not the official rejection reason. Confirm with the issuing office before making changes.")}</p>
      <h4 className="font-semibold">{t("What this message may mean")}</h4>
      <p lang={reply.language}>{reply.language === "en" ? <TranslatedText text={redactIdentity(reply.data.plain_language)} /> : redactIdentity(reply.data.plain_language)}</p>
      {(!field || !reply.data.possible_reasons.length) && <p role="note">{t("The interpretation is unclear. Please ask the issuing office what this message means.")}</p>}
      <p><strong>{t("Possible related field")}: </strong>{field ? t(field) : t("No related field was identified.")}</p>
      <p className="text-sm text-muted-foreground">{t("The API does not return a linked comparison finding or official evidence. We have not inferred a link to your check.")}</p>
      {[ ["Possible reasons", reply.data.possible_reasons], ["What you can do next", reply.data.suggested_next_steps] ].map(([label, items]) =>
        <div key={label as string}><h4 className="font-semibold">{t(label as string)}</h4><ul className="list-disc space-y-1 pl-5" lang={reply.language}>
          {(items as string[]).map((item, i) => <li key={i}>{reply.language === "en" ? <TranslatedText text={redactIdentity(item)} /> : redactIdentity(item)}</li>)}</ul></div>)}
    </div>}
  </section>;
}