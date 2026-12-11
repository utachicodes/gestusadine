import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Send, BookOpen, ShieldCheck, Coins, MoonStar, Mic, type LucideIcon } from 'lucide-react';
import { useLanguage } from '@/contexts/LanguageContext';
import { useTr, type Loc } from '@/lib/i18n';
import { useAuth } from '@/auth/AuthContext';

const ease = [0.22, 1, 0.36, 1] as const;

const TOOLS: { icon: LucideIcon; label: Loc; prompt: Loc }[] = [
  {
    icon: BookOpen,
    label: { en: 'Explain verse', fr: 'Expliquer un verset' },
    prompt: {
      en: 'Explain verse 2:255 (Ayat al-Kursi) in simple words',
      fr: 'Explique simplement le verset 2:255 (Ayat al-Kursi)',
    },
  },
  {
    icon: ShieldCheck,
    label: { en: 'Verify hadith', fr: 'Vérifier un hadith' },
    prompt: {
      en: "How can I verify the authenticity of the hadith 'Actions are but by intentions'?",
      fr: 'Comment vérifier l’authenticité du hadith « Les actes ne valent que par leurs intentions » ?',
    },
  },
  {
    icon: MoonStar,
    label: { en: 'Maghrib sunnahs', fr: 'Sunnahs du Maghrib' },
    prompt: {
      en: 'How many sunnah prayers are prayed after Maghrib?',
      fr: 'Combien de prières sunnah après le Maghrib ?',
    },
  },
  {
    icon: Coins,
    label: { en: 'Zakat nisab', fr: 'Seuil de la zakat' },
    prompt: {
      en: 'What is the zakat nisab today and how is it calculated?',
      fr: 'Quel est le seuil (nisab) de la zakat aujourd’hui et comment est-il calculé ?',
    },
  },
];

