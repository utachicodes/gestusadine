import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from 'convex/react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MessageSquare } from 'lucide-react';
import { api } from '../../../convex/_generated/api';
import { useTr } from '@/lib/i18n';

// Public read-only shared conversation (#83), reached via /s/<token>.
// The token is the only credential; no account is needed to view.
const SharedConversation = () => {
  const { token } = useParams<{ token: string }>();
  const tr = useTr();
  const data = useQuery(api.conversations.getSharedConversation, token ? { token } : 'skip');

  if (data === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }

  if (data === null) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <MessageSquare className="mx-auto mb-4 h-10 w-10 text-muted-foreground" />
        <h1 className="text-xl font-semibold text-foreground">
          {tr({ en: 'This shared conversation is no longer available', fr: 'Cette conversation partagée n’est plus disponible', ar: 'لم تعد هذه المحادثة المشتركة متاحة' })}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          {tr({
            en: 'The owner may have revoked the link. You can start your own conversation with the Council instead.',
            fr: 'Le propriétaire a peut-être révoqué le lien. Vous pouvez plutôt démarrer votre propre conversation avec le Conseil.', ar: 'ربما ألغى المالك الرابط. يمكنك بدلًا من ذلك بدء محادثتك الخاصة مع المجلس.',
          })}
        </p>
        <Link
          to="/signup"
          className="mt-6 inline-block rounded-full bg-emerald-900 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] hover:bg-emerald-800"
        >
          {tr({ en: 'Ask your own question', fr: 'Posez votre propre question', ar: 'اطرح سؤالك الخاص' })}
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <p className="text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
        {tr({ en: 'Shared conversation', fr: 'Conversation partagée', ar: 'محادثة مشتركة' })}
      </p>
      <h1 className="mt-2 text-2xl font-semibold text-foreground">{data.title}</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        {new Date(data.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long', day: 'numeric' })}
      </p>

      <div className="mt-8 space-y-6">
        {data.messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div
              className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'rounded-tr-sm bg-primary text-primary-foreground'
                  : 'rounded-tl-sm bg-secondary text-secondary-foreground'
              }`}
            >
              {m.role === 'assistant' ? (
                <div className="prose prose-sm max-w-none prose-p:leading-relaxed">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>{m.content}</ReactMarkdown>
                </div>
              ) : (
                <div className="whitespace-pre-wrap">{m.content}</div>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12 rounded-2xl border border-border bg-muted/40 px-6 py-6 text-center">
        <p className="text-sm font-medium text-foreground">
          {tr({ en: 'Curious about something else?', fr: 'Une autre question vous vient à l’esprit ?', ar: 'لديك سؤال آخر؟' })}
        </p>
        <Link
          to="/signup"
          className="mt-4 inline-block rounded-full bg-emerald-900 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] hover:bg-emerald-800"
        >
          {tr({ en: 'Ask the Council yourself', fr: 'Interrogez le Conseil vous-même', ar: 'اسأل المجلس بنفسك' })}
        </Link>
      </div>
    </div>
  );
};

export default SharedConversation;
