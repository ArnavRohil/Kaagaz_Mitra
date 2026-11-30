import { useI18n } from "@/i18n";
import { Building2, MessageCircleQuestion } from "lucide-react";
import { EmptyNote } from "@/components/ResultsSection";
import { RuleTag } from "@/components/MismatchCard";
import { fieldLabel } from "@/lib/contractGaps";
import type { Finding } from "@/types/api";
import { TranslatedText } from "@/components/TranslatedText";

interface OfficeQuestionsProps {
  /** readiness.unresolved_questions, exactly as returned. These include any
   *  official-source conflicts or unverified rules surfaced by the backend. */
  questions: string[];
  /** Findings classified VERIFY_AT_OFFICE. */
  officeFindings: Finding[];
}

/**
 * Items the user must confirm in person. Shown verbatim and never merged or
 * resolved here: conflicting official instructions stay visible as-is.
 */
function OfficeQuestions({ questions, officeFindings }: OfficeQuestionsProps) {
  const { t } = useI18n();
  if (questions.length === 0 && officeFindings.length === 0) {
    return <EmptyNote>{t("Nothing extra to confirm for this result.")}</EmptyNote>;
  }

  return (
    <div className="rounded-2xl border-2 border-accent bg-gradient-to-br from-accent/40 via-card to-card p-4 sm:p-5">
      <p className="text-sm text-foreground/80">
        {t("We can't answer these for you. Some official instructions may differ or are not verified yet, so the issuing office is the right place to ask.")}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {questions.map((question, i) => (
          <li
            key={`q-${i}`}
            className="flex items-start gap-3 rounded-xl bg-card p-3 text-base text-foreground ring-1 ring-border"
          >
            <MessageCircleQuestion
              className="mt-0.5 size-5 shrink-0 text-accent-foreground"
              aria-hidden="true"
            />
            <span><TranslatedText text={question} /></span>
          </li>
        ))}
        {officeFindings.map((finding, i) => (
          <li
            key={`f-${i}`}
            className="flex items-start gap-3 rounded-xl bg-card p-3 text-base text-foreground ring-1 ring-border"
          >
            <Building2 className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm font-semibold">{t(fieldLabel(finding.mismatch_field))}</span>
                <RuleTag ruleId={finding.rule_id} />
              </div>
              <p><TranslatedText text={finding.reason} /></p>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}

export { OfficeQuestions };
