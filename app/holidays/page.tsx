import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";
import HolidaysCalendar from "../components/holidays-calendar";
import { getMoroccoDateKey } from "../lib/moroccan-holidays";

export const metadata: Metadata = {
  title: "العطل الرسمية فالمغرب | وثيقتي",
  description: "تقويم العطل الرسمية وحالة الإدارات المتوقعة في المغرب.",
};

export default function Page() {
  return (
    <Suspense fallback={<div className="page-loading">جارٍ تحميل تقويم العطل…</div>}>
      <MoroccanHolidaysPage />
    </Suspense>
  );
}

async function MoroccanHolidaysPage() {
  await connection();
  const today = getMoroccoDateKey(new Date());
  return <HolidaysCalendar today={today} />;
}
