import { useI18n } from "@/i18n";
import type { ReactNode } from "react";

interface ResultsSectionProps {
  id: string;
  title: string;
  children: ReactNode;
}

/** A titled section on the Results page. */
function ResultsSection({ id, title, children }: ResultsSectionProps) {
  const { t } = useI18n();
  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h3 id={id} className="text-xl font-semibold text-foreground">
        {t(title)}
      </h3>
      {children}
    </section>
  );
}

/** Gentle grey text for an empty section. */
function EmptyNote({ children }: { children: ReactNode }) {
  const { t } = useI18n();
  return <p className="text-base text-muted-foreground">{typeof children === "string" ? t(children) : children}</p>;
}

export { ResultsSection, EmptyNote };
