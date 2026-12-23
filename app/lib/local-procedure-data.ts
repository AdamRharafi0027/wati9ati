import "server-only";

import { readFileSync, statSync } from "node:fs";
import path from "node:path";

export interface LocalProcedureDocument {
  title: string;
  condition: string | null;
}

export interface LocalProcedure {
  id: string;
  title: string;
  description: string | null;
  fees: string | null;
  delay: string | null;
  receivingAdministrations: string[];
  deliveringAdministrations: string[];
  processingAdministration: string | null;
  documents: LocalProcedureDocument[];
  otherDetails: string[];
}

interface JsonRecord {
  [key: string]: unknown;
}

const DATA_FILE = path.join(process.cwd(), "jsons", "data.json");
let cachedVersion: string | null = null;
let cachedProcedures: LocalProcedure[] | null = null;
let warnedInvalidRootRecords = false;

function isRecord(value: unknown): value is JsonRecord {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stripTrailingCommas(source: string) {
  let result = "";
  let inString = false;
  let escaped = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (inString) {
      result += character;
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === "\"") inString = false;
      continue;
    }

    if (character === "\"") {
      inString = true;
      result += character;
      continue;
    }
    if (character === ",") {
      let next = index + 1;
      while (/\s/u.test(source[next] ?? "")) next += 1;
      if (source[next] === "}" || source[next] === "]") continue;
    }
    result += character;
  }
  return result;
}

function splitTopLevelObjects(source: string) {
  const objects: string[] = [];
  let objectStart = -1;
  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let index = 0; index < source.length; index += 1) {
    const character = source[index];
    if (inString) {
      if (escaped) escaped = false;
      else if (character === "\\") escaped = true;
      else if (character === "\"") inString = false;
      continue;
    }
    if (character === "\"") {
      inString = true;
    } else if (character === "{") {
      if (depth === 0) objectStart = index;
      depth += 1;
    } else if (character === "}") {
      depth -= 1;
      if (depth < 0) throw new Error("The local procedure data has unbalanced objects.");
      if (depth === 0 && objectStart >= 0) {
        objects.push(source.slice(objectStart, index + 1));
        objectStart = -1;
      }
    }
  }
  if (inString) {
    throw new Error("The local procedure data ends inside a JSON string.");
  }
  return { objects, hasIncompleteTail: depth !== 0 || objectStart >= 0 };
}

function parseRootValues(source: string): unknown[] {
  const cleaned = stripTrailingCommas(source);
  try {
    const parsed: unknown = JSON.parse(cleaned);
    return Array.isArray(parsed) ? parsed : [parsed];
  } catch {
    const { objects, hasIncompleteTail } = splitTopLevelObjects(source);
    if (objects.length === 0) {
      throw new Error("jsons/data.json must contain a procedure object or an array of procedures.");
    }
    const parsedObjects: unknown[] = [];
    let skippedCount = hasIncompleteTail ? 1 : 0;
    for (const object of objects) {
      try {
        parsedObjects.push(JSON.parse(stripTrailingCommas(object)) as unknown);
      } catch {
        skippedCount += 1;
      }
    }
    if (skippedCount > 0 && !warnedInvalidRootRecords) {
      console.warn(
        `jsons/data.json contains ${skippedCount} incomplete or invalid top-level record(s); they are excluded from the local index.`,
      );
      warnedInvalidRootRecords = true;
    }
    return parsedObjects;
  }
}

function optionalText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function administrationNames(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry) => {
    if (!isRecord(entry)) return [];
    const title = optionalText(entry.title);
    return title ? [title] : [];
  });
}

function extraDetails(details: JsonRecord) {
  const excluded = new Set([
    "id",
    "locale",
    "title",
    "description",
    "price",
    "delay",
    "averageDelay",
    "receivingAdministrations",
    "deliveringAdministrations",
    "administrationInCharge",
  ]);
  return Object.entries(details).flatMap(([key, value]) => {
    if (excluded.has(key) || value === null || value === undefined) return [];
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      const text = String(value).trim();
      return text ? [`${key}: ${text}`] : [];
    }
    if (Array.isArray(value)) {
      const items = value.flatMap((item) => {
        if (typeof item === "string" || typeof item === "number" || typeof item === "boolean") {
          return [String(item)];
        }
        if (!isRecord(item)) return [];
        return ["title", "name", "description", "value", "url"]
          .flatMap((field) => optionalText(item[field]) ?? []);
      });
      return items.length > 0 ? [`${key}: ${items.join("; ")}`] : [];
    }
    if (isRecord(value)) {
      const fields = ["title", "name", "description", "value", "url"]
        .flatMap((field) => optionalText(value[field]) ?? []);
      return fields.length > 0 ? [`${key}: ${fields.join("; ")}`] : [];
    }
    return [];
  });
}

