import { useI18n } from "@/i18n";
import { useCallback, useEffect, useRef, useState } from "react";
import { DemoSwitch, PersonaButtons } from "@/components/DemoBar";
import { ProgressBar } from "@/components/ProgressBar";
import { LanguageToggle } from "@/components/LanguageToggle";
import { RejectionDecoder } from "@/components/RejectionDecoder";
import { Collapsible } from "@/components/Collapsible";
import { SampleDataBanner } from "@/components/SampleDataBanner";
import { StepService } from "@/pages/StepService";
import { StepSituation } from "@/pages/StepSituation";
import { StepDocuments } from "@/pages/StepDocuments";
import { StepReview } from "@/pages/StepReview";
import { Results } from "@/pages/Results";
import { isMockMode } from "@/lib/api";
import { useExtraction } from "@/lib/useExtraction";
import { getPersona, type PersonaId } from "@/mock";
import type { CheckResponse, Document, DocumentType } from "@/types/api";
import {
  TOTAL_STEPS,
  initialAnswers,
  type LifeEvent,
  type UploadedDocument,
  type WizardAnswers,
} from "@/types/wizard";

const MAX_DOCUMENTS = 5;

/** Generate a stable-enough unique id for an uploaded document. */
let docCounter = 0;
function makeDocId(): string {
  docCounter += 1;
  return `doc_${Date.now()}_${docCounter}`;
}

/** Where the documents/results on screen came from. Never mixed. */
type DataSource = "sample" | "live";

interface ReviewData {
  source: DataSource;
  /** Upload id per document (persona docs use their own id). */
  keys: string[];
  /** Documents exactly as extracted. Never edited. */
  originals: Document[];
  /** The user's edited copy, sent to check(). Same order as originals. */
  edited: Document[];
}

interface CheckData {
  source: DataSource;
  result: CheckResponse;
  /** The edited documents the result was computed for. */
  documents: Document[];
}

const EMPTY_REVIEW: ReviewData = { source: "live", keys: [], originals: [], edited: [] };

/**
 * App hosts the five-step wizard and owns the shared state: the answers object
 * (service_id, life_events, uploads, consent), the extracted documents shown
 * on Review, the check() result shown on Results, and the demo persona.
 *
 * Sample data (frontend mock mode or a demo persona) and live backend data are
 * tagged with their source and never shown together.
 */
