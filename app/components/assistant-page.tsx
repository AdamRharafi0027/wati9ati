"use client";

import { FormEvent, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bot,
  ChevronDown,
  CirclePlus,
  FileText,
  Languages,
  MessageCircleMore,
  Send,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type {
  AssistantAnswer,
  AssistantHistoryMessage,
  AssistantLanguage,
  AssistantOfficialSource,
  AssistantResponse,
  AssistantSection,
} from "../lib/assistant";
import { isAssistantAnswer } from "../lib/assistant-response";

type Message = AssistantHistoryMessage & {
  id: number;
  mode?: AssistantResponse["mode"];
  answer?: AssistantAnswer;
  sources?: AssistantOfficialSource[];
};

const welcomeMessage: Message = {
  id: 0,
  role: "assistant",
  content: "مرحباً بك في وثيقتي. اسأل عن إجراء إداري أو اختر سؤالاً من الأسئلة المقترحة.",
};

const suggestedQuestions = [
  "ما الوثائق المطلوبة لجواز السفر البيومتري؟",
  "ما تكلفة نسخة رسم الولادة؟",
  "ما الإدارة التي تستقبل طلب شهادة الإقامة الجبائية؟",
  "ما مدة معالجة شهادة الإقامة الجبائية؟",
];

const sections: AssistantSection[] = [
  "documents",
  "receivingDepartment",
  "processingDepartment",
  "duration",
  "cost",
  "legalReferences",
];

function isAssistantLanguage(value: string): value is AssistantLanguage {
  return value === "arabic" || value === "french";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isAssistantResponse(value: unknown): value is AssistantResponse {
  return isRecord(value)
    && typeof value.message === "string"
    && (value.mode === "rag" || value.mode === "conversation")
    && isAssistantAnswer(value.answer)
    && Array.isArray(value.sources)
    && value.sources.every((source) => (
      isRecord(source)
      && typeof source.label === "string"
      && typeof source.value === "string"
      && typeof source.available === "boolean"
    ));
}

class AssistantRequestError extends Error {
  constructor(readonly status: number) {
    super("Assistant request failed.");
    this.name = "AssistantRequestError";
  }
}

function assistantError(language: AssistantLanguage, status?: number) {
  if (status === 429) {
    if (language === "french") return "La limite temporaire du service est atteinte. Réessayez dans quelques instants.";
    if (language === "arabic") return "تم بلوغ حد الاستعمال المؤقت للخدمة. يرجى المحاولة بعد قليل.";
    return "وصلنا لحد الاستعمال المؤقت ديال الخدمة. عاود من بعد شوية.";
  }
  if (status === 503) {
    if (language === "french") return "Le service du chatbot n’est pas disponible pour le moment.";
    if (language === "arabic") return "خدمة المساعد غير متاحة حالياً.";
    return "خدمة المساعد ما متوفراش دابا.";
  }
  if (language === "french") return "La réponse n’a pas pu être préparée. Veuillez réessayer.";
  if (language === "arabic") return "تعذّر إعداد الرد. يرجى المحاولة مرة أخرى.";
  return "ما قدرناش نوجدّو الجواب دابا. عاود المحاولة من فضلك.";
}

function welcomeForLanguage(language: AssistantLanguage, ragEnabled: boolean, statusError: boolean) {
  if (language === "french") {
    if (statusError) return "Impossible de vérifier l’état du service. Réessayez ou rechargez la page.";
    if (!ragEnabled) return "Le chatbot est momentanément indisponible. Veuillez réessayer plus tard.";
    return "Bonjour ! Posez une question sur une procédure administrative. Je chercherai dans les données locales disponibles.";
  }
  if (language === "arabic") {
    if (statusError) return "تعذّر التحقق من حالة الخدمة. يرجى إعادة المحاولة أو تحديث الصفحة.";
    if (!ragEnabled) return "المساعد غير متاح حالياً. يرجى المحاولة لاحقاً.";
    return "مرحباً! اسأل عن أي إجراء إداري، وسأبحث في البيانات المحلية المتاحة.";
  }
  if (statusError) return "ما قدرناش نتحققو من حالة الخدمة. عاود المحاولة ولا حدّث الصفحة.";
  if (!ragEnabled) return "المساعد غير متاح دابا. عاود المحاولة من بعد.";
  return "مرحبا بيك فـ وثيقتي! سول على شي إجراء إداري وغادي نقلب ليك فالمعطيات المحلية المتوفرة.";
}

function sectionPrompt(section: AssistantSection | undefined) {
  if (!section) return "اشرح لي هذا الإجراء باللغة العربية.";
  const prompts: Record<AssistantSection, string> = {
    documents: "اشرح لي الوثائق المطلوبة في هذا الإجراء باللغة العربية.",
    receivingDepartment: "ما الإدارة التي تستقبل الطلب في هذا الإجراء؟",
    processingDepartment: "ما الإدارة المسؤولة عن معالجة الطلب في هذا الإجراء؟",
    duration: "ما مدة معالجة هذا الإجراء؟",
    cost: "اشرح لي تكلفة هذا الإجراء وشروطه باللغة العربية.",
    legalReferences: "اشرح لي المراجع القانونية المتوفرة لهذا الإجراء باللغة العربية.",
  };
  return prompts[section];
}

function StructuredAnswer({
  answer,
  disabled,
  language,
  onAsk,
}: {
  answer: AssistantAnswer;
  disabled: boolean;
  language: AssistantLanguage;
  onAsk: (question: string) => void;
}) {
  const responseLanguage = /[A-Za-zÀ-ÿ]/u.test(answer.directAnswer) ? "french" : language;
  const french = responseLanguage === "french";
  const askAbout = (kind: string, value?: string) => {
    if (french) return value
      ? `Pouvez-vous expliquer ${kind} « ${value} » pour cette procédure ?`
      : `Pouvez-vous préciser ${kind} pour cette procédure ?`;
    if (responseLanguage === "arabic") return value
      ? `هل يمكنك توضيح ${kind} « ${value} » في هذا الإجراء؟`
      : `هل يمكنك توضيح ${kind} في هذا الإجراء؟`;
    return value
      ? `شرح ليا ${kind} « ${value} » فهاد الإجراء.`
      : `شرح ليا ${kind} فهاد الإجراء.`;
  };
  const labels = french
    ? {
      documents: "Documents requis",
      condition: "S'applique à",
      conditional: "Conditions particulières",
      receiving: "Administration qui reçoit la demande",
      processing: "Administration chargée du traitement",
      fees: "Frais",
      duration: "Délai de traitement",
      source: "Demander une précision",
      documentPrompt: "Questionner ce document",
      documentNoun: "le document",
    }
    : responseLanguage === "arabic"
      ? {
        documents: "الوثائق المطلوبة",
        condition: "تنطبق على",
        conditional: "شروط خاصة",
        receiving: "الإدارة التي تستقبل الطلب",
        processing: "الإدارة المكلفة بالمعالجة",
        fees: "الرسوم",
        duration: "مدة المعالجة",
        source: "طلب توضيح",
        documentPrompt: "اسأل عن هذه الوثيقة",
        documentNoun: "هذه الوثيقة",
      }
      : {
        documents: "الوثائق المطلوبة",
        condition: "كتخص",
        conditional: "شروط خاصة",
        receiving: "الإدارة اللي كتستقبل الطلب",
        processing: "الإدارة المكلفة بالمعالجة",
        fees: "الرسوم",
        duration: "مدة المعالجة",
        source: "طلب توضيح",
        documentPrompt: "سول على هاد الوثيقة",
        documentNoun: "هاد الوثيقة",
      };

  const facts = [
    { key: "fees", label: labels.fees, value: answer.fees, question: "fees" },
    { key: "duration", label: labels.duration, value: answer.processingDuration, question: "processing time" },
    { key: "receiving", label: labels.receiving, value: answer.receivingAdministration, question: "receiving administration" },
    { key: "processing", label: labels.processing, value: answer.processingAdministration, question: "processing administration" },
  ].filter((fact) => fact.value !== null);

  return (
    <div className="assistant-structured-answer" dir="auto">
      {answer.procedureTitle && <h3>{answer.procedureTitle}</h3>}
      <p className="assistant-direct-answer">{answer.directAnswer}</p>
      {answer.explanation && <p className="assistant-answer-explanation">{answer.explanation}</p>}

      {answer.requiredDocuments.length > 0 && (
        <section>
          <h4>{labels.documents}</h4>
          <ol className="assistant-document-list">
            {answer.requiredDocuments.map((document, index) => (
              <li key={`${document.title}-${index}`}>
                <span>{document.title}</span>
                {document.condition && (
                  <small>{labels.condition}: {document.condition}</small>
                )}
                <button
                  disabled={disabled}
                  onClick={() => onAsk(askAbout(labels.documentNoun, document.title))}
                  type="button"
                >
                  {labels.documentPrompt}
                </button>
              </li>
            ))}
          </ol>
        </section>
      )}

      {answer.conditionalRequirements.length > 0 && (
        <section>
          <h4>{labels.conditional}</h4>
          <ul className="assistant-conditional-list">
            {answer.conditionalRequirements.map((requirement, index) => (
              <li key={`${requirement.requirement}-${index}`}>
                <span>{requirement.requirement}</span>
                <small>{labels.condition}: {requirement.appliesTo}</small>
              </li>
            ))}
          </ul>
        </section>
      )}

      {facts.length > 0 && (
        <dl className="assistant-fact-grid">
          {facts.map((fact) => (
            <div key={fact.key}>
              <dt>{fact.label}</dt>
              <dd>{fact.value}</dd>
              <button
                disabled={disabled}
                onClick={() => onAsk(askAbout(fact.question, fact.value ?? undefined))}
                type="button"
              >
                {labels.source}
              </button>
            </div>
          ))}
        </dl>
      )}

      {answer.followUpQuestions.length > 0 && (
        <div className="assistant-answer-followups" aria-label="Suggested follow-up questions">
          {answer.followUpQuestions.map((question) => (
            <button disabled={disabled} key={question} onClick={() => onAsk(question)} type="button">
              {question}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export default function AssistantPage() {
  const router = useRouter();
  const [messages, setMessages] = useState<Message[]>([welcomeMessage]);
  const [input, setInput] = useState("");
  const [language, setLanguage] = useState<AssistantLanguage>("arabic");
  const [isLoading, setIsLoading] = useState(false);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [ragEnabled, setRagEnabled] = useState(false);
  const [assistantStatusLoaded, setAssistantStatusLoaded] = useState(false);
  const [assistantStatusError, setAssistantStatusError] = useState(false);
  const procedureId = useRef<string | null>(null);
  const previousMessageCount = useRef(messages.length);
  const nextId = useRef(1);
  const activeRequest = useRef(0);
  const initialRequestStarted = useRef(false);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const threadRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/assistant", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Could not check assistant status.");
        const payload: unknown = await response.json();
        if (!isRecord(payload) || typeof payload.ragEnabled !== "boolean") {
          throw new Error("Assistant status response was invalid.");
        }
        if (active) setRagEnabled(payload.ragEnabled);
      })
      .catch(() => {
        if (active) setAssistantStatusError(true);
      })
      .finally(() => {
        if (active) setAssistantStatusLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (messages.length === previousMessageCount.current) return;
    previousMessageCount.current = messages.length;
    if (messages.length === 1) {
      threadRef.current?.scrollTo({ top: 0 });
      return;
    }
    const behavior = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
    bottomRef.current?.scrollIntoView({ behavior, block: "end" });
  }, [messages]);

  const pendingRequest = useRef<{
    requestId: string;
    content: string;
    context: { procedureId?: string; section?: AssistantSection };
    history: AssistantHistoryMessage[];
    language: AssistantLanguage;
    attempt: number;
  } | null>(null);

  const makeRequestId = () => {
    if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
      return crypto.randomUUID();
    }
    return `req_${Date.now()}_${Math.random().toString(16).slice(2)}`;
  };

  const sendMessage = useCallback(async (
    message: string,
    context: { procedureId?: string; section?: AssistantSection } = {},
    options: { resume?: boolean; requestId?: string; history?: AssistantHistoryMessage[] } = {},
  ) => {
    const content = message.trim();
    if (!content || (isLoading && !options.resume)) return;

    const requestId = options.requestId ?? makeRequestId();
    const history = options.history ?? messages.slice(-12).map(({ role, content: historyContent }) => ({
      role,
      content: historyContent,
    }));

    if (!options.resume) {
      setMessages((current) => [...current, { id: nextId.current++, role: "user", content }]);
      setInput("");
    }
    setRequestError(null);
    setIsLoading(true);

    const attempt = ++activeRequest.current;
    pendingRequest.current = { requestId, content, context, history, language, attempt };

    const runRequest = async (): Promise<void> => {
      try {
        const response = await fetch("/api/assistant", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            requestId,
            message: content,
            language,
            history,
            procedureId: context.procedureId ?? procedureId.current ?? undefined,
            section: context.section,
          }),
        });
        const payload: unknown = await response.json();
        if (!response.ok) throw new AssistantRequestError(response.status);
        if (!isAssistantResponse(payload)) throw new Error("Invalid assistant response.");
        if (attempt !== activeRequest.current) return;
        pendingRequest.current = null;
        setRagEnabled(true);
        setAssistantStatusLoaded(true);
        setAssistantStatusError(false);
        setMessages((current) => [...current, {
          id: nextId.current++,
          role: "assistant",
          content: payload.message,
          mode: payload.mode,
          answer: payload.answer,
          sources: payload.sources,
        }]);
        setIsLoading(false);
      } catch (error) {
        if (attempt !== activeRequest.current) return;
        const isNetworkError = !(error instanceof AssistantRequestError)
          && (error instanceof TypeError || (typeof navigator !== "undefined" && navigator.onLine === false));
        if (isNetworkError) {
          // Keep the same requestId and wait for connection to come back, then retry automatically.
          setRequestError("انقطع الاتصال بالإنترنت. سنكمل نفس الطلب تلقائياً عند عودة الاتصال...");
          setIsLoading(true);
          return;
        }
        pendingRequest.current = null;
        setRequestError(assistantError(
          language,
          error instanceof AssistantRequestError ? error.status : undefined,
        ));
        setIsLoading(false);
      }
    };

    await runRequest();
  }, [isLoading, language, messages]);

  useEffect(() => {
    const retryPending = () => {
      const pending = pendingRequest.current;
      if (!pending) return;
      if (activeRequest.current !== pending.attempt) return;
      void sendMessage(pending.content, pending.context, {
        resume: true,
        requestId: pending.requestId,
        history: pending.history,
      });
    };
    window.addEventListener("online", retryPending);
    return () => window.removeEventListener("online", retryPending);
  }, [sendMessage]);

  useEffect(() => {
    if (initialRequestStarted.current) return;
    const params = new URLSearchParams(window.location.search);
    const id = params.get("procedureId");
    if (!id) return;

    initialRequestStarted.current = true;
    if (!/^[\da-f]{8}-([\da-f]{4}-){3}[\da-f]{12}$/i.test(id)) {
      void sendMessage(sectionPrompt(undefined), { procedureId: id });
      return;
    }

    const requestedSection = params.get("section");
    const section = sections.find((candidate) => candidate === requestedSection);
    procedureId.current = id;
    void sendMessage(sectionPrompt(section), { procedureId: id, section });
  }, [sendMessage]);

  const startNewConversation = () => {
    activeRequest.current += 1;
    pendingRequest.current = null;
    initialRequestStarted.current = true;
    setMessages([welcomeMessage]);
    procedureId.current = null;
    setInput("");
    setRequestError(null);
    setIsLoading(false);
    router.replace("/assistant");
    inputRef.current?.focus();
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void sendMessage(input);
  };

  return (
    <div className="assistant-page">
      <div className="assistant-content">
        <Link aria-label="العودة إلى الصفحة الرئيسية لوثيقتي" className="assistant-back-link" href="/">
          <span aria-hidden="true" className="assistant-back-icon"><ArrowRight size={15} /></span>
          <span className="assistant-back-copy"><span>العودة إلى</span><strong>وثيقتي</strong></span>
        </Link>
        <div className="assistant-intro">
          <span className="assistant-eyebrow">
            <Sparkles size={14} />
            {assistantStatusLoaded && ragEnabled ? "مساعدك الإداري بالذكاء الاصطناعي" : "مساعدك الإداري"}
          </span>
          <h1>فهم الإجراءات كيولي أسهل</h1>
          <p>
            {!assistantStatusLoaded
              ? "كنتحقق من توفر المساعد..."
              : assistantStatusError
                ? "ما قدرناش نتحققو من إعداد المساعد. عاود تحميل الصفحة أو حاول من جديد."
              : ragEnabled
                ? "سول على الإجراءات الإدارية، وغادي نقلبو فالمعطيات المحلية ونشرحها ليك ببساطة."
                : "المساعد غير متاح حالياً لأنه ما قدرش يتصل بخدمة الإجابة."}
          </p>
        </div>

        <section aria-label="محادثة مع مساعد وثيقتي" className="assistant-panel">
          <header className="assistant-panel-header">
            <div className="assistant-profile-icon"><Bot size={21} /></div>
            <div className="assistant-profile-copy">
              <strong>مساعد وثيقتي</strong>
              <span><i />{!assistantStatusLoaded
                ? "جارٍ التحقق من توفر الخدمة"
                : assistantStatusError
                  ? "تعذّر التحقق من حالة الخدمة"
                : ragEnabled
                  ? "إجابات من البيانات المحلية"
                  : "الخدمة غير متاحة حالياً"}</span>
            </div>
            <label className="assistant-language-control">
              <Languages aria-hidden="true" size={15} />
              <span className="sr-only">لغة الشرح</span>
              <select
                disabled={isLoading}
                onChange={(event) => {
                  if (isAssistantLanguage(event.target.value)) setLanguage(event.target.value);
                }}
                value={language}
              >
                <option value="arabic">العربية</option>
                <option value="french">Français</option>
              </select>
              <ChevronDown aria-hidden="true" size={13} />
            </label>
            <button aria-label="بدء محادثة جديدة" className="new-conversation-button" onClick={startNewConversation} type="button">
              <CirclePlus size={16} /><span>محادثة جديدة</span>
            </button>
          </header>

          <div aria-live="polite" aria-relevant="additions text" className="assistant-thread" ref={threadRef} role="log">
            <div className="assistant-message-row">
              <span aria-hidden="true" className="message-avatar"><Bot size={17} /></span>
              <div className="assistant-message assistant-welcome">
                <span lang={language === "french" ? "fr" : "ar"} dir="auto">
                  {welcomeForLanguage(language, ragEnabled, assistantStatusError)}
                </span>
                <span className="assistant-welcome-note">تقدر تختار لغة الشرح من القائمة فوق.</span>
              </div>
            </div>

            {messages.length === 1 && (
              <div className="assistant-suggestions">
                <span className="suggestion-heading"><Sparkles size={14} /> أسئلة مقترحة</span>
                <div className="assistant-suggestion-grid">
                  {suggestedQuestions.map((question) => (
                    <button disabled={isLoading} key={question} onClick={() => void sendMessage(question)} type="button">{question}</button>
                  ))}
                </div>
              </div>
            )}

            {messages.slice(1).map((message) => (
              <div className={`assistant-message-row ${message.role === "user" ? "user-message-row" : ""}`} key={message.id}>
                {message.role === "assistant" && <span aria-hidden="true" className="message-avatar"><Bot size={17} /></span>}
                <div className={`assistant-message ${message.role === "user" ? "user-message" : ""}`}>
                  <div>                  {message.answer ? (
                    <StructuredAnswer
                      answer={message.answer}
                      disabled={isLoading}
                      language={language}
                      onAsk={(question) => void sendMessage(question)}
                    />
                  ) : message.content}</div>
                  {message.mode === "rag" && (
                    <div className="assistant-answer-label">
                      <Sparkles size={12} />
                      معلومات من البيانات المحلية
                    </div>
                  )}
                  {message.sources && message.sources.length > 0 && (
                    <>
                      <details className="assistant-official-sources">
                        <summary><FileText size={16} /> شوف مصدر المعلومات المحلي <ChevronDown size={16} /></summary>
                        <dl>
                          {message.sources.map((source, index) => (
                            <div key={`${source.label}-${index}`}>
                              <dt>{source.label}</dt>
                              <dd dir="auto">
                                {source.value}
                              </dd>
                            </div>
                          ))}
                        </dl>
                      </details>
                      {message.role === "assistant" && (
                        <button
                          className="assistant-simplify-button"
                          disabled={isLoading}
                          onClick={() => void sendMessage("لم أفهم، اشرح لي أكثر باللغة العربية.")}
                          type="button"
                        >
                          <MessageCircleMore aria-hidden="true" size={18} />
                          لم أفهم، اشرح لي أكثر
                        </button>	
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}

            {isLoading && (
              <div aria-label="مساعد وثيقتي يُعدّ رداً" className="assistant-message-row">
                <span aria-hidden="true" className="message-avatar"><Bot size={17} /></span>
                <div className="assistant-message assistant-loading">
                  <span>{ragEnabled ? "كنقلب فالمعطيات المحلية ونوجد الجواب..." : "جارٍ تجهيز الجواب"}</span><i /><i /><i />
                </div>
              </div>
            )}
            {requestError && <p className="assistant-request-error" role="alert">{requestError}</p>}
            <div ref={bottomRef} />
          </div>

          <form className="assistant-composer" onSubmit={handleSubmit}>
            <div className="assistant-composer-field">
              <label className="sr-only" htmlFor="assistant-question">اكتب سؤالك أو ألصق النص الذي لم تفهمه</label>
              <textarea
              aria-describedby="assistant-input-help"
              autoComplete="off"
              disabled={isLoading}
              id="assistant-question"
              maxLength={2000}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && !event.shiftKey) {
                  event.preventDefault();
                  if (!isLoading && input.trim()) {
                    void sendMessage(input);
                  }
                }
              }}
              placeholder="اكتب سؤالك حول إجراء إداري..."
              ref={inputRef}
              rows={2}
              value={input}
              />
              <span className="assistant-input-help" id="assistant-input-help">
              هاد الشرح كيعتمد على البيانات المحلية المتاحة؛ المعلومات الناقصة ما كنخمنوهاش.
              </span>
            </div>
            <button aria-label="إرسال الرسالة" disabled={isLoading || !input.trim()} type="submit">
              <Send aria-hidden="true" size={18} /><span>صيفط</span>
            </button>
          </form>
          <div className="assistant-disclaimer"><ShieldCheck size={14} /> هاد غير شرح مساعد. تأكد من الإدارة، حيث ما كيعوّضش المصدر الرسمي.</div>
        </section>
      </div>
    </div>
  );
}
