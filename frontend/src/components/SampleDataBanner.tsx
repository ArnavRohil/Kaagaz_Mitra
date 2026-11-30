import { useI18n } from "@/i18n";
import { FlaskConical } from "lucide-react";

/**
 * Clear "Sample data" notice shown on every step while frontend mock mode or a
 * demo persona is active, so sample results are never mistaken for real ones.
 */
function SampleDataBanner() {
  const { t } = useI18n();
  return (
    <p
      role="note"
      className="flex items-center gap-2 rounded-lg border border-dashed border-accent-foreground/40 bg-accent/30 px-4 py-2 text-sm font-medium text-accent-foreground"
    >
      <FlaskConical className="size-4 shrink-0" aria-hidden="true" />
      {t("Sample data: fictional people, not your documents. No photos are sent. Optional explanation tools contact the server only with your consent.")}
    </p>
  );
}

export { SampleDataBanner };