function isConditionalHeading(title: string) {
  const normalized = title.trim();
  if (/[:：]\s*$/u.test(normalized)) return true;
  if (!/^في حالة\s/u.test(normalized)) return false;
  return !/(?:الإدلاء|تقديم|نسخة|شهادة|موجب|عقد|طلب|تصريح|وثيقة)/u.test(normalized);
}

function inlineCondition(title: string) {
  const parenthetical = /[([]\s*((?:بالنسبة|إذا|في حالة)[^)\]]+)[)\]]/u.exec(title)?.[1]?.trim();
  if (parenthetical) return parenthetical;
  return /(?:بالنسبة\s+(?:ل|لل|لـ)?[^،;؛]+|في حالة[^،;؛]+|إذا[^،;؛]+)/u.exec(title)?.[0]?.trim() ?? null;
}

function procedureDocuments(value: unknown, procedureId: string): LocalProcedureDocument[] {
  if (!Array.isArray(value)) return [];
  const documents: LocalProcedureDocument[] = [];
  let currentCondition: string | null = null;

  for (const entry of value) {
    if (!isRecord(entry) || (entry.procedureId && entry.procedureId !== procedureId)) continue;
    const title = optionalText(entry.title);
    if (!title) continue;

    if (isConditionalHeading(title)) {
      currentCondition = title.replace(/[:：]\s*$/u, "").trim();
      continue;
    }

    const inheritedCondition = currentCondition;
    documents.push({
      title,
      condition: inheritedCondition ?? inlineCondition(title),
    });
  }
  return documents;
}

function toProcedure(value: unknown): LocalProcedure {
  if (!isRecord(value) || !isRecord(value.summary) || !isRecord(value.details)) {
    throw new Error("A top-level entry in jsons/data.json is missing summary or details.");
  }
  const summary = value.summary;
  const details = value.details;
  const id = optionalText(summary.id) ?? optionalText(details.id);
  const title = optionalText(details.title) ?? optionalText(summary.title);
  if (!id || !title) {
    throw new Error("A top-level procedure in jsons/data.json is missing its ID or title.");
  }

  const administration = isRecord(details.administrationInCharge)
    ? optionalText(details.administrationInCharge.title)
    : null;

  return {
    id,
    title,
    description: optionalText(details.description),
    fees: optionalText(details.price),
    delay: optionalText(details.delay),
    receivingAdministrations: administrationNames(details.receivingAdministrations),
    deliveringAdministrations: administrationNames(details.deliveringAdministrations),
    processingAdministration: administration,
    documents: procedureDocuments(value.documents, id),
    otherDetails: extraDetails(details),
  };
}

export function parseProcedureDataset(source: string): LocalProcedure[] {
  const procedures = parseRootValues(source).map(toProcedure);
  if (procedures.length === 0) {
    throw new Error("jsons/data.json does not contain any procedures.");
  }
  const ids = new Set<string>();
  for (const procedure of procedures) {
    if (ids.has(procedure.id)) {
      throw new Error(`jsons/data.json contains duplicate procedure ID ${procedure.id}.`);
    }
    ids.add(procedure.id);
  }
  return procedures;
}

export function getLocalProcedures(): LocalProcedure[] {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const before = statSync(DATA_FILE, { bigint: true });
    const version = `${before.ino}:${before.size}:${before.mtimeNs}`;
    if (version === cachedVersion && cachedProcedures) return cachedProcedures;

    const source = readFileSync(DATA_FILE, "utf8");
    const after = statSync(DATA_FILE, { bigint: true });
    if (version !== `${after.ino}:${after.size}:${after.mtimeNs}`) continue;

    cachedProcedures = parseProcedureDataset(source);
    cachedVersion = version;
    return cachedProcedures;
  }
  throw new Error("jsons/data.json changed repeatedly while it was being loaded.");
}
