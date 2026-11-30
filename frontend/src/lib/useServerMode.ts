import { useEffect, useState } from "react";
import { getHealth } from "@/lib/api";

export type ServerMode = "loading" | "mock" | "live" | "unreachable";
// B4 is 501 outside USE_MOCK in both checked-in backend branches. Do not
// enable live UI until B4 and its documented response contracts are integrated.
export const B4_LIVE_AVAILABLE = false;
export const B4_DEPENDENCY = "Live B4 support is not implemented in the checked-in backend. No live result will be substituted with a demo.";
let pending: ReturnType<typeof getHealth> | null = null;
export function useServerMode() {
  const [mode, setMode] = useState<ServerMode>("loading");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    setMode("loading");
    pending ??= getHealth().finally(() => { pending = null; });
    pending.then((health) => {
      if (active) setMode(typeof health.use_mock !== "boolean" ? "unreachable" : health.use_mock ? "mock" : "live");
    }).catch(() => { if (active) setMode("unreachable"); });
    return () => { active = false; };
  }, [attempt]);
  return { mode, available: mode === "mock" || (mode === "live" && B4_LIVE_AVAILABLE), retry: () => setAttempt((n) => n + 1) };
}