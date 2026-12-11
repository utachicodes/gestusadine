import * as React from "react";
import { logger } from "@/lib/logger";
import { useTr } from "@/lib/i18n";
import {
  stripTimeSuffix,
  to12h,
  addMinutes,
  DEFAULT_LAT,
  DEFAULT_LNG,
  DEFAULT_LOCATION_EN,
  DEFAULT_LOCATION_FR,
  DEFAULT_LOCATION_AR,
  LS_METHOD_KEY,
  LS_SCHOOL_KEY,
  LS_COORDS_KEY,
  CALC_METHODS,
  SCHOOLS,
  FARD_PRAYERS,
  type Loc,
  type AladhanTimings,
  type AladhanResponse,
  type FardPrayer,
} from "./prayer/prayerHelpers";
import IconChip from "./prayer/IconChip";
import SectionLabel from "./prayer/SectionLabel";
import NaflRow from "./prayer/NaflRow";
import PrayerTracker from "./PrayerTracker";
import {
  Clock,
  Sunrise,
  Sunset,
  Moon,
  MapPin,
  RefreshCw,
  AlertCircle,
  Loader2,
} from "lucide-react";

// ---------------------------------------------------------------------------
// Main component
// ---------------------------------------------------------------------------

const PrayerTimes: React.FC = () => {
  const tr = useTr();

  // ---- Location state ----
  const [coords, setCoords] = React.useState<{ lat: number; lng: number }>({
    lat: DEFAULT_LAT,
    lng: DEFAULT_LNG,
  });
  const [locationLabel, setLocationLabel] = React.useState<string>("");

  // ---- Controls state (persisted) ----
  const [method, setMethod] = React.useState<number>(() => {
    const saved = localStorage.getItem(LS_METHOD_KEY);
    return saved ? parseInt(saved, 10) : 3;
  });
  const [school, setSchool] = React.useState<number>(() => {
    const saved = localStorage.getItem(LS_SCHOOL_KEY);
    return saved ? parseInt(saved, 10) : 0;
  });

  // ---- Data state ----
  const [timings, setTimings] = React.useState<AladhanTimings | null>(null);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState<string | null>(null);

  // ---- Countdown state ----
  const [now, setNow] = React.useState(() => new Date());

  // ---- Ticker ----
  React.useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  // ---- Persist settings ----
  React.useEffect(() => {
    localStorage.setItem(LS_METHOD_KEY, String(method));
  }, [method]);
  React.useEffect(() => {
    localStorage.setItem(LS_SCHOOL_KEY, String(school));
  }, [school]);

  // ---- Try geolocation on mount ----
  const tryGeolocation = React.useCallback(() => {
    if (!navigator.geolocation) {
      setCoords({ lat: DEFAULT_LAT, lng: DEFAULT_LNG });
      setLocationLabel("");
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        // Persist granted coordinates so chat can answer prayer times inline
        // (#81) without re-prompting location there.
        try {
          localStorage.setItem(LS_COORDS_KEY, JSON.stringify({ lat: pos.coords.latitude, lng: pos.coords.longitude }));
        } catch { /* private mode */ }
        setLocationLabel(
          tr({ en: "Your location", fr: "Votre position", ar: 'موقعك' })
        );
      },
      () => {
        setCoords({ lat: DEFAULT_LAT, lng: DEFAULT_LNG });
        setLocationLabel("");
      }
    );
  }, [tr]);

  React.useEffect(() => {
    tryGeolocation();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // ---- Fetch prayer times ----
  React.useEffect(() => {
    const fetchTimes = async () => {
      setLoading(true);
      setError(null);
      try {
        const today = new Date();
        const dd = String(today.getDate()).padStart(2, "0");
        const mm = String(today.getMonth() + 1).padStart(2, "0");
        const yyyy = today.getFullYear();
        const url = `https://api.aladhan.com/v1/timings/${dd}-${mm}-${yyyy}?latitude=${coords.lat}&longitude=${coords.lng}&method=${method}&school=${school}`;
        const res = await fetch(url);
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const json: AladhanResponse = await res.json();
        const raw = json.data.timings;
        // Strip suffixes from every key
        const cleaned: AladhanTimings = {} as AladhanTimings;
        (Object.keys(raw) as (keyof AladhanTimings)[]).forEach((k) => {
          cleaned[k] = stripTimeSuffix(raw[k]);
        });
        setTimings(cleaned);
      } catch (e) {
        logger.error("Prayer times fetch failed:", { error: e });
        setError(
          tr({
            en: "Could not load prayer times. Please check your connection and try again.",
            fr: "Impossible de charger les heures de prière. Vérifiez votre connexion et réessayez.",
            ar: 'تعذّر تحميل أوقات الصلاة. يرجى التحقق من اتصالك والمحاولة مرة أخرى.',
          })
        );
      } finally {
        setLoading(false);
      }
    };

    fetchTimes();
    // `tr` is intentionally excluded: it gets a new identity every render, and the
    // 1s countdown ticker re-renders this component each second — including it here
    // would refetch the API every second and flicker the page. Language changes
    // don't need a refetch (only the error string would differ).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [coords, method, school]);

  // ---------------------------------------------------------------------------
  // Derived: next fard prayer + countdown
  // ---------------------------------------------------------------------------

  const nextPrayer = React.useMemo<{
    name: FardPrayer;
    hhmm: string;
    secondsLeft: number;
  } | null>(() => {
    if (!timings) return null;
    const nowMins = now.getHours() * 60 + now.getMinutes();
    const nowSecs = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();

    for (const p of FARD_PRAYERS) {
      const [h, m] = timings[p].split(":").map(Number);
      const t = h * 60 + m;
      if (t > nowMins) {
        const targetSecs = t * 60;
        return {
          name: p,
          hhmm: timings[p],
          secondsLeft: targetSecs - nowSecs,
        };
      }
    }
    // All passed ΓåÆ Fajr tomorrow
    const [fh, fm] = timings.Fajr.split(":").map(Number);
    const fajrMins = fh * 60 + fm;
    const minutesUntilMidnight = 1440 - nowMins;
    const secsUntilFajrTomorrow =
      (minutesUntilMidnight + fajrMins) * 60 - now.getSeconds();
    return {
      name: "Fajr",
      hhmm: timings.Fajr,
      secondsLeft: secsUntilFajrTomorrow,
    };
  }, [timings, now]);

  // Format countdown seconds ΓåÆ HH:MM:SS
  const countdownStr = React.useMemo(() => {
    if (!nextPrayer) return "--:--:--";
    const s = Math.max(0, nextPrayer.secondsLeft);
    const hh = Math.floor(s / 3600);
    const mm = Math.floor((s % 3600) / 60);
    const ss = s % 60;
    return `${String(hh).padStart(2, "0")}:${String(mm).padStart(2, "0")}:${String(ss).padStart(2, "0")}`;
  }, [nextPrayer]);

  // Prayer name translations
  const prayerNameMap: Record<string, Loc> = {
    Fajr: { en: "Fajr", fr: "Fajr", ar: 'الفجر' },
    Sunrise: { en: "Sunrise", fr: "Lever du soleil", ar: 'شروق الشمس' },
    Dhuhr: { en: "Dhuhr", fr: "Dhuhr", ar: 'الظهر' },
    Asr: { en: "Asr", fr: "Asr", ar: 'العصر' },
    Sunset: { en: "Sunset", fr: "Coucher du soleil", ar: 'غروب الشمس' },
    Maghrib: { en: "Maghrib", fr: "Maghrib", ar: 'المغرب' },
    Isha: { en: "Isha", fr: "Isha", ar: 'العشاء' },
  };

  // ---------------------------------------------------------------------------
  // Effective location label
  // ---------------------------------------------------------------------------

  const effectiveLabel =
    locationLabel ||
    tr({ en: DEFAULT_LOCATION_EN, fr: DEFAULT_LOCATION_FR, ar: DEFAULT_LOCATION_AR });

  // ---------------------------------------------------------------------------
  // Nafl timings (computed from prayer times)
  // ---------------------------------------------------------------------------

  const naflTimings = React.useMemo(() => {
    if (!timings) return null;
    const ishraq = addMinutes(timings.Sunrise, 18);
    const chasht = addMinutes(timings.Sunrise, 45);
    const zawalStart = addMinutes(timings.Dhuhr, -15);
    return { ishraq, chasht, zawalStart };
  }, [timings]);

  // ---------------------------------------------------------------------------
  // Render helpers
  // ---------------------------------------------------------------------------

  const renderFardList = () => {
    if (!timings) return null;
    const prayers: { key: FardPrayer | "Sunrise"; isFard: boolean }[] = [
      { key: "Fajr", isFard: true },
      { key: "Sunrise", isFard: false },
      { key: "Dhuhr", isFard: true },
      { key: "Asr", isFard: true },
      { key: "Maghrib", isFard: true },
      { key: "Isha", isFard: true },
    ];

    return prayers.map(({ key, isFard }) => {
      const hhmm = timings[key as keyof AladhanTimings];
      const isNext = isFard && nextPrayer?.name === key;
      return (
        <div
          key={key}
          className={`flex items-center justify-between py-2.5 px-3 rounded-xl transition-colors ${
            isNext
              ? "bg-primary/8 border border-primary/20"
              : "hover:bg-secondary/50"
          }`}
        >
          <div className="flex items-center gap-3">
            <IconChip
              icon={
                key === "Fajr" || key === "Sunrise" ? (
                  <Sunrise className="w-4 h-4" />
                ) : key === "Maghrib" || key === "Isha" ? (
                  <Moon className="w-4 h-4" />
                ) : (
                  <Clock className="w-4 h-4" />
                )
              }
            />
            <div>
              <p className={`font-semibold text-sm ${isNext ? "text-primary" : "text-foreground"}`}>
                {tr(prayerNameMap[key])}
              </p>
              {!isFard && (
                <p className="text-xs text-muted-foreground">
                  {tr({ en: "Informational", fr: "Informatif", ar: 'للعلم' })}
                </p>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {isNext && (
              <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-primary text-primary-foreground">
                {tr({ en: "Next", fr: "Suivant", ar: 'التالية' })}
              </span>
            )}
            <span className={`text-base font-bold tabular-nums ${isNext ? "text-primary" : "text-foreground"}`}>
              {to12h(hhmm)}
            </span>
          </div>
        </div>
      );
    });
  };

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------

  return (
    <div>
      <section className="container py-8 md:py-10 space-y-8">
        {/* Page header */}
        <header>
          <SectionLabel>{tr({ en: "Daily Worship", fr: "Culte quotidien", ar: 'العبادة اليومية' })}</SectionLabel>
          <h1 className="text-3xl md:text-4xl font-bold text-foreground">
            {tr({ en: "Prayer Times", fr: "Horaires de prière", ar: 'أوقات الصلاة' })}
          </h1>
          <p className="mt-2 text-muted-foreground text-base max-w-xl">
            {tr({
              en: "Accurate daily prayer times for your location, with countdown to the next prayer.",
              fr: "Horaires de prière quotidiens précis pour votre position, avec compte à rebours.",
              ar: 'أوقات صلاة يومية دقيقة لموقعك، مع عدّ تنازلي للصلاة القادمة.',
            })}
          </p>
        </header>

        {/* Next Prayer Hero — placed right after header for visibility */}
        {!loading && !error && timings && (
          <div className="islamic-card overflow-hidden">
            <div className="relative bg-gradient-to-br from-primary/10 via-accent/10 to-secondary p-6 md:p-8 flex flex-col md:flex-row items-center gap-6 md:gap-10">
              <div className="absolute top-0 right-0 w-64 h-64 bg-primary/5 rounded-full blur-3xl -translate-y-20 translate-x-20 pointer-events-none" />
              <div className="text-center md:text-left">
                <SectionLabel>
                  {tr({ en: "Next Prayer", fr: "Prochaine prière", ar: 'الصلاة القادمة' })}
                </SectionLabel>
                <p className="text-4xl md:text-5xl font-bold text-foreground mb-1">
                  {nextPrayer
                    ? tr(prayerNameMap[nextPrayer.name])
                    : "—"}
                </p>
                <p className="text-muted-foreground text-sm">
                  {tr({ en: "at", fr: "à", ar: 'في' })}{" "}
                  <span className="font-semibold text-foreground">
                    {nextPrayer ? to12h(nextPrayer.hhmm) : "—"}
                  </span>
                </p>
              </div>

              {/* Divider */}
              <div className="hidden md:block w-px h-20 bg-border" />
              <div className="h-px w-24 md:hidden bg-border" />

              {/* Countdown */}
              <div className="text-center">
                <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground mb-1 font-semibold">
                  {tr({ en: "Time remaining", fr: "Temps restant", ar: 'الوقت المتبقي' })}
                </p>
                <p className="font-mono text-4xl md:text-5xl font-bold text-primary tabular-nums leading-none tracking-tight">
                  {countdownStr}
                </p>
                <p className="text-xs text-muted-foreground mt-1">
                  {tr({ en: "HH : MM : SS", fr: "HH : MM : SS", ar: 'HH : MM : SS' })}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* Daily prayer tracker — below the live countdown */}
        <PrayerTracker embedded />

        {/* Controls card */}
        <div className="islamic-card p-5">
          <div className="flex flex-wrap items-start gap-4 sm:gap-6">
            {/* Location */}
            <div className="flex-1 min-w-[180px]">
              <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground mb-1 font-semibold">
                {tr({ en: "Location", fr: "Localisation", ar: 'الموقع' })}
              </p>
              <div className="flex items-center gap-2">
                <MapPin className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-sm font-medium text-foreground truncate max-w-[200px]">
                  {effectiveLabel}
                </span>
                <button
                  type="button"
                  onClick={tryGeolocation}
                  className="btn-islamic-outlined text-xs py-1 px-3 flex items-center gap-1"
                  title={tr({ en: "Use my location", fr: "Utiliser ma position", ar: 'استخدام موقعي' })}
                >
                  <MapPin className="w-3 h-3" />
                  {tr({ en: "Use my location", fr: "Ma position", ar: 'استخدام موقعي' })}
                </button>
              </div>
            </div>

            {/* Madhab */}
            <div className="min-w-[200px]">
              <label
                htmlFor="school-select"
                className="text-xs uppercase tracking-[0.16em] text-muted-foreground mb-1 font-semibold block"
              >
                {tr({ en: "Madhab / School", fr: "Madhab / ├ëcole", ar: 'المذهب / المدرسة الفقهية' })}
              </label>
              <select
                id="school-select"
                value={school}
                onChange={(e) => setSchool(parseInt(e.target.value, 10))}
                className="w-full text-sm bg-card border border-border rounded-xl px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {SCHOOLS.map((s) => (
                  <option key={s.value} value={s.value}>
                    {tr(s.label)}
                  </option>
                ))}
              </select>
            </div>

            {/* Calculation method */}
            <div className="min-w-[220px] flex-1">
              <label
                htmlFor="method-select"
                className="text-xs uppercase tracking-[0.16em] text-muted-foreground mb-1 font-semibold block"
              >
                {tr({ en: "Calculation Method", fr: "Méthode de calcul", ar: 'طريقة الحساب' })}
              </label>
              <select
                id="method-select"
                value={method}
                onChange={(e) => setMethod(parseInt(e.target.value, 10))}
                className="w-full text-sm bg-card border border-border rounded-xl px-3 py-2 text-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
              >
                {CALC_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {tr(m.label)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="islamic-card p-10 flex flex-col items-center justify-center gap-3 text-muted-foreground">
            <Loader2 className="w-8 h-8 animate-spin text-primary" />
            <p className="text-sm">
              {tr({ en: "Fetching prayer timesΓÇª", fr: "Chargement des horairesΓÇª", ar: 'جارٍ جلب أوقات الصلاة…' })}
            </p>
          </div>
        )}

        {/* Error */}
        {!loading && error && (
          <div className="islamic-card p-6 flex flex-col items-center gap-4">
            <div className="flex items-center gap-3 text-destructive">
              <AlertCircle className="w-5 h-5" />
              <p className="text-sm font-medium">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError(null);
                // Re-trigger by flipping coords identity via a tiny copy
                setCoords((c) => ({ ...c }));
              }}
              className="btn-islamic gap-2"
            >
              <RefreshCw className="w-4 h-4" />
              {tr({ en: "Retry", fr: "Réessayer", ar: 'إعادة المحاولة' })}
            </button>
          </div>
        )}

        {/* Main content — only when data is ready */}
        {!loading && !error && timings && (
          <>
            {/* Two-column grid for the two lists */}
            <div className="grid gap-6 lg:grid-cols-2">
              {/* Fardh Prayers */}
              <div className="islamic-card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <IconChip icon={<Clock className="w-4 h-4" />} />
                  <div>
                    <SectionLabel>
                      {tr({ en: "Obligatory Prayers", fr: "Prières obligatoires", ar: 'الصلوات المفروضة' })}
                    </SectionLabel>
                    <h2 className="text-lg font-bold text-foreground -mt-1">
                      {tr({ en: "Fardh Prayer Times", fr: "Horaires Fardh", ar: 'أوقات الصلاة المفروضة' })}
                    </h2>
                  </div>
                </div>
                <div className="space-y-1">{renderFardList()}</div>
              </div>

              {/* Suhur, Iftar & Nafl */}
              <div className="islamic-card p-5">
                <div className="flex items-center gap-3 mb-4">
                  <IconChip icon={<Moon className="w-4 h-4" />} />
                  <div>
                    <SectionLabel>
                      {tr({ en: "Fasting & Optional Prayers", fr: "Jeûne & prières surérogatoires", ar: 'الصيام والصلاة النافلة' })}
                    </SectionLabel>
                    <h2 className="text-lg font-bold text-foreground -mt-1">
                      {tr({ en: "Suhur, Iftar & Nafl", fr: "Suhur, Iftar & Nafl", ar: 'السحور والإفطار والنافلة' })}
                    </h2>
                  </div>
                </div>

                <div className="space-y-2">
                  {/* Suhur */}
                  <NaflRow
                    icon={<Moon className="w-4 h-4" />}
                    title={tr({ en: "Suhur", fr: "Suhur", ar: 'السحور' })}
                    subtitle={tr({ en: "End of eating for fasting", fr: "Fin du repas avant le jeûne", ar: 'نهاية الأكل قبل الصيام' })}
                    time={tr({
                      en: `Until ${to12h(timings.Fajr)}`,
                      fr: `Jusqu'à ${to12h(timings.Fajr)}`,
                      ar: `حتى ${to12h(timings.Fajr)}`,
                    })}
                  />

                  {/* Imsak */}
                  <NaflRow
                    icon={<Clock className="w-4 h-4" />}
                    title={tr({ en: "Imsak", fr: "Imsak", ar: 'الإمساك' })}
                    subtitle={tr({ en: "Precautionary end of suhoor", fr: "Fin préventive du suhoor", ar: 'نهاية احترازية للسحور' })}
                    time={to12h(timings.Imsak)}
                  />

                  {/* Iftar */}
                  <NaflRow
                    icon={<Sunset className="w-4 h-4" />}
                    title={tr({ en: "Iftar", fr: "Iftar", ar: 'الإفطار' })}
                    subtitle={tr({ en: "Break your fast", fr: "Rompez votre jeûne", ar: 'حان وقت إفطارك' })}
                    time={to12h(timings.Maghrib)}
                  />

                  {/* Tahajjud */}
                  <NaflRow
                    icon={<Moon className="w-4 h-4" />}
                    title={tr({ en: "Tahajjud", fr: "Tahajjud", ar: 'التهجد' })}
                    subtitle={tr({ en: "Last third of night — most blessed", fr: "Dernier tiers de la nuit — le plus béni", ar: 'الثلث الأخير من الليل — الأكثر بركة' })}
                    time={`${to12h(timings.Lastthird)} – ${to12h(timings.Fajr)}`}
                  />

                  {/* Ishraq */}
                  {naflTimings && (
                    <NaflRow
                      icon={<Sunrise className="w-4 h-4" />}
                      title={tr({ en: "Ishraq", fr: "Ishraq", ar: 'الإشراق' })}
                      subtitle={tr({ en: "15–20 min after sunrise", fr: "15–20 min après le lever du soleil", ar: 'بعد 15–20 دقيقة من شروق الشمس' })}
                      time={to12h(naflTimings.ishraq)}
                    />
                  )}

                  {/* Chasht / Duha */}
                  {naflTimings && (
                    <NaflRow
                      icon={<Sunrise className="w-4 h-4" />}
                      title={tr({ en: "Chasht (Duha)", fr: "Chasht (Duha)", ar: 'صلاة الضحى' })}
                      subtitle={tr({ en: "Mid-morning prayer", fr: "Prière du milieu de matinée", ar: 'صلاة منتصف الصباح' })}
                      time={to12h(naflTimings.chasht)}
                    />
                  )}

                  {/* Zawal */}
                  {naflTimings && (
                    <NaflRow
                      icon={<Clock className="w-4 h-4" />}
                      title={tr({ en: "Zawal (Forbidden)", fr: "Zawal (Interdit)", ar: 'الزوال (ممنوع)' })}
                      subtitle={tr({ en: "Avoid prayer during this time", fr: "Évitez de prier pendant cette période", ar: 'تجنّب الصلاة خلال هذا الوقت' })}
                      time={`${to12h(naflTimings.zawalStart)} – ${to12h(timings.Dhuhr)}`}
                      highlight="destructive"
                    />
                  )}

                  {/* Midnight */}
                  <NaflRow
                    icon={<Moon className="w-4 h-4" />}
                    title={tr({ en: "Islamic Midnight", fr: "Minuit islamique", ar: 'منتصف الليل الشرعي' })}
                    subtitle={tr({ en: "Midpoint between Maghrib and Fajr", fr: "Mi-chemin entre Maghrib et Fajr", ar: 'المنتصف بين المغرب والفجر' })}
                    time={to12h(timings.Midnight)}
                  />
                </div>
              </div>
            </div>

            {/* Date row */}
            <p className="text-center text-xs text-muted-foreground">
              {tr({ en: "Times for", fr: "Horaires pour", ar: 'أوقات الصلاة في' })}{" "}
              <span className="font-semibold text-foreground">{effectiveLabel}</span>
              {" · "}
              {new Date().toLocaleDateString(undefined, {
                weekday: "long",
                year: "numeric",
                month: "long",
                day: "numeric",
              })}
            </p>
          </>
        )}
      </section>
    </div>
  );
};

export default PrayerTimes;
