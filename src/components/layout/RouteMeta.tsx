import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { useLanguage } from '@/contexts/LanguageContext';

// Per-route title/meta/canonical for the SPA (#77). Public pages are indexable
// with localized copy; everything else (auth, app, admin, NotFound) is noindex.
// Server-side/prerendered meta is the Later prerender issue — this covers
// client-side navigation and JS-rendering crawlers honestly.
const BASE = 'https://www.xamsadine.ai';
const DEFAULT_DESC =
  "XamSaDine: ask the Council — trusted Islamic answers grounded in Qur'an and hadith, plus Quran reader, prayer times, zakat calculator and duas.";

type Meta = { en: { title: string; desc: string }; fr: { title: string; desc: string }; ar?: { title: string; desc: string }; wo?: { title: string; desc: string } };

const META: Record<string, Meta> = {
  '/': {
    en: { title: 'XamSaDine — Islamic AI, Quran, Prayer Times & Duas', desc: DEFAULT_DESC },
    fr: { title: 'XamSaDine — IA islamique, Coran, horaires de prière & invocations', desc: "XamSaDine : interrogez le Conseil — réponses islamiques fiables ancrées dans le Coran et le hadith, lecteur du Coran, horaires de prière, calculateur de zakat et invocations." },
    ar: { title: 'XamSaDine — ذكاء اصطناعي إسلامي، القرآن، أوقات الصلاة والأدعية', desc: 'XamSaDine: اسأل المجلس — إجابات إسلامية موثوقة مؤسسة على القرآن والسنة، مع قارئ القرآن وأوقات الصلاة وحاسبة الزكاة والأدعية.' },
    wo: { title: 'XamSaDine — AI bu diine, Alxuraan, Wakhti Jàpp ak Ñaan', desc: 'XamSaDine: laaj Njúuti bi — tontu yi yu degg te séddale ci Alxuraan ak Sunnah, jàng Alxuraan, wakhti jàpp, koté tariba ak ñaan.' },
  },
  '/pricing': {
    en: { title: 'Pricing — XamSaDine', desc: 'XamSaDine plans: free Seeker, Student (500 Council questions/month) and custom Pro for mosques and schools.' },
    fr: { title: 'Tarifs — XamSaDine', desc: 'Formules XamSaDine : Chercheur gratuit, Étudiant (500 questions au Conseil/mois) et Pro sur mesure pour mosquées et écoles.' },
    ar: { title: 'الأسعار — XamSaDine', desc: 'خطط XamSaDine: الباحث مجانًا، الطالب (500 سؤال للمجلس شهريًا) واحترافي مخصص للمساجد والمدارس.' },
  },
  '/about': {
    en: { title: 'About — XamSaDine', desc: 'XamSaDine (know your deen, in Wolof) combines an AI Council grounded in authentic sources with Quran, prayer, classes and community tools.' },
    fr: { title: 'À propos — XamSaDine', desc: 'XamSaDine (« connais ta religion » en wolof) associe un Conseil IA ancré dans des sources authentiques au Coran, à la prière, aux cours et à la communauté.' },
  },
  '/faq': {
    en: { title: 'FAQ — XamSaDine', desc: 'How the Council answers, sources and methodology, quotas, languages and privacy — frequently asked questions.' },
    fr: { title: 'FAQ — XamSaDine', desc: 'Comment le Conseil répond, sources et méthodologie, quotas, langues et confidentialité — questions fréquentes.' },
  },
  '/books': {
    en: { title: 'Digital Library — XamSaDine', desc: 'Browse and download authentic Islamic books across Qur’an, hadith, fiqh and aqeedah.' },
    fr: { title: 'Bibliothèque numérique — XamSaDine', desc: 'Parcourez et téléchargez des livres islamiques authentiques sur le Coran, le hadith, le fiqh et l’aqida.' },
    ar: { title: 'المكتبة الرقمية — XamSaDine', desc: 'تصفح وحمّل كتبًا إسلامية موثوقة في القرآن والحديث والفقه والعقيدة.' },
  },
  '/contact': {
    en: { title: 'Contact — XamSaDine', desc: 'Contact the XamSaDine team.' },
    fr: { title: 'Contact — XamSaDine', desc: 'Contacter l’équipe XamSaDine.' },
  },
  '/privacy': {
    en: { title: 'Privacy — XamSaDine', desc: 'How XamSaDine collects, uses and protects your personal data.' },
    fr: { title: 'Confidentialité — XamSaDine', desc: 'Comment XamSaDine collecte, utilise et protège vos données personnelles.' },
  },
  '/terms': {
    en: { title: 'Terms — XamSaDine', desc: 'Terms of use for the XamSaDine platform.' },
    fr: { title: 'Conditions — XamSaDine', desc: 'Conditions d’utilisation de la plateforme XamSaDine.' },
  },
  '/data-compliance': {
    en: { title: 'Data compliance — XamSaDine', desc: 'Data compliance information for XamSaDine users.' },
    fr: { title: 'Conformité des données — XamSaDine', desc: 'Informations de conformité des données pour les utilisateurs XamSaDine.' },
  },
};

function setMeta(selector: string, attr: string, key: string, content: string) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

export function RouteMeta() {
  const { pathname } = useLocation();
  const { language } = useLanguage();

  useEffect(() => {
    // Strip an optional locale prefix (/ar/pricing -> /pricing) for the meta
    // lookup; the canonical below keeps the full localized URL.
    const cleanPath = pathname.replace(/^\/(en|fr|ar|wo)(?=\/|$)/, '') || '/';
    const isBookDetail = cleanPath.startsWith('/books/');
    const meta = META[cleanPath] ?? (isBookDetail ? META['/books'] : undefined);
    const loc = meta?.[language] ?? meta?.en;
    // Book detail pages own their <title> (book-specific, set by BookPage).
    if (!isBookDetail) document.title = loc?.title ?? 'XamSaDine';
    setMeta('meta[name="description"]', 'name', 'description', loc?.desc ?? DEFAULT_DESC);
    setMeta(
      'meta[name="robots"]',
      'name',
      'robots',
      meta ? 'index, follow, max-snippet:-1, max-image-preview:large' : 'noindex, nofollow',
    );
    let canonical = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.setAttribute('rel', 'canonical');
      document.head.appendChild(canonical);
    }
    canonical.href = BASE + (pathname === '/' ? '/' : pathname);
  }, [pathname, language]);

  return null;
}
