import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from 'convex/react';
import { BookOpen, Search } from 'lucide-react';
import { api } from '../../../convex/_generated/api';
import { useTr } from '@/lib/i18n';

// Public SEO catalog index (#89): the authenticated /library workspace keeps
// its management UI; this page is the indexable storefront over the same
// public library:list query.
const BooksCatalog = () => {
  const tr = useTr();
  const books = useQuery(api.library.list, {});
  const [q, setQ] = useState('');

  const filtered = useMemo(() => {
    if (!books) return undefined;
    const needle = q.trim().toLowerCase();
    if (!needle) return books;
    return books.filter(
      (b) =>
        b.title.toLowerCase().includes(needle) ||
        b.author.toLowerCase().includes(needle) ||
        b.description.toLowerCase().includes(needle),
    );
  }, [books, q]);

  return (
    <div className="mx-auto max-w-6xl px-6 py-16">
      <p className="text-[11px] font-semibold uppercase tracking-[0.25em] text-stone-500">
        {tr({ en: 'Knowledge', fr: 'Savoir', ar: 'المعرفة' })}
      </p>
      <h1 className="mt-3 text-4xl font-medium tracking-tight text-stone-900 lg:text-5xl">
        {tr({ en: 'Digital Library', fr: 'Bibliothèque numérique', ar: 'المكتبة الرقمية' })}
      </h1>
      <p className="mt-4 max-w-2xl text-base leading-relaxed text-stone-500">
        {tr({
          en: 'Browse authentic Islamic books across Qur’an, hadith, fiqh and aqeedah — each one a source the Council can draw on.',
          fr: 'Parcourez des livres islamiques authentiques sur le Coran, le hadith, le fiqh et l’aqida — chacun est une source utilisable par le Conseil.',
          ar: 'تصفح كتبًا إسلامية موثوقة في القرآن والحديث والفقه والعقيدة — كل كتاب مصدر يمكن للمجلس الاستناد إليه.',
        })}
      </p>

      <div className="mt-8 flex max-w-md items-center gap-2 rounded-full border border-stone-300/80 bg-white/70 px-4 py-2.5">
        <Search className="h-4 w-4 shrink-0 text-stone-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          type="search"
          placeholder={tr({ en: 'Search title, author, keyword…', fr: 'Rechercher un titre, un auteur…', ar: 'ابحث بالعنوان أو المؤلف…' })}
          aria-label={tr({ en: 'Search books', fr: 'Rechercher des livres', ar: 'ابحث عن الكتب' })}
          className="min-w-0 flex-1 bg-transparent text-sm text-stone-800 placeholder:text-stone-400 focus:outline-none"
        />
      </div>

      {filtered === undefined ? (
        <div className="mt-16 flex justify-center" role="status" aria-label="Loading">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-emerald-900 border-t-transparent" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="mt-16 text-center">
          <BookOpen className="mx-auto mb-3 h-10 w-10 text-stone-300" />
          <p className="text-sm text-stone-500">
            {tr({ en: 'No books match your search yet.', fr: 'Aucun livre ne correspond pour le moment.', ar: 'لا توجد كتب مطابقة لبحثك بعد.' })}
          </p>
        </div>
      ) : (
        <ul className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((b) => (
            <li key={b._id}>
              <Link
                to={`/books/${b._id}`}
                className="group flex h-full flex-col rounded-2xl border border-stone-200 bg-white/60 p-5 transition-all hover:-translate-y-0.5 hover:border-emerald-800/30 hover:bg-white hover:shadow-lg hover:shadow-emerald-900/5"
              >
                {b.coverUrl ? (
                  <img src={b.coverUrl} alt="" className="mb-4 h-40 w-full rounded-xl object-cover" loading="lazy" />
                ) : (
                  <div className="mb-4 flex h-40 items-center justify-center rounded-xl bg-emerald-900/5">
                    <BookOpen className="h-10 w-10 text-emerald-900/30" />
                  </div>
                )}
                <h2 className="text-base font-semibold text-stone-900 group-hover:text-emerald-900">{b.title}</h2>
                <p className="mt-1 text-sm text-stone-500">{b.author}</p>
                <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-stone-500">{b.description}</p>
                <p className="mt-3 text-xs uppercase tracking-wide text-stone-400">
                  {b.category} · {b.language} · {b.format}
                  {b.pages ? ` · ${b.pages} ${tr({ en: 'pages', fr: 'pages', ar: 'صفحة' })}` : ''}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default BooksCatalog;
