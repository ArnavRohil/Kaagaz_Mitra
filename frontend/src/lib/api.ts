// Single entry point for every backend API call.
// The Vite dev server proxies /api to http://localhost:8000 (see vite.config.ts).

import type {
  CheckRequest,
  CheckResponse,
  CorrectionRule,
  DecodeRejectionRequest,
  DecodeRejectionResponse,
  Document,
  DocumentType,
  HealthResponse,
  Mismatch,
  ReportRequest,
  ReportResponse,
  ServiceRule,
  TranslateRequest,
  TranslateResponse,
} from "@/types/api";
import type { UploadedDocument } from "@/types/wizard";
import { DEFAULT_PERSONA_ID, getPersona, type PersonaId } from "@/mock";
import { ContractError, assertCheckResponse, assertDocument } from "@/lib/validate";

export { ContractError } from "@/lib/validate";

const BASE = "/api";

/**
 * Frontend mock mode (VITE_USE_MOCK=1): extract() and check() return data from
 * src/mock instead of calling the backend, so the flow works offline.
 */
export function isMockMode(): boolean {
  const flag = (import.meta.env.VITE_USE_MOCK ?? "").toLowerCase();
  return flag === "1" || flag === "true";
}

const MOCK_DELAY_MS = 600;

function mockDelay<T>(value: T, signal?: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => resolve(value), MOCK_DELAY_MS);
    signal?.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

/**
 * Error raised for any failed API call. `status` is the HTTP status (0 when
 * the server could not be reached at all) and `detail` is FastAPI's
 * `{"detail": ...}` message when one was returned.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly detail: string | null;

  constructor(status: number, message: string, detail: string | null = null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.detail = detail;
  }
}

/** True when the error comes from an AbortController (request cancelled). */
export function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/** Read FastAPI's `detail` (string or validation-error list) from a body. */
function readDetail(body: unknown): string | null {
  if (!body || typeof body !== "object" || !("detail" in body)) return null;
  const detail = (body as { detail: unknown }).detail;
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail)) {
    return detail
      .map((item) => {
        if (item && typeof item === "object") {
          const loc = Array.isArray((item as { loc?: unknown }).loc)
            ? (item as { loc: unknown[] }).loc.join(".")
            : "";
          const msg = String((item as { msg?: unknown }).msg ?? "");
          return loc ? `${loc}: ${msg}` : msg;
        }
        return String(item);
      })
      .join("; ");
  }
  return null;
}

/** fetch() wrapper: network failures become ApiError(status 0). */
async function request(path: string, init?: RequestInit): Promise<Response> {
  try {
    return await fetch(`${BASE}${path}`, init);
  } catch (error) {
    if (isAbortError(error)) throw error;
    throw new ApiError(0, `Network error calling ${BASE}${path}`);
  }
}

async function handle<T>(response: Response): Promise<T> {
  if (!response.ok) {
    let detail: string | null = null;
    try {
      detail = readDetail(await response.json());
    } catch {
      // Non-JSON body (e.g. the Vite proxy's 502/504 when FastAPI is down).
    }
    throw new ApiError(
      response.status,
      `API error ${response.status}: ${detail ?? response.statusText}`,
      detail,
    );
  }
  return (await response.json()) as T;
}

/**
 * Plain-language message for an extract/check failure. Never alarming and
 * never blames the user.
 */
export function describeApiError(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 0 || error.status === 502 || error.status === 503 || error.status === 504) {
      return "We can't reach the server right now. Please check that it is running and try again.";
    }
    if (error.status === 501) {
      return "This step is not available on the server yet.";
    }
    if (error.status === 422) {
      return "The server could not accept this request.";
    }
  }
  if (error instanceof ContractError) {
    return "The server sent a reply we didn't expect.";
  }
  return "Something went wrong. Please try again in a moment.";
}

/** GET /api/health — liveness probe. */
export async function getHealth(): Promise<HealthResponse> {
  const res = await request(`/health`, { signal: AbortSignal.timeout(8000) });
  return handle<HealthResponse>(res);
}

/** GET /api/services — list verified service rules. */
export async function listServices(): Promise<ServiceRule[]> {
  const res = await request(`/services`);
  return handle<ServiceRule[]>(res);
}

/** GET /api/services/:ruleId — fetch a single service rule. */
export async function getService(ruleId: string): Promise<ServiceRule> {
  const res = await request(`/services/${ruleId}`);
  return handle<ServiceRule>(res);
}

/** GET /api/correction-rules — list verified correction rules. */
export async function listCorrectionRules(): Promise<CorrectionRule[]> {
  const res = await request(`/correction-rules`);
  return handle<CorrectionRule[]>(res);
}

/** GET /api/correction-rules/:ruleId — fetch a single correction rule. */
export async function getCorrectionRule(ruleId: string): Promise<CorrectionRule> {
  const res = await request(`/correction-rules/${ruleId}`);
  return handle<CorrectionRule>(res);
}

/** GET /api/documents — list the currently loaded documents. */
export async function listDocuments(): Promise<Document[]> {
  const res = await request(`/documents`);
  return handle<Document[]>(res);
}

/** GET /api/mismatches — list detected mismatches. */
export async function listMismatches(): Promise<Mismatch[]> {
  const res = await request(`/mismatches`);
  return handle<Mismatch[]>(res);
}

/**
 * POST /api/extract — extract fields from a document image (requires consent).
 * The response is validated against the Document type (never reshaped).
 */
