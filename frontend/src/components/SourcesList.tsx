import { useI18n } from "@/i18n";
import { BadgeCheck, CircleHelp, ExternalLink } from "lucide-react";
import { EmptyNote } from "@/components/ResultsSection";
import type { Finding } from "@/types/api";
import { safeSourceUrl } from "@/lib/reportHtml";

interface SourcesListProps {
  /** CheckResponse.sources, exactly as returned (deduplicated for display). */
  sources: string[];
  findings: Finding[];
}

/** Hostname for a compact label; falls back to the raw string. */
function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

/**
 * Official URLs in the response plus a clear split between guidance backed by
 * a verified rule (finding.rule_id present) and guidance that is not verified.
 * The contract has no per-URL verification flag, so URLs are not labelled
 * verified individually.
 */
function SourcesList({ sources, findings }: SourcesListProps) {
  const { t } = useI18n();
  const unique = Array.from(new Set(sources.filter((s) => s.trim() !== "")));
  const verified = findings.filter((f) => f.rule_id);
  const verifiedRuleIds = Array.from(new Set(verified.map((f) => f.rule_id as string)));
  const unverifiedCount = findings.length - verified.length;

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-xl border-2 border-primary/25 bg-primary/5 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-primary">
            <BadgeCheck className="size-4" aria-hidden="true" />
            {t("Verified guidance")}
          </p>
          <p className="mt-1 text-sm text-foreground/80">
            {verifiedRuleIds.length === 0
              ? t("No finding in this result is backed by a verified rule.")
              : t("Findings with a rule: {n}.", { n: verified.length })}
            {verifiedRuleIds.map((id, i) => (
              <span key={id}>
                <code className="font-mono text-xs">{id}</code>
                {i < verifiedRuleIds.length - 1 ? ", " : ""}
              </span>
            ))}
          </p>
        </div>
        <div className="rounded-xl border-2 border-border bg-muted/50 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-muted-foreground">
            <CircleHelp className="size-4" aria-hidden="true" />
            {t("Not verified")}
          </p>
          <p className="mt-1 text-sm text-foreground/80">
            {unverifiedCount === 0
              ? t("No unverified findings.")
              : t("Findings without a verified rule: {n}. Please confirm at the issuing office.", { n: unverifiedCount })}
          </p>
        </div>
      </div>

      {unique.length === 0 ? (
        <EmptyNote>
          {t("No official sources were linked to this result. Please confirm the requirements with the issuing office.")}</EmptyNote>
      ) : (
        <div>
          <p className="text-sm text-muted-foreground">{t("Official websites linked to this result:")}</p>
          <ul className="mt-2 flex flex-col gap-2">
            {unique.map((url) => (
              <li key={url}>
                <a
                  href={safeSourceUrl(url) ?? undefined}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group flex min-h-11 items-center justify-between gap-3 rounded-xl border-2 border-border bg-card px-4 py-2.5 outline-none transition-colors hover:border-primary/40 hover:bg-primary/5 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                >
                  <span className="min-w-0">
                    <span className="block text-base font-medium text-primary">{hostOf(url)}</span>
                    <span className="block break-all text-xs text-muted-foreground">{url}</span>
                  </span>
                  <ExternalLink className="size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="sr-only">{t("(opens in a new tab)")}</span>
                </a>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

export { SourcesList };
