import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import type { AssistantAnswer, AssistantRequest } from "./assistant";
import { GEMINI_ANSWER_SCHEMA, isAssistantAnswer } from "./assistant-response";
import { parseProcedureDataset } from "./local-procedure-data";
import { retrieveLocalSections } from "./local-retrieval";
import { answerWithRag } from "./rag";

const dataSource = readFileSync("jsons/data.json", "utf8");
const procedures = parseProcedureDataset(dataSource);
const procedureIds = {
  identityCard: "eb22a3f6-95fb-423f-8964-39c6bcedc13c",
  birthCertificate: "dfea8b5a-719c-4dc2-b269-0996748b808b",
  passport: "580ffdaa-2206-4650-8cde-ec5d47888789",
  taxResidence: "359bee16-4be0-40d2-b95b-460ba710e3d4",
  deathBenefit: "e98c874e-640b-4de5-9af4-ee8af114fed2",
  birthDateCorrection: "a406f7ce-7190-48f0-b1c5-93bbe09805f2",
};

function request(message: string, extra: Partial<AssistantRequest> = {}): AssistantRequest {
  return {
    message,
    language: "arabic",
    history: [],
    ...extra,
  };
}

test("parses the current top-level procedure stream without using embedded linked procedures", () => {
  assert.equal(procedures.length, 6);
  assert.deepEqual(
    procedures.map((procedure) => procedure.id),
    Object.values(procedureIds),
  );
  assert.equal(
    parseProcedureDataset(JSON.stringify({
      summary: { id: "sample-id", title: "Test procedure" },
      details: { id: "sample-id", title: "Test procedure" },
      documents: [],
    })).length,
    1,
  );
  assert.equal(
    parseProcedureDataset(JSON.stringify([{
      summary: { id: "sample-id", title: "Test procedure" },
      details: { id: "sample-id", title: "Test procedure" },
      documents: [],
    }])).length,
    1,
  );
  const validProcedure = JSON.stringify({
    summary: { id: "valid-id", title: "Valid procedure" },
    details: { id: "valid-id", title: "Valid procedure" },
    documents: [],
  });
  const invalidProcedure = '{"summary":{"id":"invalid-id","title":"Broken"},"details":{"id":"invalid-id","title":"Broken"},"documents":[{"title":}]}';
  assert.equal(parseProcedureDataset(`${validProcedure}\n${invalidProcedure}`).length, 1);
});

test("retrieves each top-level procedure by its real title", () => {
  for (const procedure of procedures) {
    const result = retrieveLocalSections(request(procedure.title));
    assert.equal(result?.procedure.id, procedure.id, procedure.title);
    assert.ok(result?.sections.some((section) => section.section === "overview"));
  }
});

test("matches natural Arabic procedure questions and document-title keywords", () => {
  const identityCard = retrieveLocalSections(request("كيف يمكنني الحصول على البطاقة الوطنية؟"));
  assert.equal(identityCard?.procedure.id, procedureIds.identityCard);
  assert.ok(identityCard?.sections.some((section) => section.section === "overview"));

  const consularCertificate = retrieveLocalSections(request("كيفية استخراج شهادة تسجيل قنصلي؟"));
  assert.equal(consularCertificate?.procedure.id, procedureIds.identityCard);
  assert.ok(consularCertificate?.sections.some(
    (section) => section.documentTitle?.includes("شهادة التسجيل القنصلي")
      && section.condition?.includes("المقيمين بالخارج"),
  ));
});

test("retrieves procedure details from Darija written with Latin letters", () => {
  const identityCard = retrieveLocalSections(request(
    "kifach n9der nakhod l-bita9a l-wataniya?",
    { language: "darija" },
  ));
  assert.equal(identityCard?.procedure.id, procedureIds.identityCard);

  const passportDocuments = retrieveLocalSections(request(
    "chno hiya l-wra9 li khasni bach ndir passeport biométrique?",
    { language: "darija" },
  ));
  assert.equal(passportDocuments?.procedure.id, procedureIds.passport);
  assert.ok(passportDocuments?.sections.some((section) => section.section === "documents"));

  const passportFees = retrieveLocalSections(request(
    "ch7al taman dyal passeport biométrique?",
    { language: "darija" },
  ));
  assert.equal(passportFees?.procedure.id, procedureIds.passport);
  assert.ok(passportFees?.sections.some((section) => section.section === "fees"));

  const passportAllDocuments = retrieveLocalSections(request(
    "3tini ga3 l-wra9 dyal passeport biométrique",
    { language: "darija" },
  ));
  assert.equal(passportAllDocuments?.procedure.id, procedureIds.passport);
  assert.equal(
    passportAllDocuments?.sections.filter((section) => section.section === "documents").length,
    procedures.find((procedure) => procedure.id === procedureIds.passport)?.documents.length,
  );
});

