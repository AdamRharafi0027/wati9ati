import type { Metadata } from "next";
import { Cairo } from "next/font/google";
import "./globals.css";
import SiteShell from "./components/site-shell";

const cairo = Cairo({
  subsets: ["arabic", "latin"],
  variable: "--font-cairo",
  display: "swap",
});

export const metadata: Metadata = {
  title: "وثيقتي | إجراءاتك ووثائقك الإدارية بوضوح",
  description: "منصة تساعد المواطنين في المغرب على فهم الإجراءات الإدارية والاستعداد لها.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html className={cairo.variable} data-scroll-behavior="smooth" dir="rtl" lang="ar">
      <body>
        <SiteShell>{children}</SiteShell>
      </body>
    </html>
  );
}
