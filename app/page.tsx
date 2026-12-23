import { Suspense } from "react";
import HomePage from "./components/home-page";
import { HomePriorityFallback, HomePrioritySection } from "./components/home-page";
import { getProcedureDirectoryResult } from "./lib/procedure-directory";

export default function Page() {
  const directory = getProcedureDirectoryResult();

  return (
    <>
      <Suspense fallback={<HomePriorityFallback />}>
        <HomePrioritySection directory={directory} />
      </Suspense>
      <HomePage />
    </>
  );
}
