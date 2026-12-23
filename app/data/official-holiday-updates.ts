export interface ConfirmedReligiousHolidayUpdate {
  holidayId: string;
  startDate: string;
  endDate: string;
  sourceUrl: string;
  announcedAt: string;
}

export interface SpecialGovernmentClosure {
  id: string;
  nameAr: string;
  nameFr: string;
  startDate: string;
  endDate: string;
  sourceUrl: string;
  announcedAt: string;
}

// Add confirmed dates only when a Moroccan government notice is published.
export const confirmedReligiousHolidayUpdates: readonly ConfirmedReligiousHolidayUpdate[] = [];

// Record one-off administration closures with the notice that announced them.
export const specialGovernmentClosures: readonly SpecialGovernmentClosure[] = [];
