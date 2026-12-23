export type AssistantLanguage = "darija" | "arabic" | "french";

export type AssistantSection =
  | "documents"
  | "receivingDepartment"
  | "processingDepartment"
  | "duration"
  | "cost"
  | "legalReferences";

export interface AssistantHistoryMessage {
  role: "assistant" | "user";
  content: string;
}

export interface AssistantRequest {
  message: string;
  language: AssistantLanguage;
  history: AssistantHistoryMessage[];
  procedureId?: string;
  section?: AssistantSection;
}

export interface AssistantOfficialSource {
  label: string;
  value: string;
  available: boolean;
}

export interface AssistantDocumentRequirement {
  title: string;
  condition: string | null;
}

export interface AssistantConditionalRequirement {
  requirement: string;
  appliesTo: string;
}

export interface AssistantAnswer {
  directAnswer: string;
  procedureTitle: string | null;
  explanation: string;
  requiredDocuments: AssistantDocumentRequirement[];
  conditionalRequirements: AssistantConditionalRequirement[];
  receivingAdministration: string | null;
  processingAdministration: string | null;
  fees: string | null;
  processingDuration: string | null;
  unavailableInformation: string[];
  followUpQuestions: string[];
}

export interface AssistantResponse {
  message: string;
  mode: "rag" | "conversation";
  answer: AssistantAnswer;
  sources: AssistantOfficialSource[];
}
