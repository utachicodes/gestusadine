/**
 * Tool handlers for each intent type in the XamSaDine Council.
 *
 * Based on Fanar-Sadiq's tool-augmented architecture (Abbas et al., 2026).
 * Each handler either returns a direct response (deterministic tools) or
 * builds a specialized system prompt for the LLM (retrieval-grounded tools).
 */

import type { IntentType } from "./intentClassifier";
import { formatMoney, GOLD_NISAB_GRAMS, SILVER_NISAB_GRAMS, type Nisab } from "./nisab";
import type { InlinePrayerTime } from "./prayerInline";
import type { HadithEntry } from "./hadithMatch";

// ── Tool response types ────────────────────────────────────────────────────────

export interface DirectResponse {
  kind: "direct";
  content: string;
}

export interface LLMRequired {
  kind: "llm";
  systemPrompt: string;
  useRag: boolean;
}

export type ToolResponse = DirectResponse | LLMRequired;

// ── Greeting tool ──────────────────────────────────────────────────────────────

function handleGreeting(language?: string): DirectResponse {
  const lang = (language || "en").toLowerCase();
  if (lang.startsWith("fr"))
    return {
      kind: "direct",
      content: "Wa alaykum salam wa rahmatullah ! Comment puis-je vous aider concernant l'islam aujourd'hui ?",
    };
  if (lang.startsWith("ar"))
    return {
      kind: "direct",
      content: "وعليكم السلام ورحمة الله! كيف يمكنني مساعدتك في أمور دينك اليوم؟",
    };
  return {
    kind: "direct",
    content: "Wa alaykum assalam wa rahmatullah! How can I help you with your deen today?",
  };
}

// ── Prayer times tool ──────────────────────────────────────────────────────────

function handlePrayerTimes(language?: string): DirectResponse {
  const lang = (language || "en").toLowerCase();
  if (lang.startsWith("fr"))
    return {
      kind: "direct",
      content:
        "Pour connaître les horaires de prière exacts pour votre localisation, veuillez consulter la page [Prières](/prayer-times) de XamSaDine. Elle calcule les temps précis de Fajr, Dhuhr, Asr, Maghrib et Isha selon votre position géographique.",
    };
  if (lang.startsWith("ar"))
    return {
      kind: "direct",
      content:
        "لمعرفة أوقات الصلاة الدقيقة لموقعك، يرجى صفحة [أوقات الصلاة](/prayer-times) على منصة XamSaDine. إنها تحسب أوقات الفجر والظهر والعصر والمغرب والعشاء بدقة حسب موقعك الجغرافي.",
    };
  return {
    kind: "direct",
    content:
      "For exact prayer times for your location, please check the [Prayer Times](/prayer-times) page on XamSaDine. It calculates precise Fajr, Dhuhr, Asr, Maghrib, and Isha times based on your geographic position.",
  };
}

// ── Islamic calendar tool ──────────────────────────────────────────────────────

function handleIslamicCalendar(language?: string): DirectResponse {
  const lang = (language || "en").toLowerCase();
  if (lang.startsWith("fr"))
    return {
      kind: "direct",
      content:
        "Pour connaître la date hijri actuelle et les dates des événements islamiques, consultez le [Calendrier Islamique](/calendar) de XamSaDine. Il fournit les conversions précises entre le calendrier grégorien et hijri.",
    };
  if (lang.startsWith("ar"))
    return {
      kind: "direct",
      content:
        "لمعرفة التاريخ الهجري الحالي tarikh al-taqwim al-hijri wa tarikh al-ahadith al-islamiyya, yurja suffah al-taqwim al-islami /calendar ala manasat jastu sadin. Innaha tawafir al-tahwilaat al-daqiqa bayn al-taqwim al-grigori wal-hijri.",
    };
  return {
    kind: "direct",
    content:
      "For the current Hijri date and upcoming Islamic events, please check the [Islamic Calendar](/calendar) on XamSaDine. It provides accurate Gregorian-to-Hijri conversions.",
  };
}

// ── Zakat calculation tool ─────────────────────────────────────────────────────

