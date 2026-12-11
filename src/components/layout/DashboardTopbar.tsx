import React from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  Menu,
  Search,
  Sparkles,
  HelpCircle,
  ChevronRight,
  LogOut,
  Globe,
  X,
  type LucideIcon,
  LayoutDashboard,
  MessageSquare,
  UserCircle,
  BookOpen,
  BookOpenText,
  BookMarked,
  Video,
  Calendar,
  GraduationCap,
  Settings,
  Users,
  FileText,
} from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';

type Label = { en: string; fr: string; ar?: string };

interface RouteMeta {
  icon: LucideIcon;
  title: Label;
  section: Label;
  keywords?: string;
}

// Single source of route titles for the breadcrumb + quick-search.
const ROUTE_META: Record<string, RouteMeta> = {
  '/dashboard': { icon: LayoutDashboard, title: { en: 'Dashboard', fr: 'Tableau de bord', ar: 'لوحة التحكم' }, section: { en: 'Workspace', fr: 'Espace de travail', ar: 'مساحة العمل' }, keywords: 'home daily accueil' },
  '/chat': { icon: MessageSquare, title: { en: 'The Council', fr: 'Le Conseil', ar: 'المجلس' }, section: { en: 'Workspace', fr: 'Espace de travail', ar: 'مساحة العمل' }, keywords: 'ask ai conseil fatwa' },
  '/profile': { icon: UserCircle, title: { en: 'Profile', fr: 'Profil', ar: 'الملف الشخصي' }, section: { en: 'Workspace', fr: 'Espace de travail', ar: 'مساحة العمل' }, keywords: 'account badges xp' },
  '/library': { icon: BookOpen, title: { en: 'Library', fr: 'Bibliothèque', ar: 'المكتبة' }, section: { en: 'Knowledge', fr: 'Savoir', ar: 'المعرفة' }, keywords: 'books read livres' },
  '/media': { icon: Video, title: { en: 'Media', fr: 'Médias', ar: 'الوسائط' }, section: { en: 'Knowledge', fr: 'Savoir', ar: 'المعرفة' }, keywords: 'videos studio' },
  '/events': { icon: Calendar, title: { en: 'Events', fr: 'Événements', ar: 'الفعاليات' }, section: { en: 'Knowledge', fr: 'Savoir', ar: 'المعرفة' }, keywords: 'meetups circles' },
  '/classes': { icon: GraduationCap, title: { en: 'Classes', fr: 'Cours', ar: 'الحصص' }, section: { en: 'Knowledge', fr: 'Savoir', ar: 'المعرفة' }, keywords: 'courses learn cours' },
  '/settings': { icon: Settings, title: { en: 'Settings', fr: 'Paramètres', ar: 'الإعدادات' }, section: { en: 'Account', fr: 'Compte', ar: 'الحساب' }, keywords: 'theme language preferences' },
  '/admin': { icon: Users, title: { en: 'Admin', fr: 'Admin', ar: 'الإدارة' }, section: { en: 'Administration', fr: 'Administration', ar: 'الإدارة' }, keywords: 'manage' },
  '/admin/config': { icon: Settings, title: { en: 'Agent Config', fr: 'Config des agents', ar: 'إعدادات الوكلاء' }, section: { en: 'Administration', fr: 'Administration', ar: 'الإدارة' } },
  '/admin/events': { icon: Calendar, title: { en: 'Manage Events', fr: 'Gérer les événements', ar: 'إدارة الفعاليات' }, section: { en: 'Administration', fr: 'Administration', ar: 'الإدارة' } },
  '/admin/videos': { icon: Video, title: { en: 'Manage Videos', fr: 'Gérer les vidéos', ar: 'إدارة مقاطع الفيديو' }, section: { en: 'Administration', fr: 'Administration', ar: 'الإدارة' } },
  '/admin/daily': { icon: Sparkles, title: { en: 'Manage Daily', fr: 'Gérer le quotidien', ar: 'إدارة المحتوى اليومي' }, section: { en: 'Administration', fr: 'Administration', ar: 'الإدارة' } },
  '/admin/library': { icon: BookOpen, title: { en: 'Manage Library', fr: 'Gérer la bibliothèque', ar: 'إدارة المكتبة' }, section: { en: 'Administration', fr: 'Administration', ar: 'الإدارة' } },
  '/admin/rag': { icon: FileText, title: { en: 'Islamic References', fr: 'Références islamiques', ar: 'المراجع الإسلامية' }, section: { en: 'Administration', fr: 'Administration', ar: 'الإدارة' } },

  '/duas': { icon: BookOpenText, title: { en: 'Du\'as', fr: 'Du\'as', ar: 'الأدعية' }, section: { en: 'Tools', fr: 'Outils', ar: 'الأدوات' }, keywords: 'supplication dua prayer' },
  '/azkar': { icon: BookMarked, title: { en: 'Adhkar', fr: 'Adhkar', ar: 'الأذكار' }, section: { en: 'Tools', fr: 'Outils', ar: 'الأدوات' }, keywords: 'remembrance dhikr azkar' },

  '/language': { icon: Settings, title: { en: 'Language', fr: 'Langue', ar: 'اللغة' }, section: { en: 'Account', fr: 'Compte', ar: 'الحساب' } },
};

