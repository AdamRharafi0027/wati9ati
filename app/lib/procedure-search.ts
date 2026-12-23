import type { ProcedureCardData } from "../data/procedure-types";

const searchSynonymGroups = [
  {
    aliases: [
      "البطاقة الوطنية",
      "بطاقة وطنية",
      "بطاقة التعريف",
      "البطاقة ديال التعريف",
      "بطاقة التعريف الوطنية",
      "البطاقة الوطنية للتعريف",
      "cin",
      "cni",
      "cnie",
      "carte nationale d'identite",
      "carte nationale",
      "carte d'identite",
      "identity card",
      "national id",
      "bitaqa wataniya",
      "bita9a wataniya",
      "carte",
    ],
    procedureTerms: ["البطاقة الوطنية للتعريف"],
  },
  {
    aliases: [
      "عقد الازدياد",
      "الازدياد",
      "عقد الولادة",
      "رسم الولادة",
      "شهادة الميلاد",
      "acte de naissance",
      "acte naissance",
      "certificat de naissance",
      "birth certificate",
      "birth record",
      "3aqd lzdyad",
      "3aqd azdiad",
      "3a9d lzdyad",
    ],
    procedureTerms: ["رسم الولادة"],
  },
  {
    aliases: [
      "شهادة الحياة",
      "اثبات الحياة",
      "شهادة حياه",
      "certificat de vie",
      "life certificate",
      "proof of life",
      "chahadat l7ayat",
      "chahada lhayat",
    ],
    procedureTerms: ["شهادة الحياة"],
  },
  {
    aliases: [
      "عقد الزواج",
      "عقد زواج",
      "الزواج",
      "acte de mariage",
      "marriage certificate",
      "marriage contract",
      "3aqd zwaj",
      "3aqd zawaj",
    ],
    procedureTerms: ["عقد الزواج"],
  },
];

export function normalizeProcedureSearch(value: string) {
  return value
    .normalize("NFKD")
    .toLocaleLowerCase()
    .replace(/[\u0300-\u036f\u064b-\u065f\u0670\u0640]/gu, "")
    .replace(/[أإآ]/gu, "ا")
    .replace(/ى/gu, "ي")
    .replace(/ة/gu, "ه")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/gu, " ")
    .trim();
}

export function searchProcedures(procedures: ProcedureCardData[], query: string) {
  const normalizedQuery = normalizeProcedureSearch(query);
  if (!normalizedQuery) return procedures;

  const searchTerms = new Set([normalizedQuery]);
  if (normalizedQuery.length >= 3) {
    for (const group of searchSynonymGroups) {
      if (group.aliases.some((alias) => {
        const normalizedAlias = normalizeProcedureSearch(alias);
        return normalizedQuery.includes(normalizedAlias) || normalizedAlias.includes(normalizedQuery);
      })) {
        for (const term of group.procedureTerms) {
          searchTerms.add(normalizeProcedureSearch(term));
        }
      }
    }
  }

  return procedures.filter((procedure) => {
    const searchableText = normalizeProcedureSearch(
      `${procedure.title} ${procedure.administrationTitle ?? ""} ${procedure.description ?? ""}`,
    );
    return [...searchTerms].some((term) => searchableText.includes(term));
  });
}