function App() {
  const { t } = useI18n();
  const [step, setStep] = useState(1);
  const [answers, setAnswers] = useState<WizardAnswers>(initialAnswers);
  /** Latest answers, for event handlers that must not run inside an updater. */
  const answersRef = useRef(answers);
  answersRef.current = answers;
  const [review, setReview] = useState<ReviewData>(EMPTY_REVIEW);
  const [checkData, setCheckData] = useState<CheckData | null>(null);
  const [demoOn, setDemoOn] = useState(false);
  /** Persona whose mock data is in use; null for the normal upload flow. */
  const [personaId, setPersonaId] = useState<PersonaId | null>(null);
  /** Bumped on new data so StepReview remounts with a fresh editable copy. */
  const [reviewKey, setReviewKey] = useState(0);
  /** The user's own service/life events, restored when a persona is closed. */
  const answersBeforeDemoRef = useRef<Pick<WizardAnswers, "service_id" | "life_events"> | null>(
    null,
  );

  const extraction = useExtraction(answers.documents);
  /** Bumped by anything that makes a pending extraction result obsolete. */
  const runIdRef = useRef(0);
  const isSampleData = isMockMode() || personaId !== null;
  const currentSource: DataSource = isSampleData ? "sample" : "live";

  // Track created object URLs so we can revoke them on remove / unmount.
  const previewUrlsRef = useRef<Set<string>>(new Set());
  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((url) => URL.revokeObjectURL(url));
      urls.clear();
    };
  }, []);

  const selectService = useCallback((serviceId: string) => {
    setAnswers((prev) => ({ ...prev, service_id: serviceId }));
  }, []);

  const answerLifeEvent = useCallback((event: LifeEvent, value: boolean) => {
    setAnswers((prev) => {
      const has = prev.life_events.includes(event);
      if (value && !has) {
        return { ...prev, life_events: [...prev.life_events, event] };
      }
      if (!value && has) {
        return {
          ...prev,
          life_events: prev.life_events.filter((e) => e !== event),
        };
      }
      return prev;
    });
  }, []);

  const addFiles = useCallback((files: File[]) => {
    // Create object URLs outside the updater: StrictMode calls updaters twice,
    // which used to leak one URL per file and create two different ids.
    const room = MAX_DOCUMENTS - answersRef.current.documents.length;
    if (room <= 0) return;
    const added: UploadedDocument[] = files
      // Drag-and-drop bypasses accept="image/*"; skip obvious non-images but
      // allow an empty type (some phones send HEIC photos without one).
      .filter((file) => !file.type || file.type.startsWith("image/"))
      .slice(0, room)
      .map((file) => {
        const previewUrl = URL.createObjectURL(file);
        previewUrlsRef.current.add(previewUrl);
        return { id: makeDocId(), file, previewUrl, documentType: "" };
      });
    if (added.length === 0) return;
    setAnswers((prev) => ({ ...prev, documents: [...prev.documents, ...added] }));
  }, []);

  const removeDocument = useCallback((id: string) => {
    // Side effects stay OUT of the state updater (StrictMode runs updaters twice).
    const target = answersRef.current.documents.find((doc) => doc.id === id);
    if (target) {
      URL.revokeObjectURL(target.previewUrl);
      previewUrlsRef.current.delete(target.previewUrl);
    }
    setAnswers((prev) => ({
      ...prev,
      documents: prev.documents.filter((doc) => doc.id !== id),
    }));
  }, []);

  const setDocumentType = useCallback((id: string, type: DocumentType) => {
    setAnswers((prev) => ({
      ...prev,
      documents: prev.documents.map((doc) =>
        doc.id === id ? { ...doc, documentType: type } : doc,
      ),
    }));
  }, []);

  const setConsent = useCallback((consent: boolean) => {
    setAnswers((prev) => ({ ...prev, consent }));
  }, []);

  const goNext = () => setStep((s) => Math.min(TOTAL_STEPS, s + 1));
  const goBack = () => setStep((s) => Math.max(1, s - 1));

  /**
   * Step 3 -> 4: read the uploaded documents (only the ones not read yet),
   * then show them for review. Edits already made to a document are kept as
   * long as that document's extraction result is unchanged.
   */
  const extractAndReview = async () => {
    if (!answers.consent || extraction.running || personaId !== null) return;
    const uploads = answers.documents;
    const runId = ++runIdRef.current;
    const run = await extraction.run(answers.consent);
    // A persona, Start over or another run happened meanwhile: drop this one.
    if (runId !== runIdRef.current) return;
    if (!run.documents) return; // failures are shown per card on Step 3

    const docs = run.documents;
    const keys = uploads.map((u) => u.id);
    const source: DataSource = isMockMode() ? "sample" : "live";
    const prev = review.source === source ? review : EMPTY_REVIEW;
    const edited = docs.map((doc, i) => {
      const j = prev.keys.indexOf(keys[i]);
      // Same cached extraction object -> keep the user's edits for it.
      return j >= 0 && prev.originals[j] === doc ? prev.edited[j] : doc;
    });
    const unchanged =
      prev.keys.length === keys.length &&
      keys.every((k, i) => prev.keys[i] === k && prev.originals[i] === docs[i]);

    if (!unchanged) {
      setReview({ source, keys, originals: docs, edited });
      setCheckData(null); // results were for a different set of documents
      setReviewKey((k) => k + 1);
    }
    setStep(4);
  };

  /** Demo: jump straight to Review with a persona's local sample data. */
  const loadPersona = (id: PersonaId) => {
    // Stop any real read in progress so its result can't replace the persona.
    runIdRef.current += 1;
    extraction.cancel();
    const persona = getPersona(id);
    if (personaId === null) {
      answersBeforeDemoRef.current = {
        service_id: answers.service_id,
        life_events: answers.life_events,
      };
    }
    // Consent is NOT ticked for the user: personas never send anything.
    setAnswers((prev) => ({
      ...prev,
      service_id: persona.service_id,
      life_events: [...persona.life_events],
    }));
    setPersonaId(id);
    const docs = JSON.parse(JSON.stringify(persona.documents)) as Document[];
    setReview({
      source: "sample",
      keys: docs.map((d) => d.id),
      originals: docs,
      edited: JSON.parse(JSON.stringify(docs)) as Document[],
    });
    setCheckData(null);
    setReviewKey((k) => k + 1);
    setStep(4);
  };

  /** Leave a demo persona: drop ALL its data and restore the user's answers. */
  const exitPersona = () => {
    const saved = answersBeforeDemoRef.current;
    answersBeforeDemoRef.current = null;
    setAnswers((prev) => ({
      ...prev,
      service_id: saved?.service_id ?? null,
      life_events: saved?.life_events ?? [],
    }));
    setPersonaId(null);
    setReview(EMPTY_REVIEW);
    setCheckData(null);
    setReviewKey((k) => k + 1);
    setStep(1);
  };

  const toggleDemo = (on: boolean) => {
    setDemoOn(on);
    if (!on && personaId !== null) exitPersona();
  };

  const handleChecked = (result: CheckResponse, edited: Document[]) => {
    setReview((prev) => ({ ...prev, edited })); // keep edits for Back to review
    setCheckData({ source: review.source, result, documents: edited });
    setStep(5);
  };

  const keepDraft = (edited: Document[]) => {
    setReview((prev) => ({ ...prev, edited }));
  };

  const startOver = () => {
    runIdRef.current += 1;
    extraction.reset();
    previewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    previewUrlsRef.current.clear();
    answersBeforeDemoRef.current = null;
    setAnswers(initialAnswers);
    setReview(EMPTY_REVIEW);
    setCheckData(null);
    setPersonaId(null);
    setReviewKey((k) => k + 1);
    setStep(1);
  };

  // Only show data that came from the current mode (never mix sources).
  const reviewVisible = review.source === currentSource;
  const resultVisible = checkData !== null && checkData.source === currentSource;

  return (
    <main className="min-h-svh bg-background text-foreground">
      <div className="mx-auto flex min-h-svh max-w-2xl flex-col gap-8 px-4 py-8 sm:px-6">
        <header className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <span className="text-2xl font-bold tracking-tight text-primary">
              KaagazMitra
            </span>
            <DemoSwitch on={demoOn} onToggle={toggleDemo} />
            <LanguageToggle />
          </div>
          {demoOn && <PersonaButtons activePersona={personaId} onLoad={loadPersona} />}
          {isSampleData && <SampleDataBanner />}
          <ProgressBar current={step} total={TOTAL_STEPS} />
        </header>

        <div className="flex-1">
          {step === 1 && (
            <StepService
              selected={answers.service_id}
              sampleMode={isSampleData}
              onSelect={selectService}
              onBack={goBack}
              onContinue={goNext}
            />
          )}

          {step === 2 && (
            <StepSituation
              lifeEvents={answers.life_events}
              onAnswer={answerLifeEvent}
              onBack={goBack}
              onContinue={goNext}
            />
          )}

          {step === 1 && <Collapsible label={t("Got a rejection message?")} className="mt-8"><RejectionDecoder /></Collapsible>}

          {step === 3 && (
            <StepDocuments
              documents={answers.documents}
              consent={answers.consent}
              extraction={extraction.entries}
              reading={extraction.running}
              progress={extraction.progress}
              failedCount={extraction.failedCount}
              allRead={extraction.allDone}
              onAddFiles={addFiles}
              onRemove={removeDocument}
              onTypeChange={setDocumentType}
              onConsentChange={setConsent}
              onBack={goBack}
              onContinue={() => void extractAndReview()}
            />
          )}

          {step === 4 && reviewVisible && (
            <StepReview
              key={reviewKey}
              documents={review.edited}
              originals={review.originals}
              serviceId={answers.service_id ?? ""}
              lifeEvents={answers.life_events}
              personaId={personaId}
              isSampleData={review.source === "sample"}
              // A persona is a sandbox: Back leaves it instead of mixing it
              // into the user's own uploads.
              onBack={personaId !== null ? exitPersona : goBack}
              onDraftChange={keepDraft}
              onChecked={handleChecked}
            />
          )}

          {step === 5 && resultVisible && checkData && (
            <Results
              result={checkData.result}
              documents={checkData.documents}
              isSampleData={checkData.source === "sample"}
              onBack={() => setStep(4)}
              onStartOver={startOver}
            />
          )}

          {((step === 4 && !reviewVisible) || (step === 5 && !resultVisible)) && (
            <p className="rounded-lg border border-border bg-card px-4 py-3 text-base text-muted-foreground">
              {t("Nothing to show here yet.")}{" "}
              <button
                type="button"
                className="font-semibold text-primary underline-offset-4 hover:underline"
                onClick={() => setStep(isSampleData ? 1 : 3)}
              >
                {t("Go back")}
              </button>
            </p>
          )}
        </div>
        <footer className="text-sm text-muted-foreground">{t("This is guidance, not a guarantee. The office makes the final decision.")}</footer>
      </div>
    </main>
  );
}

export default App;