// Routes offered in quick-search (only the user-reachable, titled ones).
const SEARCHABLE = Object.entries(ROUTE_META).filter(([p]) => !p.startsWith('/admin/') && p !== '/language');

interface DashboardTopbarProps {
  onOpenMobileSidebar: () => void;
}

export const DashboardTopbar: React.FC<DashboardTopbarProps> = ({ onOpenMobileSidebar }) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, profile, signOut } = useAuth();
  const { language, setLanguage } = useLanguage();
  const tr = (l: Label) => l[language] ?? l.en;

  const [query, setQuery] = React.useState('');
  const [open, setOpen] = React.useState(false);
  const [searchOpen, setSearchOpen] = React.useState(false);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const mobileSearchRef = React.useRef<HTMLInputElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);

  const meta =
    ROUTE_META[location.pathname] ??
    // fall back to the closest parent match for nested paths
    ROUTE_META[Object.keys(ROUTE_META).filter((p) => location.pathname.startsWith(p)).sort((a, b) => b.length - a.length)[0]] ??
    { icon: LayoutDashboard, title: { en: 'Dashboard', fr: 'Tableau de bord', ar: 'لوحة التحكم' }, section: { en: 'Workspace', fr: 'Espace de travail', ar: 'مساحة العمل' } };

  const results = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [] as typeof SEARCHABLE;
    return SEARCHABLE.filter(([path, m]) =>
      tr(m.title).toLowerCase().includes(q) ||
      path.toLowerCase().includes(q) ||
      (m.keywords ?? '').toLowerCase().includes(q),
    ).slice(0, 6);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, language]);

  // ⌘K / Ctrl+K focuses search; close on outside click.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.focus();
        setOpen(true);
      }
      if (e.key === 'Escape') setOpen(false);
    };
    const onClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('mousedown', onClick);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('mousedown', onClick);
    };
  }, []);

  const go = (path: string) => {
    setQuery('');
    setOpen(false);
    searchRef.current?.blur();
    navigate(path);
  };

  const onSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && results.length > 0) go(results[0][0]);
  };

  const initials = (() => {
    const name = profile?.full_name || user?.displayName || user?.email || 'U';
    return name
      .split(/[\s@.]+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join('');
  })();

  const displayName = profile?.full_name || user?.displayName || (user?.email ? user.email.split('@')[0] : 'User');

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 min-h-[4rem] pt-safe px-4 md:px-6 border-b border-border bg-background/80 backdrop-blur-xl">
      {/* Mobile menu */}
      <button
        type="button"
        onClick={onOpenMobileSidebar}
        aria-label={tr({ en: 'Open menu', fr: 'Ouvrir le menu', ar: 'فتح القائمة' })}
        className="md:hidden flex items-center justify-center w-11 h-11 rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Breadcrumb / title */}
      <div className="flex items-center gap-2 min-w-0">
        <span className="hidden sm:inline text-[11px] font-semibold uppercase tracking-[0.18em] text-muted-foreground/70">
          {tr(meta.section)}
        </span>
        <ChevronRight className="hidden sm:inline w-3.5 h-3.5 text-muted-foreground/40" />
        <span className="text-base md:text-lg font-semibold text-foreground truncate">{tr(meta.title)}</span>
      </div>

      {/* Quick search */}
      <div ref={containerRef} className="relative ml-auto hidden md:block w-56 lg:w-72">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onKeyDown={onSearchKeyDown}
          placeholder={tr({ en: 'Quick search', fr: 'Recherche rapide', ar: 'بحث سريع' })}
          aria-label={tr({ en: 'Quick search', fr: 'Recherche rapide', ar: 'بحث سريع' })}
          className="w-full h-10 pl-9 pr-12 rounded-xl bg-secondary border border-transparent text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-ring focus:bg-card transition-colors"
        />
        <kbd className="absolute right-3 top-1/2 -translate-y-1/2 text-[10px] font-medium text-muted-foreground border border-border rounded px-1.5 py-0.5 pointer-events-none">
          ⌘K
        </kbd>

        {open && results.length > 0 && (
          <div className="absolute top-12 left-0 right-0 rounded-xl border border-border bg-popover shadow-lg overflow-hidden py-1.5 z-50">
            {results.map(([path, m]) => {
              const Icon = m.icon;
              return (
                <button
                  key={path}
                  type="button"
                  onClick={() => go(path)}
                  className="flex items-center gap-3 w-full px-3 py-2 text-left text-sm text-foreground hover:bg-secondary transition-colors"
                >
                  <Icon className="w-4 h-4 text-muted-foreground flex-shrink-0" />
                  <span className="truncate">{tr(m.title)}</span>
                  <span className="ml-auto text-[10px] text-muted-foreground/60">{tr(m.section)}</span>
                </button>
              );
            })}
          </div>
        )}
        {open && query.trim() && results.length === 0 && (
          <div className="absolute top-12 left-0 right-0 rounded-xl border border-border bg-popover shadow-lg px-3 py-3 text-sm text-muted-foreground z-50">
            {tr({ en: 'No results', fr: 'Aucun résultat', ar: 'لا توجد نتائج' })}
          </div>
        )}
      </div>

      {/* Mobile search button */}
      <button
        type="button"
        onClick={() => { setSearchOpen(true); setTimeout(() => mobileSearchRef.current?.focus(), 100); }}
        aria-label={tr({ en: 'Search', fr: 'Rechercher', ar: 'بحث' })}
        className="md:hidden flex items-center justify-center w-11 h-11 rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors ml-auto"
      >
        <Search className="w-5 h-5" />
      </button>

      {/* Actions */}
      <div className="flex items-center gap-1.5 md:gap-2 ml-auto md:ml-0">
        <button
          type="button"
          onClick={() => navigate('/chat')}
          className="hidden sm:inline-flex items-center gap-2 h-10 px-5 rounded-full bg-primary text-primary-foreground text-sm font-semibold shadow-sm shadow-primary/20 hover:bg-primary/90 transition-colors"
        >
          <Sparkles className="w-4 h-4" />
          {tr({ en: 'Ask the Council', fr: 'Le Conseil', ar: 'اسأل المجلس' })}
        </button>

        <Link
          to="/help"
          aria-label={tr({ en: 'Help', fr: 'Aide', ar: 'مساعدة' })}
          className="flex items-center justify-center w-10 h-10 rounded-xl text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
        >
          <HelpCircle className="w-[18px] h-[18px]" />
        </Link>

        {/* Language toggle */}
        <div className="flex items-center rounded-xl border border-border bg-secondary/50 p-0.5 gap-0.5">
          <button
            type="button"
            onClick={() => setLanguage('en')}
            aria-label="Switch to English"
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all duration-150 ${
              language === 'en'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => setLanguage('fr')}
            aria-label="Passer en français"
            className={`px-3 py-2 text-xs font-semibold rounded-lg transition-all duration-150 ${
              language === 'fr'
                ? 'bg-primary text-primary-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            FR
          </button>
        </div>

        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className="flex items-center gap-2 rounded-xl pl-1 pr-1 md:pr-2 py-1 hover:bg-secondary transition-colors"
              aria-label={tr({ en: 'Account menu', fr: 'Menu du compte', ar: 'قائمة الحساب' })}
            >
              <Avatar className="h-8 w-8">
                {profile?.avatar_url || user?.photoURL ? (
                  <AvatarImage src={(profile?.avatar_url || user?.photoURL) as string} alt={displayName} />
                ) : null}
                <AvatarFallback className="bg-primary/10 text-primary text-xs font-semibold">{initials}</AvatarFallback>
              </Avatar>
              <span className="hidden md:inline text-sm font-medium text-foreground max-w-[120px] truncate">{displayName}</span>
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-52">
            <DropdownMenuLabel>
              <div className="flex flex-col">
                <span className="text-sm font-semibold truncate">{displayName}</span>
                {user?.email && <span className="text-xs font-normal text-muted-foreground truncate">{user.email}</span>}
              </div>
            </DropdownMenuLabel>
            <DropdownMenuSeparator />
            <DropdownMenuItem onClick={() => navigate('/profile')}>
              <UserCircle className="w-4 h-4 mr-2" />
              {tr({ en: 'Profile', fr: 'Profil', ar: 'الملف الشخصي' })}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={() => navigate('/settings')}>
              <Settings className="w-4 h-4 mr-2" />
              {tr({ en: 'Settings', fr: 'Paramètres', ar: 'الإعدادات' })}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              onClick={() => { signOut(); navigate('/'); }}
              className="text-destructive focus:text-destructive"
            >
              <LogOut className="w-4 h-4 mr-2" />
              {tr({ en: 'Sign out', fr: 'Déconnexion', ar: 'تسجيل الخروج' })}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {/* Mobile full-screen search overlay */}
      {searchOpen && (
        <div className="md:hidden fixed inset-0 z-[60] bg-background/95 backdrop-blur-md flex flex-col pt-safe">
          <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
            <button
              type="button"
              onClick={() => { setSearchOpen(false); setQuery(''); }}
              className="flex items-center justify-center w-11 h-11 rounded-xl text-muted-foreground hover:bg-secondary"
            >
              <X className="w-5 h-5" />
            </button>
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground pointer-events-none" />
              <input
                ref={mobileSearchRef}
                value={query}
                onChange={(e) => { setQuery(e.target.value); setOpen(true); }}
                onKeyDown={(e) => { if (e.key === 'Enter' && results.length > 0) { go(results[0][0]); setSearchOpen(false); setQuery(''); } }}
                placeholder={tr({ en: 'Search...', fr: 'Rechercher...', ar: 'بحث...' })}
                className="w-full h-12 pl-10 pr-4 rounded-xl bg-secondary border border-transparent text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-ring focus:bg-card"
              />
            </div>
          </div>
          {query.trim() && results.length > 0 && (
            <div className="flex-1 overflow-y-auto px-4 py-2">
              {results.map(([path, m]) => {
                const Icon = m.icon;
                return (
                  <button
                    key={path}
                    type="button"
                    onClick={() => { go(path); setSearchOpen(false); setQuery(''); }}
                    className="flex items-center gap-3 w-full px-3 py-3 text-left text-sm text-foreground hover:bg-secondary rounded-xl transition-colors"
                  >
                    <Icon className="w-5 h-5 text-muted-foreground flex-shrink-0" />
                    <div className="min-w-0">
                      <span className="block font-medium truncate">{tr(m.title)}</span>
                      <span className="text-xs text-muted-foreground/70">{tr(m.section)}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
          {query.trim() && results.length === 0 && (
            <div className="flex-1 flex items-center justify-center text-sm text-muted-foreground">
              {tr({ en: 'No results', fr: 'Aucun résultat', ar: 'لا توجد نتائج' })}
            </div>
          )}
        </div>
      )}
    </header>
  );
};
