import { useEffect, useState } from "react";
import { councilAnswerCount } from "@/lib/valueMoments";
import { useTr } from "@/lib/i18n";
import { X, Download } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "xsd-install-dismissed";
const DISMISS_COOLDOWN_MS = 30 * 24 * 60 * 60 * 1000; // 30 days (#88)
const VALUE_THRESHOLD = 2; // show only after the 2nd Council answer

function dismissedRecently(): boolean {
  try {
    const ts = Number.parseInt(localStorage.getItem(DISMISS_KEY) ?? "", 10);
    return Number.isFinite(ts) && Date.now() - ts < DISMISS_COOLDOWN_MS;
  } catch {
    return false;
  }
}

function isIOSDevice(): boolean {
  return /iphone|ipad|ipod/i.test(navigator.userAgent);
}

export const InstallPrompt = () => {
  const tr = useTr();
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(display-mode: standalone)").matches) return;
    if (dismissedRecently()) return;

    // Value-triggered (#88): never on a timer — only after the user has
    // received at least VALUE_THRESHOLD Council answers.
    const maybeShow = () => {
      if (councilAnswerCount() >= VALUE_THRESHOLD) setVisible(true);
    };

    function onPrompt(e: Event) {
      e.preventDefault();
      setDeferred(e as BeforeInstallPromptEvent);
      maybeShow();
    }
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("xsd-value-moment", maybeShow);
    maybeShow(); // returning user who already passed the threshold

    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("xsd-value-moment", maybeShow);
    };
  }, []);

  useEffect(() => {
    function onInstalled() {
      setVisible(false);
      setDeferred(null);
    }
    window.addEventListener("appinstalled", onInstalled);
    return () => window.removeEventListener("appinstalled", onInstalled);
  }, []);

  const ios = isIOSDevice();
  if (!visible || (!deferred && !ios)) return null;

  const dismiss = () => {
    setVisible(false);
    localStorage.setItem(DISMISS_KEY, String(Date.now()));
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
    setVisible(false);
  };

  return (
    <div className="fixed bottom-4 left-4 right-4 sm:left-auto sm:right-6 sm:w-96 z-50 animate-in slide-in-from-bottom-4 fade-in duration-500">
      <div className="rounded-2xl border border-emerald-100 bg-white shadow-lg p-4 flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-emerald-600 flex items-center justify-center shrink-0">
          <Download className="w-5 h-5 text-white" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-stone-900">
            {tr({ en: "Install XamSaDine", fr: "Installer XamSaDine", ar: "تثبيت XamSaDine" })}
          </p>
          <p className="text-xs text-stone-500 mt-0.5 leading-relaxed">
            {tr({
              en: "Add it to your home screen — faster, and works offline.",
              fr: "Ajoute l'app à ton écran d'accueil — plus rapide, et fonctionne hors ligne.",
              ar: "أضفه إلى شاشتك الرئيسية — أسرع، ويعمل دون اتصال.",
            })}
          </p>
          {ios && !deferred ? (
            <p className="text-xs text-stone-500 mt-3 leading-relaxed">
              {tr({
                en: "On iOS: tap Share, then “Add to Home Screen”.",
                fr: "Sur iOS : touchez Partager, puis « Sur l’écran d’accueil ».",
                ar: "على iOS: اضغط مشاركة، ثم «الإضافة إلى الشاشة الرئيسية».",
              })}
            </p>
          ) : null}
          <div className="flex items-center gap-2 mt-3">
            {(!ios || deferred) && (
              <button
                onClick={install}
                className="text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white px-4 py-1.5 rounded-full transition-colors"
              >
                {tr({ en: "Install", fr: "Installer", ar: "تثبيت" })}
              </button>
            )}
            <button
              onClick={dismiss}
              className="text-xs text-stone-400 hover:text-stone-600 px-2 py-1.5"
            >
              {tr({ en: "Later", fr: "Plus tard", ar: "لاحقًا" })}
            </button>
          </div>
        </div>
        <button
          onClick={dismiss}
          aria-label={tr({ en: 'Dismiss', fr: 'Fermer', ar: 'إغلاق' })}
          className="text-stone-300 hover:text-stone-500 -mt-1 -mr-1 p-1"
        >
          <X className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
