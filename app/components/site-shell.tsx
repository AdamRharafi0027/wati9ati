import { Suspense, type ReactNode } from "react";
import SiteFooter from "./site-footer";
import SiteHeader from "./site-header";
import FloatingWidgets from "./floating-widgets";

export default function SiteShell({ children }: { children: ReactNode }) {
  return (
    <>
      <div aria-hidden="true" className="site-zellij-decor">
        <img src="/zellij/zellij-2.png" alt="" className="zellij-piece zellij-piece-main" />
        <img src="/zellij/zellij-1.png" alt="" className="zellij-piece zellij-piece-sm zellij-piece-left" />
        <img src="/zellij/zellij-3.png" alt="" className="zellij-piece zellij-piece-md zellij-piece-bottom" />
        <img src="/zellij/zellij-1.png" alt="" className="zellij-piece zellij-piece-xs zellij-piece-mid" />
      </div>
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
