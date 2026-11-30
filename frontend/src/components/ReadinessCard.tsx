import { useI18n } from "@/i18n";
import { CircleCheck, CircleHelp, FileText, TriangleAlert, type LucideIcon } from "lucide-react";
import { READINESS_HERO } from "@/lib/labels";
import { cn } from "@/lib/utils";
import type { ReadinessResult, ReadinessStatus } from "@/types/api";

interface HeroStyle {
  icon: LucideIcon;
  /** Card surface. */
  card: string;
  /** Icon bubble. */
  bubble: string;
}

// Colour is never the only signal: each state also has an icon and text.
const STYLES: Record<ReadinessStatus, HeroStyle> = {
  READY: {
    icon: CircleCheck,
    card: "border-primary/30 bg-gradient-to-br from-primary/10 via-card to-card",
    bubble: "bg-primary text-primary-foreground",
  },
  NEEDS_DOCUMENTS: {
    icon: FileText,
    card: "border-accent bg-gradient-to-br from-accent/60 via-card to-card",
    bubble: "bg-accent text-accent-foreground",
  },
  BLOCKED: {
    icon: TriangleAlert,
    card: "border-orange-300 bg-gradient-to-br from-orange-50 via-card to-card",
    bubble: "bg-orange-100 text-orange-800",
  },
  UNVERIFIED: {
    icon: CircleHelp,
    card: "border-border bg-gradient-to-br from-muted via-card to-card",
    bubble: "bg-muted text-muted-foreground",
  },
};

interface ReadinessCardProps {
  readiness: ReadinessResult;
  /** True when no official sources came back with an UNVERIFIED result. */
  noVerifiedRules?: boolean;
  /** True when the response contained nothing to report. */
  isEmpty?: boolean;
}

/**
 * BLOCKED is only shown when at least one LIKELY_BLOCKER finding is backed by
 * a rule ID (the backend only attaches rule IDs from verified, applicable
 * rules). Otherwise we fall back to the UNVERIFIED wording rather than alarm
 * the user with an unbacked verdict.
 */
export function effectiveStatus(readiness: ReadinessResult): ReadinessStatus {
  const status = readiness.status in READINESS_HERO ? readiness.status : "UNVERIFIED";
  if (status !== "BLOCKED") return status;
  const backed = readiness.findings.some(
    (f) => f.classification === "LIKELY_BLOCKER" && Boolean(f.rule_id),
  );
  return backed ? "BLOCKED" : "UNVERIFIED";
}

/** Hero card summarising the API's readiness status. Never promises approval. */
function ReadinessCard({ readiness, noVerifiedRules = false, isEmpty = false }: ReadinessCardProps) {
  const { t } = useI18n();
  const status = effectiveStatus(readiness);
  const text = READINESS_HERO[status];
  const style = STYLES[status];
  const Icon = style.icon;

  return (
    <div
      data-status={status}
      className={cn(
        "animate-in fade-in slide-in-from-bottom-2 duration-500 motion-reduce:animate-none",
        "rounded-2xl border-2 p-5 shadow-sm sm:p-6",
        style.card,
      )}
    >
      <div className="flex items-start gap-4">
        <span
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-full",
            style.bubble,
          )}
        >
          <Icon className="size-6" aria-hidden="true" />
        </span>
        <div className="min-w-0 space-y-2">
          <p className="text-sm font-medium uppercase tracking-wide text-muted-foreground">
            {t("Your readiness")}
          </p>
          <p className="text-xl font-semibold leading-snug text-foreground sm:text-2xl">
            {t(text.title)}
          </p>
          <p className="text-base text-foreground/80">{t(text.body)}</p>
        </div>
      </div>

      {(noVerifiedRules || isEmpty) && (
        <div className="mt-4 space-y-2 border-t border-border/70 pt-4 text-sm text-muted-foreground">
          {noVerifiedRules && (
            <p>
              {t("We don't have verified, source-linked rules for this service yet, so we can't say whether you are ready. We only compared your documents with each other.")}</p>
          )}
          {isEmpty && (
            <p>
              {t("We didn't find anything to report. This can happen when there was only one document, or no details could be compared.")}</p>
          )}
        </div>
      )}

      <p className="mt-4 rounded-lg bg-background/70 px-3 py-2 text-sm text-muted-foreground">
        {t("This is guidance, not a guarantee. The office makes the final decision.")}
      </p>
    </div>
  );
}

export { ReadinessCard };
