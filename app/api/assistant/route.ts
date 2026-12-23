import { NextResponse } from "next/server";
import {
  type AssistantHistoryMessage,
  type AssistantLanguage,
  type AssistantRequest,
  type AssistantSection,
} from "../../lib/assistant";
import { answerWithRag, isRagConfigured, RagServiceError } from "../../lib/rag";

const languages: AssistantLanguage[] = ["darija", "arabic", "french"];
const sections: AssistantSection[] = [
  "documents",
  "receivingDepartment",
  "processingDepartment",
  "duration",
  "cost",
  "legalReferences",
];

export async function GET() {
  return NextResponse.json({ ragEnabled: isRagConfigured() });
}

function assistantUnavailableMessage(language: AssistantLanguage, rateLimited = false) {
  if (rateLimited) {
    if (language === "french") return "La limite temporaire du service est atteinte. Veuillez réessayer dans quelques instants.";
    if (language === "arabic") return "تم بلوغ حد الاستعمال المؤقت للخدمة. يرجى المحاولة بعد قليل.";
    return "وصلنا لحد الاستعمال المؤقت ديال الخدمة. عاود من بعد شوية.";
  }
  if (language === "french") return "Le chatbot ne peut pas accéder au service de recherche pour le moment. Veuillez réessayer.";
  if (language === "arabic") return "لا يمكن للمساعد الوصول إلى خدمة البحث حالياً. يرجى المحاولة مرة أخرى.";
  return "المساعد ما قدرش يوصل للمعلومات الرسمية دابا. عاود المحاولة من فضلك.";
}

function isAssistantLanguage(value: unknown): value is AssistantLanguage {
  return typeof value === "string" && languages.some((language) => language === value);
}

function isAssistantSection(value: unknown): value is AssistantSection {
  return typeof value === "string" && sections.some((section) => section === value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidProcedureId(value: string) {
  return /^[\da-f]{8}-([\da-f]{4}-){3}[\da-f]{12}$/iu.test(value);
}

function isHistoryMessage(value: unknown): value is AssistantHistoryMessage {
  return isRecord(value)
    && (value.role === "assistant" || value.role === "user")
    && typeof value.content === "string"
    && value.content.length <= 3000;
}

function parseHistory(value: unknown): AssistantHistoryMessage[] | null {
  if (value === undefined) return [];
  if (!Array.isArray(value)) return null;

  const recentMessages = value.slice(-12);
  return recentMessages.every(isHistoryMessage) ? recentMessages : null;
}

type CachedAssistantResult = {
  body: unknown;
  status: number;
  expiresAt: number;
};

const assistantRequestCache = ((globalThis as typeof globalThis & {
  __wati9atiAssistantRequestCache?: Map<string, Promise<CachedAssistantResult>>;
}).__wati9atiAssistantRequestCache ??= new Map<string, Promise<CachedAssistantResult>>());

function getCachedAssistantResult(requestId: string) {
  const existing = assistantRequestCache.get(requestId);
  if (!existing) return null;
  return existing;
}

function setCachedAssistantResult(requestId: string, value: Promise<CachedAssistantResult>) {
  assistantRequestCache.set(requestId, value);
  void value.then((result) => {
    if (result.status !== 200) {
      const current = assistantRequestCache.get(requestId);
      if (current === value) assistantRequestCache.delete(requestId);
      return;
    }
    setTimeout(() => {
      const current = assistantRequestCache.get(requestId);
      if (current === value) assistantRequestCache.delete(requestId);
    }, 5 * 60 * 1000).unref?.();
  }).catch(() => {
    const current = assistantRequestCache.get(requestId);
    if (current === value) assistantRequestCache.delete(requestId);
  });
}

export async function POST(request: Request) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "تعذّر قراءة الطلب." }, { status: 400 });
  }

  if (!isRecord(payload)
    || typeof payload.message !== "string"
    || !payload.message.trim()
    || payload.message.length > 2000
    || !isAssistantLanguage(payload.language)) {
    return NextResponse.json({ error: "السؤال أو اللغة غير صالحين." }, { status: 400 });
  }

  const history = parseHistory(payload.history);
  if (!history) {
    return NextResponse.json({ error: "سياق المحادثة غير صالح." }, { status: 400 });
  }

  const procedureId = payload.procedureId;
  if (procedureId !== undefined && (typeof procedureId !== "string" || !isValidProcedureId(procedureId))) {
    return NextResponse.json({ error: "معرّف الإجراء غير صالح." }, { status: 400 });
  }

  const section = payload.section;
  if (section !== undefined && !isAssistantSection(section)) {
    return NextResponse.json({ error: "قسم الإجراء غير صالح." }, { status: 400 });
  }

  const requestId = payload.requestId;
  if (requestId !== undefined && (typeof requestId !== "string" || requestId.length < 8 || requestId.length > 128)) {
    return NextResponse.json({ error: "معرّف الطلب غير صالح." }, { status: 400 });
  }

  const assistantRequest: AssistantRequest = {
    message: payload.message,
    language: payload.language,
    history,
    ...(typeof procedureId === "string" ? { procedureId } : {}),
    ...(isAssistantSection(section) ? { section } : {}),
  };

  if (typeof requestId === "string") {
    const cached = getCachedAssistantResult(requestId);
    if (cached) {
      const result = await cached;
      return NextResponse.json(result.body, { status: result.status });
    }
  }

  const run = async (): Promise<CachedAssistantResult> => {
    if (!isRagConfigured()) {
      return {
        body: {
          error: assistantUnavailableMessage(assistantRequest.language),
          code: "rag_not_configured",
        },
        status: 503,
        expiresAt: Date.now() + 5 * 60 * 1000,
      };
    }

    try {
      return {
        body: await answerWithRag(assistantRequest),
        status: 200,
        expiresAt: Date.now() + 5 * 60 * 1000,
      };
    } catch (error) {
      if (error instanceof RagServiceError) {
        console.error("Could not complete the local RAG and Gemini assistant request.", error.message);
        const message = assistantUnavailableMessage(assistantRequest.language, error.status === 429);
        return {
          body: { error: message, code: error.status === 429 ? "rate_limited" : "rag_unavailable" },
          status: error.status,
          expiresAt: Date.now() + 5 * 60 * 1000,
        };
      }

      console.error("Could not prepare a local RAG assistant response.", error);
      return {
        body: {
          error: assistantUnavailableMessage(assistantRequest.language),
          code: "rag_unavailable",
        },
        status: 502,
        expiresAt: Date.now() + 5 * 60 * 1000,
      };
    }
  };

  const resultPromise = run();
  if (typeof requestId === "string") setCachedAssistantResult(requestId, resultPromise);
  const result = await resultPromise;
  return NextResponse.json(result.body, { status: result.status });
}
