import { useI18n } from "@/i18n";
import { ArrowLeft, ListChecks } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CorrectionPath } from "@/components/CorrectionPath";
import { MismatchCard, RuleTag } from "@/components/MismatchCard";
import { OfficeQuestions } from "@/components/OfficeQuestions";
import { ReadinessCard } from "@/components/ReadinessCard";
import { EmptyNote, ResultsSection } from "@/components/ResultsSection";
import { SourcesList } from "@/components/SourcesList";
import { TranslationProvider, TranslatedText } from "@/components/TranslatedText";
import { RejectionDecoder } from "@/components/RejectionDecoder";
import { ActionPlanDownload } from "@/components/ActionPlanDownload";
import { fieldLabel } from "@/lib/contractGaps";
import { FINDING_TEXT } from "@/lib/labels";
import type { CheckResponse, Document, Mismatch } from "@/types/api";

/**
 * Step 5: Results dashboard, rendered from the CheckResponse exactly as
 * returned (no fabricated findings, steps or sources).
 * Sections: readiness hero, what we compared (MismatchCard), next steps,
 * correction path, confirm at the issuing office, sources.
 */

interface ResultsProps {
  result: CheckResponse;
  documents: Document[];
  /** Show the "Sample data" label (mock mode or demo persona). */
  isSampleData: boolean;
  onBack: () => void;
  onStartOver: () => void;
}

/** Non-matching fields first so what needs attention is seen first. */
const STATUS_ORDER: Record<string, number> = {
  DIFFERENCE: 0,
  POSSIBLE_VARIANT: 1,
  UNKNOWN: 2,
  MATCH: 3,
};

function sortMismatches(mismatches: Mismatch[]): Mismatch[] {
  return mismatches
    .map((m, i) => ({ m, i }))
    .sort((a, b) => (STATUS_ORDER[a.m.status] ?? 9) - (STATUS_ORDER[b.m.status] ?? 9) || a.i - b.i)
    .map(({ m }) => m);
}

function Results({ result, documents, isSampleData, onBack, onStartOver }: ResultsProps) {
  const { t } = useI18n();
  const { readiness, mismatches, correction_path, sources } = result;
  const findings = readiness.findings;
  const officeFindings = findings.filter((f) => f.classification === "VERIFY_AT_OFFICE");
  const comparedFields = new Set(mismatches.map((m) => m.field));
  // Action findings whose field has no mismatch card would otherwise be
  // hidden; list them under next steps so nothing returned is dropped.
  const orphanActionFindings = findings.filter(
    (f) =>
      (f.classification === "LIKELY_BLOCKER" || f.classification === "NEEDS_SUPPORTING_DOC") &&
      !comparedFields.has(f.mismatch_field),
  );
  const sorted = sortMismatches(mismatches);
  const attentionCount = mismatches.filter((m) => m.status !== "MATCH").length;

  const isEmpty =
    mismatches.length === 0 &&
    findings.length === 0 &&
    readiness.next_steps.length === 0 &&
    readiness.unresolved_questions.length === 0 &&
    correction_path.length === 0;
  // A live UNVERIFIED result without sources means no verified rulebook was
  // available for this service; say so plainly instead of implying a verdict.
  const noVerifiedRules = readiness.status === "UNVERIFIED" && sources.length === 0;

  return (
    <TranslationProvider check={result} documents={documents}>
    <section aria-labelledby="results-heading" className="flex flex-col gap-8">
      <header className="space-y-1">
        <div className="flex items-center justify-between gap-3">
          <h2
            id="results-heading"
            className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
          >
            {t("Your results")}
          </h2>
          {isSampleData && (
            <span className="rounded-full bg-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
              {t("Sample data")}
            </span>
          )}
        </div>
        <p className="text-base text-muted-foreground">
          {t("What we found, why it matters, and what you can do next.")}
        </p>
      </header>

      <ReadinessCard readiness={readiness} noVerifiedRules={noVerifiedRules} isEmpty={isEmpty} />

      <ResultsSection id="results-compared" title={t("What we compared")}>
        {mismatches.length === 0 ? (
          <EmptyNote>{t("There were no details to compare across your documents.")}</EmptyNote>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">
              {t("Compared details: {total}. Need a closer look: {n}.", { total: mismatches.length, n: attentionCount })}
            </p>
            <div className="flex flex-col gap-4">
              {sorted.map((mismatch, i) => (
                <MismatchCard
                  key={`${mismatch.field}-${i}`}
                  mismatch={mismatch}
                  documents={documents}
                  findings={findings.filter((f) => f.mismatch_field === mismatch.field)}
                />
              ))}
            </div>
          </>
        )}
      </ResultsSection>

      <ResultsSection id="results-next" title={t("What you can do next")}>
        {readiness.next_steps.length === 0 && orphanActionFindings.length === 0 ? (
          <EmptyNote>{t("Nothing to do right now.")}</EmptyNote>
        ) : (
          <div className="flex flex-col gap-3">
            {orphanActionFindings.map((finding, i) => (
              <div
                key={`orphan-${i}`}
                className="rounded-2xl border-2 border-accent/80 bg-card p-4 text-base"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-semibold text-foreground">
                    {t(fieldLabel(finding.mismatch_field))}:{" "}
                    {t(FINDING_TEXT[finding.classification] ?? finding.classification)}
                  </span>
                  <RuleTag ruleId={finding.rule_id} />
                </div>
                <p className="mt-1 text-foreground/80"><TranslatedText text={finding.reason} /></p>
              </div>
            ))}
            {readiness.next_steps.length > 0 && (
              <ul className="flex flex-col gap-2">
                {readiness.next_steps.map((step, i) => (
                  <li
                    key={`next-${i}`}
                    className="flex items-start gap-3 rounded-xl bg-card p-3 text-base text-foreground ring-1 ring-border"
                  >
                    <ListChecks className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden="true" />
                    <span><TranslatedText text={step} /></span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </ResultsSection>

      <ResultsSection id="results-correction" title={t("Correction path")}>
        <CorrectionPath steps={correction_path} />
      </ResultsSection>

      <ResultsSection id="results-office" title={t("Please confirm at the issuing office")}>
        <OfficeQuestions
          questions={readiness.unresolved_questions}
          officeFindings={officeFindings}
        />
      </ResultsSection>

      <ResultsSection id="results-sources" title={t("Sources")}>
        <SourcesList sources={sources} findings={findings} />
      </ResultsSection>

      <div className="flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" size="lg" onClick={onBack}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("Back to review")}
        </Button>
        <Button type="button" variant="secondary" size="lg" onClick={onStartOver}>
          {t("Start over")}
        </Button>
      </div>
      <RejectionDecoder />
      <ActionPlanDownload check={result} documents={documents} sample={isSampleData} />
    </section>
    </TranslationProvider>
  );
}

export { Results };
