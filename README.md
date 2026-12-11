<div align="center">
  <img src="public/logofinal.png" alt="XamSaDine" width="120" />
  <h1>XamSaDine</h1>
  <p><em>A full-stack Islamic knowledge platform</em></p>

  <a href="https://github.com/utachicodes/xamsadine/actions/workflows/ci.yml"><img src="https://github.com/utachicodes/xamsadine/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/license-MIT-blue.svg" alt="License" /></a>
  <img src="https://img.shields.io/badge/stack-React%20%2B%20Convex-34D399" alt="Stack" />
  <img src="https://img.shields.io/badge/AI-Fanar-3B82F6" alt="AI" />
  <img src="https://img.shields.io/badge/i18n-FR%20%2F%20EN%20%2F%20AR-F59E0B" alt="i18n" />
</div>

---

XamSaDine combines an AI Islamic-knowledge assistant ("the Council") with education, community, and daily spiritual tools. Built with **React + Convex** — auth, database, serverless functions, file storage, and retrieval all run on one platform. The AI is powered by the **[Fanar](https://fanar.qa) API** and follows a strict scholarly methodology (see [METHODOLOGY.md](./METHODOLOGY.md)).

> **Status:** The Council AI is **live**. Every question is classified and routed through the multi-agent architecture, with RAG grounding, citation verification, confidence-based abstention, and output filtering. Answers remain educational guidance and should be verified with a qualified scholar for formal rulings.

## Highlights

- **Server-authoritative AI** — methodology enforced server-side, not in prompts the user can override
- **Hybrid intent classifier** — Two-tier classifier (Abbas et al., 2026): LLM primary + embedding fallback, with keyword fast-path for greetings. 100% accuracy on 70-query benchmark across 9 intent types.
- **Zero backend server** — every query, mutation, action, and webhook is a Convex function
- **Chat memory** — persistent conversations per user, stored in Convex DB
- **Rate limiting** — server-side quotas (5/hour, 20/day) with jailbreak detection
- **283 tests** — Vitest suite covering intent classification, output filtering, citations, Hijri calendar, prompts, and utilities
- **Clean CI** — lint, test, and build pass on every PR

## Features

| Feature | Description |
|---------|-------------|
| **The Council** | Islamic Q&A with multi-agent intent routing, hierarchy of evidence (Quran → Hadith → scholarly consensus), four-madhhab respect, citation verification, and a strict "I don't know" rule |
| **Quran** | Full surah reader with multiple translations, bookmarks, reading progress, and streaks |
| **Prayer Times** | Accurate daily times by location with five-prayer tracker, streaks, and push notifications |
| **Chat Memory** | Persistent conversations — create, switch, and delete past chats |
| **Library** | Downloadable Islamic books across Qur'an, hadith, fiqh, and aqeedah |
| **Classes** | Structured courses with lessons and video content |
| **Podcasts** | Audio content with categories and play tracking |
| **Events** | Community events with registration |
| **Community** | Circles, membership, and posts |
| **Gamification** | XP, ranks (Talib → Murid → Bahith → Alim → Faqih), daily streaks, quizzes |
| **Journal** | Personal journal with mood tracking, gratitude, and reflection templates |
| **Period Tracker** | Cycle tracking with qadaa fasting scheduler *(available to female users)* |
| **Tools** | Hijri calendar, Zakat calculator |

## Intent Classifier Architecture

The Council uses a **hybrid query classifier** based on Fanar-Sadiq (Abbas et al., 2026) to route Islamic queries to specialized handlers.

### How it works

```
User query
  │
  ├─ Tier 0: Keyword fast-path (0ms)
  │   └─ Greetings → instant reply, no quota
  │
  ├─ Tier 1: LLM primary classifier (Fanar API, temp=0)
  │   ├─ confidence ≥ 0.5 → use result
  │   └─ confidence < 0.5 → fall through to Tier 2
  │
  └─ Tier 2: Embedding fallback (bag-of-words cosine similarity)
      └─ 56 prototypes across 9 intents × 2 languages
```

### Intent types

| Intent | Handler | Retrieval | Quota |
|--------|---------|-----------|-------|
| `greeting` | Direct response | No | No |
| `prayer_times` | Direct response | No | No |
| `islamic_calendar` | Direct response | No | No |
| `zakat_calculation` | Direct response (link to calculator) | No | No |
| `inheritance_calculation` | Direct response (guidance) | No | No |
| `fiqh_ruling` | RAG-grounded LLM with citation tags | Yes | Yes |
| `quran_retrieval` | RAG-grounded LLM with citation tags | Yes | Yes |
| `dua_lookup` | Database search → LLM fallback | Yes | Yes |
| `general_islamic` | RAG-grounded LLM with citation tags | Yes | Yes |

### Safety features

- **Confidence-based abstention** — low classifier confidence triggers aggressive Silence Rule ("I don't know")
- **Post-generation grounding check** — fiqh/quran/general responses without `[CITE:N]` tags are intercepted and replaced with "consult a scholar"
- **Output filter** — identity leak, harmful content, anti-aqeedah, radicalization, off-topic, and fabrication detection

### Benchmark results

| Test | Accuracy |
|------|----------|
| Overall (70 queries, 9 intents, EN+AR) | **100%** |
| Greetings (keyword fast-path) | **100%** |
| Calculation intents (zakat + inheritance) | **100%** |
| Retrieval intents (fiqh + quran + general) | **100%** |

## Architecture

```mermaid
graph TD
    UI["React 18 + Vite SPA"] -->|"useQuery / useMutation / useAction"| Convex

    subgraph Convex["Convex (single backend)"]
        Auth["Convex Auth"]
        DB["Database + indexes"]
        Fns["Queries / Mutations / Actions"]
        Files["File storage"]
        HTTP["HTTP routes (webhooks)"]
    end

    Fns -->|"chat action"| Fanar["Fanar API (LLM)"]
    Fns -->|"RAG retrieval"| DB
```

**Request flow:** the client sends only the conversation + language/madhab → `convex/llm.ts` builds the system prompt server-side, runs RAG retrieval over uploaded Islamic sources, enforces the per-tier quota, then calls Fanar and returns the answer.

## Tech Stack

| Layer | Technology |
|-------|------------|
| Frontend | React 18, TypeScript, Vite, Tailwind CSS, shadcn/ui, Lucide icons |
| Backend | **Convex** — auth, database, serverless functions, file storage, HTTP routes |
| Auth | Convex Auth (`@convex-dev/auth`), Password provider |
| AI | Fanar API (OpenAI-compatible) + hybrid intent classifier (LLM + embedding fallback) + RAG over uploaded sources |
| i18n | French / English / Arabic |
| Hosting | Vercel (frontend) + Convex (backend) |

## Getting Started

### Prerequisites

- Node.js 26.x (see `engines` in `package.json`)
- A [Convex](https://convex.dev) account (free tier works)
- A [Fanar API](https://fanar.qa) key

### Setup

```bash
# Clone
git clone https://github.com/utachicodes/xamsadine.git
cd xamsadine

# Install
npm install

# Environment
cp .env.example .env.local
# Edit .env.local with your Convex URL

# Run (frontend + backend)
npm run dev:full
```

### Environment Variables

| Variable | Where | Purpose |
|----------|-------|---------|
| `VITE_CONVEX_URL` | `.env.local` / Vercel | Convex deployment URL |
| `AUTH_SECRET` | Convex | JWT signing secret |
| `ADMIN_EMAILS` | Convex | Comma-separated admin emails |
| `FANAR_API_KEY` | Convex | Fanar API key for the AI chat |

### Commands

```bash
npm run dev:full      # Frontend + Convex together
npm run build         # Production build
npm run lint          # ESLint (0 errors, 0 warnings)
npm test              # Vitest (283 tests)
```

## Rate Limits

The Council is rate-limited server-side:

| Limit | Window |
|-------|--------|
| 5 questions | Per hour |
| 20 questions | Per day |

Simple greetings are not counted against the quota.

## Contributing

We welcome contributions! Please read:

- [CONTRIBUTING.md](./CONTRIBUTING.md) — how to get started
- [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md) — community standards
- [METHODOLOGY.md](./METHODOLOGY.md) — how the AI answers

## Documentation

| Document | Description |
|----------|-------------|
| [DEPLOYMENT.md](./DEPLOYMENT.md) | Production deployment guide |
| [METHODOLOGY.md](./METHODOLOGY.md) | AI methodology and values |
| [CONTRIBUTING.md](./CONTRIBUTING.md) | How to contribute |
| [CHANGELOG.md](./CHANGELOG.md) | Notable changes |

## License

MIT — see [LICENSE](./LICENSE).
