import { createHash } from "node:crypto";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import {
  IDARATI_PROCEDURES_URL,
  fetchProcedureDocuments,
  fetchProcedureList,
  isValidProcedureId,
  type IdaratiProcedureDocument,
  type IdaratiProcedureSummary,
} from "../app/lib/procedures-api";
import {
  getProcedureSectionHashes,
  getSupabaseClient,
  pruneProcedureSections,
  upsertProcedureSections,
  type ProcedureSectionContent,
  type ProcedureSectionInsert,
} from "../app/lib/supabase";

const EMBEDDING_MODEL = "embed-multilingual-v3.0";
const EMBEDDING_DIMENSIONS = 1024;
const EMBEDDING_BATCH_SIZE = 48;
const CHECKPOINT_PATH = join(process.cwd(), ".cache", "idarati-ingestion-progress.json");

interface IngestionCheckpoint {
  version: 2;
  procedureListFingerprint: string;
  completedProcedureSections: Record<string, string[]>;
}

function requiredEnvironment(name: string) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing required environment variable: ${name}`);
  return value;
}

function isCheckpoint(value: unknown): value is IngestionCheckpoint {
  return typeof value === "object"
    && value !== null
    && "version" in value
    && value.version === 2
    && "procedureListFingerprint" in value
    && typeof value.procedureListFingerprint === "string"
    && "completedProcedureSections" in value
    && typeof value.completedProcedureSections === "object"
    && value.completedProcedureSections !== null
    && !Array.isArray(value.completedProcedureSections)
    && Object.values(value.completedProcedureSections).every((sectionIds) => (
      Array.isArray(sectionIds) && sectionIds.every((id) => typeof id === "string")
    ));
}

function isErrorCode(error: unknown, code: string) {
  return typeof error === "object"
    && error !== null
    && "code" in error
    && error.code === code;
}

function emptyCheckpoint(procedureListFingerprint: string): IngestionCheckpoint {
  return {
    version: 2,
    procedureListFingerprint,
    completedProcedureSections: {},
  };
}

async function loadCheckpoint(procedureListFingerprint: string): Promise<IngestionCheckpoint> {
  let serialized: string;
  try {
    serialized = await readFile(CHECKPOINT_PATH, "utf8");
  } catch (error) {
    if (isErrorCode(error, "ENOENT")) return emptyCheckpoint(procedureListFingerprint);
    throw new Error(`Could not read the ingestion checkpoint: ${error instanceof Error ? error.message : "unknown file error"}`);
  }

  let value: unknown;
  try {
    value = JSON.parse(serialized);
  } catch (error) {
    throw new Error(`The ingestion checkpoint is not valid JSON: ${error instanceof Error ? error.message : "invalid file"}`);
  }
  if (typeof value === "object"
    && value !== null
    && "version" in value
    && value.version === 1) {
    console.log("The ingestion source changed; rechecking procedures and documents from Idarati.");
    return emptyCheckpoint(procedureListFingerprint);
  }
  if (!isCheckpoint(value)) {
    throw new Error("The ingestion checkpoint has an unsupported format. Resolve or remove .cache/idarati-ingestion-progress.json before continuing.");
  }
  if (value.procedureListFingerprint !== procedureListFingerprint) {
    console.log("The Idarati procedure list changed; starting a fresh progress checkpoint.");
    return emptyCheckpoint(procedureListFingerprint);
  }
  return value;
}

async function saveCheckpoint(checkpoint: IngestionCheckpoint) {
  await mkdir(dirname(CHECKPOINT_PATH), { recursive: true });
  const temporaryPath = `${CHECKPOINT_PATH}.${process.pid}.tmp`;
  await writeFile(temporaryPath, JSON.stringify(checkpoint), { encoding: "utf8", mode: 0o600 });
  await rename(temporaryPath, CHECKPOINT_PATH);
}

function text(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function createSection(
  procedure: IdaratiProcedureSummary,
  type: string,
  content: string,
  sourceUrl: string,
): ProcedureSectionContent | null {
  const sectionContent = content.trim();
  if (!sectionContent && type !== "overview") return null;
  const procedureTitle = procedure.title.trim();
  const normalizedContent = [`الإجراء: ${procedureTitle}`, sectionContent].filter(Boolean).join("\n");
  const id = `${procedure.id}:${type}`;
  const contentHash = createHash("sha256")
    .update(JSON.stringify({ id, procedureTitle, content: normalizedContent, sourceUrl }))
    .digest("hex");
  return {
    id,
    procedure_id: procedure.id,
    procedure_title: procedureTitle,
    section_type: type,
    content: normalizedContent,
    source_url: sourceUrl,
    content_hash: contentHash,
  };
}

function buildSections(
  procedure: IdaratiProcedureSummary,
  documents: IdaratiProcedureDocument[],
): ProcedureSectionContent[] {
  const procedureUrl = `${IDARATI_PROCEDURES_URL}/${encodeURIComponent(procedure.id)}`;
  const documentsUrl = `${procedureUrl}/documents`;
  const overview = [
    text(procedure.administrationTitle) ? `الإدارة: ${procedure.administrationTitle.trim()}` : "",
  ].filter(Boolean).join("\n");

  const documentLines = documents.flatMap((document) => {
    const title = text(document.title);
    if (!title) return [];
    const group = text(document.section?.title);
    return [group && group !== "الوثائق المطلوبة" ? `${group}: ${title}` : title];
  });

  const sections = [
    createSection(procedure, "overview", overview, procedureUrl),
    createSection(
      procedure,
      "documents",
      documentLines.length ? `الوثائق المطلوبة:\n${documentLines.join("\n")}` : "",
      documentsUrl,
    ),
  ];

  return sections.filter((section): section is ProcedureSectionContent => section !== null);
}

function isNumericVector(value: unknown): value is number[] {
  return Array.isArray(value)
    && value.length === EMBEDDING_DIMENSIONS
    && value.every((number) => typeof number === "number" && Number.isFinite(number));
}

function isNumericVectorList(value: unknown): value is number[][] {
  return Array.isArray(value) && value.every(isNumericVector);
}

async function embedBatch(chunks: ProcedureSectionContent[], cohereKey: string): Promise<number[][]> {
  const response = await fetch("https://api.cohere.com/v2/embed", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${cohereKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: EMBEDDING_MODEL,
      texts: chunks.map((chunk) => chunk.content),
      input_type: "search_document",
      embedding_types: ["float"],
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    throw new Error(`Cohere embedding request failed (${response.status}). Check the API key and trial limit.`);
  }

  const payload: unknown = await response.json();
  if (typeof payload !== "object"
    || payload === null
    || !("embeddings" in payload)
    || typeof payload.embeddings !== "object"
    || payload.embeddings === null
    || !("float" in payload.embeddings)
    || !isNumericVectorList(payload.embeddings.float)
    || payload.embeddings.float.length !== chunks.length) {
    throw new Error(`Cohere must return ${chunks.length} embeddings of ${EMBEDDING_DIMENSIONS} dimensions.`);
  }
  return payload.embeddings.float;
}

async function prepareProcedureSections(procedure: IdaratiProcedureSummary) {
  const documents = await fetchProcedureDocuments(procedure.id);
  return buildSections(procedure, documents);
}

function requestedProcedureId() {
  const flagIndex = process.argv.indexOf("--procedure-id");
  if (flagIndex === -1) return undefined;
  const id = process.argv[flagIndex + 1];
  if (!id || !isValidProcedureId(id) || process.argv.indexOf("--procedure-id", flagIndex + 1) !== -1) {
    throw new Error("Usage: npm run ingest:idarati -- --procedure-id <Idarati procedure UUID>");
  }
  return id;
}

async function main() {
  const requiredKeys = ["COHERE_API_KEY", "SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY"];
  const missingKeys = requiredKeys.filter((name) => !process.env[name]?.trim());
  if (missingKeys.length > 0) {
    throw new Error(`Missing required environment variables: ${missingKeys.join(", ")}`);
  }

  const cohereKey = requiredEnvironment("COHERE_API_KEY");
  getSupabaseClient();
  console.log("Checking the Supabase procedure sections table...");
  const existing = await getProcedureSectionHashes();
  console.log(`Found ${existing.size} existing procedure sections.`);

  console.log("Fetching the Idarati procedure list...");
  const allProcedures = await fetchProcedureList();
  if (allProcedures.length === 0) {
    throw new Error("Idarati returned an empty procedure list; refusing to prune the database.");
  }
  const targetProcedureId = requestedProcedureId();
  const procedures = targetProcedureId
    ? allProcedures.filter((procedure) => procedure.id === targetProcedureId)
    : allProcedures;
  if (targetProcedureId && procedures.length === 0) {
    throw new Error(`Procedure ${targetProcedureId} was not present in the live Idarati procedure list.`);
  }
  console.log(`Preparing official information for ${procedures.length} procedures...`);

  const procedureListFingerprint = createHash("sha256")
    .update(JSON.stringify(allProcedures))
    .digest("hex");
  const checkpoint = targetProcedureId
    ? emptyCheckpoint(procedureListFingerprint)
    : await loadCheckpoint(procedureListFingerprint);
  const procedureIds = new Set(procedures.map((procedure) => procedure.id));
  const completedProcedureSections = new Map<string, string[]>(
    Object.entries(checkpoint.completedProcedureSections).filter(([id, sectionIds]) => (
      procedureIds.has(id)
      && sectionIds.length > 0
      && sectionIds.every((sectionId) => existing.has(sectionId))
    )),
  );
  const completedProcedureIds = new Set(completedProcedureSections.keys());
  const activeSectionIds = new Set(
    [...completedProcedureSections.values()].flat(),
  );
  if (completedProcedureIds.size > 0) {
    console.log(`Resuming: skipping ${completedProcedureIds.size} completed procedures.`);
  }

  let embeddedCount = 0;
  let unchangedCount = 0;
  for (const procedure of procedures) {
    if (completedProcedureIds.has(procedure.id)) continue;

    try {
      const sections = await prepareProcedureSections(procedure);
      const changed = sections.filter((section) => existing.get(section.id) !== section.content_hash);
      unchangedCount += sections.length - changed.length;

      for (let offset = 0; offset < changed.length; offset += EMBEDDING_BATCH_SIZE) {
        const batch = changed.slice(offset, offset + EMBEDDING_BATCH_SIZE);
        const vectors = await embedBatch(batch, cohereKey);
        const rowsToSave: ProcedureSectionInsert[] = batch.map((section, index) => ({
          ...section,
          embedding: vectors[index],
        }));
        await upsertProcedureSections(rowsToSave);
        for (const row of rowsToSave) existing.set(row.id, row.content_hash);
        embeddedCount += rowsToSave.length;
      }

      for (const section of sections) {
        if (existing.get(section.id) !== section.content_hash) {
          throw new Error(`Section ${section.id} was not saved to Supabase.`);
        }
        activeSectionIds.add(section.id);
      }

      completedProcedureSections.set(procedure.id, sections.map((section) => section.id));
      checkpoint.completedProcedureSections = Object.fromEntries(completedProcedureSections);
      if (!targetProcedureId) await saveCheckpoint(checkpoint);
      completedProcedureIds.add(procedure.id);

      if (completedProcedureIds.size % 50 === 0 || completedProcedureIds.size === procedures.length) {
        console.log(`Completed ${completedProcedureIds.size}/${procedures.length} procedures; ${embeddedCount} sections embedded this run.`);
      }
    } catch (error) {
      console.error(`Procedure ${procedure.id} (${procedure.title}) was not completed; it will be retried on the next run.`);
      throw error;
    }
  }

  if (targetProcedureId) {
    console.log(`Targeted ingestion complete for ${targetProcedureId}; full-dataset pruning was skipped.`);
    return;
  }

  if (activeSectionIds.size === 0) {
    throw new Error("No active sections were verified; refusing to prune the database.");
  }

  await pruneProcedureSections([...activeSectionIds]);
  await rm(CHECKPOINT_PATH, { force: true });
  console.log(`Ingestion complete: ${embeddedCount} embedded, ${unchangedCount} unchanged sections reused, stale sections pruned.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : "Idarati ingestion failed.");
  process.exitCode = 1;
});
