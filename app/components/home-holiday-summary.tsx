import { connection } from "next/server";
import Link from "next/link";
import { ArrowLeft, CalendarDays } from "lucide-react";
import AdministrationAvailability from "./administration-availability";
import {
  formatMoroccanDate,
  getAdministrationAvailability,
  getMoroccoDateKey,
  getUpcomingMoroccanHolidays,
} from "../lib/moroccan-holidays";

export default async function HomeHolidaySummary() {
  await connection();
  const today = getMoroccoDateKey(new Date());
  const holidays = getUpcomingMoroccanHolidays(today);
  const nextHoliday = holidays[0];
  const availability = getAdministrationAvailability(today, holidays);

  return (
    <section aria-labelledby="home-holiday-heading" className="section-container home-holiday-section">
      <div className="home-holiday-card">
        <div className="home-holiday-heading">
          <span className="home-holiday-icon"><CalendarDays aria-hidden="true" size={24} /></span>
          <div>
            <h2 id="home-holiday-heading">واش الإدارات محلولين اليوم؟</h2>
            <p>{formatMoroccanDate(today, "ar-MA")}</p>
          </div>
        </div>
        <AdministrationAvailability availability={availability} compact />
        <div className="home-next-holiday">
          <strong>أقرب عطلة رسمية</strong>
          {nextHoliday ? (
            <span>
              <span>{nextHoliday.nameAr} <span dir="ltr">({nextHoliday.nameFr})</span></span>
              <span>{formatMoroccanDate(nextHoliday.date, "ar-MA")}</span>
              {nextHoliday.confirmation === "estimated" && <span className="holiday-estimate-tag">التاريخ تقديري</span>}
            </span>
          ) : (
            <span>ما كايناش عطلة قريبة مسجلة.</span>
          )}
        </div>
        <Link className="home-holiday-link" href="/holidays">
          شوف تقويم العطل <ArrowLeft aria-hidden="true" size={18} />
        </Link>
      </div>
      <p className="home-holiday-disclaimer">
        هاد التوقع كيعني أغلب الإدارات؛ أوقات العمل كتختلف، والخدمات المستعجلة تقدر تكون خدامة.
      </p>
    </section>
  );
}

export function HomeHolidaySummaryFallback() {
  return (
    <section aria-busy="true" aria-label="جارٍ تحميل حالة الإدارات" className="section-container home-holiday-section">
      <div className="home-holiday-card home-holiday-card-loading">
        <span className="home-holiday-skeleton" />
        <span className="home-holiday-skeleton" />
      </div>
    </section>
  );
}
