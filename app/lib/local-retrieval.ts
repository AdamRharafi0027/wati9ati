import "server-only";

import type { AssistantRequest } from "./assistant";
import { getLocalProcedures, type LocalProcedure } from "./local-procedure-data";

export type LocalSection =
  | "overview"
  | "documents"
  | "fees"
  | "duration"
  | "receiving-administration"
  | "delivering-administration"
  | "processing-administration"
  | "other-details";

export interface RetrievedSection {
  procedureId: string;
  procedureTitle: string;
  section: LocalSection;
  text: string;
  documentTitle?: string;
  condition?: string | null;
}

export interface LocalRetrievalResult {
  procedure: LocalProcedure;
  sections: RetrievedSection[];
}

interface IndexedSection extends RetrievedSection {
  terms: string[];
  length: number;
}

const stopWords = [
  "انا", "انت", "انتم", "هذا", "هذه", "ذلك", "شنو", "اشنو", "كيف", "كيفاش", "واش",
  "يمكنني", "يمكن", "الحصول", "احصل", "استخراج", "كيفية", "اريد", "احتاج", "أحتاج", "نقدر",
  "ناخد", "ندير", "خاصني", "بغيت", "ليا", "عندي", "عند", "على", "من", "في", "عن", "إلى",
  "الى", "هو", "هي", "لي", "ما", "لا", "هل", "كم", "ماذا", "ماهي", "و", "او", "the", "what", "how", "for",
  "to", "my", "is", "are", "a", "an", "and", "or", "of", "in", "on", "le", "la", "les",
  "de", "des", "du", "un", "une", "est", "et", "pour", "quoi", "comment", "combien",
  "ديال", "غادي", "باش", "دابا", "نعرف", "نمشي",
];

const darijaLatinWords: Record<string, string> = {
  achno: "اشنو",
  afak: "عفاك",
  ashno: "اشنو",
  bach: "باش",
  bghit: "بغيت",
  bghiti: "بغيت",
  bghina: "بغيت",
  bita9a: "بطاقة",
  bitaqa: "بطاقة",
  "3afak": "عفاك",
  "3tini": "عطيني",
  ga3: "جميع",
  ch7al: "شحال",
  chhal: "شحال",
  chno: "شنو",
  chnou: "شنو",
  dayer: "داير",
  dayra: "دايرة",
  dial: "ديال",
  dyal: "ديال",
  fin: "فين",
  flous: "الثمن",
  ghadi: "غادي",
  hiya: "هي",
  jawaz: "جواز",
  kay3alj: "كيعالج",
  kayst9bl: "كيستقبل",
  kaysst9bl: "كيستقبل",
  kifach: "كيفاش",
  kifash: "كيفاش",
  kidayr: "كيداير",
  kidayra: "كيدايرة",
  khas: "خاصني",
  khasni: "خاصني",
  khass: "خاصني",
  khassni: "خاصني",
  labas: "لاباس",
  li: "لي",
  lpass: "passport",
  lpasseport: "passeport",
  lpassport: "passport",
  lwr9: "الوثائق",
  lwra9: "الوثائق",
  n5od: "ناخد",
  n9der: "نقدر",
  n9dr: "نقدر",
  n3ref: "نعرف",
  nakhod: "ناخد",
  ndir: "ندير",
  nstanna: "نتسنى",
  ntsenna: "نتسنى",
  ntssna: "نتسنى",
  sh7al: "شحال",
  shhal: "شحال",
  shno: "شنو",
  shkon: "شكون",
  ta3rif: "تعريف",
  t3rif: "تعريف",
  taman: "الثمن",
  tamane: "الثمن",
  thaman: "الثمن",
  watani: "وطني",
  wataniya: "وطنية",
  wra9: "الوثائق",
  wraq: "الوثائق",
  wara9: "الوثائق",
  waraq: "الوثائق",
  wa9t: "وقت",
  wach: "واش",
  wash: "واش",
};