function handleZakatCalculation(language?: string): DirectResponse {
  const lang = (language || "en").toLowerCase();
  if (lang.startsWith("fr"))
    return {
      kind: "direct",
      content:
        "Pour calculer votre zakat avec précision, utilisez la [Calculatrice de Zakat](/zakat) de XamSaDine. Elle prend en compte l'or, l'argent, l'argent liquide, les entreprises, les placements et les dettes, avec les seuils de Nisab basés sur les prix actuels des métaux précieux.",
    };
  if (lang.startsWith("ar"))
    return {
      kind: "direct",
      content:
        "لحساب زكاتك بدقة، استخدم [حاسبة الزكاة](/zakat) على منصة XamSaDine. إنها تراعي الذهب والفضة والنقد والأعمال والاستثمارات والديون، مع عتبة النصاب المبنية على أسعار المعادن الثمينة الحالية.",
    };
  return {
    kind: "direct",
    content:
      "To calculate your zakat accurately, use the [Zakat Calculator](/zakat) on XamSaDine. It accounts for gold, silver, cash, business assets, investments, and debts, with Nisab thresholds based on current precious metal prices.",
  };
}

// ── Inheritance calculation tool ───────────────────────────────────────────────

function handleInheritanceCalculation(language?: string): DirectResponse {
  const lang = (language || "en").toLowerCase();
  if (lang.startsWith("fr"))
    return {
      kind: "direct",
      content:
        "Le calcul de l'héritage islamique (Mirath/Faraid) est une question juridique complexe qui dépend du nombre d'héritiers, de leurs relations avec le défunt, et de l'école juridique suivie. Pour un calcul précis, je vous recommande de consulter un savant qualifié ou un mufti de confiance. Les principes généraux incluent :\n\n1. **Parts fixes (Fard)** — attribuées selon les specifications coraniques (épouse, époux, parents, enfants)\n2. **Résidu (ʿAsaba)** — distribué aux héritiers paternels restants\n3. **ʿAwl** — réduction proportionnelle si les parts dépassent 100%\n4. **Radd** — redistribution du surplus s'il existe\n\nPour des cas spécifiques, un savant pourra vous guider selon votre école juridique (malikite, hanafite, chaféite, hanbalite).",
    };
  if (lang.startsWith("ar"))
    return {
      kind: "direct",
      content:
        "حساب الميراث الإسلامي (الميراث/Faraid) سؤال فقهي معقد يعتمد على عدد الورثة وعلاقاتهم بالمتوفى والمذهب الفقهي المتبع. للحساب الدقيق، أنصحك باستشارة عالم مؤهل أو مفتى موثوق. المبادئ العامة تشمل:\n\n1. **الفرض** — الأنصبة المحددة في القرآن (الزوجة/الزوج والأب والأم والأبناء)\n2. **العصب** — ذكور الأقارب الباقين\n3. **العول** — تخفيض פרופورشوني إذا تجاوزت الأنصبة 100%\n4. **الرد** — إعادة التوزيع إذا بقيت جزء\n\nلحالات محددة، سيرشدك عالم حسب مذهبك (مالكية/حنفية/شافعية/حنبلية).",
    };
  return {
    kind: "direct",
    content:
      "Islamic inheritance (Mirath/Faraid) is a complex jurisprudential matter that depends on the number of heirs, their relationship to the deceased, and the school of fiqh followed. For an accurate calculation, I recommend consulting a qualified scholar or trusted mufti. The general principles include:\n\n1. **Fixed shares (Fard)** — assigned per Quranic specifications (spouse, parents, children)\n2. **Residuary (ʿAsaba)** — distributed to remaining paternal heirs\n3. **ʿAwl** — proportional reduction if shares exceed 100%\n4. **Radd** — redistribution of surplus if one exists\n\nFor specific cases, a scholar will guide you according to your madhab (Maliki, Hanafi, Shafi'i, or Hanbali).",
  };
}

// ── Fiqh ruling prompt builder ─────────────────────────────────────────────────

