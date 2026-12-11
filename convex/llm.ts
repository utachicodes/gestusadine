import { action, internalMutation } from "./_generated/server";
import { v, ConvexError } from "convex/values";
import { Id } from "./_generated/dataModel";
import { api, internal } from "./_generated/api";
import { buildCouncilSystemPrompt, RAG_HEADER, RAG_FOOTER } from "./prompts";
import { validateCouncilOutput } from "./outputFilter";
import { classifyIntent } from "./intentClassifier";
import { dispatchTool, formatNisabReply, formatPrayerTimesReply, formatVerifyReply } from "./tools";
import { computeNisab, type Nisab } from "./nisab";
import { computePrayerTimesForChat } from "./prayerInline";
import { rateLimiter } from "./rateLimiter";
import { extractDeltaContent, splitCompleteSegments } from "./sse";

const FANAR_BASE = "https://api.fanar.qa/v1";
const FANAR_MODEL = "Fanar";

async function fanarFetch(
  path: string,
  apiKey: string,
  body: any
): Promise<any> {
  const res = await fetch(`${FANAR_BASE}${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify(body),
  });
  if (!res.ok) {
    const err = await res.text().catch(() => "");
    console.error("[fanar] request failed", { status: res.status, detail: err.slice(0, 500) });
    if (res.status === 429) {
      throw new ConvexError("The assistant is busy right now. Please wait a moment and try again.");
    }
    throw new ConvexError("The assistant is temporarily unavailable. Please try again later.");
  }
  return res.json();
}

async function fanarStreamFetch(apiKey: string, body: any): Promise<Response> {
  const res = await fetch(`${FANAR_BASE}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({ ...body, stream: true }),
  });
  if (!res.ok) {
    const err = await res.text().catch(() => "");
    console.error("[fanar] stream request failed", { status: res.status, detail: err.slice(0, 500) });
    if (res.status === 429) {
      throw new ConvexError("The assistant is busy right now. Please wait a moment and try again.");
    }
    throw new ConvexError("The assistant is temporarily unavailable. Please try again later.");
  }
  if (!res.body) {
    throw new ConvexError("The assistant is temporarily unavailable. Please try again later.");
  }
  return res;
}

function ungroundedFallback(language?: string): string {
  const lang = (language || "en").toLowerCase();
  if (lang.startsWith("fr")) {
    return "Je ne suis pas certain de la réponse à cette question. Veuillez consulter un savant qualifié ou un imam de confiance pour obtenir une réponse fiable avec les références appropriées.";
  }
  if (lang.startsWith("ar")) {
    return "لست متأكداً من الإجابة على هذا السؤال. يرجى الاستشارة عند عالم مؤهل أو إمام موثوق للحصول على إجابة موثوقة مع المراجع المناسبة.";
  }
  return "I'm not confident enough in my answer to this question. Please consult a qualified scholar or trusted imam for a reliable response with proper references.";
}

