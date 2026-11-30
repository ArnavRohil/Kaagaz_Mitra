// Step 3 -> 4 extraction queue.
//
// - Reads documents ONE AT A TIME so we can show "Reading 2 of 3".
// - Keeps every successful result if another document fails.
// - Retrying only re-sends the documents that failed.
// - Results are cached per upload (keyed by upload id + chosen type), so
//   going Back from Review and pressing Continue again sends nothing new.
// - Changing a document's type, removing it, or Start over invalidates /
//   cancels only what is affected.
// Only real (non-demo) uploads go through here; demo personas never do.

import { useCallback, useEffect, useRef, useState } from "react";
import { describeApiError, extractOne, isAbortError } from "@/lib/api";
import type { Document } from "@/types/api";
import type { UploadedDocument } from "@/types/wizard";

export type ExtractionStatus = "pending" | "reading" | "done" | "failed";

export interface ExtractionEntry {
  status: ExtractionStatus;
  /** Upload type the result was produced for (re-read when it changes). */
  documentType: UploadedDocument["documentType"];
  document?: Document;
  error?: string;
}

export interface ExtractionProgress {
  /** 1-based position of the document currently being read. */
  current: number;
  total: number;
}

export interface ExtractionRun {
  /** Extracted documents in upload order, or null if any document failed. */
  documents: Document[] | null;
  failedCount: number;
}

function isValid(entry: ExtractionEntry | undefined, upload: UploadedDocument): boolean {
  return entry?.status === "done" && entry.documentType === upload.documentType;
}

export function useExtraction(uploads: UploadedDocument[]) {
  const [entries, setEntries] = useState<Record<string, ExtractionEntry>>({});
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState<ExtractionProgress | null>(null);

  // Mirror of `entries` readable inside the async loop without stale closures.
  const entriesRef = useRef(entries);
  const controllerRef = useRef<AbortController | null>(null);
  // The run in progress, so a double-click joins it instead of starting a
  // second, overlapping run that would race on the same entries.
  const inFlightRef = useRef<Promise<ExtractionRun> | null>(null);

  const commit = useCallback((next: Record<string, ExtractionEntry>) => {
    entriesRef.current = next;
    setEntries(next);
  }, []);

  const patch = useCallback(
    (id: string, entry: ExtractionEntry | null) => {
      const next = { ...entriesRef.current };
      if (entry) next[id] = entry;
      else delete next[id];
      commit(next);
    },
    [commit],
  );

  // Drop cached results for removed uploads or uploads whose type changed.
  useEffect(() => {
    const current = entriesRef.current;
    const next: Record<string, ExtractionEntry> = {};
    let changed = false;
    for (const [id, entry] of Object.entries(current)) {
      const upload = uploads.find((u) => u.id === id);
      if (upload && upload.documentType === entry.documentType) next[id] = entry;
      else changed = true;
    }
    if (changed) commit(next);
  }, [uploads, commit]);

  // Cancel any in-flight request on unmount.
  useEffect(() => () => controllerRef.current?.abort(), []);

  /**
   * Read every upload without a valid result yet (new, changed or previously
   * failed). Already-read documents are never re-sent.
   */
  const runOnce = useCallback(
    async (consent: boolean): Promise<ExtractionRun> => {
      const controller = new AbortController();
      controllerRef.current = controller;

      const snapshot = uploads;
      const todo = snapshot.filter((u) => !isValid(entriesRef.current[u.id], u));
      setRunning(true);

      try {
        for (let i = 0; i < todo.length; i += 1) {
          const upload = todo[i];
          if (controller.signal.aborted) break;
          setProgress({ current: i + 1, total: todo.length });
          patch(upload.id, { status: "reading", documentType: upload.documentType });
          // Ids already used by other uploads' results, so mock ids never collide.
          const takenIds = snapshot
            .filter((u) => u.id !== upload.id && isValid(entriesRef.current[u.id], u))
            .map((u) => entriesRef.current[u.id].document!.id);
          try {
            const document = await extractOne(upload, consent, {
              index: snapshot.indexOf(upload),
              allUploads: snapshot,
              takenIds,
              signal: controller.signal,
            });
            patch(upload.id, { status: "done", documentType: upload.documentType, document });
          } catch (error) {
            if (isAbortError(error)) {
              patch(upload.id, null);
              break;
            }
            patch(upload.id, {
              status: "failed",
              documentType: upload.documentType,
              error: describeApiError(error),
            });
          }
        }
      } finally {
        if (controllerRef.current === controller) {
          controllerRef.current = null;
          setRunning(false);
          setProgress(null);
        }
      }

      const finalEntries = entriesRef.current;
      const okDocs = snapshot
        .map((u) => (isValid(finalEntries[u.id], u) ? finalEntries[u.id].document : undefined))
        .filter((d): d is Document => d !== undefined);
      const failedCount = snapshot.length - okDocs.length;
      return {
        documents: failedCount === 0 && !controller.signal.aborted ? okDocs : null,
        failedCount,
      };
    },
    [uploads, patch],
  );

  /** Start a run, or join the one already in progress (no double requests). */
  const run = useCallback(
    (consent: boolean): Promise<ExtractionRun> => {
      if (inFlightRef.current) return inFlightRef.current;
      const promise = runOnce(consent).finally(() => {
        if (inFlightRef.current === promise) inFlightRef.current = null;
      });
      inFlightRef.current = promise;
      return promise;
    },
    [runOnce],
  );

  /**
   * Cancel in-flight work but KEEP finished results (e.g. a demo persona was
   * loaded mid-read). The cancelled run resolves with `documents: null`.
   */
  const cancel = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    inFlightRef.current = null;
    setRunning(false);
    setProgress(null);
  }, []);

  /** Cancel in-flight work and forget every cached result (Start over). */
  const reset = useCallback(() => {
    cancel();
    commit({});
  }, [cancel, commit]);

  /** True when every current upload already has a result (no request needed). */
  const allDone = uploads.length > 0 && uploads.every((u) => isValid(entries[u.id], u));
  const failedCount = uploads.filter((u) => entries[u.id]?.status === "failed").length;

  return { entries, running, progress, run, cancel, reset, allDone, failedCount };
}
