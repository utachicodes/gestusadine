import React, { useState, useRef, useEffect, useCallback } from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { Send, Trash2, AlertTriangle, Plus, MessageSquare, X, PanelLeftClose, PanelLeft, Flag, EyeOff, Eye, Share2, Volume2, Scale } from 'lucide-react';
import { recordCouncilAnswer } from '@/lib/valueMoments';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/auth/AuthContext';
import { useToast } from '@/hooks/use-toast';
import { useLanguage } from '@/contexts/LanguageContext';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { getGuestKey } from '@/lib/guest';
import { logger } from '@/lib/logger';
import { useTr } from '@/lib/i18n';
import { getErrorMessage } from '@/types/errors';
import { useSubscription } from '@/data/subscription';
import { verifyCitations, type CitationWarning } from '@/lib/verifyCitations';
import { api } from '../../../convex/_generated/api';
import { useAction, useQuery, useMutation } from 'convex/react';
import type { Id } from '../../../convex/_generated/dataModel';

interface LocalMessage {
  id: string;
  content: string;
  role: 'user' | 'assistant';
  timestamp: Date;
  citationWarnings?: CitationWarning[];
  citations?: ParsedSource[];
}

const IDENTITY_LEAK_PATTERNS = [
  /\b(i'?m\s+(a|an)\s+(gpt|gemma|llama|claude|bard|deepseek|mistral|fanar|ai|chatbot|language model))\b/i,
  /\b(openai|anthropic|meta ai|qatar computing)\s+(made|created|built|developed|trained)\s+(me|this|the model)\b/i,
];

const IDENTITY_FALLBACK = "I'm XamSaDine, an Islamic chatbot. Ask me about Islam!";

// Madhab preference (#76): written by the header selector, read on every send.
// Legacy key (pre-rebrand) is still honoured once as a fallback.
const MADHAB_KEY = 'XamSaDine-madhab';
const LEGACY_MADHAB_KEY = 'GëstuSaDine-madhab';
const VALID_MADHABS = ['general', 'hanafi', 'maliki', 'shafii', 'hanbali'] as const;
type Madhab = (typeof VALID_MADHABS)[number];
const MADHAB_OPTIONS: { value: Madhab; en: string; fr: string; ar: string }[] = [
  { value: 'general', en: 'General', fr: 'Général', ar: 'عام' },
  { value: 'hanafi', en: 'Hanafi', fr: 'Hanafite', ar: 'حنفي' },
  { value: 'maliki', en: 'Maliki', fr: 'Malikite', ar: 'مالكي' },
  { value: 'shafii', en: "Shafi'i", fr: "Chafiite", ar: 'شافعي' },
  { value: 'hanbali', en: 'Hanbali', fr: 'Hanbalite', ar: 'حنبلي' },
];

// Location for inline prayer answers (#81): only coordinates the user already
// granted on the Prayer Times page (persisted there), never a fresh prompt.
function readStoredLocation():
  | { lat: number; lng: number; method?: number; timezone?: string }
  | undefined {
  try {
    const raw = localStorage.getItem('prayerTimes_coords');
    if (!raw) return undefined;
    const c = JSON.parse(raw) as { lat?: unknown; lng?: unknown };
    if (typeof c.lat !== 'number' || typeof c.lng !== 'number') return undefined;
    const method = Number.parseInt(localStorage.getItem('prayerTimes_method') ?? '', 10);
    return {
      lat: c.lat,
      lng: c.lng,
      method: Number.isFinite(method) ? method : undefined,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
    };
  } catch {
    return undefined;
  }
}

function readStoredMadhab(): Madhab {
  if (typeof window === 'undefined') return 'general';
  const raw = localStorage.getItem(MADHAB_KEY) ?? localStorage.getItem(LEGACY_MADHAB_KEY) ?? '';
  return (VALID_MADHABS as readonly string[]).includes(raw) ? (raw as Madhab) : 'general';
}

function leaksIdentity(response: string): boolean {
  return IDENTITY_LEAK_PATTERNS.some(p => p.test(response));
}

function truncate(text: string, max: number): string {
  return text.length > max ? text.slice(0, max) + '...' : text;
}

// ── Citation chips (#82) ────────────────────────────────────────────────────
// Server appends "**Sources:**\n[CITE:n] label | excerpt" and the model cites
// inline as [CITE:n]. Parse the block out of the rendered body, turn inline
// tokens that resolve into chips, and open a source sheet on click. Tokens
// without a matching source are left as plain text (never fake a citation).
interface ParsedSource { n: number; label: string; excerpt: string }

// eslint-disable-next-line react-refresh/only-export-components -- exported for unit tests (#82)
export function parseSources(content: string): { body: string; sources: Map<number, ParsedSource> } {
  const marker = '\n---\n**Sources:**\n';
  const idx = content.indexOf(marker);
  const sources = new Map<number, ParsedSource>();
  if (idx === -1) return { body: content, sources };
  const body = content.slice(0, idx);
  for (const line of content.slice(idx + marker.length).split('\n')) {
    const m = line.match(/^\[CITE:(\d+)\]\s*(.+)$/);
    if (!m) continue;
    const rest = m[2];
    const sep = rest.indexOf(' | ');
    const n = Number(m[1]);
    sources.set(n, {
      n,
      label: sep === -1 ? rest : rest.slice(0, sep),
      excerpt: sep === -1 ? '' : rest.slice(sep + 3),
    });
  }
  return { body, sources };
}

// ── Divergence split + source confidence (#86) ──────────────────────────────
// Split an answer at its "Scholars differ" heading so the client can render
// the disagreement as a distinct card instead of flattened prose.
// eslint-disable-next-line react-refresh/only-export-components
export function splitDivergence(body: string): { before: string; divergence: string | null } {
  const m = body.match(/^#{2,3}\s*(Scholars differ|Les savants divergent|اختلاف العلماء).*$/m);
  if (!m || m.index === undefined) return { before: body, divergence: null };
  return {
    before: body.slice(0, m.index).trimEnd(),
    divergence: body.slice(m.index),
  };
}

// Categorical confidence from REAL signals only (#86): how many citations
// actually resolved, penalized by unverified-citation warnings. Never a fake %.
// eslint-disable-next-line react-refresh/only-export-components
export function sourceConfidence(
  sources: Map<number, ParsedSource> | number,
  warningCount: number,
): 'high' | 'medium' | 'low' {
  const count = typeof sources === 'number' ? sources : sources.size;
  if (count >= 2 && warningCount === 0) return 'high';
  if (count >= 1) return 'medium';
  return 'low';
}

const CitedMarkdown = ({
  content,
  sources,
  onOpen,
}: {
  content: string;
  sources: Map<number, ParsedSource>;
  onOpen: (s: ParsedSource) => void;
}) => {
  const transform = (node: React.ReactNode): React.ReactNode => {
    if (typeof node === 'string') {
      return node.split(/\[CITE:(\d+)\]/g).map((part, i) => {
        if (i % 2 === 0) return part;
        const src = sources.get(Number(part));
        if (!src) return `[CITE:${part}]`;
        return (
          <button
            key={i}
            type="button"
            title={src.label}
            onClick={() => onOpen(src)}
            className="mx-0.5 inline-flex -translate-y-1 items-center rounded-full bg-primary/15 px-1.5 py-px text-[10px] font-semibold text-primary transition-colors hover:bg-primary/30"
          >
            {src.n}
          </button>
        );
      });
    }
    if (Array.isArray(node)) {
      return node.map((child, i) => <React.Fragment key={i}>{transform(child)}</React.Fragment>);
    }
    if (React.isValidElement(node)) {
      return React.cloneElement(node as React.ReactElement<{ children?: React.ReactNode }>, {}, transform((node.props as { children?: React.ReactNode }).children));
    }
    return node;
  };

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm]}
      components={{
        p: ({ children }) => <p>{transform(children)}</p>,
        li: ({ children }) => <li>{transform(children)}</li>,
      }}
    >
      {content}
    </ReactMarkdown>
  );
};