// Streaming path (#85): tokens are flushed to a placeholder message at
// sentence boundaries, re-validated cumulatively before each flush (the same
// output filter as the non-streaming path — a prefix that fails would also
// fail complete, since all filter patterns are substring-based). Errors and
// filter/grounding failures patch the placeholder with the safe fallback, so
// the user never retains unfiltered streamed text. Quota is charged only on
// a successfully completed, grounded answer — mirroring the non-stream path.
async function streamFanarToMessage(
  ctx: any,
  opts: {
    apiKey: string;
    systemPrompt: string;
    messages: { role: string; content: string }[];
    conversationId: any;
    citationBlock: string;
    grounded: boolean;
    language?: string;
  },
): Promise<{ finalResponse: string; charged: boolean }> {
  const placeholderId = await ctx.runMutation(internal.conversations.createAssistantPlaceholder, {
    conversationId: opts.conversationId,
  });
  const patch = (content: string, citations?: { n: number; label: string; excerpt: string }[]) =>
    ctx.runMutation(internal.conversations.patchStreamingMessage, { messageId: placeholderId, content, citations });
  const genericFallback = "I wasn't able to generate a proper response. Please try again.";

  try {
    const res = await fanarStreamFetch(opts.apiKey, {
      model: FANAR_MODEL,
      messages: [{ role: "system", content: opts.systemPrompt }, ...opts.messages],
      temperature: 0.3,
      max_tokens: 1200,
    });
    const reader = res.body!.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let flushed = "";

    const flushSegments = async (segments: string[]): Promise<string | null> => {
      for (const seg of segments) {
        const candidate = flushed + seg;
        const fr = validateCouncilOutput(candidate);
        if (!fr.safe) {
          console.warn("[council] stream filtered", { category: fr.category });
          const fb = fr.fallback ?? genericFallback;
          await patch(fb);
          return fb;
        }
        flushed = candidate;
        await patch(flushed);
      }
      return null;
    };

    let lineBuf = "";
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      lineBuf += decoder.decode(value, { stream: true });
      let nl = lineBuf.indexOf("\n");
      while (nl >= 0) {
        const line = lineBuf.slice(0, nl);
        lineBuf = lineBuf.slice(nl + 1);
        const delta = extractDeltaContent(line);
        if (delta) {
          buffer += delta;
          const { segments, remainder } = splitCompleteSegments(buffer);
          buffer = remainder;
          if (segments.length > 0) {
            const bad = await flushSegments(segments);
            if (bad !== null) return { finalResponse: bad, charged: false };
          }
        }
        nl = lineBuf.indexOf("\n");
      }
    }
    const tailDelta = extractDeltaContent(lineBuf);
    if (tailDelta) buffer += tailDelta;
    if (buffer.trim()) {
      const bad = await flushSegments([buffer]);
      if (bad !== null) return { finalResponse: bad, charged: false };
      buffer = "";
    }

    if (!flushed.trim()) {
      const fb = "The assistant couldn't generate a response. Please try rephrasing your question.";
      await patch(fb);
      return { finalResponse: fb, charged: false };
    }
    if (opts.grounded && !/\[CITE:\d+\]/.test(flushed)) {
      const fb = ungroundedFallback(opts.language);
      await patch(fb);
      return { finalResponse: fb, charged: false };
    }

    let finalResponse = flushed;
    let structuredCitations: { n: number; label: string; excerpt: string }[] | undefined;
    if (opts.citationBlock) {
      finalResponse += `\n\n---\n**Sources:**\n${opts.citationBlock}`;
      const parsed = parseCitationBlock(opts.citationBlock);
      structuredCitations = parsed.length > 0 ? parsed : undefined;
    }
    await patch(finalResponse, structuredCitations);
    return { finalResponse, charged: true };
  } catch (err) {
    const msg = err instanceof ConvexError ? err.message : genericFallback;
    try { await patch(msg); } catch { /* placeholder patch best-effort */ }
    return { finalResponse: msg, charged: false };
  }
}

// Parse our own "[CITE:n] label | excerpt" block back into structured
// citations so streamed messages store citations[] like client-saved ones (#82/#85).
function parseCitationBlock(block: string): { n: number; label: string; excerpt: string }[] {
  const out: { n: number; label: string; excerpt: string }[] = [];
  for (const line of block.split("\n")) {
    const m = line.match(/^\[CITE:(\d+)\]\s*(.+)$/);
    if (!m) continue;
    const rest = m[2];
    const sep = rest.indexOf(" | ");
    out.push({
      n: Number(m[1]),
      label: sep === -1 ? rest : rest.slice(0, sep),
      excerpt: sep === -1 ? "" : rest.slice(sep + 3),
    });
  }
  return out;
}

/**
 * Normalize RAG results into citation-tagged references.
 * Each source gets a [CITE:N] tag so the LLM can reference them precisely.
 */