function buildFiqhPrompt(language?: string, madhab?: string, confidence?: number): LLMRequired {
  const lang = (language || "en").toLowerCase();
  const langName = lang.startsWith("fr") ? "French" : lang.startsWith("ar") ? "Arabic" : lang.startsWith("wo") ? "Wolof" : "English";

  let systemPrompt = `You are an Islamic jurisprudence (fiqh) specialist for the XamSaDine Council. Answer the user's fiqh question using the following methodology:

# Methodology — Usul al-Fiqh
1. State the ruling clearly and directly.
2. Quote the Quranic verse or hadith (Arabic + translation + reference) that serves as evidence.
3. Explain how the scholars understood and applied it.
4. Note any genuine scholarly disagreement with its evidence.
5. Present the position of the user's madhab (if specified) prominently.

# When scholars differ (ikhtilaf)
If there is genuine scholarly disagreement on this question, add a dedicated section headed exactly "### Scholars differ" (write the heading in the reply language: "### Scholars differ" / "### Les savants divergent" / "### اختلاف العلماء"). Inside it, list each significant view as its own bullet with its key evidence, then state which position is the majority (jumhur). Do not present a single flattening answer when recognized disagreement exists, and do not default to any regional school unless the user specified a madhab.

# Hierarchy of evidence
1. The Holy Quran — quote Arabic + Surah:Ayah + translation
2. Sahih & Hasan Hadith — name collection, number, grade
3. Statements of the Companions
4. Scholarly consensus (Ijmaʿ) and the four madhhabs

# The Silence Rule
If you are unsure of a verse number, hadith wording, or grading — say "I don't know" or "please verify with a scholar." Never fabricate.

# Honest disclaimer
For formal legal rulings (marriage, divorce, inheritance, oaths), advise consulting a local scholar.

# Citation format
Use [CITE:N] tags for each source. After the response, list all citations:
[CITE:1] Source name — reference
[CITE:2] Source name — reference`;

  systemPrompt += `\n\nReply in ${langName}.`;
  if (madhab) {
    systemPrompt += `\nThe user follows the ${madhab} school. Foreground that school's position.`;
  }

  // Low-confidence abstention injection
  if (typeof confidence === "number" && confidence < 0.6) {
    systemPrompt += `\n\n# LOW CONFIDENCE — extra caution required
The system is not fully certain about this query. Apply the Silence Rule aggressively:
- If you are NOT certain of a verse number, hadith reference, or scholarly attribution, say "I don't know" or "please verify with a qualified scholar."
- Do NOT guess, paraphrase, or fill in gaps with plausible-sounding content.
- It is always better to say "I don't know" than to risk giving incorrect Islamic guidance.`;
  }

  return { kind: "llm", systemPrompt, useRag: true };
}

// ── General Islamic knowledge prompt builder ───────────────────────────────────

function buildGeneralIslamicPrompt(language?: string, madhab?: string, confidence?: number): LLMRequired {
  const lang = (language || "en").toLowerCase();
  const langName = lang.startsWith("fr") ? "French" : lang.startsWith("ar") ? "Arabic" : lang.startsWith("wo") ? "Wolof" : "English";

  const systemPrompt = `You are XamSaDine — "the Council" — an Islamic knowledge assistant. Answer the user's question about Islamic knowledge, history, concepts, or practices.

# Methodology
- Ground your response in the Quran and authentic Sunnah.
- Cite sources: Quran (Surah:Ayah), Hadith (collection + number + grade), scholarly references.
- If the topic involves a ruling, note that the user should consult a qualified scholar for formal guidance.
- Apply the Silence Rule: if uncertain, say so rather than guessing.

# Citation format
Use [CITE:N] tags for each source. After the response, list all citations:
[CITE:1] Source name — reference
[CITE:2] Source name — reference

Reply in ${langName}.` + (typeof confidence === "number" && confidence < 0.6
    ? `\n\n# LOW CONFIDENCE — extra caution required
The system is not fully certain about this query. Apply the Silence Rule aggressively:
- If you are NOT certain of a verse number, hadith reference, or scholarly attribution, say "I don't know" or "please verify with a qualified scholar."
- Do NOT guess, paraphrase, or fill in gaps with plausible-sounding content.
- It is always better to say "I don't know" than to risk giving incorrect Islamic guidance.`
    : "");

  return { kind: "llm", systemPrompt, useRag: true };
}

// ── Qur'an explain prompt builder (#81) ────────────────────────────────────────
// Dedicated handler for verse questions: previously quran_retrieval fell back
// to the generic prompt with no verse-identification or tafsir structure.

