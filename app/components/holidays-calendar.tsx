import Link from "next/link";
import { ArrowRight, CalendarDays, MoonStar } from "lucide-react";
import AdministrationAvailability from "./administration-availability";
import {
  formatMoroccanDate,
  getAdministrationAvailability,
  getUpcomingMoroccanHolidays,
  HOLIDAY_DATA_LAST_UPDATED,
  HOLIDAY_SOURCES,
  type MoroccanHoliday,
} from "../lib/moroccan-holidays";

function HolidayCard({
  holiday,
  holidays,
}: {
  holiday: MoroccanHoliday;
  holidays: MoroccanHoliday[];
}) {
  const availability = getAdministrationAvailability(holiday.date, holidays);
  const category = holiday.type === "religious"
    ? { ar: "عطلة دينية", fr: "Fête religieuse" }
    : holiday.type === "special"
      ? { ar: "بلاغ حكومي", fr: "Annonce gouvernementale" }
      : { ar: "عطلة وطنية", fr: "Fête nationale" };
  const confirmation = holiday.confirmation === "official"
    ? { ar: "موعد رسمي", fr: "Date officielle" }
    : { ar: "موعد تقديري", fr: "Date estimée" };

  return (
    <li className="holiday-list-item">
      <article className="holiday-card">
        <div className="holiday-card-date">
          <CalendarDays aria-hidden="true" size={23} />
          <div>
            <time dateTime={holiday.date}>{formatMoroccanDate(holiday.date, "ar-MA")}</time>
            {holiday.endDate !== holiday.date && (
              <span>إلى {formatMoroccanDate(holiday.endDate, "ar-MA")}</span>
            )}
            <span className="holiday-date-fr" dir="ltr">{formatMoroccanDate(holiday.date, "fr-MA")}</span>
          </div>
        </div>
        <div className="holiday-card-content">
          <div className="holiday-tags">
            <span className={`holiday-category holiday-category-${holiday.type}`}>
              {category.ar} <span dir="ltr">· {category.fr}</span>
            </span>
            <span className={`holiday-confirmation holiday-confirmation-${holiday.confirmation}`}>
              {confirmation.ar} <span dir="ltr">· {confirmation.fr}</span>
            </span>
          </div>
          <h3>{holiday.nameAr}</h3>
          <p className="holiday-name-fr" dir="ltr">{holiday.nameFr}</p>
          <p className="holiday-description">{holiday.descriptionAr}</p>
          <p className="holiday-description-fr" dir="ltr">{holiday.descriptionFr}</p>
          {holiday.sourceUrl && (
            <a className="holiday-source-link" href={holiday.sourceUrl} rel="noreferrer" target="_blank">
              مصدر الإعلان الرسمي
            </a>
          )}
        </div>
        <AdministrationAvailability availability={availability} compact />
      </article>
    </li>
  );
}

export default function HolidaysCalendar({ today }: { today: string }) {
  const holidays = getUpcomingMoroccanHolidays(today);
  const todayAvailability = getAdministrationAvailability(today, holidays);
  const lastUpdated = formatMoroccanDate(HOLIDAY_DATA_LAST_UPDATED, "ar-MA");

  return (
    <div className="holidays-page">
      <div className="section-container">
        <Link className="back-link" href="/"><ArrowRight aria-hidden="true" size={15} /> العودة إلى الرئيسية</Link>
        <header className="holidays-page-heading">
          <span className="holidays-page-icon"><CalendarDays aria-hidden="true" size={27} /></span>
          <div>
            <span className="section-kicker">تقويم المغرب</span>
            <h1>العطل الرسمية فالمغرب</h1>
            <p>شوف العطل الجاية، وعرف واش الإدارات غالباً خدامة اليوم.</p>
          </div>
        </header>

        <section aria-labelledby="today-availability-heading" className="holiday-today-card">
          <div className="holiday-today-copy">
            <h2 id="today-availability-heading">واش الإدارات محلولين اليوم؟</h2>
            <p>{formatMoroccanDate(today, "ar-MA")}</p>
          </div>
          <AdministrationAvailability availability={todayAvailability} />
        </section>

        <section aria-labelledby="upcoming-holidays-heading" className="holiday-list-section">
          <div className="holiday-section-heading">
            <span className="holiday-section-icon"><MoonStar aria-hidden="true" size={22} /></span>
            <div>
              <h2 id="upcoming-holidays-heading">العطل الرسمية القادمة</h2>
              <p>التقويم كيعرض العطل للسنة الجاية، والتواريخ الدينية ممكن تتبدل حسب رؤية الهلال.</p>
            </div>
          </div>
          {holidays.length > 0 ? (
            <ol className="holiday-list">
              {holidays.map((holiday) => (
                <HolidayCard holidays={holidays} holiday={holiday} key={holiday.id} />
              ))}
            </ol>
          ) : (
            <p className="holiday-empty">ما كايناش عطل مسجلة فالفترة الجاية.</p>
          )}
        </section>

        <section aria-labelledby="holiday-sources-heading" className="holiday-sources">
          <h2 id="holiday-sources-heading">المصادر ودقة التواريخ</h2>
          <p>
            العطل الوطنية مبنية على الروزنامة القانونية. تواريخ الأعياد الدينية تقريبية حسب التقويم الهجري
            الحسابي؛ وزارة الأوقاف هي اللي كتأكدها بعد مراقبة الهلال. توقع حالة الإدارة ماشي ضمان، حيث
            المواعيد كتختلف حسب المصلحة والخدمات المستعجلة.
          </p>
          <p className="holiday-updated">آخر مراجعة للمصادر: {lastUpdated}</p>
          <ul>
            {HOLIDAY_SOURCES.map((source) => (
              <li key={source.url}>
                <a href={source.url} rel="noreferrer" target="_blank">
                  {source.labelAr} <span dir="ltr">· {source.labelFr}</span>
                </a>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
