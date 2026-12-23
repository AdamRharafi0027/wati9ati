"use client";

import { useCallback, useEffect, useState } from "react";
import type { ProcedureCardData, ProcedureDirectoryPayload } from "../data/procedure-types";

const DIRECTORY_CACHE_TTL = 5 * 60 * 1000;
let cachedDirectory: ProcedureCardData[] | null = null;
let cachedAt = 0;
let directoryRequest: Promise<ProcedureDirectoryPayload> | null = null;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isProcedureCard(value: unknown): value is ProcedureCardData {
  return isRecord(value)
    && typeof value.id === "string"
    && typeof value.title === "string"
    && (typeof value.administrationTitle === "string" || value.administrationTitle === null)
    && (typeof value.description === "string" || value.description === null);
}

function isDirectoryPayload(value: unknown): value is ProcedureDirectoryPayload {
  return isRecord(value)
    && Array.isArray(value.procedures)
    && value.procedures.every(isProcedureCard)
}

function fetchDirectoryPayload(force = false): Promise<ProcedureDirectoryPayload> {
  if (directoryRequest) return directoryRequest;
  if (!force && cachedDirectory && Date.now() - cachedAt < DIRECTORY_CACHE_TTL) {
    return Promise.resolve({ procedures: cachedDirectory });
  }

  directoryRequest = fetch("/api/procedures", { cache: "no-store" })
    .then(async (response) => {
      if (!response.ok) throw new Error("تعذّر تحميل دليل الإجراءات.");

      const payload: unknown = await response.json();
      if (!isDirectoryPayload(payload)) {
        throw new Error("استجابة دليل الإجراءات غير صالحة.");
      }

      cachedDirectory = payload.procedures;
      cachedAt = Date.now();
      return payload;
    })
    .finally(() => {
      directoryRequest = null;
    });

  return directoryRequest;
}

function getErrorMessage(loadError: unknown) {
  return loadError instanceof Error && /[\u0600-\u06FF]/u.test(loadError.message)
    ? loadError.message
    : "تعذّر تحميل دليل الإجراءات. تحقّق من اتصالك وحاول مرة أخرى.";
}

export default function useProcedureDirectory(enabled = true) {
  const [procedures, setProcedures] = useState<ProcedureCardData[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [hasLoaded, setHasLoaded] = useState(false);
  const isLoading = enabled && !hasLoaded && !error;

  const loadProcedures = useCallback(async () => {
    setError(null);
    setHasLoaded(false);

    try {
      const payload = await fetchDirectoryPayload(true);
      setProcedures(payload.procedures);
      setHasLoaded(true);
    } catch (loadError) {
      setProcedures([]);
      setError(getErrorMessage(loadError));
    }
  }, []);

  useEffect(() => {
    if (!enabled || hasLoaded) return;

    let active = true;
    void fetchDirectoryPayload()
      .then((payload) => {
        if (!active) return;
        setProcedures(payload.procedures);
        setHasLoaded(true);
      })
      .catch((loadError: unknown) => {
        if (!active) return;
        setProcedures([]);
        setError(getErrorMessage(loadError));
      });

    return () => { active = false; };
  }, [enabled, hasLoaded]);

  return { procedures, error, isLoading, reload: loadProcedures };
}
