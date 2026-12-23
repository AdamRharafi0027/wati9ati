import { cacheLife } from "next/cache";
import type { ProcedureCardData } from "../data/procedure-types";
import type { IdaratiProcedureSummary } from "./procedures-api";
import {
  fetchProcedureDocuments,
  fetchProcedureList,
  type IdaratiProcedureDocument,
} from "./procedures-api";

export function toProcedureCardData(procedure: IdaratiProcedureSummary): ProcedureCardData {
  return {
    id: procedure.id,
    title: procedure.title.trim(),
    administrationTitle: procedure.administrationTitle.trim(),
    description: null,
  };
}

export async function getCachedProcedureList(): Promise<IdaratiProcedureSummary[]> {
  "use cache";
  cacheLife("minutes");

  return fetchProcedureList();
}

export async function getCachedProcedureDocuments(id: string): Promise<IdaratiProcedureDocument[]> {
  "use cache";
  cacheLife("hours");

  return fetchProcedureDocuments(id);
}

export async function getProcedureDirectory(): Promise<ProcedureCardData[]> {
  const procedures = await getCachedProcedureList();
  return procedures.map(toProcedureCardData);
}

export type ProcedureDirectoryResult =
  | { procedures: ProcedureCardData[]; error: null }
  | { procedures: null; error: string };

export function getProcedureDirectoryResult(): Promise<ProcedureDirectoryResult> {
  return getProcedureDirectory()
    .then((procedures) => ({ procedures, error: null }))
    .catch((error: unknown) => {
      console.error("Could not load the Idarati procedure directory.", error);
      return {
        procedures: null,
        error: "دليل الإجراءات غير متاح حالياً. يرجى المحاولة لاحقاً.",
      };
    });
}
