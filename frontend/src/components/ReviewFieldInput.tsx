import { useI18n } from "@/i18n";
import { Eye } from "lucide-react";
import { getTransliteration, needsChecking, showsTransliteration } from "@/lib/contractGaps";
import { cn } from "@/lib/utils";
import type { ExtractedField } from "@/types/api";

interface ReviewFieldInputProps {
  /** Unique DOM id for the input. */
  id: string;
  label: string;
  /** Current (possibly edited) value. */
  field: ExtractedField;
  /** The field exactly as extracted, before any user edit (never mutated). */
  original: ExtractedField;
  onChange: (value: string) => void;
  onTransliterationChange: (value: string) => void;
}

/**
 * One editable extracted field on the Review step: label, saffron
 * "Please check this" badge when uncertain, an input showing raw_value
 * (original script preserved), an editable "In English letters" line for
 * non-Latin values, where it was read from, and the original reading once
 * the user has changed it.
 */
function ReviewFieldInput({
  id,
  label,
  field,
  original,
  onChange,
  onTransliterationChange,
}: ReviewFieldInputProps) {
  const { t } = useI18n();
  // Highlight is based on what was EXTRACTED, so it stays visible after edits.
  const flag = needsChecking(original);
  const showTranslit = showsTransliteration(field) || showsTransliteration(original);
  const transliteration = getTransliteration(field) ?? "";
  const originalTranslit = getTransliteration(original);
  const rawEdited = field.raw_value !== original.raw_value;
  const translitEdited = transliteration !== (originalTranslit ?? "");
  const badgeId = `${id}-badge`;
  const evidenceId = `${id}-evidence`;
  const originalId = `${id}-original`;
  const describedBy = [
    flag ? badgeId : null,
    original.evidence ? evidenceId : null,
    rawEdited ? originalId : null,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={id} className="text-sm font-medium text-foreground">
          {t(label)}
        </label>
        {flag && (
          <span
            id={badgeId}
            className="inline-flex items-center gap-1 rounded-full bg-accent px-2.5 py-0.5 text-xs font-semibold text-accent-foreground"
          >
            <Eye className="size-3.5" aria-hidden="true" />
            {t("Please check this")}
          </span>
        )}
      </div>
      <input
        id={id}
        type="text"
        value={field.raw_value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={flag ? t("We couldn't read this clearly. Please type it.") : undefined}
        aria-describedby={describedBy || undefined}
        className={cn(
          "h-12 w-full rounded-lg border-2 bg-background px-3 text-base text-foreground",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
          flag ? "border-accent-foreground/40 bg-accent/20" : "border-input",
        )}
      />
      {rawEdited && (
        <p id={originalId} className="text-xs text-muted-foreground">
          {t("We read:")}{" "}
          <span className="font-medium text-foreground/80">
            {original.raw_value || t("(nothing readable)")}
          </span>
        </p>
      )}
      {showTranslit && (
        <div className="flex flex-col gap-1">
          <label htmlFor={`${id}-translit`} className="text-xs text-muted-foreground">
            {t("In English letters")}
          </label>
          <input
            id={`${id}-translit`}
            type="text"
            value={transliteration}
            onChange={(event) => onTransliterationChange(event.target.value)}
            className={cn(
              "h-10 w-full rounded-lg border border-input bg-background px-3 text-sm text-foreground",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
            )}
          />
          {translitEdited && (
            <p className="text-xs text-muted-foreground">
              {t("We read:")} {originalTranslit || t("(none)")}
            </p>
          )}
          {rawEdited && !translitEdited && originalTranslit && (
            <p className="text-xs text-muted-foreground">
              {t("You changed the value above. Please update the English letters too.")}
            </p>
          )}
        </div>
      )}
      {original.evidence && (
        <p id={evidenceId} className="text-xs text-muted-foreground">
          {t("Read from:")} {original.evidence}
        </p>
      )}
    </div>
  );
}

export { ReviewFieldInput };