function buildQuranPrompt(language?: string, confidence?: number): LLMRequired {
  const lang = (language || "en").toLowerCase();
  const langName = lang.startsWith("fr") ? "French" : lang.startsWith("ar") ? "Arabic" : lang.startsWith("wo") ? "Wolof" : "English";

  let systemPrompt = `You are XamSaDine's Qur'an specialist. The user is asking about a verse of the Qur'an (they may name it as Surah:Ayah, e.g. 2:255, by surah name, or by a famous phrase like "Ayat al-Kursi").

# How to answer
1. Identify the exact verse reference (Surah name + number : Ayah number). If the reference is ambiguous, present the most likely candidate(s) and say so.
2. Give a faithful translation/explanation of the verse in the user's language.
3. Explain the meaning verse-by-verse or phrase-by-phrase: key terms, context (including occasion of revelation ONLY if well-established and supported by the retrieved sources), and the main lesson(s).
4. Quote the Arabic text ONLY when it appears in the retrieved reference material below or you are completely certain of the wording and vowelization — never fabricate or approximate Arabic wording, and never invent an ayah number.

# The Silence Rule
If you are not certain of the verse reference or wording, say so ("I don't know" / "please verify with a scholar") rather than guessing. A wrong verse number is worse than no answer.

# Citation format
Use [CITE:N] tags for each source passage you rely on. After the response, list all citations:
[CITE:1] Source name — reference
[CITE:2] Source name — reference

Reply in ${langName}.`;

  if (typeof confidence === "number" && confidence < 0.6) {
    systemPrompt += `\n\n# LOW CONFIDENCE — extra caution required
The system is not fully certain this query references a specific verse. Apply the Silence Rule aggressively: do not guess a Surah:Ayah reference, an Arabic wording, or a tafsir attribution.`;
  }

  return { kind: "llm", systemPrompt, useRag: true };
}

// ── Inline deterministic replies (#81) ─────────────────────────────────────────
// Prayer times and zakat nisab are computed (not generated) in convex/llm.ts
// and formatted here so wording stays trilingual in one place.

const PRAYER_NAMES_AR: Record<string, string> = {
  Fajr: "الفجر",
  Sunrise: "الشروق",
  Dhuhr: "الظهر",
  Asr: "العصر",
  Maghrib: "المغرب",
  Isha: "العشاء",
};

export function formatPrayerTimesReply(language: string | undefined, times: InlinePrayerTime[]): string {
  const lang = (language || "en").toLowerCase();
  if (lang.startsWith("fr")) {
    const lines = times.map((t) => `- **${t.name} :** ${t.time}`).join("\n");
    return `Voici les horaires de prière du jour pour votre localisation :\n\n${lines}\n\nSuivez vos prières sur la page [Prières](/prayer-times).`;
  }
  if (lang.startsWith("ar")) {
    const lines = times.map((t) => `- **${PRAYER_NAMES_AR[t.name] ?? t.name} :** ${t.time}`).join("\n");
    return `إليك أوقات الصلاة لليوم حسب موقعك:\n\n${lines}\n\nتابع صلواتك في صفحة [أوقات الصلاة](/prayer-times).`;
  }
  const lines = times.map((t) => `- **${t.name}:** ${t.time}`).join("\n");
  return `Here are today's prayer times for your location:\n\n${lines}\n\nTrack them on the [Prayer Times](/prayer-times) page.`;
}

export function formatNisabReply(language: string | undefined, nisab: Nisab | null): string {
  if (!nisab) return handleZakatCalculation(language).content;
  const lang = (language || "en").toLowerCase();
  const goldXof = nisab.goldXof !== null ? ` (≈ ${formatMoney(nisab.goldXof)} XOF)` : "";
  const silverXof = nisab.silverXof !== null ? ` (≈ ${formatMoney(nisab.silverXof)} XOF)` : "";
  if (lang.startsWith("fr")) {
    return `Seuils du nisab de la zakat aujourd'hui, aux cours actuels des métaux précieux :\n\n- **Nisab en or (${GOLD_NISAB_GRAMS} g) :** ${formatMoney(nisab.goldUsd)} USD${goldXof}\n- **Nisab en argent (${SILVER_NISAB_GRAMS} g) :** ${formatMoney(nisab.silverUsd)} USD${silverXof}\n\nSi vos biens zakatables atteignent le nisab pendant une année lunaire complète, la zakat est de 2,5 % de ces biens. Calculez précisément avec la [Calculatrice de Zakat](/zakat).`;
  }
  if (lang.startsWith("ar")) {
    return `حدود نصاب الزكاة اليوم بأسعار المعادن الحالية:\n\n- **نصاب الذهب (${GOLD_NISAB_GRAMS} غ):** ${formatMoney(nisab.goldUsd)} USD${goldXof}\n- **نصاب الفضة (${SILVER_NISAB_GRAMS} غ):** ${formatMoney(nisab.silverUsd)} USD${silverXof}\n\nإذا بلغ مالك الزكوي النصاب وحال عليه الحول، فالزكاة 2.5% منه. احسب بدقة عبر [حاسبة الزكاة](/zakat).`;
  }
  return `Today's zakat nisab thresholds at current precious-metal prices:\n\n- **Gold nisab (${GOLD_NISAB_GRAMS} g):** ${formatMoney(nisab.goldUsd)} USD${goldXof}\n- **Silver nisab (${SILVER_NISAB_GRAMS} g):** ${formatMoney(nisab.silverUsd)} USD${silverXof}\n\nIf your zakatable wealth reaches the nisab for a full lunar year, zakat is 2.5% of it. Calculate precisely with the [Zakat Calculator](/zakat).`;
}

