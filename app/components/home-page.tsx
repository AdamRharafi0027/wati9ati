import { Suspense } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpLeft,
  FileText,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import type { ProcedureDirectoryResult } from "../lib/procedure-directory";
import DirectoryError from "./directory-error";
import HomeHolidaySummary, { HomeHolidaySummaryFallback } from "./home-holiday-summary";
import HomeSearchSection from "./home-search-section";
import { normalizeProcedureSearch } from "../lib/procedure-search";

const priorityCategories = [
  {
    key: "identity",
    matchTitle: "البطاقة الوطنية للتعريف الإلكترونية",
    icon: ShieldCheck,
  },
  {
    key: "birth",
    matchTitle: "الحصول على نسخة موجزة أو كاملة من رسم الولادة",
    icon: FileText,
  },
] as const;

export async function HomePrioritySection({
  directory,
}: {
  directory: Promise<ProcedureDirectoryResult>;
}) {
  const result = await directory;
  const priorityCards = result.procedures
    ? priorityCategories.flatMap((category) => {
    const matchTitle = normalizeProcedureSearch(category.matchTitle);
    const procedure = result.procedures.find((item) =>
      normalizeProcedureSearch(item.title).includes(matchTitle),
    );
    return procedure ? [{ category, procedure }] : [];
  })
    : [];

  return (
    <section aria-labelledby="priority-heading" className="section-container home-priority-section">
      <div className="home-section-heading">
        <h1 id="priority-heading">وثائق إدارية مهمة</h1>
        <p>اختار الوثيقة باش تشوف الإجراء والمعلومات المتاحة.</p>
      </div>
      {result.error ? (
        <DirectoryError message={result.error} />
      ) : (
        <div className="home-priority-grid">
          {priorityCards.map(({ category, procedure }) => {
            const Icon = category.icon;
            return (
              <Link
                className="home-priority-card"
                href={`/documents/${encodeURIComponent(procedure.id)}`}
                key={category.key}
              >
                <span className="home-priority-icon"><Icon aria-hidden="true" size={25} /></span>
                <span className="home-priority-copy">
                  <strong dir="auto">{procedure.title}</strong>
                  <span dir="auto">{procedure.administrationTitle || "المعلومة غير متوفرة"}</span>
                </span>
                <ArrowUpLeft aria-hidden="true" className="home-priority-arrow" size={19} />
              </Link>
            );
          })}
        </div>
      )}
    </section>
  );
}

export function HomePriorityFallback() {
  return (
    <section aria-labelledby="priority-heading" className="section-container home-priority-section">
      <div className="home-section-heading">
        <h1 id="priority-heading">وثائق إدارية مهمة</h1>
        <p>اختار الوثيقة باش تشوف الإجراء والمعلومات المتاحة.</p>
      </div>
      <div aria-label="جارٍ تحميل الوثائق" className="home-priority-grid" role="status">
        {priorityCategories.map((category) => <span className="home-priority-skeleton" key={category.key} />)}
      </div>
    </section>
  );
}

export default function HomePage() {
  return (
    <>
      <Suspense fallback={<HomeHolidaySummaryFallback />}>
        <HomeHolidaySummary />
      </Suspense>

      <section aria-labelledby="assistant-home-heading" className="section-container home-assistant-section">
        <div className="home-assistant-card">
          <span className="home-assistant-icon"><Sparkles aria-hidden="true" size={28} /></span>
          <div className="home-assistant-copy">
            <h2 id="assistant-home-heading">سول وثيقتي بالدارجة</h2>
            <p>سول على الإجراءات الإدارية وخذ شرح بسيط بالدارجة، اعتمادا على المعلومات المتاحة.</p>
            <span className="home-assistant-note">المساعد حاليا تجريبي، والمعلومات خاصها تتأكد من الإدارة المختصة.</span>
          </div>
          <Link className="button home-assistant-button" href="/assistant">
            بدا تسول دابا <ArrowLeft aria-hidden="true" size={19} />
          </Link>
        </div>
      </section>

      <HomeSearchSection />

      <section aria-labelledby="all-documents-heading" className="section-container home-all-documents-section">
        <h2 id="all-documents-heading">باغي تشوف وثائق أخرى؟</h2>
        <p>تصفّح الإجراءات المتاحة فدليل إدارتي.</p>
        <Link className="button button-outline home-all-documents-button" href="/documents">
          شوف جميع الوثائق <ArrowLeft aria-hidden="true" size={19} />
        </Link>
      </section>
    </>
  );
}
