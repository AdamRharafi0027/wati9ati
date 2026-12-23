export const IDARATI_PROCEDURES_URL =
  "https://procedures.idarati.ma/esapi/informational/v2/procedures";

const MAX_CONCURRENT_IDARATI_REQUESTS = 2;
const MIN_IDARATI_REQUEST_INTERVAL_MS = 500;
const MAX_IDARATI_429_RETRIES = 5;
const IDARATI_RETRY_BASE_MS = 1000;
const IDARATI_RETRY_MAX_MS = 30000;

let activeIdaratiRequests = 0;
let nextIdaratiRequestAt = 0;
let pauseIdaratiRequestsUntil = 0;
let idaratiRequestStartQueue: Promise<void> = Promise.resolve();
const idaratiRequestWaiters: Array<() => void> = [];

export interface IdaratiProcedureSummary {
  id: string;
  title: string;
  thematicId: string;
  administrationId: string;
  administrationTitle: string;
}

export type IdaratiJsonValue =
  | string
  | number
  | boolean
  | null
  | IdaratiJsonValue[]
  | { [key: string]: IdaratiJsonValue };

export interface IdaratiProcedureDocumentSection {
  sort?: number | null;
  title?: string | null;
  [key: string]: unknown;
}

export interface IdaratiProcedureDocument {
  id?: string | null;
  title?: string | null;
  procedureId?: string | null;
  subThematicId?: string | null;
  correlationId?: string | null;
  linkedProcedures?: IdaratiJsonValue[] | null;
  section?: IdaratiProcedureDocumentSection | null;
  sort?: number | null;
  [key: string]: unknown;
}

export interface IdaratiAdministration {
  title?: string | null;
  [key: string]: IdaratiJsonValue | undefined;
}

export interface IdaratiProcedureDetails {
  id: string;
  title?: string | null;
  description?: string | null;
  price?: string | null;
  receivingAdministrations?: IdaratiAdministration[] | null;
  deliveringAdministrations?: IdaratiAdministration[] | null;
  downloadableCosts?: IdaratiJsonValue[] | null;
  webSiteUrl?: string | null;
  validityDurationInDays?: number | null;
  hasComplementStep?: boolean | null;
  administrationInCharge?: IdaratiAdministration | null;
  [key: string]: IdaratiJsonValue | undefined;
}

export interface IdaratiProcedureDuration {
  durationId?: number | null;
  description?: string | null;
  durationInDays?: number | null;
  [key: string]: IdaratiJsonValue | undefined;
}

export class ProcedureApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly endpoint?: string,
  ) {
    super(message);
    this.name = "ProcedureApiError";
  }
}

export function isValidProcedureId(id: string) {
  return /^[\da-f]{8}-([\da-f]{4}-){3}[\da-f]{12}$/i.test(id);
}

function sleep(milliseconds: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, milliseconds));
}

function acquireIdaratiRequestSlot() {
  return new Promise<() => void>((resolve) => {
    const enter = () => {
      activeIdaratiRequests += 1;
      let released = false;
      resolve(() => {
        if (released) return;
        released = true;
        activeIdaratiRequests -= 1;
        idaratiRequestWaiters.shift()?.();
      });
    };

    if (activeIdaratiRequests < MAX_CONCURRENT_IDARATI_REQUESTS) {
      enter();
    } else {
      idaratiRequestWaiters.push(enter);
    }
  });
}

async function waitForIdaratiRequestStart() {
  let releaseGate = () => {};
  const previous = idaratiRequestStartQueue;
  idaratiRequestStartQueue = new Promise<void>((resolve) => {
    releaseGate = resolve;
  });
  await previous;

  try {
    while (true) {
      const waitUntil = Math.max(nextIdaratiRequestAt, pauseIdaratiRequestsUntil);
      const wait = waitUntil - Date.now();
      if (wait > 0) {
        await sleep(wait);
        continue;
      }
      nextIdaratiRequestAt = Date.now() + MIN_IDARATI_REQUEST_INTERVAL_MS;
      return;
    }
  } finally {
    releaseGate();
  }
}