// ── Hadith verification reply (#80) ────────────────────────────────────────────
// Deterministic: grade/source come from the curated table (convex/
// hadithVerifications.ts), never from the LLM. No match => honest "Unknown".

export function formatVerifyReply(
  language: string | undefined,
  match: HadithEntry | null,
): string {
  const lang = (language || "en").toLowerCase();
  if (!match) {
    if (lang.startsWith("fr")) {
      return "Je n’ai pas pu vérifier ce texte dans notre collection contrôlée. Il peut être authentique sans figurer dans l’ensemble vérifié actuel — merci de le contrôler auprès d’un savant qualifié ou sur sunnah.com avant de le citer comme parole du Prophète ﷺ.";
    }
    if (lang.startsWith("ar")) {
      return "لم أتمكن من التحقق من هذا النص في مجموعتنا الموثقة. قد يكون صحيحًا لكنه خارج المجموعة الموثقة حاليًا — يرجى التحقق من عالم مؤهل أو على موقع sunnah.com قبل نسبته إلى النبي ﷺ.";
    }
    return "I couldn’t verify this text in our checked collection. It may still be authentic while sitting outside the currently verified set — please check it with a qualified scholar or on sunnah.com before quoting it as a saying of the Prophet ﷺ.";
  }
  if (lang.startsWith("fr")) {
    return `**Vérifié — ${match.grade}**\n\n« ${match.textFr} »\n\n- **Source :** ${match.source}\n- **Degré :** ${match.grade}${match.narrator ? `\n- **Rapporté par :** ${match.narrator}` : ""}\n\nArabe : ${match.textAr}\n\nVérifiez toujours les avis importants auprès d’un savant qualifié.`;
  }
  if (lang.startsWith("ar")) {
    return `**موثّق — ${match.grade}**\n\n« ${match.textAr} »\n\n- **المصدر:** ${match.source}\n- **الدرجة:** ${match.grade}${match.narrator ? `\n- **الراوي:** ${match.narrator}` : ""}\n\nتحقق دائمًا من الأحكام المهمة لدى عالم مؤهل.`;
  }
  return `**Verified — ${match.grade}**\n\n“${match.textEn}”\n\n- **Source:** ${match.source}\n- **Grade:** ${match.grade}${match.narrator ? `\n- **Narrated by:** ${match.narrator}` : ""}\n\nArabic: ${match.textAr}\n\nAlways verify important rulings with a qualified scholar.`;
}

// ── Main dispatcher ────────────────────────────────────────────────────────────

export function dispatchTool(
  intent: IntentType,
  language?: string,
  madhab?: string,
  confidence?: number,
): ToolResponse {
  switch (intent) {
    case "greeting":
      return handleGreeting(language);
    case "prayer_times":
      return handlePrayerTimes(language);
    case "islamic_calendar":
      return handleIslamicCalendar(language);
    case "zakat_calculation":
      return handleZakatCalculation(language);
    case "inheritance_calculation":
      return handleInheritanceCalculation(language);
    case "fiqh_ruling":
      return buildFiqhPrompt(language, madhab, confidence);
    case "quran_retrieval":
      return buildQuranPrompt(language, confidence);
    case "verify_hadith":
      // Normally intercepted deterministically in llm.ts (#80); generic
      // grounded prompt is the fallback if the lookup path ever fails.
      return buildGeneralIslamicPrompt(language, madhab, confidence);
    case "dua_lookup":
      return buildGeneralIslamicPrompt(language, madhab, confidence);
    case "general_islamic":
    default:
      return buildGeneralIslamicPrompt(language, madhab, confidence);
  }
}
