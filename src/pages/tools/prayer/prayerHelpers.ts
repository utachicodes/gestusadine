import { type Loc } from "@/lib/i18n";
export { stripTimeSuffix, toMinutes, addMinutes, to12h } from "@/lib/prayerHelpers";
export type { Loc };

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface AladhanTimings {
  Fajr: string;
  Sunrise: string;
  Dhuhr: string;
  Asr: string;
  Sunset: string;
  Maghrib: string;
  Isha: string;
  Imsak: string;
  Midnight: string;
  Firstthird: string;
  Lastthird: string;
}

export interface AladhanResponse {
  data: {
    timings: AladhanTimings;
  };
}

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

export const DEFAULT_LAT = 14.4228;
export const DEFAULT_LNG = -16.9646;
export const DEFAULT_LOCATION_EN = "Mbour, Senegal";
export const DEFAULT_LOCATION_FR = "Mbour, Sénégal";
export const DEFAULT_LOCATION_AR = "مبور، السنغال";

export const LS_METHOD_KEY = "prayerTimes_method";
export const LS_COORDS_KEY = "prayerTimes_coords";
export const LS_SCHOOL_KEY = "prayerTimes_school";

export const CALC_METHODS: { value: number; label: Loc }[] = [
  { value: 3, label: { en: "Muslim World League", fr: "Ligue mondiale islamique", ar: 'رابطة العالم الإسلامي' } },
  { value: 2, label: { en: "ISNA (North America)", fr: "ISNA (Amérique du Nord)", ar: 'ISNA (أمريكا الشمالية)' } },
  { value: 5, label: { en: "Egyptian General Authority", fr: "Autorité générale d'Égypte", ar: 'الهيئة العامة المصرية' } },
  { value: 1, label: { en: "Karachi (HanafiUO)", fr: "Karachi (HanafiUO)", ar: 'كراتشي (HanafiUO)' } },
  { value: 4, label: { en: "Umm al-Qura (Mecca)", fr: "Umm al-Qura (La Mecque)", ar: 'أم القرى (مكة)' } },
  { value: 12, label: { en: "UOIF (France)", fr: "UOIF (France)", ar: 'UOIF (فرنسا)' } },
];

export const SCHOOLS: { value: number; label: Loc }[] = [
  { value: 0, label: { en: "Standard (Shafi'i / Maliki / Hanbali)", fr: "Standard (Shafi'i / Maliki / Hanbali)", ar: 'القياسية (الشافعي / المالكي / الحنبلي)' } },
  { value: 1, label: { en: "Hanafi", fr: "Hanafi", ar: 'حنفي' } },
];

// ---------------------------------------------------------------------------
// Prayer helpers
// ---------------------------------------------------------------------------

export const FARD_PRAYERS = ["Fajr", "Dhuhr", "Asr", "Maghrib", "Isha"] as const;
export type FardPrayer = (typeof FARD_PRAYERS)[number];
