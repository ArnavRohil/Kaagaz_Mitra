import { useI18n } from "@/i18n";
import { useId } from "react";
import { BadgeCheck, CircleHelp, Info } from "lucide-react";
import { Collapsible } from "@/components/Collapsible";
import { StatusChip } from "@/components/StatusChip";
import { fieldLabel } from "@/lib/contractGaps";
import { FINDING_TEXT, documentLabelById } from "@/lib/labels";
import { cn } from "@/lib/utils";
import { TranslatedText } from "@/components/TranslatedText";
import type { Document, Finding, Mismatch } from "@/types/api";

interface MismatchCardProps {
  mismatch: Mismatch;
  documents: Document[];
  /** Readiness findings whose mismatch_field equals this mismatch's field. */
  findings: Finding[];
}

/** Small tag telling whether a finding is backed by a verified rule ID. */
function RuleTag({ ruleId }: { ruleId: string | null }) {
  const { t } = useI18n();
  if (ruleId) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-xs font-semibold text-primary">
        <BadgeCheck className="size-3.5" aria-hidden="true" />
        {t("Verified rule ·")} <code className="font-mono">{ruleId}</code>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2.5 py-0.5 text-xs font-semibold text-muted-foreground">
      <CircleHelp className="size-3.5" aria-hidden="true" />
      {t("Not verified · confirm at the office")}
    </span>
  );
}

/**
 * One compared field: status, original values per document side by side,
 * normalisation notes, and an expandable "Why was this flagged?" section
 * with the explanation and any matching readiness findings.
 * Values are shown exactly as returned (original scripts preserved).
 */
function MismatchCard({ mismatch, documents, findings }: MismatchCardProps) {
  const { t, lang } = useI18n();
  const entries = Object.entries(mismatch.values);
  const notes = mismatch.differences_explained ?? [];
  const label = fieldLabel(mismatch.field);
  const headingId = useId();

  return (
    <article
      aria-labelledby={headingId}
      className={cn(
        "rounded-2xl border-2 bg-card p-4 shadow-xs sm:p-5",
        mismatch.status === "MATCH" ? "border-border" : "border-accent/80",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 id={headingId} className="text-lg font-semibold text-foreground">
          {t(label)}
        </h4>
        <StatusChip status={mismatch.status} />
      </div>

      {entries.length === 0 ? (
        <p className="mt-3 text-sm text-muted-foreground">{t("No values were returned for this detail.")}</p>
      ) : (
        <dl
          className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2"
          aria-label={t(label)}
        >
          {entries.map(([docId, value]) => (
            <div key={docId} className="min-w-0 rounded-xl bg-muted/60 px-3 py-2.5">
              <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                {documentLabelById(documents, docId, lang)}
              </dt>
              <dd className="mt-0.5 break-words text-base font-medium text-foreground">
                {value || <span className="font-normal text-muted-foreground">{t("Not readable")}</span>}
              </dd>
            </div>
          ))}
        </dl>
      )}

      {mismatch.status === "DIFFERENCE" && (
        <p className="mt-3 flex items-start gap-2 text-sm text-foreground/80">
          <Info className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
          {t("A difference doesn't automatically mean your application will be rejected.")}
        </p>
      )}

      {notes.length > 0 && (
        <div className="mt-3">
          <p className="text-sm font-semibold text-foreground">{t("Differences explained")}</p>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
            {notes.map((note, n) => (
              <li key={n}><TranslatedText text={note} /></li>
            ))}
          </ul>
        </div>
      )}

      {(mismatch.explanation || findings.length > 0) && (
        <Collapsible label={t("Why was this flagged?")} className="mt-3">
          <div className="space-y-3 rounded-xl border border-border bg-background p-3 text-sm">
            {mismatch.explanation && <p className="text-foreground/90"><TranslatedText text={mismatch.explanation} /></p>}
            {findings.length > 0 && (
              <ul className="space-y-2">
                {findings.map((finding, i) => (
                  <li key={i} className="rounded-lg bg-card p-3 ring-1 ring-border">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-foreground">
                        {t(FINDING_TEXT[finding.classification] ?? finding.classification)}
                      </span>
                      <RuleTag ruleId={finding.rule_id} />
                    </div>
                    <p className="mt-1 text-foreground/80"><TranslatedText text={finding.reason} /></p>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Collapsible>
      )}
    </article>
  );
}

export { MismatchCard, RuleTag };
