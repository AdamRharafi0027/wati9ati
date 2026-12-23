import { Suspense, type ReactNode } from "react";
import SiteFooter from "./site-footer";
import SiteHeader from "./site-header";
import FloatingWidgets from "./floating-widgets";

export default function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <a className="skip-link" href="#main-content">انتقل إلى المحتوى</a>
      <SiteHeader />
      <main id="main-content">{children}</main>
      <SiteFooter />
      <Suspense fallback={null}>
        <FloatingWidgets />
      </Suspense>
    </>
  );
}
