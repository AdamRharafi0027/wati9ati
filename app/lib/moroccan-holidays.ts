import {
  confirmedReligiousHolidayUpdates,
  specialGovernmentClosures,
} from "../data/official-holiday-updates";

export type HolidayType = "national" | "religious" | "special";
export type HolidayConfirmation = "official" | "estimated";
export type AvailabilityStatus = "open" | "closed" | "unconfirmed";

export interface MoroccanHoliday {
  id: string;
  date: string;
  endDate: string;
  nameAr: string;
  nameFr: string;
  descriptionAr: string;
  descriptionFr: string;
  type: HolidayType;
  confirmation: HolidayConfirmation;
  sourceUrl?: string;
}

export interface AdministrationAvailability {
  status: AvailabilityStatus;
  reasonAr: string;
  reasonFr: string;
  noteAr: string;
}

const BASE_HOLIDAY_DATA_LAST_UPDATED = "2026-12-23";

export const HOLIDAY_SOURCES = [
  {
    labelAr: "الأمانة العامة للحكومة والجريدة الرسمية",
    labelFr: "Secrétariat général du gouvernement et Bulletin officiel",
    url: "https://www.sgg.gov.ma/",
  },
  {
    labelAr: "وزارة الأوقاف والشؤون الإسلامية",
    labelFr: "Ministère des Habous et des Affaires islamiques",
    url: "https://www.habous.gov.ma/",
  },
  {
    labelAr: "البوابة الرسمية للمغرب — البلاغات الحكومية",
    labelFr: "Portail officiel du Maroc — communiqués du gouvernement",
    url: "https://www.maroc.ma/fr/actualites",
  },
] as const;

export const HOLIDAY_DATA_LAST_UPDATED = [
  BASE_HOLIDAY_DATA_LAST_UPDATED,
  ...confirmedReligiousHolidayUpdates.map((update) => update.announcedAt),
  ...specialGovernmentClosures.map((closure) => closure.announcedAt),
].reduce((latest, date) => date > latest ? date : latest, BASE_HOLIDAY_DATA_LAST_UPDATED);

const fixedHolidays = [
  {
    id: "new-year",
    month: 1,
    day: 1,
    nameAr: "رأس السنة الميلادية",
    nameFr: "Jour de l'An",
    descriptionAr: "بداية السنة الميلادية الجديدة.",
    descriptionFr: "Premier jour de l'année civile.",
  },
  {
    id: "independence-manifesto",
    month: 1,
    day: 11,
    nameAr: "ذكرى تقديم وثيقة الاستقلال",
    nameFr: "Manifeste de l'Indépendance",
    descriptionAr: "ذكرى تقديم وثيقة المطالبة بالاستقلال سنة 1944.",
    descriptionFr: "Commémoration de la présentation du Manifeste de l'Indépendance en 1944.",
  },
  {
    id: "amazigh-new-year",
    month: 1,
    day: 14,
    nameAr: "السنة الأمازيغية الجديدة",
    nameFr: "Nouvel An amazigh (Yennayer)",
    descriptionAr: "احتفاء ببداية السنة الأمازيغية.",
    descriptionFr: "Célébration du nouvel an amazigh.",
  },
  {
    id: "labour-day",
    month: 5,
    day: 1,
    nameAr: "عيد الشغل",
    nameFr: "Fête du Travail",
    descriptionAr: "يوم للاحتفاء بالعمال وحقوقهم.",
    descriptionFr: "Journée de célébration des travailleurs et de leurs droits.",
  },
  {
    id: "throne-day",
    month: 7,
    day: 30,
    nameAr: "عيد العرش",
    nameFr: "Fête du Trône",
    descriptionAr: "ذكرى تربع الملك على العرش.",
    descriptionFr: "Commémoration de l'accession du Roi au Trône.",
  },
  {
    id: "oued-ed-dahab",
    month: 8,
    day: 14,
    nameAr: "ذكرى استرجاع وادي الذهب",
    nameFr: "Récupération de Oued Eddahab",
    descriptionAr: "ذكرى استرجاع إقليم وادي الذهب.",
    descriptionFr: "Commémoration de la récupération de la province de Oued Eddahab.",
  },
  {
    id: "revolution-king-people",
    month: 8,
    day: 20,
    nameAr: "ذكرى ثورة الملك والشعب",
    nameFr: "Révolution du Roi et du Peuple",
    descriptionAr: "ذكرى ثورة الملك والشعب سنة 1953.",
    descriptionFr: "Commémoration de la Révolution du Roi et du Peuple en 1953.",
  },
  {
    id: "youth-day",
    month: 8,
    day: 21,
    nameAr: "عيد الشباب",
    nameFr: "Fête de la Jeunesse",
    descriptionAr: "مناسبة للاحتفاء بالشباب المغربي.",
    descriptionFr: "Journée dédiée à la jeunesse marocaine.",
  },
  {
    id: "green-march",
    month: 11,
    day: 6,
    nameAr: "ذكرى المسيرة الخضراء",
    nameFr: "Marche Verte",
    descriptionAr: "ذكرى المسيرة الخضراء سنة 1975.",
    descriptionFr: "Commémoration de la Marche Verte de 1975.",
  },
  {
    id: "independence-day",
    month: 11,
    day: 18,
    nameAr: "عيد الاستقلال",
    nameFr: "Fête de l'Indépendance",
    descriptionAr: "ذكرى استقلال المغرب سنة 1956.",
    descriptionFr: "Commémoration de l'indépendance du Maroc en 1956.",
  },
] as const;

