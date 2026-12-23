import { Suspense } from "react";
import type { ProcedureDirectoryResult } from "../lib/procedure-directory";
import { getProcedureDirectoryResult } from "../lib/procedure-directory";
import DocumentsPage from "../components/documents-page";
import DirectoryError from "../components/directory-error";

export default function Page() {
  const directory = getProcedureDirectoryResult();

  return (
    <Suspense fallback={<div className="page-loading">جارٍ تحميل الإجراءات…</div>}>
      <DocumentsPageWithDirectory directory={directory} />
    </Suspense>
  );
}

async function DocumentsPageWithDirectory({
  directory,
}: {
  directory: Promise<ProcedureDirectoryResult>;
}) {
  const result = await directory;
  if (result.error) {
    return <section className="section-container listing-content"><DirectoryError message={result.error} /></section>;
  }

  return <DocumentsPage procedures={result.procedures} />;
}