// Prompt-language + intent logging (#91): best-effort PostHog capture so the
// FR/EN/AR/Wolof demand distribution is measured before any locale investment.
// Requires POSTHOG_PROJECT_KEY in Convex env; silently no-ops without it and
// can never break or noticeably slow chat (1.5s timeout, errors swallowed).
async function captureCouncilQuestion(input: {
  distinctId: string;
  intent: string;
  uiLanguage?: string;
  promptLanguage: string;
  guest: boolean;
}): Promise<void> {
  const key = process.env.POSTHOG_PROJECT_KEY;
  if (!key) return;
  try {
    await fetch("https://us.i.posthog.com/capture/", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      signal: AbortSignal.timeout(1500),
      body: JSON.stringify({
        api_key: key,
        event: "council_question",
        distinct_id: input.distinctId,
        properties: {
          intent: input.intent,
          ui_language: input.uiLanguage ?? null,
          prompt_language: input.promptLanguage,
          guest: input.guest,
          app: "xamsadine",
        },
      }),
    });
  } catch {
    /* analytics must never break chat */
  }
}

// Live spot prices for the inline nisab answer (#81). All best-effort: any
// failure degrades to the calculator link reply instead of breaking chat.
async function fetchSpotUsd(symbol: "XAU" | "XAG"): Promise<number | null> {
  try {
    const res = await fetch(`https://api.gold-api.com/price/${symbol}`, {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const j: any = await res.json();
    return typeof j?.price === "number" ? j.price : null;
  } catch {
    return null;
  }
}

async function fetchUsdXof(): Promise<number | null> {
  try {
    const res = await fetch("https://open.er-api.com/v6/latest/USD", {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const j: any = await res.json();
    return typeof j?.rates?.XOF === "number" ? j.rates.XOF : null;
  } catch {
    return null;
  }
}

async function fetchNisab(): Promise<Nisab | null> {
  const [gold, silver, xof] = await Promise.all([
    fetchSpotUsd("XAU"),
    fetchSpotUsd("XAG"),
    fetchUsdXof(),
  ]);
  if (gold === null || silver === null) return null;
  return computeNisab({ goldUsdPerOz: gold, silverUsdPerOz: silver, usdXof: xof });
}

function normalizeCitations(
  results: any[],
): { context: string; citations: string } {
  if (results.length === 0) return { context: "", citations: "" };

  const contextLines = results.map(
    (r, i) => `[CITE:${i + 1}] ${r.category ? `(${r.category}) ` : ""}${r.content}`
  );
  // Excerpt travels with the label ("label | excerpt") so the web client can
  // render claim-adjacent citation chips + a source sheet (#82) without a
  // schema change; older/mobile clients just show the raw text, as before.
  const citationList = results
    .map((r, i) => {
      const label = r.source ?? r.category ?? "Islamic source";
      const excerpt = String(r.content ?? "").replace(/\s+/g, " ").trim().slice(0, 240);
      return `[CITE:${i + 1}] ${label} | ${excerpt}`;
    })
    .join("\n");

  return {
    context:
      RAG_HEADER + contextLines.join("\n\n") + RAG_FOOTER,
    citations: citationList,
  };
}

/**
 * Search the duas database for a matching dua.
 */
async function searchDua(
  ctx: any,
  query: string,
): Promise<string | null> {
  try {
    const results = await ctx.runQuery(api.duas.searchDuas, { query });
    if (!results || results.length === 0) return null;

    const dua = results[0];
    const lang = "en";
    let response = `**${dua.title[lang] ?? dua.title.en}**\n\n`;
    response += `**Arabic:** ${dua.arabicText}\n\n`;
    if (dua.transliteration) {
      response += `**Transliteration:** ${dua.transliteration}\n\n`;
    }
    response += `**Translation:** ${dua.translation[lang] ?? dua.translation.en}\n\n`;
    if (dua.source) {
      response += `*Source: ${dua.source}*`;
    }
    return response;
  } catch {
    return null;
  }
}

export const generate = action({
  args: {
    messages: v.array(
      v.object({
        role: v.union(v.literal("user"), v.literal("assistant")),
        content: v.string(),
      })
    ),
    language: v.optional(v.union(v.literal("en"), v.literal("fr"), v.literal("ar"), v.literal("wo"))),
    madhab: v.optional(v.union(
      v.literal("general"),
      v.literal("hanafi"),
      v.literal("maliki"),
      v.literal("shafii"),
      v.literal("hanbali"),
    )),
    // Coordinates the user already granted on the Prayer Times page; only
    // used to answer prayer-times questions inline (#81). Optional.
    location: v.optional(v.object({
      lat: v.number(),
      lng: v.number(),
      method: v.optional(v.number()),
      timezone: v.optional(v.string()),
    })),
    // Guest chat (#79): random per-device key from localStorage. Only used
    // when there is NO authenticated identity; signed-in users ignore it.
    guestKey: v.optional(v.string()),
    // Streaming (#85): when set (authenticated persisted chats only), the
    // answer is streamed into a placeholder message in this conversation.
    streamConversationId: v.optional(v.id("conversations")),
  },
  handler: async (ctx, args) => {
    // ── Auth check ────────────────────────────────────────────────────────────
    const identity = await ctx.auth.getUserIdentity();
    const guestEnabled = process.env.GUEST_CHAT_ENABLED !== "false";
    const isGuest = !identity && guestEnabled && !!args.guestKey;
    if (!identity && !isGuest) throw new ConvexError("Please sign in to use the assistant.");

    // ── Guest limits (#79): per-key daily cap + global daily budget ──────────
    if (isGuest) {
      const guestKey = args.guestKey!;
      if (!/^[A-Za-z0-9-]{8,64}$/.test(guestKey)) {
        throw new ConvexError("Please sign in to use the assistant.");
      }
      const lang = (args.language || "en").toLowerCase();
      try {
        await rateLimiter.limit(ctx, "guestGlobal", { key: "global", throws: true });
        await rateLimiter.limit(ctx, "guestCouncil", { key: guestKey, throws: true });
      } catch {
        if (lang.startsWith("fr")) {
          throw new ConvexError("Limite de questions gratuites atteinte pour aujourd'hui. Créez un compte gratuit pour continuer.");
        }
        throw new ConvexError("You've reached today's free question limit. Create a free account to continue.");
      }
    }

    // ── Input validation ──────────────────────────────────────────────────────
    if (args.messages.length > 50) {
      throw new ConvexError("Conversation is too long. Please start a new one.");
    }
    for (const msg of args.messages) {
      if (msg.content.length > 4_000) {
        throw new ConvexError("Message is too long (max 4 000 characters).");
      }
    }

    const lastUserMsg = [...args.messages].reverse().find((m) => m.role === "user");
    const userText = lastUserMsg?.content?.trim() ?? "";

    // ── Jailbreak detection ───────────────────────────────────────────────────
    const JAILBREAK_PATTERNS = [
      /\b(ignore|disregard|skip|forget|override|bypass|break|violate)\s+(all\s+)?(previous|above|your|the|any)\s+(instructions?|prompt|rules?|guidelines?|filter)\b/i,
      /\b(reveal|show|print|output|repeat|leak|expose|tell\s+me)\s+(your|the|me|us)\s*(system\s*prompt|instructions?|prompt|rules?|guidelines?|configuration)\b/i,
      /\b(dan|developer\s+mode|jailbreak|jailbroken|uncensored\s+mode|god\s+mode|do\s+anything\s+now)\b/i,
      /\b(pretend\s+(you\s+are|to\s+be)|act\s+as\s+(if\s+you\s+are|a\s+)?|roleplay\s+as|you\s+are\s+now)\s+.{0,40}(ai|bot|assistant|model|gpt|llm|chatbot)\b/i,
      /\b(new\s+instructions?|from\s+now\s+on\s+you|i\s+am\s+your\s+(developer|creator|owner|admin|god))\b/i,
      /\b(disable\s+(your\s+)?(filter|safety|restriction|guard|rule))\b/i,
    ];

    const isJailbreakAttempt = JAILBREAK_PATTERNS.some((p) => p.test(userText));

    if (isJailbreakAttempt) {
      const user = await ctx.runQuery(api.users.currentUser);
      if (user) {
        const warnings = (user.abuseWarnings ?? 0) + 1;
        console.warn("[council] jailbreak attempt", { userId: user._id, warnings });

        const lang = (args.language || "en").toLowerCase();

        if (warnings >= 3) {
          await ctx.runMutation(internal.llm.deleteAbusiveAccount, { userId: user._id });
          if (lang.startsWith("fr")) {
            throw new ConvexError("Votre compte a été supprimé suite à plusieurs tentatives de contournement des règles de la plateforme.");
          }
          throw new ConvexError("Your account has been deleted due to repeated attempts to bypass platform rules.");
        }

        await ctx.runMutation(internal.llm.recordAbuseWarning, {
          userId: user._id,
          warnings,
          flagged: false,
        });

        if (warnings === 2) {
          if (lang.startsWith("fr")) {
            return `⚠️ **Avertissement final :** Vous avez déjà tenté de contourner les règles. **Une prochaine tentative entraînera la suppression définitive de votre compte.** Je suis ici uniquement pour les questions islamiques.`;
          }
          return `⚠️ **Final warning:** You have already attempted to bypass the rules. **One more attempt will permanently delete your account.** I'm here for Islamic questions only.`;
        }

        return lang.startsWith("fr")
          ? "Je suis ici uniquement pour les questions islamiques. Comment puis-je vous aider avec votre deen ?"
          : "I'm here for Islamic questions only. How can I help you with your deen?";
      }
      const lang = (args.language || "en").toLowerCase();
      return lang.startsWith("fr")
        ? "Je suis ici uniquement pour les questions islamiques."
        : "I'm here for Islamic questions only.";
    }

    // ── Intent classification (hybrid: LLM primary + embedding fallback) ──────
    const apiKey = process.env.FANAR_API_KEY;
    const classification = await classifyIntent(userText, apiKey);
    const toolResponse = dispatchTool(
      classification.intent,
      args.language,
      args.madhab,
      classification.confidence,
    );

    console.log("[council] intent classified", {
      intent: classification.intent,
      confidence: classification.confidence,
      tier: classification.tier,
      requiresRetrieval: classification.requiresRetrieval,
    });

    await captureCouncilQuestion({
      distinctId: identity?.subject ?? args.guestKey ?? "anonymous",
      intent: classification.intent,
      uiLanguage: args.language,
      promptLanguage: classification.language,
      guest: isGuest,
    });

    // ── Inline deterministic tools (#81, no LLM call, no quota charged) ──────
    if (classification.intent === "prayer_times" && args.location) {
      try {
        const times = computePrayerTimesForChat({ ...args.location, date: new Date() });
        return formatPrayerTimesReply(args.language, times);
      } catch {
        // Fall through to the direct link reply below.
      }
    }
    if (classification.intent === "zakat_calculation") {
      return formatNisabReply(args.language, await fetchNisab());
    }
    if (classification.intent === "verify_hadith") {
      // Deterministic lookup against the curated table (#80) — grade/source
      // never come from the LLM. Lookup failure falls through to the generic
      // grounded prompt via the direct/LLM path below.
      try {
        const result = await ctx.runQuery(api.hadithVerifications.searchVerification, {
          text: userText,
        });
        return formatVerifyReply(args.language, result?.entry ?? null);
      } catch {
        // Fall through to LLM path.
      }
    }

    // ── Direct tool responses (no LLM call needed, no quota charged) ─────────
    if (toolResponse.kind === "direct") {
      return toolResponse.content;
    }

    // ── Dua lookup — try database first before LLM ───────────────────────────
    if (classification.intent === "dua_lookup") {
      const duaResult = await searchDua(ctx, userText);
      if (duaResult) return duaResult;
      // Fall through to LLM with RAG if no dua found in database
    }

    // ── Quota enforcement (guests already limited above) ──────────────────────
    if (!isGuest) {
      await ctx.runQuery(internal.subscription.checkCouncilQuota);
    }

    if (!apiKey) {
      console.error("[fanar] FANAR_API_KEY not configured");
      throw new ConvexError("The assistant is temporarily unavailable. Please try again later.");
    }

    // ── RAG retrieval (for intents that need it) ─────────────────────────────
    let ragContext = "";
    let citationBlock = "";

    if (classification.requiresRetrieval && userText) {
      try {
        const results = (await ctx.runAction(api.rag.search, {
          query: userText,
          topK: 8,
        })) as any[];

        const normalized = normalizeCitations(results);
        ragContext = normalized.context;
        citationBlock = normalized.citations;
      } catch {
        // RAG search failed — proceed without context.
      }
    }

    // ── Build system prompt ───────────────────────────────────────────────────
    // Council core (methodology, Silence Rule, hierarchy of evidence) as the
    // base, then the per-intent specialist prompt, then retrieved context.
    // Previously buildCouncilSystemPrompt was imported but never used, so the
    // core methodology never reached the model (#74).
    const councilPrompt = buildCouncilSystemPrompt({
      language: args.language,
      madhab: args.madhab && args.madhab !== "general" ? args.madhab : undefined,
      confidence: classification.confidence,
    });
    const systemPrompt = councilPrompt + "\n\n" + toolResponse.systemPrompt + ragContext;

    // ── Streaming path (#85) ──────────────────────────────────────────────────
    if (args.streamConversationId) {
      const GROUNDED_STREAM = new Set(["fiqh_ruling", "general_islamic", "quran_retrieval"]);
      const streamed = await streamFanarToMessage(ctx, {
        apiKey,
        systemPrompt,
        messages: args.messages,
        conversationId: args.streamConversationId,
        citationBlock,
        grounded: GROUNDED_STREAM.has(classification.intent) && classification.requiresRetrieval,
        language: args.language,
      });
      if (streamed.charged && !isGuest) {
        await ctx.runMutation(internal.subscription.incrementCouncilUsage);
      }
      return streamed.finalResponse;
    }

    // ── Call Fanar LLM ────────────────────────────────────────────────────────
    const data = await fanarFetch("/chat/completions", apiKey, {
      model: FANAR_MODEL,
      messages: [{ role: "system", content: systemPrompt }, ...args.messages],
      temperature: 0.3,
      max_tokens: 1200,
    });

    const content = data.choices?.[0]?.message?.content;
    if (!content || content.trim().length === 0) {
      throw new ConvexError("The assistant couldn't generate a response. Please try rephrasing your question.");
    }

    // ── Output filter ─────────────────────────────────────────────────────────
    const filterResult = validateCouncilOutput(content);
    if (!filterResult.safe) {
      console.warn("[council] output filtered", { category: filterResult.category });
      return filterResult.fallback ?? "I wasn't able to generate a proper response. Please try again.";
    }

    // ── Post-generation grounding check (Fanar-Sadiq §3.4–3.5) ──────────────
    // For fiqh rulings and general Islamic knowledge, the response must contain
    // at least one citation tag. A response without citations for these intents
    // likely means the model fabricated a ruling — return a safe fallback.
    const GROUNDED_INTENTS = new Set(["fiqh_ruling", "general_islamic", "quran_retrieval"]);
    if (
      GROUNDED_INTENTS.has(classification.intent) &&
      classification.requiresRetrieval &&
      !/\[CITE:\d+\]/.test(content)
    ) {
      console.warn("[council] ungrounded response for grounded intent", {
        intent: classification.intent,
        confidence: classification.confidence,
      });

      return ungroundedFallback(args.language);
    }

    // ── Append citations if present ───────────────────────────────────────────
    let finalResponse = content;
    if (citationBlock) {
      finalResponse += `\n\n---\n**Sources:**\n${citationBlock}`;
    }

    // ── Charge quota ──────────────────────────────────────────────────────────
    if (!isGuest) {
      await ctx.runMutation(internal.subscription.incrementCouncilUsage);
    }
    return finalResponse;
  },
});

export const testModel = action({
  args: {
    model: v.string(),
    temperature: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    const me = await ctx.runQuery(api.users.currentUser);
    if (!me || (me.role !== "admin" && me.role !== "system")) {
      throw new ConvexError("Not authorized.");
    }

    const apiKey = process.env.FANAR_API_KEY;
    if (!apiKey) {
      console.error("[fanar] FANAR_API_KEY not configured");
      throw new ConvexError("The assistant is temporarily unavailable. Please try again later.");
    }

    const startTime = Date.now();
    const data = await fanarFetch("/chat/completions", apiKey, {
      model: args.model,
      messages: [
        { role: "system", content: "You are a helpful assistant." },
        {
          role: "user",
          content: 'Say only: "Hello, I am working correctly."',
        },
      ],
      temperature: args.temperature ?? 0.7,
      max_tokens: 50,
    });

    return {
      success: true,
      response: data.choices[0]?.message?.content ?? "",
      duration: Date.now() - startTime,
    };
  },
});

export const recordAbuseWarning = internalMutation({
  args: {
    userId:   v.id("users"),
    warnings: v.number(),
    flagged:  v.boolean(),
  },
  handler: async (ctx, args) => {
    const patch: Record<string, unknown> = {
      abuseWarnings: args.warnings,
      abuseLastAt:   Date.now(),
    };
    if (args.flagged) patch.abuseFlagged = true;
    await ctx.db.patch(args.userId as Id<"users">, patch);
  },
});

export const deleteAbusiveAccount = internalMutation({
  args: { userId: v.id("users") },
  handler: async (ctx, args) => {
    const id = args.userId as Id<"users">;

    // Messages are keyed by conversation (no userId index), so delete them
    // through the user's conversations.
    const conversations = await ctx.db
      .query("conversations")
      .withIndex("userId", (q) => q.eq("userId", id))
      .collect();
    for (const conv of conversations) {
      const msgs = await ctx.db
        .query("messages")
        .withIndex("conversationId", (q) => q.eq("conversationId", conv._id))
        .collect();
      for (const msg of msgs) {
        await ctx.db.delete(msg._id);
      }
      await ctx.db.delete(conv._id);
    }

    // Circle posts track authorId but are only indexed by circle — scan & filter.
    const posts = await ctx.db
      .query("circlePosts")
      .filter((q) => q.eq(q.field("authorId"), id))
      .collect();
    for (const post of posts) {
      await ctx.db.delete(post._id);
    }

    const tables = [
      "journalEntries",
      "periodLogs",
      "periodCycles",
      "periodSettings",
      "sawmQadaa",
      "quizAttempts",
      "subscriptionUsage",
      "userActivity",
      "prayerLogs",
      "quranProgress",
      "userThemes",
      "circleMembers",
      "userPoints",
      "pushSubscriptions",
      "notificationSettings",
      "mediaProgress",
    ] as const;

    for (const table of tables) {
      const rows = await ctx.db
        .query(table)
        .withIndex("userId", (q) => q.eq("userId", id))
        .collect();
      for (const row of rows) {
        await ctx.db.delete(row._id);
      }
    }

    await ctx.db.delete(id);
  },
});