const islamicCalendar = new Intl.DateTimeFormat("en-u-ca-islamic-civil-nu-latn", {
  day: "numeric",
  month: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const religiousHolidays = [
  {
    id: "islamic-new-year",
    month: 1,
    day: 1,
    durationDays: 1,
    nameAr: "فاتح محرم — رأس السنة الهجرية",
    nameFr: "Nouvel An de l'Hégire",
    descriptionAr: "بداية السنة الهجرية الجديدة؛ التاريخ تقديري إلى أن يصدر الإعلان الرسمي.",
    descriptionFr: "Début de l'année hégirienne; date estimée dans l'attente de l'annonce officielle.",
  },
  {
    id: "mawlid",
    month: 3,
    day: 12,
    durationDays: 2,
    nameAr: "عيد المولد النبوي",
    nameFr: "Aïd Al-Mawlid",
    descriptionAr: "ذكرى المولد النبوي؛ التاريخ تقديري إلى أن يصدر الإعلان الرسمي.",
    descriptionFr: "Commémoration de la naissance du Prophète; date estimée dans l'attente de l'annonce officielle.",
  },
  {
    id: "eid-al-fitr",
    month: 10,
    day: 1,
    durationDays: 2,
    nameAr: "عيد الفطر",
    nameFr: "Aïd Al-Fitr",
    descriptionAr: "عيد نهاية شهر رمضان؛ التاريخ تقديري ويرتبط برؤية الهلال.",
    descriptionFr: "Fête marquant la fin du Ramadan; date estimée et liée à l'observation du croissant lunaire.",
  },
  {
    id: "eid-al-adha",
    month: 12,
    day: 10,
    durationDays: 2,
    nameAr: "عيد الأضحى",
    nameFr: "Aïd Al-Adha",
    descriptionAr: "عيد الأضحى؛ التاريخ تقديري ويرتبط برؤية الهلال.",
    descriptionFr: "Fête du sacrifice; date estimée et liée à l'observation du croissant lunaire.",
  },
] as const;

function toDateKey(date: Date): string {
  return [
    date.getUTCFullYear(),
    String(date.getUTCMonth() + 1).padStart(2, "0"),
    String(date.getUTCDate()).padStart(2, "0"),
  ].join("-");
}

function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day, 12));
}

function addDays(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey);
  date.setUTCDate(date.getUTCDate() + days);
  return toDateKey(date);
}

function getIslamicDateParts(date: Date) {
  const parts = islamicCalendar.formatToParts(date);
  return {
    year: Number(parts.find((part) => part.type === "year")?.value),
    month: Number(parts.find((part) => part.type === "month")?.value),
    day: Number(parts.find((part) => part.type === "day")?.value),
  };
}

function getHolidaysForYear(year: number): MoroccanHoliday[] {
  const holidays: MoroccanHoliday[] = fixedHolidays.map((holiday) => {
    const date = `${year}-${String(holiday.month).padStart(2, "0")}-${String(holiday.day).padStart(2, "0")}`;
    return {
      id: `${holiday.id}-${year}`,
      date,
      endDate: date,
      nameAr: holiday.nameAr,
      nameFr: holiday.nameFr,
      descriptionAr: holiday.descriptionAr,
      descriptionFr: holiday.descriptionFr,
      type: "national",
      confirmation: "official",
    };
  });

  const firstDay = new Date(Date.UTC(year, 0, 1, 12));
  const daysInYear = (Date.UTC(year + 1, 0, 1) - Date.UTC(year, 0, 1)) / 86_400_000;

  for (let offset = 0; offset < daysInYear; offset += 1) {
    const date = new Date(firstDay);
    date.setUTCDate(firstDay.getUTCDate() + offset);
    const islamicDate = getIslamicDateParts(date);
    const holiday = religiousHolidays.find((item) =>
      item.month === islamicDate.month && item.day === islamicDate.day,
    );
    if (!holiday) continue;

    holidays.push({
      id: `${holiday.id}-${islamicDate.year}`,
      date: toDateKey(date),
      endDate: addDays(toDateKey(date), holiday.durationDays - 1),
      nameAr: holiday.nameAr,
      nameFr: holiday.nameFr,
      descriptionAr: holiday.descriptionAr,
      descriptionFr: holiday.descriptionFr,
      type: "religious",
      confirmation: "estimated",
    });
  }

  return holidays;
}

