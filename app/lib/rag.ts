import "server-only";

import type {
  AssistantAnswer,
  AssistantLanguage,
  AssistantResponse,
  AssistantRequest,
} from "./assistant";
import { GEMINI_ANSWER_SCHEMA, parseAssistantAnswer } from "./assistant-response";
import { getLocalProcedures } from "./local-procedure-data";
import { retrieveLocalSections, type LocalRetrievalResult } from "./local-retrieval";

const GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta";
const GEMINI_CHAT_MODEL = "gemini-3.5-flash-lite";
const MAX_CONTEXT_CHARACTERS = 14000;

export class RagServiceError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "RagServiceError";
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isRagConfigured() {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

function detectedLanguage(request: AssistantRequest): AssistantLanguage {
  const message = request.message;
  if (/\p{Script=Arabic}/u.test(message)) {
    const darijaCues = /(?:بالدارجة|بالدرجة|الدارجة|دارجة|شرح ليا|عطيني|قول ليا|شنو|اشنو|كيداير|كيفاش|واش|ديال|باش|مزيان|بزاف|شحال|هاد|غا|را|ماشي|عافاك|زوين|دابا|حيت|علاش|فين|كاين|كتاخد)/u;
    if (request.language === "darija" || darijaCues.test(message)) return "darija";
    return "arabic";
  }
  if (/(?:bonjour|salut|je |j'ai|vous|votre|quelle|quels|comment|combien|documents|délai|delai|frais|prix|administration)/iu.test(message)) {
    return "french";
  }
  return request.language === "darija" ? "arabic" : request.language;
}

function normalizeConversationMessage(message: string) {
  return message
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("ar-MA")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

const conversationalStarters = new Set([
  "السلام",
  "سلام",
  "السلام عليكم",
  "سلام عليكم",
  "السلام عليكم ورحمه الله وبركاته",
  "السلام عليكم كيف حالك",
  "السلام عليكم كيف داير",
  "السلام عليكم كيف دايره",
  "مرحبا",
  "مرحبا بيك",
  "اهلا",
  "اهلا وسهلا",
  "وعليكم السلام",
  "صباح الخير",
  "مساء الخير",
  "كيف حالك",
  "كيف داير",
  "كيف دايره",
  "كيداير",
  "لاباس",
  "شنو الاخبار",
  "اشخبارك",
  "اش خبارك",
  "شكرا",
  "شكرا بزاف",
  "عفاك",
  "شنو تقدر دير",
  "شنو كتقدر دير",
  "كيفاش تقدر تعاونني",
  "bonjour",
  "bonsoir",
  "salut",
  "merci",
  "hello",
  "hi",
  "salam",
  "slm",
  "salam 3alaykom",
  "salam alaykom",
  "wa3likom salam",
  "marhba",
  "marhaba",
  "labas",
  "labas 3lik",
  "kidayr",
  "kidayra",
  "chno lkhbar",
  "chno t9der tdir",
  "chno t9dar tdir",
]);

function isConversationalStarter(message: string) {
  return conversationalStarters.has(normalizeConversationMessage(message));
}

function languageName(language: AssistantLanguage) {
  if (language === "french") return "French";
  if (language === "arabic") return "Modern Standard Arabic";
  return "Moroccan Darija";
}

function formatRetrievedContext(retrieval: LocalRetrievalResult) {
  const context = retrieval.sections.map((section, index) => (
    `--- JSON data section ${index + 1} (${section.section}) ---\n${section.text}`
  )).join("\n\n");
  return context.slice(0, MAX_CONTEXT_CHARACTERS);
}

function buildJsonContextFallback() {
  // Compact fallback context: titles + key fields from the local JSON data.
  const procedures = getLocalProcedures();
  const compact = procedures.map((procedure) => ({
    id: procedure.id,
    title: procedure.title,
    description: procedure.description,
    documents: procedure.documents,
    fees: procedure.fees,
    delay: procedure.delay,
    receivingAdministrations: procedure.receivingAdministrations,
    deliveringAdministrations: procedure.deliveringAdministrations,
    processingAdministration: procedure.processingAdministration,
  }));
  return JSON.stringify(compact).slice(0, MAX_CONTEXT_CHARACTERS);
}

function getGeminiText(payload: unknown) {
  if (!isRecord(payload)
    || !Array.isArray(payload.candidates)
    || !isRecord(payload.candidates[0])
    || !isRecord(payload.candidates[0].content)
    || !Array.isArray(payload.candidates[0].content.parts)) {
    throw new RagServiceError("Gemini returned an invalid or empty chat response.", 502);
  }
  const text = payload.candidates[0].content.parts.flatMap((part) => (
    isRecord(part) && typeof part.text === "string" && part.thought !== true ? [part.text] : []
  )).join("\n").trim();
  if (!text) throw new RagServiceError("Gemini returned an empty answer.", 502);
  return text;
}

function extractJsonObject(text: string) {
  const trimmed = text.trim();
  if (trimmed.startsWith("{") && trimmed.endsWith("}")) return trimmed;
  const start = trimmed.indexOf("{");
  const end = trimmed.lastIndexOf("}");
  if (start >= 0 && end > start) return trimmed.slice(start, end + 1);
  return trimmed;
}

function parseGeminiAnswer(payload: unknown): AssistantAnswer {
  const text = getGeminiText(payload);
  return parseAssistantAnswer(extractJsonObject(text));
}

async function rewriteQueryForJsonSearch(request: AssistantRequest): Promise<string | null> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const response = await fetch(
    `${GEMINI_API_URL}/models/${GEMINI_CHAT_MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        contents: [{
          role: "user",
          parts: [{
            text: [
              "Rewrite the user's message as a short Arabic search query for Moroccan administrative procedure data.",
              "If the message is in French, Darija, Latin letters, or misspelled, translate/normalize it to Arabic.",
              "Return only the Arabic procedure name or keywords. No explanation.",
              `User message: ${request.message}`,
            ].join("\n"),
          }],
        }],
        generationConfig: {
          maxOutputTokens: 60,
          temperature: 0,
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
    },
  );

  if (!response.ok) return null;
  let payload: unknown = null;
  try {
    payload = await response.json() as unknown;
  } catch {
    return null;
  }
  try {
    const text = getGeminiText(payload).replace(/^["'`]+|["'`]+$/g, "").trim();
    if (!text || text.length > 120 || text.startsWith("{")) return null;
    return text;
  } catch {
    return null;
  }
}

function buildSystemInstruction(language: AssistantLanguage, mode: "json" | "chat") {
  if (mode === "chat") {
    return [
      "You are Wati9ati, a friendly conversational assistant.",
      `Reply naturally in ${languageName(language)}.`,
      "Answer the user's message like a normal chat assistant.",
      "If the user asks an administrative procedure question but no local JSON data context is provided, answer helpfully in a general way and be honest when you are not sure.",
      "Only use directAnswer for the reply. Keep procedureTitle, receivingAdministration, processingAdministration, fees, and processingDuration null; keep explanation empty and all lists empty unless clearly useful.",
      "Return one JSON object matching the supplied response schema. Do not use Markdown fences, HTML, or extra properties.",
    ].join(" ");
  }

  return [
    "You are Wati9ati, an assistant for Moroccan administrative procedures.",
    `Write every user-facing field in ${languageName(language)}. Preserve the user's language when it is clearly different.`,
    "Use the JSON data context provided in the user message as the main source for the answer.",
    "Try to answer the question from that JSON data.",
    "Do not invent documents, fees, delays, or administrations that are not supported by the JSON data.",
    "If the JSON data does not contain the requested information, say clearly in directAnswer that it is not available in the current JSON data.",
    "Keep the answer clear and helpful.",
    "Return one JSON object matching the supplied response schema. Do not use Markdown fences, HTML, or extra properties.",
  ].join(" ");
}

async function generateStructuredAnswer(
  request: AssistantRequest,
  mode: "json" | "chat",
  jsonContext: string | null,
): Promise<AssistantAnswer> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) throw new RagServiceError("Gemini is not configured.", 503);

  const history = request.history.slice(-8).map((message) => ({
    role: message.role === "assistant" ? "model" as const : "user" as const,
    parts: [{ text: message.content }],
  }));

  const userContent = [
    `User message:\n${request.message}`,
    mode === "json" && jsonContext
      ? `Retrieved local sections from jsons/data.json:\n${jsonContext}`
      : "",
  ].filter(Boolean).join("\n\n");

  const response = await fetch(
    `${GEMINI_API_URL}/models/${GEMINI_CHAT_MODEL}:generateContent`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      body: JSON.stringify({
        systemInstruction: {
          parts: [{ text: buildSystemInstruction(detectedLanguage(request), mode) }],
        },
        contents: [...history, { role: "user", parts: [{ text: userContent }] }],
        generationConfig: {
          maxOutputTokens: 1800,
          temperature: mode === "chat" ? 0.4 : 0.1,
          responseMimeType: "application/json",
          responseSchema: GEMINI_ANSWER_SCHEMA,
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(60000),
    },
  );

  let payload: unknown = null;
  try {
    payload = await response.json() as unknown;
  } catch {
    payload = null;
  }

  if (!response.ok) {
    let detail = "";
    if (isRecord(payload) && isRecord(payload.error) && typeof payload.error.message === "string") {
      detail = payload.error.message.slice(0, 500);
    }
    throw new RagServiceError(
      `Gemini request failed with status ${response.status}.${detail ? ` ${detail}` : ""}`,
      response.status === 429 ? 429 : 502,
    );
  }

  const answer = parseGeminiAnswer(payload);
  if (mode === "chat") {
    return {
      directAnswer: answer.directAnswer,
      procedureTitle: null,
      explanation: "",
      requiredDocuments: [],
      conditionalRequirements: [],
      receivingAdministration: null,
      processingAdministration: null,
      fees: null,
      processingDuration: null,
      unavailableInformation: [],
      followUpQuestions: [],
    };
  }
  return {
    ...answer,
    unavailableInformation: [],
  };
}

export async function answerWithRag(request: AssistantRequest): Promise<AssistantResponse> {
  // 1) Normal chat for greetings/small talk.
  if (isConversationalStarter(request.message)) {
    const answer = await generateStructuredAnswer(request, "chat", null);
    return {
      message: answer.directAnswer,
      mode: "conversation",
      answer,
      sources: [],
    };
  }

  // 2) Try to find relevant data in local jsons/data.json.
  let retrieval: LocalRetrievalResult | null = null;
  try {
    retrieval = retrieveLocalSections(request);
  } catch {
    retrieval = null;
  }

  // 3) If not found, ask Gemini to rewrite/translate the query to Arabic, then search JSON again.
  if (!retrieval) {
    const rewritten = await rewriteQueryForJsonSearch(request);
    if (rewritten && rewritten !== request.message) {
      try {
        retrieval = retrieveLocalSections({ ...request, message: rewritten });
      } catch {
        retrieval = null;
      }
    }
  }

  // 4) If JSON data is found, send it to Gemini and answer from that JSON context.
  if (retrieval) {
    const answer = await generateStructuredAnswer(request, "json", formatRetrievedContext(retrieval));
    return {
      message: answer.directAnswer,
      mode: "rag",
      answer: {
        ...answer,
        procedureTitle: answer.procedureTitle ?? retrieval.procedure.title,
      },
      sources: [{
        label: "Local procedure dataset",
        value: "jsons/data.json",
        available: true,
      }],
    };
  }

  // 5) If still not found in JSON data, answer as normal chat.
  const answer = await generateStructuredAnswer(request, "chat", null);
  return {
    message: answer.directAnswer,
    mode: "conversation",
    answer,
    sources: [],
  };
}
