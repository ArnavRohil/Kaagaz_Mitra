import { useI18n } from "@/i18n";
/** Placeholder shown while the readiness check runs. */
function ResultsSkeleton() {
  const { t } = useI18n();
  const bar = "rounded-md bg-muted animate-pulse motion-reduce:animate-none";
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <p role="status" className="text-base font-medium text-muted-foreground">
        {t("Checking your documents…")}
      </p>
      <div aria-hidden="true" className="flex flex-col gap-4">
        <div className="rounded-2xl border-2 border-border bg-card p-5">
          <div className="flex items-start gap-4">
            <div className="size-12 shrink-0 rounded-full bg-muted animate-pulse motion-reduce:animate-none" />
            <div className="flex-1 space-y-3">
              <div className={`h-3 w-24 ${bar}`} />
              <div className={`h-5 w-4/5 ${bar}`} />
              <div className={`h-4 w-3/5 ${bar}`} />
            </div>
          </div>
        </div>
        {[0, 1].map((i) => (
          <div key={i} className="rounded-2xl border-2 border-border bg-card p-5">
            <div className="flex items-center justify-between">
              <div className={`h-5 w-28 ${bar}`} />
              <div className={`h-6 w-24 rounded-full ${bar}`} />
            </div>
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div className={`h-14 ${bar}`} />
              <div className={`h-14 ${bar}`} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export { ResultsSkeleton };