function applyOfficialUpdates(holidays: MoroccanHoliday[]): MoroccanHoliday[] {
  const confirmedReligious = holidays.map((holiday) => {
    const update = confirmedReligiousHolidayUpdates.find((item) => item.holidayId === holiday.id);
    if (!update) return holiday;

    return {
      ...holiday,
      date: update.startDate,
      endDate: update.endDate,
      confirmation: "official" as const,
      sourceUrl: update.sourceUrl,
    };
  });

  const specialClosures: MoroccanHoliday[] = specialGovernmentClosures.map((holiday) => ({
    id: holiday.id,
    date: holiday.startDate,
    endDate: holiday.endDate,
    nameAr: holiday.nameAr,
    nameFr: holiday.nameFr,
    descriptionAr: "إغلاق استثنائي حسب بلاغ حكومي رسمي.",
    descriptionFr: "Fermeture exceptionnelle annoncée par le gouvernement.",
    type: "special",
    confirmation: "official",
    sourceUrl: holiday.sourceUrl,
  }));

  return [...confirmedReligious, ...specialClosures];
}

export function getMoroccoDateKey(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    timeZone: "Africa/Casablanca",
  }).formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

export function formatMoroccanDate(dateKey: string, locale: "ar-MA" | "fr-MA"): string {
  return new Intl.DateTimeFormat(locale, {
    day: "numeric",
    month: "long",
    weekday: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(parseDateKey(dateKey));
}

export function getUpcomingMoroccanHolidays(today: string, rangeDays = 365): MoroccanHoliday[] {
  const endDate = addDays(today, rangeDays);
  const firstYear = Number(today.slice(0, 4)) - 1;
  const lastYear = Number(endDate.slice(0, 4)) + 1;
  const holidays: MoroccanHoliday[] = [];

  for (let year = firstYear; year <= lastYear; year += 1) {
    holidays.push(...getHolidaysForYear(year));
  }

  return applyOfficialUpdates(holidays)
    .filter((holiday) => holiday.endDate >= today && holiday.date <= endDate)
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function getAdministrationAvailability(
  date: string,
  holidays: MoroccanHoliday[],
): AdministrationAvailability {
  const holiday = holidays.find((item) => item.date <= date && item.endDate >= date);

  if (holiday?.confirmation === "official") {
    return {
      status: "closed",
      reasonAr: holiday.type === "special"
        ? "إغلاق استثنائي حسب بلاغ حكومي رسمي."
        : "عطلة رسمية؛ أغلب الإدارات تكون مغلقة.",
      reasonFr: holiday.type === "special"
        ? "Fermeture exceptionnelle annoncée par le gouvernement."
        : "Jour férié officiel; la plupart des administrations sont fermées.",
      noteAr: "بعض الخدمات المستعجلة قد تتبع ترتيبات مختلفة.",
    };
  }

  const dayOfWeek = parseDateKey(date).getUTCDay();
  if (dayOfWeek === 0 || dayOfWeek === 6) {
    return {
      status: "closed",
      reasonAr: "عطلة نهاية الأسبوع؛ أغلب الإدارات ما كتخدمش.",
      reasonFr: "Week-end; la plupart des administrations sont fermées.",
      noteAr: "بعض الخدمات المستعجلة قد تبقى متاحة.",
    };
  }

  if (holiday?.confirmation === "estimated") {
    return {
      status: "unconfirmed",
      reasonAr: "موعد ديني تقديري؛ خاص إعلان رسمي لتأكيده.",
      reasonFr: "Date religieuse estimée; une annonce officielle est nécessaire pour la confirmer.",
      noteAr: "ما نقدرش نأكد واش الإدارة غادي تكون محلولة أو مسدودة فهاد التاريخ.",
    };
  }

  return {
    status: "open",
    reasonAr: "نهار خدمة عادي عند أغلب الإدارات.",
    reasonFr: "Jour ouvrable habituel pour la plupart des administrations.",
    noteAr: "أوقات العمل كتختلف حسب الإدارة؛ تأكد منها قبل ما تمشي.",
  };
}
