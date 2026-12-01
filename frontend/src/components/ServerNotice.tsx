import { Button } from "@/components/ui/button";
import { useI18n } from "@/i18n";
import type { useServerMode } from "@/lib/useServerMode";

export function ServerNotice({ server }: { server: ReturnType<typeof useServerMode> }) {
  const { t } = useI18n();
  if (server.mode !== "loading" && server.mode !== "unreachable") return null;
  return <div className="space-y-2 text-sm text-muted-foreground" role="status">
    {server.mode === "loading" && <p>{t("Checking server…")}</p>}
    {server.mode === "unreachable" && <>
      <p>{t("We can't reach the server right now. Please check that it is running and try again.")}</p>
      <Button type="button" variant="outline" onClick={server.retry}>{t("Retry")}</Button>
    </>}
  </div>;
}