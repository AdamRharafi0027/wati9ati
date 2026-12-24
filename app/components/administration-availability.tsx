import { CircleAlert, CircleCheck, CircleX } from "lucide-react";
import type { AdministrationAvailability as Availability } from "../lib/moroccan-holidays";

const statusLabels = {
  open: {
    ar: "متوقع تكون محلولة",
    fr: "Probablement ouvertes",
    Icon: CircleCheck,
  },
  closed: {
    ar: "متوقع تكون مسدودة",
    fr: "Probablement fermées",
    Icon: CircleX,
  },
  unconfirmed: {
    ar: "التوفر مازال ما تأكدش",
    fr: "Disponibilité non confirmée",
    Icon: CircleAlert,
  },
} as const;

export default function AdministrationAvailability({
  availability,
  compact = false,
}: {
  availability: Availability;
  compact?: boolean;
}) {
  const { Icon, ar, fr } = statusLabels[availability.status];

  return (
    <div
      className={`administration-availability${compact ? " administration-availability-compact" : ""}`}
      data-status={availability.status}
    >
      <div className="availability-labels">
        <span className="availability-badge">
          <Icon aria-hidden="true" size={18} />
          {ar}
        </span>
        <span className="availability-label-fr" dir="ltr">{fr}</span>
      </div>
      {!compact && (
        <>
          <p className="availability-reason">{availability.reasonAr}</p>
          <p className="availability-reason-fr" dir="ltr">{availability.reasonFr}</p>
          <p className="availability-note">{availability.noteAr}</p>
        </>
      )}
    </div>
  );
}
