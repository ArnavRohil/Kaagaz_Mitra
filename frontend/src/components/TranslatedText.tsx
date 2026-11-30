import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useI18n } from "@/i18n";
import { protectedValues } from "@/lib/protectText";
import { TranslationSession } from "@/lib/translation";
import { useServerMode } from "@/lib/useServerMode";
import { ServerNotice } from "@/components/ServerNotice";
import type { CheckResponse, Document } from "@/types/api";

const Context = createContext<{ session: TranslationSession | null; values: string[] }>({ session: null, values: [] });

export function TranslationProvider({ documents, check, children }: {
  documents: Document[]; check: CheckResponse; children: ReactNode;
}) {
  const { lang, t } = useI18n();
  const server = useServerMode();
  const [consent, setConsent] = useState(false);
  const [session, setSession] = useState<TranslationSession | null>(null);
  const [error, setError] = useState(false);
  const notifyError = useCallback(() => setError(true), []);
  const values = useMemo(() => protectedValues(documents, check), [documents, check]);
  useEffect(() => {
    if (!consent || !server.available) { setSession(null); return; }
    const next = new TranslationSession();
    setSession(next);
    return () => next.dispose();
  }, [consent, server.available, values]);
  return <Context.Provider value={{ session, values }}>
    {lang === "hi" && <section className="mb-6 space-y-3 rounded-xl border-2 border-border bg-card p-4">
      <h3 className="text-lg font-semibold">{t("Translate explanations")}</h3>
      <ServerNotice server={server} />
      <label className="flex min-h-11 items-start gap-3">
        <input type="checkbox" className="mt-1 size-6 shrink-0" checked={consent} disabled={!server.available}
          onChange={(e) => { setConsent(e.target.checked); setError(false); if (!e.target.checked) session?.dispose(); }} />
        <span>{t("I agree to send protected explanation text to the server for Hindi translation, possibly using cloud AI. Known document values are replaced with placeholders. Do not include extra personal information.")}</span>
      </label>
      {!consent && <p className="text-sm">{t("English explanations remain unchanged until you consent to translation.")}</p>}
      {server.mode === "mock" && <p role="note" className="text-sm">{t("Demo translation placeholder — no Hindi translation was returned. Original English is shown.")}</p>}
      {error && <p role="status">{t("Translation isn't available right now. The original English is shown.")}</p>}
    </section>}
    <ErrorContext.Provider value={notifyError}>{children}</ErrorContext.Provider>
  </Context.Provider>;
}
const ErrorContext = createContext<() => void>(() => {});

/** Inline phrasing content so this can safely live in an existing paragraph. */
export function TranslatedText({ text }: { text: string }) {
  const { lang, t } = useI18n();
  const { session, values } = useContext(Context);
  const notifyError = useContext(ErrorContext);
  const [result, setResult] = useState<{ source: string; translated: string } | null>(null);
  const [showOriginal, setShowOriginal] = useState(false);
  useEffect(() => {
    let active = true;
    setResult(null);
    if (session && lang === "hi" && text.trim()) {
      session.hindi(text, values).then((translated) => {
        if (active) setResult({ source: text, translated });
      }).catch(() => { if (active) notifyError(); });
    }
    return () => { active = false; };
  }, [session, text, lang, values, notifyError]);
  if (lang !== "hi" || !session || result?.source !== text) return <span lang="en">{text}</span>;
  return <span className="break-words">
    <span lang="hi">{result.translated}</span>{" "}
    <button type="button" className="min-h-11 text-sm text-primary underline" aria-expanded={showOriginal}
      onClick={() => setShowOriginal((v) => !v)}>{t("Original (English)")}</button>
    {showOriginal && <span lang="en" className="block text-sm text-muted-foreground">{text}</span>}
  </span>;
}