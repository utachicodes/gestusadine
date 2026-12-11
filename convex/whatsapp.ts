import { httpAction } from "./_generated/server";
import { internal } from "./_generated/api";
import { rateLimiter } from "./rateLimiter";

// WhatsApp (Twilio) webhook (#92): retrieval-only answers from the same
// grounded corpus as web chat — no LLM generation here, so cost and
// hallucination surface stay minimal; excerpts are clearly labeled sources
// with a verify-with-a-scholar disclaimer. Full conversational Council over
// WhatsApp would reuse llm.generate with a phone-number identity mapping.
//
// Owner setup (see PR #106+): create a Twilio WhatsApp number, set convex
// env TWILIO_AUTH_TOKEN (+ optionally POSTHOG keys), and point the number's
// "message received" webhook at https://<deployment>.convex.site/whatsapp
// (POST, form-encoded). Unset env => endpoint responds 503 (disabled).
// Per-number daily cap reuses the guestCouncil limiter bucket keyed by a
// hashed number (no raw numbers stored by the limiter key beyond the hash).

async function sha256Hex(s: string): Promise<string> {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function verifyTwilioSignature(
  authToken: string,
  url: string,
  params: Record<string, string>,
  signature: string | null,
): Promise<boolean> {
  if (!signature) return false;
  const data = url + Object.keys(params).sort().map((k) => k + params[k]).join("");
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(authToken),
    { name: "HMAC", hash: "SHA-1" },
    false,
    ["sign"],
  );
  const sig = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(data));
  const mine = btoa(String.fromCharCode(...new Uint8Array(sig)));
  return mine === signature;
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}

function twiml(message: string, status = 200): Response {
  return new Response(`<?xml version="1.0" encoding="UTF-8"?><Response><Message>${escapeXml(message)}</Message></Response>`, {
    status,
    headers: { "Content-Type": "text/xml; charset=utf-8" },
  });
}

function isFrench(text: string): boolean {
  return /\b(bonjour|merci|prière|priere|comment|quel|quelle|les|des|est|je|tu|vous|islâm|islam|hadith|coran)\b/i.test(text)
    || /[éèêàçù]/.test(text);
}

export const whatsappHttpAction = httpAction(async (ctx, req) => {
  const authToken = process.env.TWILIO_AUTH_TOKEN;
  if (!authToken) {
    return twiml("XamSaDine on WhatsApp is not configured yet.", 503);
  }

  const form = await req.formData();
  const params: Record<string, string> = {};
  for (const [k, v] of form.entries()) {
    if (typeof v === "string") params[k] = v;
  }

  const valid = await verifyTwilioSignature(
    authToken,
    req.url,
    params,
    req.headers.get("x-twilio-signature"),
  );
  if (!valid) return twiml("Invalid request.", 403);

  const bodyText = (params.Body ?? "").trim();
  const from = params.From ?? "";
  const fr = isFrench(bodyText);

  if (!bodyText) {
    return twiml(
      fr
        ? "Posez votre question islamique en un message — je réponds à partir de sources vérifiées."
        : "Send your Islamic question in one message — I answer from checked sources.",
    );
  }

  // Per-number daily cap (hashed key; limiter bucket is 3/day like guests —
  // generous for genuine short questions, hostile to bulk scraping).
  try {
    const key = `wa:${(await sha256Hex(from)).slice(0, 32)}`;
    await rateLimiter.limit(ctx, "guestCouncil", { key, throws: true });
  } catch {
    return twiml(
      fr
        ? "Limite quotidienne atteinte pour ce numéro. Réessayez demain, in cha Allah — ou utilisez l'application gratuite."
        : "Daily limit reached for this number. Please retry tomorrow, in sha Allah — or use the free app.",
    );
  }

  const results: any[] = await ctx.runAction(internal.rag.searchInternal, {
    query: bodyText,
    topK: 3,
  });

  if (!results || results.length === 0) {
    return twiml(
      fr
        ? "Je n'ai pas trouvé ce sujet dans nos sources vérifiées. Pour une question précise, mieux vaut consulter un savant qualifié ou votre imam. Vous pouvez aussi essayer l'application XamSaDine."
        : "I couldn't find this topic in our checked sources. For a specific ruling, please consult a qualified scholar or your imam. You can also try the XamSaDine app.",
    );
  }

  const parts = results.map((r, i) => {
    const label = r.source ?? r.category ?? "Source";
    const excerpt = String(r.content ?? "").replace(/\s+/g, " ").trim().slice(0, 450);
    return `[${i + 1}] ${label}: ${excerpt}`;
  });
  const header = fr
    ? "D'après nos sources vérifiées (vérifiez les avis importants auprès d'un savant qualifié) :"
    : "From our checked sources (verify important rulings with a qualified scholar):";
  const text = `${header}\n\n${parts.join("\n\n")}`.slice(0, 1500);
  return twiml(text);
});