export const ChatInterface = ({ guest = false }: { guest?: boolean }) => {
  const [searchParams] = useSearchParams();
  // Deep-link target from the Cmd-K palette (?c=<conversationId>).
  const [activeConversationId, setActiveConversationId] = useState<Id<'conversations'> | null>(
    () => (searchParams.get('c') as Id<'conversations'> | null) ?? null,
  );
  const [incognito, setIncognito] = useState(false);
  const [citedSource, setCitedSource] = useState<ParsedSource | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [messages, setMessages] = useState<LocalMessage[]>([]);
  // Prefill from the landing hero (?q=...) so a visitor's first question survives the login wall.
  const [input, setInput] = useState(() => searchParams.get('q') ?? '');
  const [isLoading, setIsLoading] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(() => !guest);
  const [guestAnswers, setGuestAnswers] = useState(0);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const { user } = useAuth();
  const { toast } = useToast();
  const { language } = useLanguage();
  const tr = useTr();
  const navigate = useNavigate();
  const { canAskCouncil, hourlyRemaining, dailyRemaining, hourlyLimit, dailyLimit, monthlyRemaining, monthlyLimit } = useSubscription();
  const generate = useAction(api.llm.generate);
  const reportError = useMutation(api.messageReports.reportError);
  const [madhab, setMadhab] = useState<Madhab>(readStoredMadhab);

  const changeMadhab = (value: Madhab) => {
    setMadhab(value);
    try { localStorage.setItem(MADHAB_KEY, value); } catch { /* private mode */ }
  };

  // Incognito (#83): this session's exchanges are never persisted. Enabling
  // it detaches from any saved conversation so nothing further is written.
  const toggleIncognito = () => {
    setIncognito((prev) => {
      if (!prev) setActiveConversationId(null);
      return !prev;
    });
  };

  const conversations = useQuery(api.conversations.listByUser);
  const serverMessages = useQuery(
    api.conversations.getMessages,
    activeConversationId ? { conversationId: activeConversationId } : 'skip'
  );
  const createConversation = useMutation(api.conversations.create);
  const addMessage = useMutation(api.conversations.addMessage);
  const deleteConversation = useMutation(api.conversations.remove);
  const createShareLink = useMutation(api.conversations.createShareLink);
  const revokeShareLink = useMutation(api.conversations.revokeShareLink);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (serverMessages) {
      setMessages(
        serverMessages.map((m) => ({
          id: m._id,
          content: m.content,
          role: m.role,
          timestamp: new Date(m.createdAt),
          citations: m.citations,
        }))
      );
    }
  }, [serverMessages]);

  const handleNewConversation = useCallback(async () => {
    setActiveConversationId(null);
    setMessages([]);
    inputRef.current?.focus();
  }, []);

  const handleSelectConversation = useCallback((id: Id<'conversations'>) => {
    setActiveConversationId(id);
  }, []);

  const handleDeleteConversation = useCallback(async (id: Id<'conversations'>) => {
    await deleteConversation({ conversationId: id });
    if (activeConversationId === id) {
      setActiveConversationId(null);
      setMessages([]);
    }
    toast({
      title: tr({ en: 'Conversation deleted', fr: 'Conversation supprimée', ar: 'تم حذف المحادثة' }),
      description: tr({ en: 'The conversation has been removed.', fr: 'La conversation a été supprimée.', ar: 'تم حذف المحادثة.' }),
    });
  }, [activeConversationId, deleteConversation, toast, tr]);

  // Read-aloud (#91): Web Speech output in the UI language (FR/EN voices;
  // Wolof TTS is not broadly available in browsers).
  const handleSpeak = (message: LocalMessage) => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    if (speakingId === message.id) {
      window.speechSynthesis.cancel();
      setSpeakingId(null);
      return;
    }
    window.speechSynthesis.cancel();
    const plain = parseSources(message.content).body.replace(/[#>*_`~]/g, '').trim();
    if (!plain) return;
    const utterance = new SpeechSynthesisUtterance(plain.slice(0, 2000));
    utterance.lang = language === 'fr' ? 'fr-FR' : language === 'ar' ? 'ar-SA' : 'en-US';
    utterance.rate = 1;
    utterance.onend = () => setSpeakingId(null);
    utterance.onerror = () => setSpeakingId(null);
    setSpeakingId(message.id);
    window.speechSynthesis.speak(utterance);
  };

  const handleReport = async (message: LocalMessage) => {
    try {
      await reportError({
        conversationId: activeConversationId ?? undefined,
        excerpt: message.content,
      });
      toast({
        title: tr({ en: 'Thank you — report sent', fr: 'Merci — signalement envoyé', ar: 'شكرًا — تم إرسال البلاغ' }),
        description: tr({
          en: 'A scholar-facing review queue will check this answer.',
          fr: 'Une file de relecture examinera cette réponse.', ar: 'ستتحقق قائمة مراجعة موجهة للعلماء من هذه الإجابة.',
        }),
      });
    } catch {
      toast({
        title: tr({ en: 'Could not send report', fr: 'Signalement impossible', ar: 'تعذر إرسال البلاغ' }),
        variant: 'destructive',
      });
    }
  };

  // Shareable read-only link (#83): reuses the existing token if the
  // conversation is already shared; anyone with the link can view it.
  const handleShare = async () => {
    if (!activeConversationId) return;
    try {
      const existing = conversations?.find((c) => c._id === activeConversationId)?.sharedToken;
      const token = existing ?? (await createShareLink({ conversationId: activeConversationId }));
      const url = `${window.location.origin}/s/${token}`;
      try {
        await navigator.clipboard.writeText(url);
      } catch { /* clipboard unavailable — show the URL in the toast */ }
      toast({
        title: tr({ en: 'Share link ready', fr: 'Lien de partage prêt', ar: 'رابط المشاركة جاهز' }),
        description: url,
      });
    } catch {
      toast({ title: tr({ en: 'Could not create share link', fr: 'Lien de partage impossible', ar: 'تعذر إنشاء رابط المشاركة' }), variant: 'destructive' });
    }
  };

  const handleRevokeShare = async () => {
    if (!activeConversationId) return;
    try {
      await revokeShareLink({ conversationId: activeConversationId });
      toast({
        title: tr({ en: 'Share link revoked', fr: 'Lien de partage révoqué', ar: 'تم إلغاء رابط المشاركة' }),
        description: tr({
          en: 'Anyone with the old link can no longer view this conversation.',
          fr: 'Les détenteurs de l’ancien lien ne peuvent plus voir cette conversation.', ar: 'لم يعد بإمكان أي شخص لديه الرابط القديم عرض هذه المحادثة.',
        }),
      });
    } catch {
      toast({ title: tr({ en: 'Could not revoke link', fr: 'Révocation impossible', ar: 'تعذر إلغاء الرابط' }), variant: 'destructive' });
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isLoading) return;

    if (!canAskCouncil) {
      toast({
        title: tr({ en: 'Monthly limit reached', fr: 'Limite mensuelle atteinte', ar: 'تم الوصول إلى الحد الشهري' }),
        description: tr({
          en: "You've used all your questions this month. Upgrade for more.",
          fr: 'Vous avez utilisé toutes vos questions ce mois-ci. Passez à une offre supérieure.', ar: 'لقد استخدمت جميع أسئلتك هذا الشهر. رقِّ حسابك للحصول على المزيد.',
        }),
        variant: 'destructive',
      });
      return;
    }

    const userInput = input.trim();
    setInput('');
    setIsLoading(true);

    const userMessage: LocalMessage = {
      id: `local-${Date.now()}`,
      content: userInput,
      role: 'user',
      timestamp: new Date(),
    };
    setMessages((prev) => [...prev, userMessage]);

    try {
      const history = messages.map((m) => ({ role: m.role, content: m.content }));

      // Streaming (#85): authenticated persisted chats stream token-by-token
      // into a server placeholder message (watched via serverMessages).
      // Guests/incognito keep the ephemeral non-streaming path.
      const useStreaming = !guest && !incognito;
      let streamingConversationId: Id<'conversations'> | undefined;
      if (useStreaming) {
        streamingConversationId = activeConversationId ?? undefined;
        if (!streamingConversationId) {
          streamingConversationId = await createConversation({ title: truncate(userInput, 60) });
          setActiveConversationId(streamingConversationId);
        }
        await addMessage({ conversationId: streamingConversationId, role: 'user', content: userInput });
      }

      const response = await generate({
        messages: [...history, { role: 'user', content: userInput }],
        language,
        madhab,
        location: readStoredLocation(),
        guestKey: guest ? getGuestKey() : undefined,
        streamConversationId: streamingConversationId,
      });

      if (useStreaming) {
        recordCouncilAnswer(); // value moment for the install prompt (#88)
      } else {
        const finalContent = leaksIdentity(response) ? IDENTITY_FALLBACK : response;
        const citationWarnings = verifyCitations(finalContent);

        const botMessage: LocalMessage = {
          id: `bot-${Date.now()}`,
          content: finalContent,
          role: 'assistant',
          timestamp: new Date(),
          citationWarnings: citationWarnings.length > 0 ? citationWarnings : undefined,
          citations: [...parseSources(finalContent).sources.values()],
        };

        setMessages((prev) => [...prev, botMessage]);
        recordCouncilAnswer(); // value moment for the install prompt (#88)
        if (guest) setGuestAnswers((n) => n + 1);
      }
    } catch (error) {
      logger.error('Chat error:', { error, message: userInput });
      const displayMsg = getErrorMessage(
        error,
        tr({ en: 'Sorry, something went wrong. Please try again.', fr: 'Désolé, une erreur est survenue. Veuillez réessayer.', ar: 'عذرًا، حدث خطأ ما. يرجى المحاولة مرة أخرى.' })
      );
      setMessages((prev) => [
        ...prev.filter((msg) => msg.id !== userMessage.id),
        {
          id: `err-${Date.now()}`,
          content: displayMsg,
          role: 'assistant',
          timestamp: new Date(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="flex h-full">
      {sidebarOpen && (
        <div className="w-72 border-r border-border/60 bg-muted/20 flex flex-col flex-shrink-0">
          <div className="p-3 border-b border-border/60">
            <Button variant="outline" size="sm" className="w-full" onClick={handleNewConversation}>
              <Plus className="h-4 w-4 mr-2" />
              {tr({ en: 'New conversation', fr: 'Nouvelle conversation', ar: 'محادثة جديدة' })}
            </Button>
          </div>
          <div className="flex-1 overflow-y-auto custom-scrollbar p-2 space-y-1">
            {conversations && conversations.length === 0 && (
              <p className="text-xs text-muted-foreground text-center py-8 px-4">
                {tr({ en: 'No conversations yet. Start one below.', fr: 'Aucune conversation. Commencez-en une.', ar: 'لا توجد محادثات بعد. ابدأ واحدة أدناه.' })}
              </p>
            )}
            {conversations?.map((conv) => (
              <div
                key={conv._id}
                className={`group flex items-center gap-2 px-3 py-2.5 rounded-lg cursor-pointer transition-colors text-sm ${
                  activeConversationId === conv._id
                    ? 'bg-primary/10 text-primary font-medium'
                    : 'text-muted-foreground hover:bg-muted/60'
                }`}
                onClick={() => handleSelectConversation(conv._id)}
              >
                <MessageSquare className="h-4 w-4 flex-shrink-0" />
                <span className="truncate flex-1">{conv.title}</span>
                <button
                  className="opacity-0 group-hover:opacity-100 transition-opacity p-0.5 hover:text-destructive"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDeleteConversation(conv._id);
                  }}
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        <div className="flex items-center justify-between px-4 py-2 border-b border-border/60">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setSidebarOpen(!sidebarOpen)}
              className="h-8 w-8 p-0"
            >
              {sidebarOpen ? <PanelLeftClose className="h-4 w-4" /> : <PanelLeft className="h-4 w-4" />}
            </Button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center">
                <img src="/logofinal.png" alt="Logo" className="w-4 h-4 object-contain" />
              </div>
              <span className="text-sm font-semibold text-foreground">XamSaDine</span>
            </div>
          </div>
          <button
            type="button"
            onClick={toggleIncognito}
            aria-pressed={incognito}
            title={tr({ en: 'Incognito — this chat won’t appear in history', fr: 'Navigation privée — cette discussion ne sera pas enregistrée', ar: 'وضع التصفح الخفي — لن تظهر هذه المحادثة في السجل' })}
            className={`inline-flex h-8 w-8 items-center justify-center rounded-md border transition-colors ${incognito ? 'border-primary/60 bg-primary/10 text-primary' : 'border-border text-muted-foreground hover:text-foreground'}`}
          >
            {incognito ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
          <select
            value={madhab}
            onChange={(e) => changeMadhab(e.target.value as Madhab)}
            aria-label={tr({ en: 'Madhab (school of fiqh)', fr: 'Madhab (école de fiqh)', ar: 'المذهب (مدرسة الفقه)' })}
            className="h-8 rounded-md border border-border bg-background px-2 text-xs text-foreground focus:outline-none focus:border-primary/50"
          >
            {MADHAB_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {tr(o)}
              </option>
            ))}
          </select>
          {activeConversationId && (
            <>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleShare}
                disabled={incognito}
                title={tr({
                  en: 'Copy a read-only link anyone can open (no account needed)',
                  fr: 'Copier un lien en lecture seule, ouvrable sans compte', ar: 'انسخ رابطًا للقراءة فقط يمكن لأي شخص فتحه (دون الحاجة إلى حساب)',
                })}
                className="text-muted-foreground hover:text-foreground text-xs"
              >
                <Share2 className="h-3.5 w-3.5 mr-1.5" />
                {tr({ en: 'Share', fr: 'Partager', ar: 'مشاركة' })}
              </Button>
              {conversations?.find((c) => c._id === activeConversationId)?.sharedToken && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={handleRevokeShare}
                  title={tr({ en: 'Revoke share link', fr: 'Révoquer le lien de partage', ar: 'إلغاء رابط المشاركة' })}
                  className="text-muted-foreground hover:text-destructive text-xs"
                >
                  <X className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => handleDeleteConversation(activeConversationId)}
                className="text-muted-foreground hover:text-destructive text-xs"
              >
                <Trash2 className="h-3.5 w-3.5 mr-1.5" />
                {tr({ en: 'Delete', fr: 'Supprimer', ar: 'حذف' })}
              </Button>
            </>
          )}
        </div>

        {incognito && (
          <div className="border-b border-border/60 bg-primary/5 px-4 py-2 text-center text-xs text-muted-foreground">
            {tr({
              en: 'Incognito mode — this chat won’t appear in your history or be saved.',
              fr: 'Mode navigation privée — cette discussion ne sera ni enregistrée ni conservée dans l’historique.', ar: 'وضع التصفح الخفي — لن تظهر هذه المحادثة في سجلك ولن تُحفظ.',
            })}
          </div>
        )}

        <div className="flex-1 overflow-y-auto custom-scrollbar">
          <div className="max-w-3xl mx-auto w-full px-4">
            {messages.length === 0 ? (
              <div className="flex flex-col items-center justify-center min-h-[60vh]">
                <div className="w-16 h-16 mb-6">
                  <img src="/logofinal.png" alt="Logo" className="w-full h-full object-contain" />
                </div>
                <h1 className="text-2xl font-semibold text-foreground mb-2">
                  {tr({ en: 'What can I help you with?', fr: 'En quoi puis-je vous aider ?', ar: 'كيف يمكنني مساعدتك؟' })}
                </h1>
                <p className="text-sm text-muted-foreground text-center max-w-md">
                  {tr({
                    en: "Ask any question about Islam — creed, jurisprudence, spirituality, or daily life.",
                    fr: "Posez toute question sur l'islam — croyance, jurisprudence, spiritualité ou vie quotidienne.", ar: 'اسأل أي سؤال عن الإسلام — العقيدة أو الفقه أو الروحانيات أو الحياة اليومية.',
                  })}
                </p>
                <div className="flex flex-wrap gap-2 mt-6 max-w-md justify-center">
                  {[
                    { en: 'What is the ruling on music?', fr: 'Quel est l\'avis sur la musique ?', ar: 'ما حكم الموسيقى؟' },
                    { en: 'Quote Ayat al-Kursi', fr: 'Cite Ayat al-Kursi', ar: 'اقتبس آية الكرسي' },
                    { en: 'Du\'a for entering the mosque', fr: 'Du\'a pour entrer à la mosquée', ar: 'دعاء دخول المسجد' },
                  ].map((q) => (
                    <button
                      key={q.en}
                      type="button"
                      onClick={() => { setInput(tr(q)); inputRef.current?.focus(); }}
                      className="px-3 py-1.5 text-xs rounded-full border border-border bg-muted/50 text-muted-foreground hover:bg-muted hover:text-foreground transition-colors"
                    >
                      {tr(q)}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="py-6 space-y-6">
                {messages.map((message) => (
                  <div
                    key={message.id}
                    className={`flex ${message.role === 'user' ? 'justify-end' : 'justify-start'}`}
                  >
                    <div className={`flex gap-3 max-w-[80%] ${message.role === 'user' ? 'flex-row-reverse' : 'flex-row'}`}>
                      {message.role === 'assistant' && (
                        <div className="flex-shrink-0 mt-1">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                            <img src="/logofinal.png" alt="Logo" className="w-4 h-4 object-contain" />
                          </div>
                        </div>
                      )}

                      <div
                        className={`px-4 py-3 text-sm leading-relaxed ${
                          message.role === 'user'
                            ? 'bg-primary text-primary-foreground rounded-2xl rounded-tr-sm'
                            : 'bg-secondary text-secondary-foreground rounded-2xl rounded-tl-sm'
                        }`}
                      >
                        {message.role === 'assistant' ? (
                          <>
                            {(() => {
                              const parsed = parseSources(message.content);
                              // Stored structured citations (#82) win over re-parsing; legacy messages parse from content.
                              const sources = message.citations?.length
                                ? new Map(message.citations.map((c) => [c.n, c]))
                                : parsed.sources;
                              const { before, divergence } = splitDivergence(parsed.body);
                              const confidence = sourceConfidence(sources, message.citationWarnings?.length ?? 0);
                              const confidenceLabel = {
                                high: { en: 'High', fr: 'Élevée', ar: 'عالية' },
                                medium: { en: 'Medium', fr: 'Moyenne', ar: 'متوسطة' },
                                low: { en: 'Low', fr: 'Faible', ar: 'منخفضة' },
                              }[confidence];
                              return (
                                <>
                                  <div className="prose prose-sm max-w-none prose-p:leading-relaxed prose-strong:font-semibold prose-em:italic">
                                    <CitedMarkdown content={before} sources={sources} onOpen={setCitedSource} />
                                  </div>
                                  {divergence && (
                                    <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50/70 dark:border-amber-900/50 dark:bg-amber-900/10 px-3 py-2">
                                      <div className="mb-1 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-amber-800 dark:text-amber-200">
                                        <Scale className="h-3.5 w-3.5" />
                                        {tr({ en: 'Scholars differ', fr: 'Les savants divergent', ar: 'اختلاف العلماء' })}
                                      </div>
                                      <div className="prose prose-sm max-w-none prose-p:leading-relaxed">
                                        <CitedMarkdown content={divergence.replace(/^#{2,3}\s*(Scholars differ|Les savants divergent|اختلاف العلماء).*$/m, '')} sources={sources} onOpen={setCitedSource} />
                                      </div>
                                    </div>
                                  )}
                                  {sources.size > 0 && (
                                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                                      {[...sources.values()].map((s) => (
                                        <button
                                          key={s.n}
                                          type="button"
                                          onClick={() => setCitedSource(s)}
                                          className="inline-flex items-center gap-1 rounded-full border border-primary/25 bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary transition-colors hover:bg-primary/20"
                                        >
                                          {s.n}. {s.label}
                                        </button>
                                      ))}
                                      <span className="ml-1 text-[11px] text-muted-foreground">
                                        {tr({
                                          en: `Source confidence: ${confidenceLabel.en}`,
                                          fr: `Confiance des sources : ${confidenceLabel.fr}`, ar: `ثقة المصادر: ${confidenceLabel.ar}`,
                                        })}
                                      </span>
                                    </div>
                                  )}
                                </>
                              );
                            })()}
                            <button
                              type="button"
                              onClick={() => handleSpeak(message)}
                              aria-label={tr({ en: 'Read aloud', fr: 'Écouter', ar: 'قراءة بصوتٍ عالٍ' })}
                              className={`mt-2 inline-flex items-center gap-1 text-[11px] transition-colors ${speakingId === message.id ? 'text-primary' : 'text-muted-foreground hover:text-foreground'}`}
                            >
                              <Volume2 className="h-3 w-3" />
                              {speakingId === message.id
                                ? tr({ en: 'Stop', fr: 'Arrêter', ar: 'إيقاف' })
                                : tr({ en: 'Listen', fr: 'Écouter', ar: 'استمع' })}
                            </button>
                            {!guest && (
                              <button
                                type="button"
                                onClick={() => handleReport(message)}
                                className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-amber-700 transition-colors"
                              >
                                <Flag className="h-3 w-3" />
                                {tr({ en: 'Report an error', fr: 'Signaler une erreur', ar: 'الإبلاغ عن خطأ' })}
                              </button>
                            )}
                          </>
                        ) : (
                          <div className="whitespace-pre-wrap">{message.content}</div>
                        )}
                      </div>

                      {message.role === 'assistant' && message.citationWarnings && message.citationWarnings.length > 0 && (
                        <div className="mt-2 rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-900/20 dark:border-amber-700 px-3 py-2 text-xs space-y-1.5">
                          <div className="flex items-center gap-1.5 font-semibold text-amber-800 dark:text-amber-200">
                            <AlertTriangle className="w-3.5 h-3.5" />
                            <span>{tr({ en: 'Unverified citation warning', fr: 'Citation non vérifiée', ar: 'تحذير من مرجعٍ غير موثّق' })}</span>
                          </div>
                          {message.citationWarnings.map((w, i) => (
                            <div key={i} className="text-amber-700 dark:text-amber-300">
                              <span className="font-mono font-semibold">{w.text}</span>
                              <span className="mx-1">&mdash;</span>
                              <span>{w.detail}</span>
                            </div>
                          ))}
                        </div>
                      )}

                      {message.role === 'user' && (
                        <div className="flex-shrink-0 mt-1">
                          <div className="w-8 h-8 rounded-full bg-muted-foreground/20 flex items-center justify-center text-xs font-semibold text-muted-foreground">
                            {user?.email?.charAt(0).toUpperCase() || 'U'}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                ))}

                {isLoading && (
                  <div className="flex justify-start">
                    <div className="flex gap-3">
                      <div className="flex-shrink-0 mt-1">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center">
                          <img src="/logofinal.png" alt="Logo" className="w-4 h-4 object-contain" />
                        </div>
                      </div>
                      <div className="bg-secondary rounded-2xl rounded-tl-sm px-4 py-3">
                        <div className="flex gap-1.5">
                          <div className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                          <div className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '200ms' }} />
                          <div className="w-2 h-2 bg-muted-foreground/40 rounded-full animate-bounce" style={{ animationDelay: '400ms' }} />
                        </div>
                      </div>
                    </div>
                  </div>
                )}
                <div ref={messagesEndRef} />
              </div>
            )}
          </div>
        </div>

        <div className="border-t border-border/60 bg-background">
          <div className="max-w-3xl mx-auto w-full px-4 py-4">
            <div className={`mb-3 flex items-center justify-between rounded-xl border px-4 py-2 text-xs font-medium ${
              canAskCouncil ? 'border-border bg-muted/50 text-muted-foreground' : 'border-amber-200 bg-amber-50 text-amber-800'
            }`}>
              <span>
                {guest
                  ? tr({
                      en: 'Free guest questions — a few per day. Create a free account for more.',
                      fr: 'Questions gratuites invité — quelques-unes par jour. Créez un compte gratuit pour continuer.', ar: 'أسئلة مجانية للضيوف — بضع أسئلة يوميًا. أنشئ حسابًا مجانيًا للحصول على المزيد.',
                    })
                  : canAskCouncil
                    ? tr({
                        en: monthlyLimit ? `${hourlyRemaining}/${hourlyLimit} this hour · ${dailyRemaining}/${dailyLimit} today · ${monthlyRemaining}/${monthlyLimit} this month` : `${hourlyRemaining}/${hourlyLimit} this hour · ${dailyRemaining}/${dailyLimit} today`,
                        fr: monthlyLimit ? `${hourlyRemaining}/${hourlyLimit} cette heure · ${dailyRemaining}/${dailyLimit} aujourd'hui · ${monthlyRemaining}/${monthlyLimit} ce mois-ci` : `${hourlyRemaining}/${hourlyLimit} cette heure · ${dailyRemaining}/${dailyLimit} aujourd'hui`,
                        ar: monthlyLimit ? `${hourlyRemaining}/${hourlyLimit} في هذه الساعة · ${dailyRemaining}/${dailyLimit} اليوم · ${monthlyRemaining}/${monthlyLimit} هذا الشهر` : `${hourlyRemaining}/${hourlyLimit} في هذه الساعة · ${dailyRemaining}/${dailyLimit} اليوم`,
                      })
                    : tr({ en: 'Rate limit reached. Please wait a moment.', fr: 'Limite atteinte. Veuillez patienter.', ar: 'تم الوصول إلى حد الاستخدام. يرجى الانتظار قليلًا.' })}
              </span>
            </div>

            {guest && guestAnswers >= 2 && (
              <div className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 dark:border-emerald-900/50 dark:bg-emerald-900/20 px-4 py-3 text-center">
                <p className="text-sm font-medium text-emerald-900 dark:text-emerald-100">
                  {tr({
                    en: 'Enjoying the Council? Create a free account to save and sync your conversations — and ask many more questions.',
                    fr: 'Le Conseil vous plaît ? Créez un compte gratuit pour sauvegarder et synchroniser vos conversations — et poser bien plus de questions.', ar: 'هل أعجبك المجلس؟ أنشئ حسابًا مجانيًا لحفظ محادثاتك ومزامنتها — واطرح أسئلة أكثر بكثير.',
                  })}
                </p>
                <Link
                  to="/signup"
                  className="mt-2 inline-block rounded-full bg-emerald-900 px-5 py-1.5 text-xs font-semibold text-[#FAF7F0] hover:bg-emerald-800"
                >
                  {tr({ en: 'Create free account', fr: 'Créer un compte gratuit', ar: 'إنشاء حساب مجاني' })}
                </Link>
              </div>
            )}

            <p className="mb-3 text-center text-[11px] leading-relaxed text-muted-foreground">
              {tr({
                en: 'The Council can make mistakes — verify important rulings with a qualified scholar before acting on them.',
                fr: 'Le Conseil peut se tromper — vérifiez les avis importants auprès d’un savant qualifié avant de les appliquer.', ar: 'قد يخطئ المجلس — تحقق من الفتاوى المهمة مع عالمٍ مؤهل قبل العمل بها.',
              })}
            </p>

            <form onSubmit={handleSubmit} className="relative">
              <div className={`flex items-end gap-2 rounded-2xl border bg-muted/30 px-4 py-3 transition-colors ${
                isLoading ? 'opacity-60' : 'focus-within:border-primary/50'
              }`}>
                <textarea
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={tr({ en: 'Ask a question...', fr: 'Posez une question...', ar: 'اطرح سؤالاً...' })}
                  rows={1}
                  className="flex-1 bg-transparent border-0 focus:ring-0 resize-none py-1 text-base text-foreground placeholder:text-muted-foreground min-h-[24px] max-h-[200px] outline-none"
                  disabled={isLoading}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSubmit(e);
                    }
                  }}
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim()}
                  className="h-9 w-9 rounded-xl bg-primary hover:bg-primary/90 disabled:opacity-30 transition-all flex items-center justify-center flex-shrink-0 text-primary-foreground"
                >
                  {isLoading ? (
                    <div className="h-4 w-4 border-2 border-current border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </button>
              </div>
            </form>

          </div>
        </div>
      </div>

      <Dialog open={!!citedSource} onOpenChange={(v) => { if (!v) setCitedSource(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{citedSource?.label}</DialogTitle>
            <DialogDescription>
              {tr({
                en: 'Retrieved source passage used for this answer. Verify important rulings with a qualified scholar.',
                fr: 'Passage source utilisé pour cette réponse. Vérifiez les avis importants auprès d’un savant qualifié.', ar: 'المقطع المصدر الذي استُخدم لهذه الإجابة. تحقق من الفتاوى المهمة مع عالمٍ مؤهل.',
              })}
            </DialogDescription>
          </DialogHeader>
          {citedSource?.excerpt && (
            <p dir="auto" className="max-h-64 overflow-y-auto whitespace-pre-wrap rounded-xl bg-muted/50 px-4 py-3 text-sm leading-relaxed">
              {citedSource.excerpt}
            </p>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
};
