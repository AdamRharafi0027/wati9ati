"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, ArrowUpDown, ChevronDown, Search, X } from "lucide-react";
import type { ProcedureCardData } from "../data/procedure-types";
import { searchProcedures } from "../lib/procedure-search";
import DocumentCard from "./document-card";

const PAGE_SIZE = 18;

export default function DocumentsPage({ procedures }: { procedures: ProcedureCardData[] }) {
  const searchParams = useSearchParams();
  const initialAdministration = searchParams.get("administration") ?? "All administrations";
  const initialQuery = searchParams.get("search") ?? "";

  return (
    <DocumentsListing
      initialAdministration={initialAdministration}
      initialQuery={initialQuery}
      procedures={procedures}
      key={`${initialAdministration}:${initialQuery}`}
    />
  );
}

function DocumentsListing({
  initialAdministration,
  initialQuery,
  procedures,
}: {
  initialAdministration: string;
  initialQuery: string;
  procedures: ProcedureCardData[];
}) {
  const [administration, setAdministration] = useState(initialAdministration);
  const [query, setQuery] = useState(initialQuery);
  const [sortOrder, setSortOrder] = useState("directory");
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const administrations = useMemo(
    () => [...new Set(procedures.map((procedure) => procedure.administrationTitle?.trim()).filter((value): value is string => Boolean(value)))].sort((a, b) => a.localeCompare(b)),
    [procedures],
  );

  const queryMatches = useMemo(
    () => searchProcedures(procedures, query),
    [procedures, query],
  );

  const filteredProcedures = useMemo(() => {
    const filtered = queryMatches.filter((procedure) => administration === "All administrations"
      || procedure.administrationTitle?.trim() === administration);

    return [...filtered].sort((a, b) => {
      if (sortOrder === "name") return a.title.localeCompare(b.title);
      if (sortOrder === "administration") {
        return (a.administrationTitle ?? "").localeCompare(b.administrationTitle ?? "") || a.title.localeCompare(b.title);
      }
      return 0;
    });
  }, [administration, queryMatches, sortOrder]);

  const resetVisibleCount = () => setVisibleCount(PAGE_SIZE);

  return (
    <div className="listing-page">
      <div className="listing-top">
        <div className="section-container">
          <Link className="back-link" href="/"><ArrowRight size={15} /> العودة إلى الرئيسية</Link>
          <span className="section-kicker">تصفّح دليل إدارتي</span>
          <h1>قلب على الوثيقة اللي كتحتاج</h1>
          <p>كتب اسم الوثيقة أو اختار الإدارة باش تلقى الإجراء المناسب.</p>
          <label className="listing-search">
            <Search size={19} />
            <span className="sr-only">ابحث في الإجراءات</span>
            <input onChange={(event) => { setQuery(event.target.value); resetVisibleCount(); }} placeholder="كتب اسم الوثيقة..." value={query} />
            {query && <button aria-label="مسح البحث" onClick={() => { setQuery(""); resetVisibleCount(); }} type="button"><X size={17} /><span>مسح</span></button>}
          </label>
        </div>
      </div>
      <section className="section-container listing-content">
        <div className="filter-toolbar mr-40!">
          <label className="sort-control administration-filter">
            <span>الإدارة</span>
            <span className="sr-only">تصفية حسب الإدارة</span>
            <select onChange={(event) => { setAdministration(event.target.value); resetVisibleCount(); }} value={administration}>
              <option value="All administrations">جميع الإدارات</option>
              {administrations.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
            <ChevronDown aria-hidden="true" className="sort-control-chevron" size={15} />
          </label>
          <label className="sort-control">
            <ArrowUpDown size={15} />
            <span className="sr-only">ترتيب النتائج</span>
            <select onChange={(event) => setSortOrder(event.target.value)} value={sortOrder}>
              <option value="directory">ترتيب الدليل</option>
              <option value="name">الاسم أبجدياً</option>
              <option value="administration">الإدارة المسؤولة</option>
            </select>
            <ChevronDown aria-hidden="true" className="sort-control-chevron" size={15} />
          </label>
        </div>
        <div className="listing-count">
          <span>{`${filteredProcedures.length.toLocaleString("ar-MA")} إجراء`}</span>
          {administration !== "All administrations" && <button onClick={() => { setAdministration("All administrations"); resetVisibleCount(); }} type="button">{administration} <X size={13} /></button>}
        </div>
        {filteredProcedures.length > 0 ? (
          <>
            <div className="document-grid listing-grid">
              {filteredProcedures.slice(0, visibleCount).map((procedure) => (
                <DocumentCard document={procedure} key={procedure.id} />
              ))}
            </div>
            {visibleCount < filteredProcedures.length && (
              <div className="load-more-wrap">
                <button className="button button-outline" onClick={() => setVisibleCount(visibleCount + PAGE_SIZE)} type="button">تحميل المزيد من الإجراءات</button>
              </div>
            )}
          </>
        ) : (
          <div className="empty-state listing-empty">
            <span className="empty-icon"><Search size={22} /></span>
            <h3>لم نعثر على إجراءات مطابقة</h3>
            <p>جرّب البحث بكلمات أخرى أو اختر إدارة مختلفة.</p>
            <button className="text-link" onClick={() => { setQuery(""); setAdministration("All administrations"); resetVisibleCount(); }} type="button">مسح عوامل التصفية <X size={15} /></button>
          </div>
        )}
      </section>
    </div>
  );
}