export async function extractDocument(
  file: File,
  consent: boolean,
  documentType?: DocumentType,
  signal?: AbortSignal,
): Promise<Document> {
  if (!consent) throw new ApiError(400, "Consent is required before cloud extraction.");
  const form = new FormData();
  form.append("file", file);
  form.append("consent", String(consent));
  if (documentType) {
    form.append("document_type", documentType);
  }
  const res = await request("/extract", { method: "POST", body: form, signal });
  const body = await handle<unknown>(res);
  assertDocument(body, "POST /api/extract -> Document");
  return body;
}

/**
 * POST /api/check — run the document-consistency and readiness check.
 * The response is validated against the CheckResponse type (never reshaped).
 */
export async function runCheck(
  body: CheckRequest,
  signal?: AbortSignal,
): Promise<CheckResponse> {
  const res = await request("/check", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const result = await handle<unknown>(res);
  assertCheckResponse(result, "POST /api/check -> CheckResponse");
  return result;
}

export interface MockOptions {
  /** Demo persona whose mock data to use. Forces mock data when set. */
  personaId?: PersonaId | null;
}

/** True when extract()/check() must use local sample data (no backend). */
export function usesSampleData(options: MockOptions = {}): boolean {
  return Boolean(options.personaId) || isMockMode();
}

/**
 * Mock extraction for ONE upload at position `index`: picks the persona
 * document of the same type (in upload order), else the document at that
 * position, else a copy. Keeps the user's chosen type and file name. Images
 * are never read and nothing is sent anywhere.
 */
function mockExtractOne(
  upload: UploadedDocument,
  index: number,
  allUploads: UploadedDocument[],
  takenIds: string[],
  personaId: PersonaId,
): Document {
  const pool = clone(getPersona(personaId).documents);
  const type = upload.documentType || "other";
  // Nth upload of this type gets the Nth persona document of this type.
  const sameTypeBefore = allUploads
    .slice(0, index)
    .filter((u) => (u.documentType || "other") === type).length;
  const sameType = pool.filter((d) => d.document_type === type);
  const pick = sameType[sameTypeBefore] ?? pool[index % pool.length];
  // Keep the persona id (the persona's CheckResponse refers to it) unless
  // another upload's result already uses it; then make it unique.
  let id = pick.id;
  for (let n = 2; takenIds.includes(id); n += 1) id = `${pick.id}_${n}`;
  return { ...pick, id, document_type: type, filename: upload.file.name };
}

/**
 * Step 3 -> 4: read ONE uploaded document. In mock mode returns persona data
 * without any network request; otherwise calls POST /api/extract.
 */
export async function extractOne(
  upload: UploadedDocument,
  consent: boolean,
  context: {
    index: number;
    allUploads: UploadedDocument[];
    /** Document ids already used by other uploads (mock ids stay unique). */
    takenIds?: string[];
    signal?: AbortSignal;
  },
): Promise<Document> {
  if (!consent) {
    throw new Error("Consent is required before reading your documents.");
  }
  if (isMockMode()) {
    return mockDelay(
      mockExtractOne(
        upload,
        context.index,
        context.allUploads,
        context.takenIds ?? [],
        DEFAULT_PERSONA_ID,
      ),
      context.signal,
    );
  }
  return extractDocument(upload.file, consent, upload.documentType || undefined, context.signal);
}

/**
 * Step 4 -> 5: compare the (user-edited) documents and get readiness guidance.
 * In mock mode or for a demo persona returns that persona's prepared response
 * without any network request; otherwise POSTs the edited documents.
 */
export async function check(
  body: CheckRequest,
  options: MockOptions = {},
): Promise<CheckResponse> {
  if (usesSampleData(options)) {
    const persona = getPersona(options.personaId ?? DEFAULT_PERSONA_ID);
    return mockDelay(clone(persona.check));
  }
  return runCheck(body);
}

/** POST /api/decode-rejection — explain a rejection reason in plain language. */
export async function decodeRejection(
  body: DecodeRejectionRequest,
  signal?: AbortSignal,
): Promise<DecodeRejectionResponse> {
  const res = await request(`/decode-rejection`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const value = await handle<DecodeRejectionResponse>(res);
  if (!value || typeof value.plain_language !== "string" || typeof value.category !== "string" ||
      !isStringArray(value.possible_reasons) || !isStringArray(value.suggested_next_steps)) {
    throw new ContractError("decode-rejection", "DecodeRejectionResponse", null);
  }
  return value;
}

/** POST /api/translate — translate guidance text into a target language. */
export async function translate(
  body: TranslateRequest,
  signal?: AbortSignal,
): Promise<TranslateResponse> {
  const res = await request(`/translate`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  const value = await handle<TranslateResponse>(res);
  if (!value || typeof value.translated_text !== "string" || !value.translated_text.trim() ||
      value.source_text !== body.text || value.target_language !== body.target_language) {
    throw new ContractError("translate", "TranslateResponse for requested text/language", null);
  }
  return value;
}

/** POST /api/report — generate a shareable readiness report. */
export async function generateReport(
  body: ReportRequest,
  signal?: AbortSignal,
): Promise<ReportResponse> {
  const res = await request(`/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  // The documented response is JSON, NOT HTML. An unexpected HTML response
  // fails closed; never render it, even in a new same-origin tab.
  const value = await handle<ReportResponse>(res);
  if (!value || value.service_id !== body.service_id || typeof value.summary !== "string" ||
      !isStringArray(value.key_findings) || !isStringArray(value.next_steps)) {
    throw new ContractError("report", "ReportResponse JSON", null);
  }
  return value;
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === "string");
}
