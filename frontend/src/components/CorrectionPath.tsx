import { useI18n } from "@/i18n";
import { CircleAlert, Route } from "lucide-react";
import { cn } from "@/lib/utils";
import { TranslatedText } from "@/components/TranslatedText";
import type { CorrectionStep } from "@/types/api";

interface CorrectionPathProps {
  steps: CorrectionStep[];
}

/**
 * Vertical step-by-step timeline rendered ONLY from correction_path.
 * No steps are added or reordered beyond sorting by `order`.
 * CorrectionStep carries no issuing authority, proof or per-step link in the
 * current contract, so those are not shown (never invented).
 * `is_deadlock` is the contract's "order unknown" signal.
 */
function CorrectionPath({ steps }: CorrectionPathProps) {
  const { t } = useI18n();
  if (steps.length === 0) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border-2 border-dashed border-border bg-card p-5">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-primary">
          <Route className="size-5" aria-hidden="true" />
        </span>
        <div className="space-y-1">
          <p className="text-base font-semibold text-foreground">{t("No verified correction steps")}</p>
          <p className="text-sm text-muted-foreground">
            {t("We don't have a verified correction path for this result. That's okay: the issuing office can tell you exactly what to do, if anything.")}</p>
        </div>
      </div>
    );
  }

  const sorted = [...steps].sort((a, b) => a.order - b.order);
  // Map rule_id -> displayed step number, to show prerequisites as "step N".
  const stepNumberByRule = new Map<string, number>();
  sorted.forEach((s, i) => {
    if (!stepNumberByRule.has(s.rule_id)) stepNumberByRule.set(s.rule_id, i + 1);
  });
  const orderUnknown = sorted.some((s) => s.is_deadlock);

  return (
    <div className="flex flex-col gap-4">
      {orderUnknown && (
        <p
          role="note"
          className="flex items-start gap-2 rounded-xl border-2 border-accent bg-accent/40 px-4 py-3 text-base text-accent-foreground"
        >
          <CircleAlert className="mt-0.5 size-5 shrink-0" aria-hidden="true" />
          {t("These steps depend on each other. Ask the issuing office which to do first.")}
        </p>
      )}

      <ol className="relative flex flex-col gap-4" aria-label={t("Correction steps")}>
        {sorted.map((step, i) => {
          const number = i + 1;
          const isLast = i === sorted.length - 1;
          const prereqs = step.depends_on.map((id) => {
            const n = stepNumberByRule.get(id);
            return n !== undefined ? t("Step {n}", { n }) : id;
          });
          return (
            <li
              key={`${step.order}-${step.rule_id}-${i}`}
              className="relative grid grid-cols-[2.5rem_1fr] gap-3 animate-in fade-in slide-in-from-bottom-2 fill-mode-both duration-500 motion-reduce:animate-none"
              style={{ animationDelay: `${i * 90}ms` }}
            >
              {/* Connector line between markers */}
              {!isLast && (
                <span
                  aria-hidden="true"
                  className="absolute top-10 bottom-[-1rem] left-5 w-0.5 -translate-x-1/2 bg-primary/25"
                />
              )}
              <span
                aria-hidden="true"
                className={cn(
                  "relative z-10 flex size-10 items-center justify-center rounded-full text-base font-bold shadow-sm",
                  step.is_deadlock
                    ? "bg-accent text-accent-foreground ring-2 ring-accent-foreground/30"
                    : "bg-primary text-primary-foreground",
                )}
              >
                {number}
              </span>
              <div className="min-w-0 rounded-2xl border-2 border-border bg-card p-4 shadow-xs">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {t("Step {n}", { n: number })}
                </p>
                <p className="mt-1 text-base text-foreground"><TranslatedText text={step.action} /></p>
                <dl className="mt-3 flex flex-col gap-1 text-sm">
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-muted-foreground">{t("Prerequisites:")}</dt>
                    <dd className="text-foreground">
                      {prereqs.length === 0 ? t("None") : t("Do after {steps}", { steps: prereqs.join(", ") })}
                    </dd>
                  </div>
                  <div className="flex flex-wrap gap-x-2">
                    <dt className="text-muted-foreground">{t("Rule:")}</dt>
                    <dd>
                      <code className="font-mono text-xs text-foreground">{step.rule_id}</code>
                    </dd>
                  </div>
                </dl>
                {step.is_deadlock && (
                  <p className="mt-2 text-sm text-accent-foreground">
                    {t("The order for this step is not certain.")}
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export { CorrectionPath };
