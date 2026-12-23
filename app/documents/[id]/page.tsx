import type { Metadata } from "next";
import { Suspense } from "react";
import ProcedureDetailsPage from "../../components/procedure-details-page";

export const metadata: Metadata = {
  title: "تفاصيل الإجراء | وثيقتي",
  description: "تفاصيل الإجراء والوثائق والمدة والتكلفة من منصة إدارتي.",
};

export default function Page({ params }: { params: Promise<{ id: string }> }) {
  return (
    <Suspense fallback={
      <div className="procedure-details-page">
        <div className="section-container">
          <div aria-live="polite" className="procedure-detail-state" role="status">
            <span className="loading-spinner" />
            <h1>جارٍ تحميل تفاصيل الإجراء</h1>
          </div>
        </div>
      </div>
    }>
      <ProcedureRoute params={params} />
    </Suspense>
  );
}

async function ProcedureRoute({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ProcedureDetailsPage id={id} />;
}
