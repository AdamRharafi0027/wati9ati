"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ArrowUpLeft, FileText, Search } from "lucide-react";
import { normalizeProcedureSearch, searchProcedures } from "../lib/procedure-search";
import useProcedureDirectory from "../hooks/use-procedure-directory";

export default function HomeSearchSection() {
  const [query, setQuery] = useState("");
  const router = useRouter();
  const normalizedQuery = normalizeProcedureSearch(query);
  const { procedures, error, isLoading, reload } = useProcedureDirectory(Boolean(normalizedQuery));
  const matchingProcedures = useMemo(
    () => searchProcedures(procedures, query),
    [procedures, query],
  );

  const handleSearch = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!normalizedQuery) {
      router.push("/documents");
      return;
    }

    if (!isLoading && matchingProcedures.length === 1) {
      router.push(`/documents/${encodeURIComponent(matchingProcedures[0].id)}`);
      return;
    }

    router.push(`/documents?search=${encodeURIComponent(query.trim())}`);
  };

  return (
    <section aria-labelledby="home-search-heading" className="home-search-section">
      <div className="section-container">
        <div className="home-section-heading">
          <h2 id="home-search-heading">قلب على وثيقة</h2>
          <p>كتب الاسم بالعربية أو الفرنسية أو بالدارجة.</p>
        </div>
        <form className="home-search-form" onSubmit={handleSearch} role="search">
          <Search aria-hidden="true" className="home-search-icon" size={23} />
          <label className="sr-only" htmlFor="home-document-search">قلب على وثيقة أو إجراء</label>
          <input
            autoComplete="off"
            id="home-document-search"
            name="search"
            onChange={(event) => setQuery(event.target.value)}
            placeholder="مثال: عقد الازدياد أو carte nationale..."
            value={query}
          />
          <button className="home-search-submit" type="submit">
            <span>قلب</span><ArrowLeft aria-hidden="true" size={19} />
          </button>
        </form>
        {normalizedQuery && (
          <div aria-live="polite" className="home-search-results">
            {isLoading ? (
              <p role="status">جارٍ تحميل نتائج البحث…</p>
            ) : error ? (
              <>
                <p role="status">{error}</p>
                <button className="button button-outline" onClick={() => void reload()} type="button">أعد المحاولة</button>
              </>
            ) : matchingProcedures.length > 0 ? (
              <>
                <p className="home-search-result-count">
                  {matchingProcedures.length.toLocaleString("ar-MA")} نتيجة
                </p>
                <ul>
                  {matchingProcedures.slice(0, 6).map((procedure) => (
                    <li key={procedure.id}>
                      <Link href={`/documents/${encodeURIComponent(procedure.id)}`}>
                        <FileText aria-hidden="true" size={19} />
                        <span dir="auto">{procedure.title}</span>
                        <ArrowUpLeft aria-hidden="true" size={17} />
                      </Link>
                    </li>
                  ))}
                </ul>
                {matchingProcedures.length > 6 && (
                  <Link className="home-search-all-results" href={`/documents?search=${encodeURIComponent(query.trim())}`}>
                    شوف جميع النتائج <ArrowLeft aria-hidden="true" size={17} />
                  </Link>
                )}
              </>
            ) : (
              <p>ما لقيناش وثيقة بهاد الاسم. جرّب كلمات أخرى.</p>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
