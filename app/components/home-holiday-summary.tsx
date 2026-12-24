import { connection } from "next/server";
import {
  getAdministrationAvailability,
  getMoroccoDateKey,
  getUpcomingMoroccanHolidays,
} from "../lib/moroccan-holidays";
import HomeHolidaySummaryCard from "./home-holiday-summary-card";

export default async function HomeHolidaySummary() {
  await connection();
  const today = getMoroccoDateKey(new Date());
  const holidays = getUpcomingMoroccanHolidays(today);
  const nextHoliday = holidays[0];
  const availability = getAdministrationAvailability(today, holidays);

  return (
    <section aria-labelledby="home-holiday-heading" className="section-container home-holiday-section">
      <HomeHolidaySummaryCard
        today={today}
        availability={availability}
        nextHoliday={nextHoliday}
      />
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
