export interface ProcedureCardData {
  id: string;
  title: string;
  administrationTitle: string | null;
  description: string | null;
}

export interface ProcedureDirectoryPayload {
  procedures: ProcedureCardData[];
}
