import Link from "next/link";
import { ArrowUpLeft, FileText } from "lucide-react";
import type { ProcedureCardData } from "../data/procedure-types";

export default function DocumentCard({ document }: { document: ProcedureCardData }) {
  const administration = document.administrationTitle?.trim() || "المعلومة غير متوفرة";
  return (
    <article className="document-card">
      <div className="card-topline">
        <span className="document-icon"><FileText size={21} strokeWidth={1.8} /></span>
        <span className="category-tag" title={administration}>{administration}</span>
      </div>
      <h3 dir="auto">{document.title || "المعلومة غير متوفرة"}</h3>
      <Link className="text-link" href={`/documents/${encodeURIComponent(document.id)}`}>
        التفاصيل <ArrowUpLeft size={15} />
      </Link>
    </article>
  );
}