test("returns all document chunks and preserves conditional requirements", () => {
  const result = retrieveLocalSections(request(
    "عطيني جميع الوثائق المطلوبة للبطاقة الوطنية للتعريف الإلكترونية",
  ));
  assert.equal(result?.procedure.id, procedureIds.identityCard);
  assert.equal(result?.sections.filter((section) => section.section === "documents").length, 9);
  assert.ok(result?.sections.some((section) => section.condition?.includes("المقيمين بالخارج")));
  assert.ok(result?.sections.some((section) => section.condition?.includes("قاصرين")));
});

test("retrieves fee, duration, and distinct receiving and processing sections", () => {
  const feeResult = retrieveLocalSections(request("شحال ثمن جواز السفر البيومتري؟", { language: "darija" }));
  assert.equal(feeResult?.procedure.id, procedureIds.passport);
  assert.ok(feeResult?.sections.some((section) => section.section === "fees" && section.text.includes("500 درهم")));

  const delayResult = retrieveLocalSections(request("ما أجل معالجة شهادة الإقامة الجبائية؟"));
  assert.equal(delayResult?.procedure.id, procedureIds.taxResidence);
  assert.ok(delayResult?.sections.some((section) => section.section === "duration"));

  const administrationResult = retrieveLocalSections(request(
    "من هي الإدارة التي تستقبل الطلب وما الإدارة المكلفة بمعالجة جواز السفر؟",
  ));
  assert.equal(administrationResult?.procedure.id, procedureIds.passport);
  assert.ok(administrationResult?.sections.some((section) => section.section === "receiving-administration"));
  assert.ok(administrationResult?.sections.some((section) => section.section === "processing-administration"));
});

test("keeps renewal requirements conditional and does not match absent procedures", () => {
  const result = retrieveLocalSections(request("شنو خاصني لتجديد جواز السفر البيومتري؟", { language: "darija" }));
  assert.equal(result?.procedure.id, procedureIds.passport);
  assert.ok(result?.sections.some((section) => section.documentTitle?.includes("في حالة التجديد")));
  assert.equal(retrieveLocalSections(request("ترخيص التنقيب عن النفط")), null);
});

test("falls back to normal chat when no matching procedure is found in local JSON", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  process.env.GEMINI_API_KEY = "test-key-not-a-real-secret";
  let called = false;
  globalThis.fetch = async () => {
    called = true;
    const responseAnswer: AssistantAnswer = {
      directAnswer: "يمكنني مساعدتك بشكل عام، لكن هذه المعلومة غير موجودة في بيانات JSON الحالية.",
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
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(responseAnswer) }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const response = await answerWithRag(request("كيف يمكنني الحصول على رخصة التنقيب عن النفط؟"));
    assert.equal(called, true);
    assert.equal(response.mode, "conversation");
    assert.equal(response.answer.procedureTitle, null);
    assert.deepEqual(response.sources, []);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalApiKey;
  }
});

test("answers greetings conversationally without attaching a local data context", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const sentRequests: Array<Record<string, unknown>> = [];
  process.env.GEMINI_API_KEY = "test-key-not-a-real-secret";

  globalThis.fetch = async (_input, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    sentRequests.push(body);
    const responseAnswer: AssistantAnswer = {
      directAnswer: "وعليكم السلام! كيف نقدر نعاونك؟",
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
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(responseAnswer) }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    for (const message of ["السلام عليكم", "salam 3alaykom", "شنو الأخبار؟", "شكرا بزاف"]) {
      const response = await answerWithRag(request(message, {
        procedureId: procedureIds.identityCard,
        language: "darija",
      }));
      assert.equal(response.mode, "conversation");
      assert.equal(response.message, "وعليكم السلام! كيف نقدر نعاونك؟");
      assert.deepEqual(response.sources, []);
      assert.deepEqual(response.answer.requiredDocuments, []);
      assert.deepEqual(response.answer.unavailableInformation, []);
    }

    const procedureQuestion = await answerWithRag(request(
      "السلام عليكم، شحال ثمن جواز السفر البيومتري؟",
      { language: "darija" },
    ));
    assert.equal(procedureQuestion.mode, "rag");
    assert.equal(procedureQuestion.sources.length, 1);
    assert.equal(sentRequests.length, 5);
    for (const body of sentRequests.slice(0, 4)) {
      const serialized = JSON.stringify(body);
      assert.match(serialized, /friendly conversational assistant/u);
      assert.doesNotMatch(serialized, /Retrieved local sections from jsons\/data\.json/u);
      assert.doesNotMatch(serialized, /نسخة موجزة من رسم الولادة/u);
    }
    for (const body of sentRequests.slice(0, 4)) {
      const instruction = (body.systemInstruction as { parts: Array<{ text: string }> }).parts[0].text;
      assert.match(instruction, /Modern Standard Arabic/u);
    }
    assert.match(
      JSON.stringify(sentRequests.at(-1)),
      /Retrieved local sections from jsons\/data\.json/u,
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalApiKey;
  }
});

