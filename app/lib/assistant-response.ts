import type {
  AssistantAnswer,
  AssistantConditionalRequirement,
  AssistantDocumentRequirement,
} from "./assistant";

const stringSchema = { type: "STRING" };
const nullableStringSchema = { type: "STRING", nullable: true };

export const GEMINI_ANSWER_SCHEMA = {
  type: "OBJECT",
  properties: {
    directAnswer: stringSchema,
    procedureTitle: nullableStringSchema,
    explanation: stringSchema,
    requiredDocuments: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: stringSchema,
          condition: nullableStringSchema,
        },
        required: ["title", "condition"],
      },
    },
    conditionalRequirements: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          requirement: stringSchema,
          appliesTo: stringSchema,
        },
        required: ["requirement", "appliesTo"],
      },
    },
    receivingAdministration: nullableStringSchema,
    processingAdministration: nullableStringSchema,
    fees: nullableStringSchema,
    processingDuration: nullableStringSchema,
    unavailableInformation: { type: "ARRAY", items: stringSchema },
    followUpQuestions: { type: "ARRAY", items: stringSchema },
  },
  required: [
    "directAnswer",
    "procedureTitle",
    "explanation",
    "requiredDocuments",
    "conditionalRequirements",
    "receivingAdministration",
    "processingAdministration",
    "fees",
    "processingDuration",
    "unavailableInformation",
    "followUpQuestions",
  ],
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasExactKeys(value: Record<string, unknown>, expected: string[]) {
  const keys = Object.keys(value);
  return keys.length === expected.length && expected.every((key) => key in value);
}

function isBoundedString(value: unknown, maximum: number, allowEmpty = false): value is string {
  return typeof value === "string"
    && value.length <= maximum
    && (allowEmpty || value.trim().length > 0);
}

function isNullableString(value: unknown, maximum: number): value is string | null {
  return value === null || isBoundedString(value, maximum);
}

function isDocumentRequirement(value: unknown): value is AssistantDocumentRequirement {
  return isRecord(value)
    && hasExactKeys(value, ["title", "condition"])
    && isBoundedString(value.title, 500)
    && isNullableString(value.condition, 300);
}

function isConditionalRequirement(value: unknown): value is AssistantConditionalRequirement {
  return isRecord(value)
    && hasExactKeys(value, ["requirement", "appliesTo"])
    && isBoundedString(value.requirement, 500)
    && isBoundedString(value.appliesTo, 300);
}

function isStringList(value: unknown, maxItems: number, maxLength: number) {
  return Array.isArray(value)
    && value.length <= maxItems
    && value.every((item) => isBoundedString(item, maxLength));
}

export function isAssistantAnswer(value: unknown): value is AssistantAnswer {
  return isRecord(value)
    && hasExactKeys(value, [
      "directAnswer",
      "procedureTitle",
      "explanation",
      "requiredDocuments",
      "conditionalRequirements",
      "receivingAdministration",
      "processingAdministration",
      "fees",
      "processingDuration",
      "unavailableInformation",
      "followUpQuestions",
    ])
    && isBoundedString(value.directAnswer, 3000)
    && isNullableString(value.procedureTitle, 300)
    && isBoundedString(value.explanation, 3000, true)
    && Array.isArray(value.requiredDocuments)
    && value.requiredDocuments.length <= 40
    && value.requiredDocuments.every(isDocumentRequirement)
    && Array.isArray(value.conditionalRequirements)
    && value.conditionalRequirements.length <= 40
    && value.conditionalRequirements.every(isConditionalRequirement)
    && isNullableString(value.receivingAdministration, 500)
    && isNullableString(value.processingAdministration, 500)
    && isNullableString(value.fees, 500)
    && isNullableString(value.processingDuration, 500)
    && isStringList(value.unavailableInformation, 20, 300)
    && isStringList(value.followUpQuestions, 5, 300);
}

export function parseAssistantAnswer(raw: string): AssistantAnswer {
  let value: unknown;
  try {
    value = JSON.parse(raw) as unknown;
  } catch {
    throw new Error("Gemini did not return valid JSON.");
  }
  if (!isAssistantAnswer(value)) {
    throw new Error("Gemini returned a response that does not match the assistant schema.");
  }
  return value;
}
