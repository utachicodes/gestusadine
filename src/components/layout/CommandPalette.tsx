import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from 'convex/react';
import {
  MessageSquare, LayoutDashboard, BookOpen, Clock, Coins, Compass, CalendarDays,
  HandHeart, Sparkles, Library, GraduationCap, Calendar, NotebookPen, Settings,
  type LucideIcon,
} from 'lucide-react';
import {
  CommandDialog, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList,
} from '@/components/ui/command';
import { api } from '../../../convex/_generated/api';
import { SURAHS } from '@/data/surahs';
import { useTr, type Loc } from '@/lib/i18n';

const NAV: { to: string; icon: LucideIcon; label: Loc }[] = [
  { to: '/dashboard', icon: LayoutDashboard, label: { en: 'Dashboard', fr: 'Tableau de bord', ar: 'لوحة التحكم' } },
  { to: '/quran', icon: BookOpen, label: { en: 'Quran', fr: 'Coran', ar: 'القرآن' } },
  { to: '/prayer-times', icon: Clock, label: { en: 'Prayer times', fr: 'Horaires de prière', ar: 'أوقات الصلاة' } },
  { to: '/zakat', icon: Coins, label: { en: 'Zakat calculator', fr: 'Calculateur de zakat', ar: 'حاسبة الزكاة' } },
  { to: '/qibla', icon: Compass, label: { en: 'Qibla finder', fr: 'Direction de la qibla', ar: 'محدد اتجاه القبلة' } },
  { to: '/calendar', icon: CalendarDays, label: { en: 'Hijri calendar', fr: 'Calendrier hijri', ar: 'التقويم الهجري' } },
  { to: '/duas', icon: HandHeart, label: { en: "Du'as", fr: 'Invocations', ar: 'الأدعية' } },
  { to: '/azkar', icon: Sparkles, label: { en: 'Azkar', fr: 'Adhkar', ar: 'الأذكار' } },
  { to: '/library', icon: Library, label: { en: 'Library', fr: 'Bibliothèque', ar: 'المكتبة' } },
  { to: '/classes', icon: GraduationCap, label: { en: 'Classes', fr: 'Cours', ar: 'الدروس' } },
  { to: '/events', icon: Calendar, label: { en: 'Events', fr: 'Événements', ar: 'الفعاليات' } },
  { to: '/journal', icon: NotebookPen, label: { en: 'Journal', fr: 'Journal', ar: 'دفتر اليوميات' } },
  { to: '/settings', icon: Settings, label: { en: 'Settings', fr: 'Paramètres', ar: 'الإعدادات' } },
];

// Global ⌘K / Ctrl+K palette (#84), mounted in DashboardLayout (auth area).
// Data subscriptions stay skipped until the palette opens.
export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const navigate = useNavigate();
  const tr = useTr();

  const duas = useQuery(api.duas.listDuas, open ? {} : 'skip');
  const conversations = useQuery(api.conversations.listByUser, open ? {} : 'skip');

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setOpen((v) => !v);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  const go = (to: string) => {
    setOpen(false);
    navigate(to);
  };

  return (
    <CommandDialog open={open} onOpenChange={setOpen}>
      <CommandInput placeholder={tr({ en: 'Search or ask the Council…', fr: 'Rechercher ou interroger le Conseil…', ar: 'ابحث أو اسأل المجلس…' })} />
      <CommandList>
        <CommandEmpty>{tr({ en: 'No results.', fr: 'Aucun résultat.', ar: 'لا توجد نتائج.' })}</CommandEmpty>

        <CommandGroup heading={tr({ en: 'Ask', fr: 'Demander', ar: 'اسأل' })}>
          <CommandItem value="ask council question chat conseil" onSelect={() => go('/chat')}>
            <MessageSquare className="mr-2 h-4 w-4" />
            {tr({ en: 'Ask the Council', fr: 'Interroger le Conseil', ar: 'اسأل المجلس' })}
          </CommandItem>
        </CommandGroup>

        <CommandGroup heading={tr({ en: 'Go to', fr: 'Aller à', ar: 'انتقال إلى' })}>
          {NAV.map((item) => (
            <CommandItem key={item.to} value={`${item.label.en} ${item.label.fr} ${item.to}`} onSelect={() => go(item.to)}>
              <item.icon className="mr-2 h-4 w-4" />
              {tr(item.label)}
            </CommandItem>
          ))}
        </CommandGroup>

        {conversations && conversations.length > 0 && (
          <CommandGroup heading={tr({ en: 'Recent conversations', fr: 'Conversations récentes', ar: 'المحادثات الأخيرة' })}>
            {conversations.slice(0, 8).map((c) => (
              <CommandItem
                key={c._id}
                value={`conversation ${c.title}`}
                onSelect={() => go(`/chat?c=${c._id}`)}
              >
                <MessageSquare className="mr-2 h-4 w-4" />
                {c.title || tr({ en: 'Untitled', fr: 'Sans titre', ar: 'بدون عنوان' })}
              </CommandItem>
            ))}
          </CommandGroup>
        )}

        <CommandGroup heading={tr({ en: 'Surahs', fr: 'Sourates', ar: 'السور' })}>
          {SURAHS.map((s) => (
            <CommandItem
              key={s.number}
              value={`surah ${s.number} ${s.name} ${s.englishName} ${s.arabicName}`}
              onSelect={() => go(`/quran/${s.number}`)}
            >
              <BookOpen className="mr-2 h-4 w-4" />
              {s.number}. {s.name} — {s.englishName}
            </CommandItem>
          ))}
        </CommandGroup>

        {duas && duas.length > 0 && (
          <CommandGroup heading={tr({ en: "Du'as", fr: 'Invocations', ar: 'الأدعية' })}>
            {duas.slice(0, 40).map((d) => (
              <CommandItem
                key={d._id}
                value={`dua ${d.title.en} ${d.title.fr}`}
                onSelect={() => go('/duas')}
              >
                <HandHeart className="mr-2 h-4 w-4" />
                {tr(d.title)}
              </CommandItem>
            ))}
          </CommandGroup>
        )}
      </CommandList>
    </CommandDialog>
  );
}