test("resolves short follow-ups in Darija, Arabic, and French against their procedure", () => {
  const followUps = [
    {
      language: "darija" as const,
      previous: "بغيت جواز السفر البيومتري",
      message: "وشحال الثمن؟",
    },
    {
      language: "arabic" as const,
      previous: "أريد معرفة معلومات جواز السفر البيومتري",
      message: "وما الرسوم؟",
    },
    {
      language: "french" as const,
      previous: "Je veux le passeport biométrique",
      message: "Et quel est son prix ?",
    },
  ];
  for (const followUp of followUps) {
    const result = retrieveLocalSections(request(followUp.message, {
      language: followUp.language,
      history: [{ role: "user", content: followUp.previous }],
    }));
    assert.equal(result?.procedure.id, procedureIds.passport);
    assert.ok(result?.sections.some((section) => section.section === "fees"));
  }
});

test("validates the generated response shape strictly", () => {
  assert.equal(JSON.stringify(GEMINI_ANSWER_SCHEMA).includes("additionalProperties"), false);
  const validAnswer: AssistantAnswer = {
    directAnswer: "الجواب",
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
  assert.equal(isAssistantAnswer(validAnswer), true);
  assert.equal(isAssistantAnswer({ ...validAnswer, unexpected: "HTML" }), false);
  assert.equal(isAssistantAnswer({ ...validAnswer, requiredDocuments: "<script>" }), false);
});

test("sends only retrieved local context to Gemini for Darija, Arabic, and French questions", async () => {
  const originalFetch = globalThis.fetch;
  const originalApiKey = process.env.GEMINI_API_KEY;
  const sentRequests: Array<{ url: string; body: Record<string, unknown> }> = [];
  process.env.GEMINI_API_KEY = "test-key-not-a-real-secret";

  globalThis.fetch = async (input, init) => {
    const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
    sentRequests.push({ url: String(input), body });
    const userContent = JSON.stringify(body.contents);
    const askingAboutLaw = userContent.includes("fondement juridique");
    const responseAnswer: AssistantAnswer = {
      directAnswer: askingAboutLaw
        ? "Cette information ne figure pas dans les données actuellement chargées."
        : "Les frais source sont 500 dirhams.",
      procedureTitle: null,
      explanation: "",
      requiredDocuments: [],
      conditionalRequirements: [],
      receivingAdministration: null,
      processingAdministration: null,
      fees: askingAboutLaw ? null : "واجبات التمبر: 500 درهم",
      processingDuration: null,
      unavailableInformation: askingAboutLaw
        ? ["Les références juridiques ne sont pas présentes dans les données chargées."]
        : [],
      followUpQuestions: ["Voulez-vous connaître les délais ?"],
    };
    return new Response(JSON.stringify({
      candidates: [{ content: { parts: [{ text: JSON.stringify(responseAnswer) }] } }],
    }), { status: 200, headers: { "Content-Type": "application/json" } });
  };

  try {
    const questions = [
      { message: "شحال ثمن جواز السفر البيومتري؟", language: "darija" as const },
      { message: "ما رسوم جواز السفر البيومتري؟", language: "arabic" as const },
      { message: "Quel est le prix du passeport biométrique ?", language: "french" as const },
    ];
    for (const question of questions) {
      const response = await answerWithRag(request(question.message, { language: question.language }));
      assert.equal(response.answer.procedureTitle, procedures[2].title);
      assert.equal(response.answer.fees, "واجبات التمبر: 500 درهم");
    }
    const missingAnswer = await answerWithRag(request(
      "Quel est le fondement juridique du passeport biométrique ?",
      { language: "french" },
    ));
    assert.match(missingAnswer.message, /ne figure pas dans les données actuellement chargées/u);
    assert.equal(missingAnswer.answer.fees, null);
    assert.deepEqual(missingAnswer.answer.unavailableInformation, []);

    assert.equal(sentRequests.length, questions.length + 1);
    for (const sent of sentRequests.slice(0, questions.length)) {
      assert.match(sent.url, /^https:\/\/generativelanguage\.googleapis\.com\//u);
      const serialized = JSON.stringify(sent.body);
      assert.match(serialized, /Retrieved local sections from jsons\/data\.json/u);
      assert.match(serialized, /500 درهم/u);
      assert.doesNotMatch(serialized, /منحة الوفاة لفائدة المتقاعدين المؤمنين/u);
      assert.doesNotMatch(serialized, /supabase|cohere|idarati/iu);
      assert.equal(
        (sent.body.generationConfig as Record<string, unknown>).responseMimeType,
        "application/json",
      );
    }
    const legalQuestionBody = sentRequests.at(-1)?.body;
    const legalQuestionContent = (legalQuestionBody?.contents as Array<{ parts: Array<{ text: string }> }>).at(-1)?.parts[0].text;
    const localContext = legalQuestionContent?.split("Retrieved local sections from jsons/data.json:\n")[1] ?? "";
    assert.doesNotMatch(localContext, /legal reference|référence juridique|fondement juridique/iu);
  } finally {
    globalThis.fetch = originalFetch;
    if (originalApiKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalApiKey;
  }
});