const conceptSynonyms = [
  ["البطاقة الوطنية للتعريف", "البطاقة الوطنية", "بطاقة التعريف", "بطاقة وطنية", "carte nationale", "carte d identite", "cnie", "national identity card"],
  ["شهادة الإقامة", "شهادة السكن", "شهادة السكنى", "attestation de residence", "certificat de residence"],
  ["شهادة التسجيل القنصلي", "شهادة تسجيل قنصلي", "التسجيل القنصلي", "التسجيل بالقنصلية", "consular registration certificate"],
  ["رسم الولادة", "شهادة الميلاد", "acte de naissance", "birth certificate"],
  ["جواز السفر", "جواز", "passeport", "passport"],
  ["الوثائق", "الوثايق", "وثائق", "وثايق", "وثيقة", "documents", "document", "pieces justificatives"],
  ["الثمن", "التكلفة", "واجبات", "الرسوم", "fees", "fee", "price", "cost", "prix", "cout", "frais"],
  ["المدة", "الاجل", "التأخير", "التسليم", "مدة المعالجة", "delay", "duration", "delai", "temps de traitement"],
  ["الاستقبال", "استلام", "تستقبل", "ايداع", "receiving", "reception", "depot", "depot de la demande"],
  ["المعالجة", "يعالج", "المكلفة", "مسؤولة", "processing", "in charge", "administration chargee"],
  ["القاصرين", "قاصر", "طفل", "الاطفال", "mineur", "mineurs", "enfant", "minor", "minors"],
  ["المغاربة المقيمين بالخارج", "مقيمين بالخارج", "marocains residant a l etranger", "living abroad"],
];

const allDocumentsPattern = /(?:جميع|كل|لائحة|كافة|all|toutes?|liste complète|liste complete|documents? requis)/iu;
const documentQuestionPattern = /(?:وثائق|وثايق|وثيقة|وثيقه|documents?|pieces justificatives|مستندات)/iu;
const referenceFollowUpPattern = /(?:هاد|هذا|هذه|ذلك|هادي|them|those|cette|ces|ça|ca|its|it)/iu;

