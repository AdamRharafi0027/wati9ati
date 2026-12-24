"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, CalendarDays, ChevronDown } from "lucide-react";
import AdministrationAvailability from "./administration-availability";
import type { AdministrationAvailability as Availability, MoroccanHoliday } from "../lib/moroccan-holidays";
import { formatMoroccanDate } from "../lib/moroccan-holidays";

export default function HomeHolidaySummaryCard({
  today,
  availability,
  nextHoliday,
}: {
  today: string;
  availability: Availability;
  nextHoliday: MoroccanHoliday | undefined;
}) {
  const [open, setOpen] = useState(false);

  return (
    <div className={`home-holiday-card${open ? " is-open" : " is-collapsed"}`}>
      <button
        type="button"
        className="home-holiday-toggle"
        aria-expanded={open}
        aria-controls="home-holiday-details"
        onClick={() => setOpen((v) => !v)}
      >
        <div className="home-holiday-heading">
          <span className="home-holiday-icon"><CalendarDays aria-hidden="true" size={24} /></span>
          <div>
            <h2 id="home-holiday-heading">واش الإدارات محلولين اليوم؟</h2>
            <p>{formatMoroccanDate(today, "ar-MA")}</p>
          </div>
        </div>
        <span className={`home-holiday-toggle-icon${open ? " is-open" : ""}`} aria-hidden="true">
          <ChevronDown size={20} />
        </span>
      </button>

      <div className="home-holiday-compact-status">
        <AdministrationAvailability availability={availability} compact />
      </div>

      {open && (
        <div id="home-holiday-details" className="home-holiday-details">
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
          <p className="home-holiday-disclaimer">
            هاد التوقع كيعني أغلب الإدارات؛ أوقات العمل كتختلف، والخدمات المستعجلة تقدر تكون خدامة.
          </p>
        </div>
      )}
    </div>
  );
}
