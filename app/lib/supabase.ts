import { createClient, type SupabaseClient } from "@supabase/supabase-js";

export const PROCEDURE_EMBEDDING_DIMENSIONS = 1024;

export type ProcedureSectionRow = {
  id: string;
  procedure_id: string;
  procedure_title: string;
  section_type: string;
  content: string;
  source_url: string;
  content_hash: string;
  embedding: number[];
  updated_at: string;
}

export type ProcedureSectionContent = Omit<ProcedureSectionRow, "embedding" | "updated_at">;
export type ProcedureSectionInsert = Omit<ProcedureSectionRow, "updated_at"> & { updated_at?: string };
export type ProcedureSectionMatch = Pick<
  ProcedureSectionRow,
  "id" | "procedure_id" | "procedure_title" | "section_type" | "content" | "source_url"
> & {
  similarity: number;
};

interface Database {
  public: {
    Tables: {
      procedure_sections: {
        Row: ProcedureSectionRow;
        Insert: ProcedureSectionInsert;
        Update: Partial<ProcedureSectionInsert>;
        Relationships: [];
      };
    };
    Views: Record<string, never>;
    Functions: {
      match_procedure_sections: {
        Args: {
          query_embedding: number[];
          match_count?: number;
          filter_procedure_id?: string | null;
        };
        Returns: ProcedureSectionMatch[];
      };
      prune_procedure_sections: {
        Args: { active_section_ids: string[] };
        Returns: undefined;
      };
    };
    Enums: Record<string, never>;
    CompositeTypes: Record<string, never>;
  };
}

export class SupabaseDatabaseError extends Error {
  constructor(
    message: string,
    readonly status = 502,
  ) {
    super(message);
    this.name = "SupabaseDatabaseError";
  }
}

let client: SupabaseClient<Database> | undefined;

export function isSupabaseConfigured() {
  const url = process.env.SUPABASE_URL?.trim();
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !key || key.startsWith("sb_publishable_")) return false;

  try {
    const parsedUrl = new URL(url);
    return parsedUrl.protocol === "https:" || parsedUrl.protocol === "http:";
  } catch {
    return false;
  }
}

export function getSupabaseClient() {
  if (client) return client;

  const url = process.env.SUPABASE_URL?.trim();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceRoleKey) {
    throw new SupabaseDatabaseError(
      "SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY must be configured on the server.",
      503,
    );
  }
  if (serviceRoleKey.startsWith("sb_publishable_")) {
    throw new SupabaseDatabaseError(
      "SUPABASE_SERVICE_ROLE_KEY must be a server-only secret/service-role key, not a publishable key.",
      503,
    );
  }

  let parsedUrl: URL;
  try {
    parsedUrl = new URL(url);
  } catch {
    throw new SupabaseDatabaseError("SUPABASE_URL must be a valid URL.", 503);
  }
  if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
    throw new SupabaseDatabaseError("SUPABASE_URL must use HTTP or HTTPS.", 503);
  }

  client = createClient<Database>(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      detectSessionInUrl: false,
      persistSession: false,
    },
  });
  return client;
}

function throwDatabaseError(operation: string, error: { code?: string; message: string }): never {
  console.error(`Supabase ${operation} failed.`, {
    code: error.code,
    message: error.message,
  });
  throw new SupabaseDatabaseError(
    `Supabase ${operation} failed: ${error.message}`,
    error.code === "429" ? 429 : 502,
  );
}

export async function searchProcedureSections(
  queryEmbedding: number[],
  procedureId?: string,
  matchCount = 5,
): Promise<ProcedureSectionMatch[]> {
  if (queryEmbedding.length !== PROCEDURE_EMBEDDING_DIMENSIONS
    || !queryEmbedding.every((value) => Number.isFinite(value))) {
    throw new SupabaseDatabaseError(
      `The query embedding must contain ${PROCEDURE_EMBEDDING_DIMENSIONS} finite numbers.`,
      400,
    );
  }

  const { data, error } = await getSupabaseClient()
    .rpc("match_procedure_sections", {
      query_embedding: queryEmbedding,
      match_count: matchCount,
      filter_procedure_id: procedureId ?? null,
    });
  if (error) throwDatabaseError("vector search", error);
  return data;
}

export async function getProcedureSectionHashes(): Promise<Map<string, string>> {
  const existing = new Map<string, string>();
  const pageSize = 1000;

  for (let offset = 0; ; offset += pageSize) {
    const { data, error } = await getSupabaseClient()
      .from("procedure_sections")
      .select("id, content_hash")
      .order("id")
      .range(offset, offset + pageSize - 1);
    if (error) throwDatabaseError("section hash lookup", error);

    for (const section of data) existing.set(section.id, section.content_hash);
    if (data.length < pageSize) return existing;
  }
}

export async function upsertProcedureSections(sections: ProcedureSectionInsert[]) {
  const batchSize = 100;
  const timestamp = new Date().toISOString();

  for (let offset = 0; offset < sections.length; offset += batchSize) {
    const batch = sections.slice(offset, offset + batchSize).map((section) => ({
      ...section,
      updated_at: timestamp,
    }));
    const { error } = await getSupabaseClient()
      .from("procedure_sections")
      .upsert(batch, { onConflict: "id" });
    if (error) throwDatabaseError("section upsert", error);
  }
}

export async function pruneProcedureSections(activeSectionIds: string[]) {
  if (activeSectionIds.length === 0) {
    throw new SupabaseDatabaseError(
      "Refusing to prune procedure sections using an empty full-sync result.",
      400,
    );
  }

  const { error } = await getSupabaseClient()
    .rpc("prune_procedure_sections", { active_section_ids: activeSectionIds });
  if (error) throwDatabaseError("stale section cleanup", error);
}