function normalizeText(value: string) {
  const normalized = value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLocaleLowerCase("ar-MA")
    .replace(/[أإآٱ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
  return normalized
    .split(/\s+/u)
    .filter((term) => term !== "l")
    .map((term) => darijaLatinWords[term] ?? term)
    .join(" ");
}

const normalizedStopWords = new Set(stopWords.map(normalizeText));

function tokenize(value: string) {
  return normalizeText(value)
    .split(/\s+/u)
    .filter((term) => term.length > 1 && !normalizedStopWords.has(term));
}

function containsPhraseWithPrefixes(question: string, phrase: string) {
  const questionTerms = normalizeText(question).split(/\s+/u);
  const phraseTerms = normalizeText(phrase).split(/\s+/u);
  const firstTerm = phraseTerms[0];
  return questionTerms.some((questionTerm, index) => (
    (
      questionTerm.endsWith(firstTerm)
      || (firstTerm.startsWith("ال") && questionTerm.endsWith(firstTerm.slice(1)))
    )
    && phraseTerms.every((phraseTerm, offset) => (
      offset === 0
        ? questionTerms[index + offset].endsWith(phraseTerm)
          || (phraseTerm.startsWith("ال") && questionTerms[index + offset].endsWith(phraseTerm.slice(1)))
        : questionTerms[index + offset] === phraseTerm
    ))
  ));
}

function addIntentTerms(question: string, terms: Set<string>) {
  const normalized = normalizeText(question);
  for (const group of conceptSynonyms) {
    if (group.some((phrase) => containsPhraseWithPrefixes(normalized, phrase))) {
      for (const phrase of group) {
        for (const term of tokenize(phrase)) terms.add(term);
      }
    }
  }
  if (/(?:شحال|بشحال|كلفة|كم السعر|combien|co[uû]te|how much)/iu.test(normalized)) {
    ["fees", "price", "cost", "frais", "الثمن", "التكلفة"].forEach((term) => terms.add(term));
  }
  if (/(?:شحال.*(?:نتسنى|نستنى)|امتى|متى|مدة|أجل|اجل|كم.*(?:يوم|مدة)|combien de temps|délai|delai|how long)/iu.test(normalized)) {
    ["duration", "delay", "delai", "مدة", "الأجل", "اجل"].forEach((term) => terms.add(term));
  }
  if (/(?:فين|أين|من.*(?:يتلقى|يستقبل)|يستقبل|كيستقبل|الاستقبال|recevoir|reception|where.*(?:submit|receive))/iu.test(normalized)) {
    ["receiving", "reception", "استقبال", "استلام"].forEach((term) => terms.add(term));
  }
  if (/(?:من.*(?:يعالج|مسؤول)|شكون.*كيعالج|كيعالج|المعالجة|المكلفة|processing|in charge|who.*process)/iu.test(normalized)) {
    ["processing", "charge", "معالجة", "المكلفة"].forEach((term) => terms.add(term));
  }
  return terms;
}

function procedureLabel(procedure: LocalProcedure) {
  return `Procedure: ${procedure.title} (ID: ${procedure.id})`;
}

function makeSections(procedure: LocalProcedure): RetrievedSection[] {
  const label = procedureLabel(procedure);
  const sections: RetrievedSection[] = [];

  sections.push({
    procedureId: procedure.id,
    procedureTitle: procedure.title,
    section: "overview",
    text: [
      label,
      `Section: procedure overview / معلومات الإجراء`,
      procedure.description ? `Description: ${procedure.description}` : "",
    ].filter(Boolean).join("\n"),
  });

  for (const document of procedure.documents) {
    sections.push({
      procedureId: procedure.id,
      procedureTitle: procedure.title,
      section: "documents",
      documentTitle: document.title,
      condition: document.condition,
      text: [
        label,
        "Section: required documents / الوثائق المطلوبة",
        `Document: ${document.title}`,
        document.condition ? `Condition / applies to: ${document.condition}` : "",
      ].filter(Boolean).join("\n"),
    });
  }

  const addValueSection = (
    section: LocalSection,
    labelText: string,
    values: string[],
  ) => {
    if (values.length === 0) return;
    sections.push({
      procedureId: procedure.id,
      procedureTitle: procedure.title,
      section,
      text: `${label}\nSection: ${labelText}\n${labelText}: ${values.join("; ")}`,
    });
  };

  addValueSection("fees", "fees / cost / price / التكلفة والرسوم", procedure.fees ? [procedure.fees] : []);
  addValueSection("duration", "processing time / delay / المدة والأجل", procedure.delay ? [procedure.delay] : []);
  addValueSection(
    "receiving-administration",
    "administration receiving the request / الإدارة المستقبلة للطلب",
    procedure.receivingAdministrations,
  );
  addValueSection(
    "delivering-administration",
    "administration delivering the document / الإدارة المسلمة للوثيقة",
    procedure.deliveringAdministrations,
  );
  addValueSection(
    "processing-administration",
    "administration responsible for processing / الإدارة المكلفة بالمعالجة",
    procedure.processingAdministration ? [procedure.processingAdministration] : [],
  );
  addValueSection("other-details", "other procedure details / تفاصيل أخرى", procedure.otherDetails);
  return sections;
}

let cachedSections: IndexedSection[] = [];
let cachedDocumentFrequency = new Map<string, number>();
let cachedAverageLength = 0;
let cachedProcedureList: LocalProcedure[] | null = null;

function getIndex(): IndexedSection[] {
  const procedures = getLocalProcedures();
  if (cachedSections.length > 0 && cachedProcedureList === procedures) return cachedSections;

  const sections = procedures.flatMap(makeSections).map((section) => {
    const terms = tokenize(`${section.procedureTitle} ${section.section} ${section.text}`);
    return { ...section, terms, length: terms.length };
  });
  const documentFrequency = new Map<string, number>();
  for (const section of sections) {
    for (const term of new Set(section.terms)) {
      documentFrequency.set(term, (documentFrequency.get(term) ?? 0) + 1);
    }
  }
  cachedSections = sections;
  cachedDocumentFrequency = documentFrequency;
  cachedAverageLength = sections.reduce((total, section) => total + section.length, 0) / sections.length;
  cachedProcedureList = procedures;
  return sections;
}

function searchQuestion(request: AssistantRequest) {
  const previousUserMessage = [...request.history].reverse().find((message) => message.role === "user");
  const needsContext = request.message.trim().split(/\s+/u).length <= 8
    || referenceFollowUpPattern.test(request.message);
  return needsContext && previousUserMessage
    ? `${previousUserMessage.content}\n${request.message}`
    : request.message;
}

function sectionScore(section: IndexedSection, queryTerms: Set<string>, sectionCount: number) {
  const termFrequencies = new Map<string, number>();
  for (const term of section.terms) {
    termFrequencies.set(term, (termFrequencies.get(term) ?? 0) + 1);
  }

  let score = 0;
  for (const term of queryTerms) {
    const frequency = termFrequencies.get(term) ?? 0;
    if (frequency === 0) continue;
    const documentFrequency = cachedDocumentFrequency.get(term) ?? 0;
    const inverseDocumentFrequency = Math.log(
      1 + (sectionCount - documentFrequency + 0.5) / (documentFrequency + 0.5),
    );
    const denominator = frequency + 1.2 * (0.25 + 0.75 * section.length / Math.max(cachedAverageLength, 1));
    score += inverseDocumentFrequency * (frequency * 2.2) / denominator;
  }
  return score;
}

function procedureQuestionBoost(question: string, procedure: LocalProcedure) {
  const normalizedQuestion = normalizeText(question);
  const normalizedTitle = normalizeText(procedure.title);
  if (normalizedTitle.length > 5 && containsPhraseWithPrefixes(normalizedQuestion, normalizedTitle)) return 5;

  const asksForIdentityCard = [
    "البطاقة الوطنية",
    "بطاقة التعريف",
    "بطاقة وطنية",
    "cnie",
    "carte nationale",
    "carte d identite",
    "national identity card",
  ].some((phrase) => containsPhraseWithPrefixes(normalizedQuestion, phrase));
  const asksForPassport = /(?:جواز السفر|passeport|passport)/u.test(normalizedQuestion);
  if (
    asksForIdentityCard
    && !asksForPassport
    && normalizedTitle.includes(normalizeText("البطاقة الوطنية للتعريف"))
  ) {
    return 16;
  }
  return 0;
}

function procedureTitleEvidence(procedure: LocalProcedure, queryTerms: Set<string>) {
  const titleTerms = new Set(tokenize(procedure.title));
  return [...queryTerms].filter((term) => titleTerms.has(term)).length;
}

function procedureDocumentEvidence(procedure: LocalProcedure, question: string) {
  const normalizedQuestion = normalizeText(question);
  const variants = [tokenize(question)];
  for (const group of conceptSynonyms) {
    if (group.some((phrase) => normalizedQuestion.includes(normalizeText(phrase)))) {
      variants.push(...group.map(tokenize));
    }
  }

  return procedure.documents.reduce((bestScore, document) => {
    const documentTerms = new Set(tokenize(document.title));
    const documentScore = variants.reduce((bestVariantScore, variant) => {
      if (variant.length === 0) return bestVariantScore;
      const overlap = variant.filter((term) => documentTerms.has(term)).length;
      const score = overlap === 0 ? 0 : (overlap / variant.length) * 10 + Math.min(overlap, 3) * 0.2;
      return Math.max(bestVariantScore, score);
    }, 0);
    return Math.max(bestScore, documentScore);
  }, 0);
}

function requestsAllDocuments(question: string) {
  const normalized = normalizeText(question);
  return allDocumentsPattern.test(normalized) && documentQuestionPattern.test(normalized);
}

function requestedSectionTypes(question: string): Set<LocalSection> {
  const normalized = normalizeText(question);
  const requested = new Set<LocalSection>();
  if (/(?:شحال|بشحال|ثمن|الثمن|رسوم|تكلفة|كلفة|واجبات|fee|fees|price|cost|prix|frais)/iu.test(normalized)) {
    requested.add("fees");
  }
  if (/(?:مدة|أجل|اجل|تأخير|وقت|تسنى|نتسنى|delay|duration|délai|delai|how long|combien de temps)/iu.test(normalized)) {
    requested.add("duration");
  }
  if (/(?:استقبال|يستقبل|كيستقبل|تستقبل|استلام|ايداع|إيداع|فين|أين|receiving|reception|déposer|deposer|submit)/iu.test(normalized)) {
    requested.add("receiving-administration");
  }
  if (/(?:معالجة|يعالج|كيعالج|المكلفة|مسؤولة|processing|in charge|process)/iu.test(normalized)) {
    requested.add("processing-administration");
  }
  return requested;
}

export function retrieveLocalSections(request: AssistantRequest): LocalRetrievalResult | null {
  const sections = getIndex();
  const query = searchQuestion(request);
  const queryTerms = addIntentTerms(query, new Set(tokenize(query)));
  const procedures = getLocalProcedures();

  if (request.procedureId) {
    const requestedProcedure = procedures.find((procedure) => procedure.id === request.procedureId);
    if (requestedProcedure) {
      const requestedSections = sections.filter((section) => section.procedureId === requestedProcedure.id);
      const needAllDocuments = requestsAllDocuments(request.message);
      const requestedTypes = requestedSectionTypes(query);
      const rankedSections = requestedSections
        .map((section) => ({ section, score: sectionScore(section, queryTerms, sections.length) }))
        .sort((left, right) => right.score - left.score);
      const relevantSections = rankedSections.filter((section) => (
        section.section.section === "overview" || section.score > 0
      )).slice(0, 7);
      const selectedSections: RetrievedSection[] = needAllDocuments
        ? requestedSections.filter((section) => section.section === "overview" || section.section === "documents")
        : [
          ...relevantSections.map(({ section }) => section),
          ...requestedSections.filter((section) => requestedTypes.has(section.section)),
        ].filter((section, index, matches) => (
          matches.findIndex((entry) => entry === section) === index
        ));
      return {
        procedure: requestedProcedure,
        sections: selectedSections,
      };
    }
  }
  if (queryTerms.size === 0) return null;

  const scored = sections
    .map((section) => ({ section, score: sectionScore(section, queryTerms, sections.length) }))
    .filter((result) => result.score > 0);
  if (scored.length === 0) return null;

  const candidates = procedures.map((procedure) => {
    const matches = scored.filter((result) => result.section.procedureId === procedure.id);
    const bestSectionScore = matches.reduce((best, result) => Math.max(best, result.score), 0);
    const titleEvidence = procedureTitleEvidence(procedure, queryTerms);
    const documentEvidence = procedureDocumentEvidence(procedure, query);
    const titleMatch = containsPhraseWithPrefixes(query, procedure.title);
    return {
      procedure,
      matches,
      titleEvidence,
      documentEvidence,
      titleMatch,
      score: bestSectionScore
        + (titleEvidence * 0.8)
        + procedureQuestionBoost(query, procedure)
        + (titleMatch ? 20 : 0)
        + documentEvidence,
    };
  }).filter((candidate) => candidate.matches.length > 0 || candidate.titleMatch)
    .sort((left, right) => Number(right.titleMatch) - Number(left.titleMatch) || right.score - left.score);

  const best = candidates[0];
  if (
    !best
    || (!best.titleMatch && best.score < 0.65)
    || (!best.titleMatch && best.titleEvidence === 0 && best.documentEvidence < 4)
  ) return null;
  if (candidates[1] && best.score - candidates[1].score < 0.08 && !best.titleMatch && !procedureQuestionBoost(query, best.procedure)) {
    return null;
  }

  const needAllDocuments = requestsAllDocuments(request.message);
  const requestedTypes = requestedSectionTypes(query);
  const allProcedureSections = sections.filter((section) => section.procedureId === best.procedure.id);
  const selectedSections: RetrievedSection[] = needAllDocuments
    ? allProcedureSections.filter((section) => (
      section.section === "overview" || section.section === "documents"
    ))
    : [
      ...best.matches.slice(0, 7).map(({ section }) => section),
      ...best.matches.filter(({ section }) => requestedTypes.has(section.section)).map(({ section }) => section),
    ].filter((match, index, matches) => (
      matches.findIndex((entry) => entry === match) === index
    ));
  if (selectedSections.length === 0 && best.titleMatch) {
    const overview = allProcedureSections.find((section) => section.section === "overview");
    if (overview) selectedSections.push(overview);
  }

  return {
    procedure: best.procedure,
    sections: selectedSections,
  };
}