async function fetchWithIdaratiRateLimit(url: string) {
  const release = await acquireIdaratiRequestSlot();
  try {
    await waitForIdaratiRequestStart();
    return await fetch(url, {
      headers: { Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
  } finally {
    release();
  }
}

function getIdaratiRetryDelay(response: Response, retryIndex: number) {
  const retryAfter = response.headers.get("Retry-After");
  if (retryAfter) {
    const seconds = Number(retryAfter);
    if (Number.isFinite(seconds) && seconds >= 0) return seconds * 1000;

    const retryAt = Date.parse(retryAfter);
    if (Number.isFinite(retryAt)) return Math.max(0, retryAt - Date.now());
  }

  const exponentialDelay = Math.min(
    IDARATI_RETRY_BASE_MS * (2 ** retryIndex),
    IDARATI_RETRY_MAX_MS,
  );
  return exponentialDelay + Math.floor(Math.random() * 250);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isProcedureSummary(value: unknown): value is IdaratiProcedureSummary {
  return isRecord(value)
    && typeof value.id === "string"
    && typeof value.title === "string"
    && typeof value.thematicId === "string"
    && typeof value.administrationId === "string"
    && typeof value.administrationTitle === "string";
}

function isJsonValue(value: unknown): value is IdaratiJsonValue {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return true;
  }
  if (Array.isArray(value)) return value.every(isJsonValue);
  return isRecord(value) && Object.values(value).every(isJsonValue);
}

function hasNullableString(record: Record<string, unknown>, key: string) {
  return !(key in record) || record[key] === null || typeof record[key] === "string";
}

function hasNullableNumber(record: Record<string, unknown>, key: string) {
  return !(key in record) || record[key] === null || typeof record[key] === "number";
}

function isProcedureDocument(value: unknown): value is IdaratiProcedureDocument {
  if (!isRecord(value) || !Object.values(value).every(isJsonValue)) return false;

  const nullableStrings = ["id", "title", "procedureId", "subThematicId", "correlationId"];
  if (!nullableStrings.every((key) => hasNullableString(value, key))) return false;
  if (!hasNullableNumber(value, "sort")) return false;
  if ("linkedProcedures" in value
    && value.linkedProcedures !== null
    && (!Array.isArray(value.linkedProcedures) || !value.linkedProcedures.every(isJsonValue))) {
    return false;
  }
  if ("section" in value && value.section !== null) {
    if (!isRecord(value.section)
      || !Object.values(value.section).every(isJsonValue)
      || !hasNullableString(value.section, "title")
      || !hasNullableNumber(value.section, "sort")) {
      return false;
    }
  }
  return true;
}

function isProcedureDetails(value: unknown, id: string): value is IdaratiProcedureDetails {
  if (!isRecord(value)
    || value.id !== id
    || !Object.values(value).every(isJsonValue)
    || !hasNullableString(value, "title")
    || !hasNullableString(value, "description")
    || !hasNullableString(value, "price")
    || !hasNullableNumber(value, "validityDurationInDays")
    || ("hasComplementStep" in value
      && value.hasComplementStep !== null
      && typeof value.hasComplementStep !== "boolean")
    || !hasNullableString(value, "webSiteUrl")) {
    return false;
  }

  const isAdministrationList = (entry: unknown) => entry === null
    || (Array.isArray(entry) && entry.every(isAdministration));
  if ("receivingAdministrations" in value && !isAdministrationList(value.receivingAdministrations)) return false;
  if ("deliveringAdministrations" in value && !isAdministrationList(value.deliveringAdministrations)) return false;
  if ("administrationInCharge" in value
    && value.administrationInCharge !== null
    && !isAdministration(value.administrationInCharge)) {
    return false;
  }
  if ("downloadableCosts" in value
    && value.downloadableCosts !== null
    && (!Array.isArray(value.downloadableCosts) || !value.downloadableCosts.every(isJsonValue))) {
    return false;
  }
  return true;
}

function isAdministration(value: unknown): value is IdaratiAdministration {
  return isRecord(value)
    && Object.values(value).every(isJsonValue)
    && hasNullableString(value, "title");
}

function isProcedureDuration(value: unknown): value is IdaratiProcedureDuration {
  return isRecord(value)
    && Object.values(value).every(isJsonValue)
    && (!("durationId" in value) || value.durationId === null || typeof value.durationId === "number")
    && (!("description" in value) || value.description === null || typeof value.description === "string")
    && (!("durationInDays" in value) || value.durationInDays === null || typeof value.durationInDays === "number");
}

async function fetchJson(url: string) {
  for (let retryIndex = 0; ; retryIndex += 1) {
    const response = await fetchWithIdaratiRateLimit(url);
    if (response.status === 429) {
      await response.text();
      if (retryIndex >= MAX_IDARATI_429_RETRIES) {
        throw new ProcedureApiError(
          `Idarati endpoint ${url} returned HTTP 429 after ${MAX_IDARATI_429_RETRIES} retries.`,
          429,
          url,
        );
      }

      const delay = getIdaratiRetryDelay(response, retryIndex);
      pauseIdaratiRequestsUntil = Math.max(pauseIdaratiRequestsUntil, Date.now() + delay);
      console.warn(
        `Idarati rate limited ${url}; retry ${retryIndex + 1}/${MAX_IDARATI_429_RETRIES} after ${Math.ceil(delay)}ms.`,
      );
      await sleep(delay);
      continue;
    }
    if (!response.ok) {
      throw new ProcedureApiError(
        `Idarati endpoint ${url} returned HTTP ${response.status}.`,
        response.status,
        url,
      );
    }

    return response.json() as Promise<unknown>;
  }
}

export async function fetchProcedureList(): Promise<IdaratiProcedureSummary[]> {
  const payload = await fetchJson(`${IDARATI_PROCEDURES_URL}/`);
  if (!Array.isArray(payload) || !payload.every(isProcedureSummary)) {
    throw new Error("استجابة دليل الإجراءات من منصة إدارتي غير متوقعة.");
  }
  return payload;
}

export async function fetchProcedureDocuments(id: string): Promise<IdaratiProcedureDocument[]> {
  if (!isValidProcedureId(id)) {
    throw new ProcedureApiError("يجب أن يكون معرّف الإجراء هو المعرّف الفعلي الذي أعادته منصة إدارتي.", 400);
  }

  const payload = await fetchJson(`${IDARATI_PROCEDURES_URL}/${encodeURIComponent(id)}/documents`);
  if (!Array.isArray(payload) || !payload.every(isProcedureDocument)) {
    throw new Error("استجابة وثائق الإجراء من منصة إدارتي غير متوقعة.");
  }
  if (payload.some((document) => document.procedureId && document.procedureId !== id)) {
    throw new Error("أعادت منصة إدارتي وثائق مرتبطة بإجراء آخر.");
  }
  return payload;
}

export async function fetchProcedureDetails(id: string): Promise<IdaratiProcedureDetails> {
  if (!isValidProcedureId(id)) {
    throw new ProcedureApiError("يجب أن يكون معرّف الإجراء هو المعرّف الفعلي الذي أعادته منصة إدارتي.", 400);
  }

  const payload = await fetchJson(`${IDARATI_PROCEDURES_URL}/${encodeURIComponent(id)}`);
  if (!isProcedureDetails(payload, id)) {
    throw new Error("استجابة تفاصيل الإجراء من منصة إدارتي غير متوقعة.");
  }
  return payload;
}

export async function fetchProcedureDurations(id: string): Promise<IdaratiProcedureDuration[]> {
  if (!isValidProcedureId(id)) {
    throw new ProcedureApiError("يجب أن يكون معرّف الإجراء هو المعرّف الفعلي الذي أعادته منصة إدارتي.", 400);
  }

  const payload = await fetchJson(`${IDARATI_PROCEDURES_URL}/${encodeURIComponent(id)}/durations`);
  if (!Array.isArray(payload) || !payload.every(isProcedureDuration)) {
    throw new Error("استجابة مدة الإجراء من منصة إدارتي غير متوقعة.");
  }
  return payload;
}
