import React, { useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { BookOpen, Download, MessageSquare } from 'lucide-react';
import { api } from '../../../convex/_generated/api';
import { useAuth } from '@/auth/AuthContext';
import { useTr } from '@/lib/i18n';

// Public programmatic book page (#89): indexable detail view over the public
// library:getById query, with Book JSON-LD and a deep-link into the Council.
const BookPage = () => {
  const { id } = useParams<{ id: string }>();
  const tr = useTr();
  const { isAuthenticated } = useAuth();
  const book = useQuery(api.library.getById, id ? { id: id as any } : 'skip');

  useEffect(() => {
    if (!book) return;
    document.title = `${book.title} — ${book.author} | XamSaDine`;
    const script = document.createElement('script');
    script.type = 'application/ld+json';
    script.id = 'book-schema';
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'Book',
      name: book.title,
      author: { '@type': 'Person', name: book.author },
      description: book.description,
      inLanguage: book.language,
      ...(book.pages ? { numberOfPages: book.pages } : {}),
      url: `https://www.xamsadine.ai/books/${book._id}`,
      publisher: { '@id': 'https://www.xamsadine.ai/#org' },
    });
    document.head.appendChild(script);
    return () => {
      script.remove();
    };
  }, [book]);

  if (book === undefined) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center" role="status" aria-label="Loading">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-900 border-t-transparent" />
      </div>
    );
  }

  if (book === null) {
    return (
      <div className="mx-auto max-w-xl px-6 py-24 text-center">
        <BookOpen className="mx-auto mb-4 h-10 w-10 text-stone-300" />
        <h1 className="text-xl font-semibold text-stone-900">
          {tr({ en: 'Book not found', fr: 'Livre introuvable', ar: 'الكتاب غير موجود' })}
        </h1>
        <Link to="/books" className="mt-6 inline-block rounded-full bg-emerald-900 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] hover:bg-emerald-800">
          {tr({ en: 'Browse the library', fr: 'Parcourir la bibliothèque', ar: 'تصفح المكتبة' })}
        </Link>
      </div>
    );
  }

  const askHref = `${isAuthenticated ? '/chat' : '/guest-chat'}?q=${encodeURIComponent(
    tr({
      en: `Tell me about the book "${book.title}" by ${book.author}`,
      fr: `Parlez-moi du livre « ${book.title} » de ${book.author}`,
      ar: `حدثني عن كتاب "${book.title}" للمؤلف ${book.author}`,
    }),
  )}`;
  const downloadHref = book.premium && !isAuthenticated ? '/signup' : book.fileUrl;

  return (
    <div className="mx-auto max-w-3xl px-6 py-16">
      <Link to="/books" className="text-sm font-medium text-emerald-800 hover:underline">
        ← {tr({ en: 'Digital Library', fr: 'Bibliothèque numérique', ar: 'المكتبة الرقمية' })}
      </Link>

      <div className="mt-8 flex flex-col gap-8 sm:flex-row">
        {book.coverUrl ? (
          <img src={book.coverUrl} alt="" className="h-72 w-52 shrink-0 rounded-2xl object-cover shadow-md" />
        ) : (
          <div className="flex h-72 w-52 shrink-0 items-center justify-center rounded-2xl bg-emerald-900/5">
            <BookOpen className="h-14 w-14 text-emerald-900/25" />
          </div>
        )}
        <div className="min-w-0">
          <h1 className="text-3xl font-medium tracking-tight text-stone-900">{book.title}</h1>
          <p className="mt-2 text-base text-stone-500">{book.author}</p>
          <p className="mt-3 text-xs font-semibold uppercase tracking-[0.18em] text-stone-400">
            {book.category} · {book.language} · {book.format}
            {book.pages ? ` · ${book.pages}` : ''} {book.pages ? tr({ en: 'pages', fr: 'pages', ar: 'صفحة' }) : ''}
          </p>
          <p className="mt-5 leading-relaxed text-stone-600">{book.description}</p>

          <div className="mt-8 flex flex-wrap gap-3">
            {downloadHref && (
              <a
                href={downloadHref}
                {...(downloadHref.startsWith('http') ? { target: '_blank', rel: 'noreferrer' } : {})}
                className="inline-flex items-center gap-2 rounded-full bg-emerald-900 px-6 py-2.5 text-sm font-semibold text-[#FAF7F0] hover:bg-emerald-800"
              >
                <Download className="h-4 w-4" />
                {tr({ en: 'Download', fr: 'Télécharger', ar: 'تنزيل' })}
              </a>
            )}
            <Link
              to={askHref}
              className="inline-flex items-center gap-2 rounded-full border border-stone-300 bg-white/70 px-6 py-2.5 text-sm font-semibold text-stone-800 hover:border-emerald-800/40 hover:text-emerald-900"
            >
              <MessageSquare className="h-4 w-4" />
              {tr({ en: 'Ask the Council about this book', fr: 'Demander au Conseil sur ce livre', ar: 'اسأل المجلس عن هذا الكتاب' })}
            </Link>
          </div>
          {book.premium && !isAuthenticated && (
            <p className="mt-3 text-xs text-stone-400">
              {tr({
                en: 'This is a premium title — create a free account to download it.',
                fr: 'Titre premium — créez un compte gratuit pour le télécharger.',
                ar: 'هذا عنوان مميز — أنشئ حسابًا مجانيًا لتنزيله.',
              })}
            </p>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookPage;
