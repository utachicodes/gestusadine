import { Coordinates, CalculationMethod, PrayerTimes, type CalculationParameters } from "adhan";

// Inline prayer times for chat (#81). The client only sends coordinates the
// user already granted on the Prayer Times page (persisted there); without
// them the chat keeps the previous "open the Prayer Times page" reply.
//
// Method mapping: Aladhan numeric method ids (stored by the web Prayer Times
// page) -> adhan CalculationMethod. Unknown ids fall back to Muslim World
// League, the same default the notifications cron uses.
export function aladhanMethodToAdhan(method?: number): CalculationParameters {
  switch (method) {
    case 0: return CalculationMethod.Tehran();
    case 1: return CalculationMethod.Karachi();
    case 3: return CalculationMethod.Egyptian();
    case 4: return CalculationMethod.UmmAlQura();
    case 5: return CalculationMethod.Dubai();
    case 6: return CalculationMethod.Qatar();
    case 7: return CalculationMethod.Kuwait();
    case 8: return CalculationMethod.Turkey();
    case 9: return CalculationMethod.Tehran();
    case 11: return CalculationMethod.MoonsightingCommittee();
    case 12: return CalculationMethod.NorthAmerica();
    case 13: return CalculationMethod.Kuwait();
    case 14: return CalculationMethod.Qatar();
    case 15: return CalculationMethod.Singapore();
    case 2:
    default:
      return CalculationMethod.MuslimWorldLeague();
  }
}

export interface InlinePrayerTime {
  name: string;
  /** "HH:MM" in the requested timezone. */
  time: string;
}

export function computePrayerTimesForChat(input: {
  lat: number;
  lng: number;
  method?: number;
  timezone?: string;
  date?: Date;
}): InlinePrayerTime[] {
  const timezone = input.timezone && input.timezone.length > 0 ? input.timezone : "UTC";
  const now = input.date ?? new Date();

  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: timezone,
    year: "numeric",
    month: "numeric",
    day: "numeric",
  }).formatToParts(now);
  const get = (t: string) => parseInt(parts.find((p) => p.type === t)?.value ?? "0", 10);
  const localDate = new Date(get("year"), get("month") - 1, get("day"));

  const coords = new Coordinates(input.lat, input.lng);
  const pt = new PrayerTimes(coords, localDate, aladhanMethodToAdhan(input.method));

  const fmt = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
  const at = (d: Date) => fmt.format(d);

  return [
    { name: "Fajr", time: at(pt.fajr) },
    { name: "Sunrise", time: at(pt.sunrise) },
    { name: "Dhuhr", time: at(pt.dhuhr) },
    { name: "Asr", time: at(pt.asr) },
    { name: "Maghrib", time: at(pt.maghrib) },
    { name: "Isha", time: at(pt.isha) },
  ];
}
