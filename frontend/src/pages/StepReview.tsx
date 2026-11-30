import { useI18n } from "@/i18n";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, FileText, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ResultsSkeleton } from "@/components/ResultsSkeleton";
import { ReviewFieldInput } from "@/components/ReviewFieldInput";
import { SampleDataBanner } from "@/components/SampleDataBanner";
import { check, describeApiError } from "@/lib/api";
import {
  applyFieldEdit,
  applyTransliterationEdit,
  getOtherFields,
  getReviewFields,
  needsChecking,
  type ReviewFieldEntry,
} from "@/lib/contractGaps";
import { documentTypeLabel } from "@/lib/labels";
import type { PersonaId } from "@/mock";
import type { CheckResponse, Document, ExtractedField } from "@/types/api";

/**
 * Step 4 — "Check what we read".
 *
 * One card per extracted document. Every extracted field is editable: the
 * main review fields (name, date of birth, father's / spouse's name, address,
 * gender) first, then any other details. Each input shows the original
 * reading once edited, its transliteration and where it was read from.
 *
 * Edits only change values (raw_value / normalized_value / transliteration);
 * document id, document_type, filename, evidence and confidence are kept
 * exactly as extracted. The EDITED documents are sent to check().
 * TEMP heuristics live in src/lib/contractGaps.ts.
 */

interface StepReviewProps {
  /** Current documents (already-edited copy when returning from Results). */
  documents: Document[];
  /** Documents exactly as extracted; never mutated. Same order as documents. */
  originals: Document[];
  serviceId: string;
  lifeEvents: string[];
  /** Demo persona whose mock check() response to use, if any. */
  personaId: PersonaId | null;
  isSampleData: boolean;
  onBack: () => void;
  /** Keep edits when the user goes Back so nothing is lost. */
  onDraftChange: (editedDocuments: Document[]) => void;
  onChecked: (result: CheckResponse, editedDocuments: Document[]) => void;
}

function StepReview({
  documents,
  originals,
  serviceId,
  lifeEvents,
  personaId,
  isSampleData,
  onBack,
  onDraftChange,
  onChecked,
}: StepReviewProps) {
  const { t } = useI18n();
  // Local editable copy; App remounts this step (via key) when data changes.
  const [edited, setEdited] = useState<Document[]>(documents);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Documents are addressed by POSITION, not id: backend mock mode returns
  // the same id for every upload, and ids must be sent back unchanged.
  const updateField = (
    docIndex: number,
    fieldIndex: number,
    edit: (field: ExtractedField) => ExtractedField,
  ) => {
    setEdited((prev) =>
      prev.map((doc, d) =>
        d !== docIndex
          ? doc
          : {
              ...doc,
              fields: doc.fields.map((field, i) => (i === fieldIndex ? edit(field) : field)),
            },
      ),
    );
  };

  const handleBack = () => {
    onDraftChange(edited);
    onBack();
  };

  // Ignore a check() that finishes after this screen was left (e.g. a demo
  // persona was loaded meanwhile), and block double submits.
  const mountedRef = useRef(true);
  const submittingRef = useRef(false);
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleSubmit = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    setSubmitting(true);
    setError(null);
    try {
      const result = await check(
        { service_id: serviceId, life_events: lifeEvents, documents: edited },
        { personaId },
      );
      if (mountedRef.current) onChecked(result, edited);
    } catch (err) {
      if (mountedRef.current) {
        setError(describeApiError(err));
      }
    } finally {
      submittingRef.current = false;
      if (mountedRef.current) setSubmitting(false);
    }
  };

  const flaggedCount = originals.reduce(
    (sum, doc) => sum + doc.fields.filter((f) => needsChecking(f)).length,
    0,
  );

  const renderField = (docIndex: number, entry: ReviewFieldEntry) => {
    const original = originals[docIndex]?.fields[entry.index] ?? entry.field;
    return (
      <ReviewFieldInput
        key={`${entry.key}-${entry.index}`}
        id={`review-${docIndex}-${entry.index}`}
        label={entry.label}
        field={entry.field}
        original={original}
        onChange={(value) =>
          updateField(docIndex, entry.index, (f) => applyFieldEdit(f, value))
        }
        onTransliterationChange={(value) =>
          updateField(docIndex, entry.index, (f) => applyTransliterationEdit(f, value))
        }
      />
    );
  };

  return (
    <section aria-labelledby="step-review-heading" className="flex flex-col gap-6">
      <header className="space-y-1">
        <h2
          id="step-review-heading"
          className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl"
        >
          {t("Check what we read")}
        </h2>
        <p className="text-base text-muted-foreground">
          {t("Look at each detail. If something is wrong, tap it and type it exactly as printed on your document.")}</p>
        {flaggedCount > 0 && (
          <p role="status" className="text-sm font-medium text-accent-foreground">
            {t("{n} details are marked “Please check this”.", { n: flaggedCount })}
          </p>
        )}
      </header>

      {isSampleData && <SampleDataBanner />}

      {edited.length === 0 && (
        <p className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground">
          {t("There are no documents to review. Go back and add a photo.")}
        </p>
      )}

      <ul className="flex flex-col gap-4">
        {edited.map((doc, docIndex) => {
          const fields = getReviewFields(doc);
          const otherFields = getOtherFields(doc);
          return (
            <li
              key={`${docIndex}-${doc.id}`}
              className="flex flex-col gap-4 rounded-xl border-2 border-border bg-card p-5"
            >
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-primary">
                  <FileText className="size-5" aria-hidden="true" />
                </span>
                <div className="min-w-0">
                  <h3 className="text-lg font-semibold text-foreground">
                    {t(documentTypeLabel(doc.document_type))}
                  </h3>
                  <p className="truncate text-sm text-muted-foreground">{doc.filename}</p>
                </div>
              </div>

              {fields.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  {t("We didn't find a name, date or address on this document.")}
                </p>
              ) : (
                fields.map((entry) => renderField(docIndex, entry))
              )}

              {otherFields.length > 0 && (
                <div className="flex flex-col gap-4 border-t border-border pt-4">
                  <p className="text-sm font-semibold text-foreground">{t("Other details")}</p>
                  {otherFields.map((entry) => renderField(docIndex, entry))}
                </div>
              )}
            </li>
          );
        })}
      </ul>

      {submitting && <ResultsSkeleton />}

      {error && (
        <p
          role="status"
          className="rounded-lg border border-border bg-card px-4 py-3 text-sm text-muted-foreground"
        >
          {t(error)}
        </p>
      )}

      <div className="mt-2 flex flex-col-reverse gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Button type="button" variant="outline" size="lg" onClick={handleBack} disabled={submitting}>
          <ArrowLeft className="size-4" aria-hidden="true" />
          {t("Back")}
        </Button>
        <Button
          type="button"
          size="lg"
          onClick={handleSubmit}
          disabled={submitting || edited.length === 0}
        >
          {submitting && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
          {submitting ? t("Checking…") : t("Looks right - check my documents")}
        </Button>
      </div>
    </section>
  );
}

export { StepReview };