const HeroSection = () => {
  const navigate = useNavigate();
  const tr = useTr();
  const [prompt, setPrompt] = useState('');
  const [listening, setListening] = useState(false);
  const { language } = useLanguage();

  // Voice input (#91): Web Speech where available (FR/EN; Wolof ASR is not
  // offered by browsers — French input with Wolof code-switching is accepted
  // by the Council prompt). Transcript lands in the prompt box for editing.
  const startVoice = () => {
    const SR = (window as unknown as { SpeechRecognition?: any; webkitSpeechRecognition?: any }).SpeechRecognition
      ?? (window as unknown as { webkitSpeechRecognition?: any }).webkitSpeechRecognition;
    if (!SR || listening) return;
    const rec = new SR();
    rec.lang = language === 'fr' ? 'fr-FR' : language === 'wo' ? 'wo-SN' : language === 'ar' ? 'ar-SA' : 'en-US';
    rec.interimResults = false;
    rec.onresult = (e: any) => {
      const transcript = e.results?.[0]?.[0]?.transcript;
      if (typeof transcript === 'string' && transcript.trim()) setPrompt(transcript.trim());
    };
    rec.onend = () => setListening(false);
    rec.onerror = () => setListening(false);
    setListening(true);
    try { rec.start(); } catch { setListening(false); }
  };

  const { isAuthenticated } = useAuth();
  const ask = (question: string) => {
    const q = question.trim();
    // Signed out: capped guest chat (#79) instead of the login wall.
    // Signed in: the full Council at /chat.
    const base = isAuthenticated ? '/chat' : '/guest-chat';
    navigate(q ? `${base}?q=${encodeURIComponent(q)}` : base);
  };

  return (
    <section className="relative overflow-hidden bg-[#FAF7F0] pt-40 pb-28 lg:pt-48">
      {/* Premium subtle grid lines */}
      <div className="absolute inset-0 bg-[linear-gradient(to_right,#e2ded5_1px,transparent_1px),linear-gradient(to_bottom,#e2ded5_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_0%,#000_70%,transparent_100%)] opacity-[0.4] pointer-events-none" />
      
      {/* Elegant radial lighting effect */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_50%_0%,rgba(16,185,129,0.06),transparent_50%)] pointer-events-none" />

      <div className="container mx-auto px-6 relative z-10">
        <div className="mx-auto max-w-3xl text-center">
          {/* Eyebrow */}
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="flex items-center justify-center gap-4 mb-8"
          >
            <span className="h-px w-8 bg-stone-300/80" />
            <span className="text-[11px] font-semibold uppercase tracking-[0.25em] text-stone-500">
              {tr({ en: 'The Council of Knowledge', fr: 'Le Conseil du Savoir', wo: 'Njúuti Xam-xam' })}
            </span>
            <span className="h-px w-8 bg-stone-300/80" />
          </motion.div>

          {/* Arabic mark - Calligraphic text only */}
          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, ease }}
            className="font-arabic text-4xl text-emerald-800/60 mb-8 select-none"
          >
            اقْرَأْ
          </motion.p>

          {/* Headline */}
          <motion.h1
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease, delay: 0.08 }}
            className="text-5xl sm:text-6xl lg:text-[4.75rem] font-medium tracking-tight text-stone-900 leading-[1.05]"
          >
            {tr({ en: 'Every question of faith,', fr: 'Chaque question de foi,', wo: 'Laaj bu ne am ngàmm,' })}
            <br />
            <span className="italic text-emerald-800 font-serif">
              {tr({ en: 'answered with wisdom.', fr: 'éclairée par la sagesse.', wo: 'bu tontu ak xam-xam.' })}
            </span>
          </motion.h1>

          {/* Subhead */}
          <motion.p
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease, delay: 0.18 }}
            className="mx-auto mt-8 max-w-xl text-base sm:text-lg leading-relaxed text-stone-500"
          >
            {tr({
              en: 'A council of specialized agents, grounded in authentic sources, guiding your deen in French and English.',
              fr: 'Un conseil d’agents spécialisés, ancré dans des sources authentiques, pour guider votre dîn, en français comme en anglais.',
              wo: 'Njuuti sàkku yu xam-xam, bu séddale ci awnu yu dëgg, bu jubanti sa diiné ci Wolof, Faransé ak Angale.',
            })}
          </motion.p>

          {/* Chat-first: ask before signing up (account only needed to continue) */}
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 1, ease, delay: 0.28 }}
            className="mt-10 mx-auto max-w-xl"
          >
            <form
              onSubmit={(e) => { e.preventDefault(); ask(prompt); }}
              className="flex items-center gap-2 rounded-full border border-stone-300/80 bg-white/80 backdrop-blur-sm p-1.5 pl-5 shadow-md shadow-emerald-900/5 focus-within:border-emerald-800/40 focus-within:bg-white transition-colors"
            >
              <input
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                type="text"
                maxLength={500}
                aria-label={tr({ en: 'Ask the Council a question', fr: 'Posez une question au Conseil' })}
                placeholder={tr({
                  en: 'Ask the Council… e.g. Why do we pray?',
                  fr: 'Posez une question au Conseil… ex. Pourquoi prier ?',
                  wo: 'Laaj Njúuti bi… misaal: Ludax lañu jàpp?',
                })}
                className="min-w-0 flex-1 bg-transparent text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none"
              />
              <button
                type="button"
                onClick={startVoice}
                aria-label={tr({ en: 'Ask by voice', fr: 'Demander par la voix' })}
                aria-pressed={listening}
                className={`inline-flex shrink-0 items-center justify-center rounded-full border border-stone-300/80 bg-white/60 p-2.5 text-stone-600 hover:text-emerald-800 hover:border-emerald-800/30 transition-colors ${listening ? 'animate-pulse text-emerald-800 border-emerald-800/40' : ''}`}
              >
                <Mic className="h-4 w-4" />
              </button>
              <button
                type="submit"
                className="inline-flex shrink-0 items-center gap-2 rounded-full bg-emerald-900 px-5 py-2.5 text-sm font-semibold text-[#FAF7F0] shadow-md shadow-emerald-900/10 hover:bg-emerald-800 transition-colors"
              >
                <Send className="h-4 w-4" />
                {tr({ en: 'Ask', fr: 'Demander' })}
              </button>
            </form>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              {TOOLS.map((tool) => (
                <button
                  key={tool.label.en}
                  type="button"
                  onClick={() => ask(tr(tool.prompt))}
                  className="inline-flex items-center gap-1.5 rounded-full border border-stone-300/80 bg-white/50 backdrop-blur-sm px-4 py-2 text-xs font-medium text-stone-700 hover:text-emerald-800 hover:border-emerald-800/30 hover:bg-white/90 transition-all"
                >
                  <tool.icon className="h-3.5 w-3.5" />
                  {tr(tool.label)}
                </button>
              ))}
            </div>

            <p className="mt-5 text-[11px] leading-relaxed text-stone-400">
              {tr({
                en: 'Answers are educational guidance grounded in Qur’an and hadith — verify formal rulings with a qualified scholar. Guest questions are capped per day; a free account raises your limits.',
                fr: 'Les réponses sont une aide éducative ancrée dans le Coran et le hadith — vérifiez les avis formels auprès d’un savant qualifié. Les questions invité sont limitées par jour ; un compte gratuit augmente vos limites.',
                wo: 'Tontu yi jàngalé lañu, séddale ci Alxuraan ak Hadis — par sàrtiya yu mag yi ak xam-xamu diine bu am. Laaj yu dalal am na lim bu bés; conta bu mucc taxaaw lim bi.',
              })}
            </p>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
