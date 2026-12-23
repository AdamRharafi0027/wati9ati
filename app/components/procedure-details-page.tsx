"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  Building2,
  ChevronDown,
  Clock3,
  ArrowRight,
  ExternalLink,
  FileCheck2,
  FileText,
  Info,
  Landmark,
  Sparkles,
  Wallet,
} from "lucide-react";
import type { AssistantSection } from "../lib/assistant";
import type {
  IdaratiJsonValue,
  IdaratiProcedureDetails,
  IdaratiProcedureDocument,
  IdaratiProcedureDuration,
} from "../lib/procedures-api";

const unavailable = "Information not available";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isJsonValue(value: unknown): value is IdaratiJsonValue {
  if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
    return true;
  }
  if (Array.isArray(value)) return value.every(isJsonValue);
  return isRecord(value) && Object.values(value).every(isJsonValue);
}

function isDocumentList(value: unknown): value is IdaratiProcedureDocument[] {
  return Array.isArray(value)
    && value.every((document) => isRecord(document) && Object.values(document).every(isJsonValue));
}

function isAdministration(value: unknown) {
  return isRecord(value)
    && Object.values(value).every(isJsonValue)
    && (!("title" in value) || value.title === null || typeof value.title === "string");
}

function hasNullableString(record: Record<string, unknown>, key: string) {
  return !(key in record) || record[key] === null || typeof record[key] === "string";
}

function hasNullableNumber(record: Record<string, unknown>, key: string) {
  return !(key in record) || record[key] === null || typeof record[key] === "number";
}

function isProcedureDetails(value: unknown, id: string): value is IdaratiProcedureDetails {
  if (!isRecord(value)
    || value.id !== id
    || !Object.values(value).every(isJsonValue)
    || !hasNullableString(value, "title")
    || !hasNullableString(value, "description")
    || !hasNullableString(value, "price")
    || !hasNullableString(value, "webSiteUrl")
    || !hasNullableNumber(value, "validityDurationInDays")
    || ("hasComplementStep" in value
      && value.hasComplementStep !== null
      && typeof value.hasComplementStep !== "boolean")) {
    return false;
  }

  const isAdministrationList = (entry: unknown) => entry === null
    || (Array.isArray(entry) && entry.every(isAdministration));
  return (!("receivingAdministrations" in value) || isAdministrationList(value.receivingAdministrations))
    && (!("deliveringAdministrations" in value) || isAdministrationList(value.deliveringAdministrations))
    && (!("administrationInCharge" in value)
      || value.administrationInCharge === null
      || isAdministration(value.administrationInCharge))
    && (!("downloadableCosts" in value)
      || value.downloadableCosts === null
      || (Array.isArray(value.downloadableCosts) && value.downloadableCosts.every(isJsonValue)));
}

function isDurationList(value: unknown): value is IdaratiProcedureDuration[] {
  return Array.isArray(value) && value.every((duration) => (
    isRecord(duration)
    && Object.values(duration).every(isJsonValue)
    && (!("durationId" in duration) || duration.durationId === null || typeof duration.durationId === "number")
    && (!("description" in duration) || duration.description === null || typeof duration.description === "string")
    && (!("durationInDays" in duration) || duration.durationInDays === null || typeof duration.durationInDays === "number")
  ));
}

