# Codebase audit — gestusadine (read-only, very thorough)

Stack: React 18.3 + Vite 7 + TS, react-router-dom 6, Tailwind/shadcn-Radix, Convex single
backend (auth/db/functions/files/http), Fanar LLM non-streaming (`convex/llm.ts:10-11,234-239`),
Vercel SPA (`vercel.json:2` rewrite `/(.*) -> /index.html`). Auth via Convex Auth credentials.

## Architecture
- `src/App.tsx:90-136`: Public `/ /about /contact /faq /privacy /terms /data-compliance /login /signup`
  (AppShell=Navbar+Footer; `/` is PublicRoute -> logged-in bounce to /dashboard).
  Protected `/dashboard /profile /settings /language /help /chat /quran /quran/:number
  /prayer-times /calendar /zakat /qibla /events /library /journal /period-tracker /duas /azkar /classes`.
  Admin `/admin*`. Redirects `/media->/library`, `*->NotFound`.
- Dead code: `src/pages/core/Pricing.tsx` exists but no `/pricing` route; 11 landing components
  in `src/components/landing/` but only `HeroSection` imported (`Index.tsx:2,8`);
  `chat/ModeSelector.tsx` + `TemplateLibrary.tsx` never imported by ChatInterface.
- Convex (44 files): `llm.generate` auth-required, jailbreak strikes->deletion, intent routing,
  RAG topK=8 keyword scoring, Fanar temp .3, output filter, `[CITE:N]` grounding check,
  plain-text Sources append. `intentClassifier.ts`: 9 intents, Tier0 keywords, Tier1 Fanar LLM,
  Tier2 bag-of-words prototypes (NOT embeddings). `rag.ts:58-63` admits not vector search.
  DEAD: `buildCouncilSystemPrompt` imported `llm.ts:5` but handler uses `toolResponse.systemPrompt`
  (`llm.ts:231`) — long Council core never reaches model (only tests).
  `outputFilter.ts`: 6 layers (identity/harmful/anti-aqeedah/radicalization/off-topic/fabrication).
  `subscription.ts:5-6`: HOURLY 5 / DAILY 20 hard-coded — SERVER IGNORES TIER (free/student/pro same).
  `notifications.ts` 742 lines web-push+Expo, quiet hours 22-07, crons daily.
  Schema ~38 tables. Schema-only: communityCircles/circleMembers/circlePosts, podcasts (no fns/UI).
- i18n: UI EN/FR ONLY (`Language='en'|'fr'`, LanguageContext.tsx:6) despite README AR claim.
  No RTL/dir handling. Arabic only backend (chat accepts ar, tool replies AR, prototypes AR).
  Two systems: keyed dicts `src/i18n/translations/{en,fr}.ts` + inline `Loc` via `useTr()`.
  Madhab key `GëstuSaDine-madhab` read in ChatInterface:128 but NEVER written — dead wiring.
- PWA: manifest shortcuts Prayer/Quran/Duas/Journal (all protected); `sw.js` cache `gsd-v4`,
  precache offline only; InstallPrompt dismiss `gsd-install-dismissed`.
- Android: widget-only Glance widgets, NO activity/WebView; `applicationId=com.gestusadine`;
  stale path `dailyContent:getToday` (convex exports `daily.getDaily`); hard-coded Convex host.
- Tests: Vitest 10 files ~283 cases (README "202" stale); no Convex/e2e/component tests.
  CI node 22 vs engines 26.x mismatch.

## vs qaf.ai
Already stronger: Quran reader (14 translations), prayer tracker+push, Duas/Azkar DB,
Hijri/Qibla/Zakat (XOF default), Library/Classes/Events, Journal, Period Tracker+qadaa,
gamification XP/ranks Talib->Faqih, quizzes, admin, Android widgets, PWA, jailbreak/output-filter depth.
Missing/weak vs qaf: anonymous working chat on `/` (here `/` hero CTAs -> /login, /chat bounce),
Explain-verse tool (intent maps to generic prompt, no picker), Verify-hadith tool (none; client
verifyCitations says "check sunnah.com" for every hadith), inline prayer/zakat answers in chat
(canned link replies tools.ts), incognito/no-history, Cmd-K search, share links, streaming,
free first answer, 14 locales/hreflang, thousands-books corpus (here keyword RAG over uploads).

## Landing audit
`Index.tsx` renders only HeroSection. Hero: "Every question of faith, answered with wisdom",
subhead FR/EN. Primary CTA "Begin"->/login; "Ask the council"->/chat->login bounce. No input,
no chips, no sample answer, no social proof, footer newsletter = toast only.
SEO (index.html): brand-only title, generic description (no AI/Quran/hadith/prayer keywords),
relative og:image `/app-icon.png`, no og:url/locale, twitter:@gestusadine, NO canonical/JSON-LD/hreflang.
Sitemap broken: robots.txt:41 -> gestusadine.com/sitemap.xml, no sitemap.xml exists; robots
disallows `/dashboard/` `/admin/` trailing-slash vs SPA routes without slash.

## Rename blast radius gestusadine -> xamsadine (target: XamSaDine / xamsadine)
Counts excl node_modules/dist: `gestusadine` 54 lines, `GëstuSaDine` 96, `GestuSaDine` 9, abbrev ~53.
- NEVER blind-change: Convex hosts `elegant-schnauzer-786.convex.cloud/.site` (no brand substring);
  env var NAMES (VITE_CONVEX_URL etc); PostHog key fallback; package-lock hashes (regen/edit name only);
  `utachicodes@users.noreply.github.com` (username not repo).
- JUDGEMENT: Android applicationId `com.gestusadine` (=new Play app if changed; user chose full
  rename incl Android ids — flag consequence); localStorage keys (migration shim preferred:
  read new, fallback old); SW cache `gsd-v4` (bump deliberately); Android DataStore `"gestusadine"`;
  PostHog `app:'gestusadine'` property; emails `@gestusadine.com` (only if MX exists);
  twitter handle (verify existence); Arabic brand `جستو صادين` tools.ts — needs native rendering.
- SAFE sed: all display `GëstuSaDine->XamSaDine`, `gestusadine->xamsadine`, `GestuSaDine->XamSaDine`
  in index.html/manifest/sw/offline, convex prompts/tools/outputFilter/intent identity strings,
  i18n dicts, page prose, Navbar/Footer/Sidebar/Chat, onboarding/install, docs headings,
  Android strings/manifest label, prompts.test.ts expectation, GrainShader svg id pair.
  Historical CHANGELOG/reports/loop.md: prefer rename entry over rewriting history.

## Domain (verified by coordinator 2026-12-11)
www.xamsadine.ai = live Vercel deployment of THIS repo (identical index.html head). Apex 308->www.
xamsadine.com = HugeDomains for-sale. Canonical base = https://www.xamsadine.ai.

## Pre-existing dirty files (coordinator git status)
M convex/subscription.ts, src/pages/islamic/Azkar.tsx, Duas.tsx, src/pages/user/Dashboard.tsx
(user WIP — preserve, do not checkout).