function DetailSection({
  icon: Icon,
  title,
  action,
  children,
}: {
  icon: typeof FileText;
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="procedure-detail-section">
      <div className="procedure-section-heading">
        <span><Icon size={18} /></span>
        <h2 dir="auto">{title}</h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function ExplainSectionButton({ procedureId, section }: { procedureId: string; section: AssistantSection }) {
  return (
    <Link
      className="procedure-explain-link"
      href={`/assistant?procedureId=${encodeURIComponent(procedureId)}&section=${section}`}
    >
      <Sparkles aria-hidden="true" size={13} />
      شرح ليا بالدارجة
    </Link>
  );
}

function SectionState({
  isLoading,
  error,
  onRetry,
  children,
}: {
  isLoading: boolean;
  error: string | null;
  onRetry: () => void;
  children: React.ReactNode;
}) {
  if (isLoading) {
    return <p aria-live="polite" className="procedure-section-feedback" role="status">جارٍ تحميل المعلومات…</p>;
  }
  if (error) {
    return (
      <div aria-live="polite" className="procedure-section-feedback" role="status">
        <p>{unavailable}</p>
        <p>{error}</p>
        <button className="button button-outline" onClick={onRetry} type="button">إعادة المحاولة</button>
      </div>
    );
  }
  return children;
}

function displayText(value: unknown) {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function documentTitle(document: IdaratiProcedureDocument) {
  return typeof document.title === "string" && document.title.trim() ? document.title.trim() : unavailable;
}

function departmentNames(value: unknown) {
  if (!Array.isArray(value)) return [];
  return value.flatMap((department) => {
    if (!isRecord(department)) return [];
    const title = displayText(department.title);
    return title ? [title] : [];
  });
}

function durationLabels(durations: IdaratiProcedureDuration[] | null) {
  if (!durations) return [];
  return durations.flatMap((duration) => {
    const description = displayText(duration.description);
    if (description) return [description];
    if (typeof duration.durationInDays === "number") {
      return [`${new Intl.NumberFormat("ar-MA").format(duration.durationInDays)} يوماً`];
    }
    return [];
  });
}

function DetailValues({ values }: { values: string[] }) {
  return values.length ? (
    <ul className="procedure-detail-values">
      {values.map((value, index) => <li dir="auto" key={`${value}-${index}`}>{value}</li>)}
    </ul>
  ) : (
    <p className="procedure-section-value">{unavailable}</p>
  );
}

function externalUrl(value: string) {
  try {
    const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default function ProcedureDetailsPage({ id }: { id: string }) {
  const [documents, setDocuments] = useState<IdaratiProcedureDocument[] | null>(null);
  const [documentsError, setDocumentsError] = useState<string | null>(null);
  const [documentsLoading, setDocumentsLoading] = useState(true);
  const [documentsAttempt, setDocumentsAttempt] = useState(0);
  const [procedure, setProcedure] = useState<IdaratiProcedureDetails | null>(null);
  const [procedureError, setProcedureError] = useState<string | null>(null);
  const [procedureLoading, setProcedureLoading] = useState(true);
  const [procedureAttempt, setProcedureAttempt] = useState(0);
  const [durations, setDurations] = useState<IdaratiProcedureDuration[] | null>(null);
  const [durationsError, setDurationsError] = useState<string | null>(null);
  const [durationsLoading, setDurationsLoading] = useState(true);
  const [durationsAttempt, setDurationsAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDocuments() {
      setDocumentsLoading(true);
      setDocumentsError(null);
      setDocuments(null);

      try {
        const response = await fetch(`/api/procedures/${encodeURIComponent(id)}/documents`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload: unknown = await response.json();

        if (!response.ok) {
          throw new Error("تعذّر تحميل الوثائق من منصة إدارتي. يرجى المحاولة مرة أخرى.");
        }
        if (!isDocumentList(payload)) {
          throw new Error("تعذّر قراءة قائمة الوثائق. يرجى المحاولة مرة أخرى.");
        }

        setDocuments(payload);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setDocumentsError(loadError instanceof Error
            ? loadError.message
            : "تعذّر تحميل الوثائق. تحقّق من اتصالك بالإنترنت ثم حاول مرة أخرى.");
        }
      } finally {
        if (!controller.signal.aborted) setDocumentsLoading(false);
      }
    }

    void loadDocuments();
    return () => controller.abort();
  }, [documentsAttempt, id]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadProcedure() {
      setProcedureLoading(true);
      setProcedureError(null);
      setProcedure(null);

      try {
        const response = await fetch(`/api/procedures/${encodeURIComponent(id)}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload: unknown = await response.json();
        if (!response.ok || !isProcedureDetails(payload, id)) {
          throw new Error("تعذّر تحميل تفاصيل الإجراء. يرجى المحاولة مرة أخرى.");
        }
        setProcedure(payload);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setProcedureError(loadError instanceof Error
            ? loadError.message
            : "تعذّر تحميل تفاصيل الإجراء.");
        }
      } finally {
        if (!controller.signal.aborted) setProcedureLoading(false);
      }
    }

    void loadProcedure();
    return () => controller.abort();
  }, [id, procedureAttempt]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadDurations() {
      setDurationsLoading(true);
      setDurationsError(null);
      setDurations(null);

      try {
        const response = await fetch(`/api/procedures/${encodeURIComponent(id)}/durations`, {
          cache: "no-store",
          signal: controller.signal,
        });
        const payload: unknown = await response.json();
        if (!response.ok || !isDurationList(payload)) {
          throw new Error("تعذّر تحميل أجل معالجة الإجراء. يرجى المحاولة مرة أخرى.");
        }
        setDurations(payload);
      } catch (loadError) {
        if (!controller.signal.aborted) {
          setDurationsError(loadError instanceof Error
            ? loadError.message
            : "تعذّر تحميل أجل معالجة الإجراء.");
        }
      } finally {
        if (!controller.signal.aborted) setDurationsLoading(false);
      }
    }

    void loadDurations();
    return () => controller.abort();
  }, [durationsAttempt, id]);

  const documentGroups = useMemo(() => {
    if (!documents) return [];
    const groups = new Map<string, IdaratiProcedureDocument[]>();

    for (const document of documents) {
      const sectionTitle = document.section?.title?.trim() || unavailable;
      const sectionDocuments = groups.get(sectionTitle) ?? [];
      sectionDocuments.push(document);
      groups.set(sectionTitle, sectionDocuments);
    }

    return [...groups.entries()];
  }, [documents]);

  const title = displayText(procedure?.title);
  const description = displayText(procedure?.description);
  const receivingDepartments = departmentNames(procedure?.receivingAdministrations);
  const processingDepartments = departmentNames(procedure?.deliveringAdministrations);
  const durationValues = durationLabels(durations);
  const price = displayText(procedure?.price);
  const downloadableCosts = Array.isArray(procedure?.downloadableCosts)
    ? procedure.downloadableCosts.filter(isJsonValue)
    : [];
  const responsibleAdministration = isRecord(procedure?.administrationInCharge)
    ? displayText(procedure.administrationInCharge.title)
    : null;
  const website = displayText(procedure?.webSiteUrl);
  const websiteHref = website ? externalUrl(website) : null;
  const validityDuration = typeof procedure?.validityDurationInDays === "number"
    ? `${new Intl.NumberFormat("ar-MA").format(procedure.validityDurationInDays)} يوماً`
    : null;

  return (
    <div className="procedure-details-page">
      <div className="section-container procedure-detail-container">
        <Link className="back-link" href="/documents"><ArrowRight size={15} /> العودة إلى الإجراءات</Link>
        <header className="procedure-detail-hero">
          <span className="section-kicker">وثيقتي · إدارتي</span>
          <h1 dir="auto">{title ?? (procedureLoading ? "جارٍ تحميل تفاصيل الإجراء…" : unavailable)}</h1>
          <p className="procedure-description" dir="auto">{description ?? unavailable}</p>
          <Link className="procedure-explain-main" href={`/assistant?procedureId=${encodeURIComponent(id)}`}>
            <Sparkles aria-hidden="true" size={19} />
            شرح ليا بالدارجة
          </Link>
          {procedureError && (
            <div className="procedure-hero-error" role="status">
              <span>{unavailable}</span>
              <button className="button button-outline" onClick={() => setProcedureAttempt((current) => current + 1)} type="button">إعادة المحاولة</button>
            </div>
          )}
        </header>

        <div className="procedure-detail-layout">
          <div className="procedure-detail-column">
            {documentsLoading ? (
              <DetailSection
                action={<ExplainSectionButton procedureId={id} section="documents" />}
                icon={FileCheck2}
                title="الوثائق المطلوبة"
              >
                <SectionState isLoading error={null} onRetry={() => setDocumentsAttempt((current) => current + 1)}>
                  {null}
                </SectionState>
              </DetailSection>
            ) : documentsError ? (
              <DetailSection
                action={<ExplainSectionButton procedureId={id} section="documents" />}
                icon={FileCheck2}
                title="الوثائق المطلوبة"
              >
                <SectionState error={documentsError} isLoading={false} onRetry={() => setDocumentsAttempt((current) => current + 1)}>
                  {null}
                </SectionState>
              </DetailSection>
            ) : documentGroups.length > 0 ? (
              documentGroups.map(([sectionTitle, sectionDocuments]) => (
                <DetailSection
                  action={<ExplainSectionButton procedureId={id} section="documents" />}
                  icon={FileCheck2}
                  key={sectionTitle}
                  title={sectionTitle}
                >
                  <ul className="procedure-document-list">
                    {sectionDocuments.map((document, index) => (
                      <li key={`${document.id ?? "document"}-${index}`}>
                        <span aria-hidden="true"><FileCheck2 size={19} /></span>
                        <p dir="auto">{documentTitle(document)}</p>
                      </li>
                    ))}
                  </ul>
                </DetailSection>
              ))
            ) : (
              <DetailSection
                action={<ExplainSectionButton procedureId={id} section="documents" />}
                icon={FileCheck2}
                title="الوثائق المطلوبة"
              >
                <p className="procedure-section-value">{unavailable}</p>
              </DetailSection>
            )}
          </div>

          <div className="procedure-detail-column">
            <div className="procedure-departments-grid">
              <DetailSection
                icon={Building2}
                title="المصلحة المكلفة باستلام الطلب"
              >
                <SectionState
                  error={procedureError}
                  isLoading={procedureLoading}
                  onRetry={() => setProcedureAttempt((current) => current + 1)}
                >
                  <DetailValues values={receivingDepartments} />
                </SectionState>
              </DetailSection>

              <DetailSection
                icon={Landmark}
                title="المصلحة المكلفة بمعالجة الطلب"
              >
                <SectionState
                  error={procedureError}
                  isLoading={procedureLoading}
                  onRetry={() => setProcedureAttempt((current) => current + 1)}
                >
                  <DetailValues values={processingDepartments} />
                </SectionState>
              </DetailSection>
            </div>

            <DetailSection
              action={<ExplainSectionButton procedureId={id} section="cost" />}
              icon={Wallet}
              title="التكلفة"
            >
              <SectionState
                error={procedureError}
                isLoading={procedureLoading}
                onRetry={() => setProcedureAttempt((current) => current + 1)}
              >
                {price || downloadableCosts.length ? (
                  <div className="procedure-cost-content">
                    {price && <p className="procedure-section-value procedure-price-value" dir="auto">{price}</p>}
                    {downloadableCosts.length > 0 && (
                      <details className="procedure-cost-details">
                        <summary>
                          <span>تفاصيل أو مرفقات إضافية للتكلفة</span>
                          <ChevronDown aria-hidden="true" size={16} />
                        </summary>
                        <pre dir="auto">{JSON.stringify(downloadableCosts, null, 2)}</pre>
                      </details>
                    )}
                  </div>
                ) : (
                  <p className="procedure-section-value">{unavailable}</p>
                )}
              </SectionState>
            </DetailSection>

            <DetailSection
              action={<ExplainSectionButton procedureId={id} section="duration" />}
              icon={Clock3}
              title="أجل معالجة الطلب وتسليم القرار الإداري"
            >
              <SectionState
                error={durationsError}
                isLoading={durationsLoading}
                onRetry={() => setDurationsAttempt((current) => current + 1)}
              >
                <DetailValues values={durationValues} />
              </SectionState>
            </DetailSection>

            <DetailSection
              icon={Info}
              title="معلومات أخرى"
            >
              <SectionState
                error={procedureError}
                isLoading={procedureLoading}
                onRetry={() => setProcedureAttempt((current) => current + 1)}
              >
                <dl className="procedure-additional-info">
                  {responsibleAdministration && (
                    <div>
                      <dt>الإدارة الوصية</dt>
                      <dd>{responsibleAdministration}</dd>
                    </div>
                  )}
                  {validityDuration && (
                    <div>
                      <dt>مدة صلاحية القرار</dt>
                      <dd>{validityDuration}</dd>
                    </div>
                  )}
                  {typeof procedure?.hasComplementStep === "boolean" && (
                    <div>
                      <dt>يتضمن الإجراء مرحلة تكميلية</dt>
                      <dd>{procedure.hasComplementStep ? "نعم" : "لا"}</dd>
                    </div>
                  )}
                  {website && (
                    <div>
                      <dt>الموقع الإلكتروني</dt>
                      <dd>
                        {websiteHref
                          ? <a href={websiteHref} rel="noreferrer" target="_blank">{website} <ExternalLink size={13} /></a>
                          : website}
                      </dd>
                    </div>
                  )}
                </dl>
              </SectionState>
            </DetailSection>
          </div>
        </div>
      </div>
    </div>
  );
}
