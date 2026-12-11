import React, { useState } from 'react';
import { Eye, EyeOff, ArrowRight, ChevronLeft, User, Users } from 'lucide-react';
import { useAuth } from '@/auth/AuthContext';
import type { Gender } from '@/auth/AuthContext';
import { useTr } from '@/lib/i18n';

interface AuthFormProps {
  mode: 'signin' | 'signup';
  onSuccess: () => void;
}

const inputClass =
  'w-full rounded-lg border border-stone-300 bg-white/70 px-4 py-2.5 text-base text-stone-900 placeholder-stone-400 focus:border-emerald-700 focus:ring-2 focus:ring-emerald-700/10 outline-none transition';

const AuthForm: React.FC<AuthFormProps> = ({ mode, onSuccess }) => {
  const { signIn } = useAuth();
  const tr = useTr();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<'form' | 'gender'>('form');
  const [gender, setGender] = useState<Gender | null>(null);

  const doSignIn = async (selectedGender?: Gender) => {
    setIsLoading(true);
    try {
      await signIn(email, password, name || undefined, selectedGender);
      onSuccess();
    } catch (err: any) {
      setError(err?.message ?? tr({ en: 'Something went wrong.', fr: 'Une erreur est survenue.', ar: 'حدث خطأ ما.' }));
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password.trim()) {
      setError(tr({ en: 'Please fill in all fields.', fr: 'Veuillez remplir tous les champs.', ar: 'يرجى ملء جميع الحقول.' }));
      return;
    }
    if (mode === 'signup') {
      setStep('gender');
      return;
    }
    await doSignIn();
  };

  const handleGenderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gender) return;
    setError('');
    await doSignIn(gender);
  };

  if (step === 'gender') {
    return (
      <form onSubmit={handleGenderSubmit} className="space-y-4">
        <button
          type="button"
          onClick={() => { setStep('form'); setError(''); }}
          className="flex items-center gap-1.5 text-sm font-medium text-stone-400 hover:text-stone-700 transition-colors"
        >
          <ChevronLeft className="w-4 h-4" />
          {tr({ en: 'Back', fr: 'Retour', ar: 'رجوع' })}
        </button>

        <div className="text-center mb-2">
          <h2 className="text-xl font-bold text-stone-900">
            {tr({ en: 'You identify as…', fr: 'Vous êtes…', ar: 'تعرّف بنفسك…' })}
          </h2>
          <p className="mt-1 text-sm text-stone-500">
            {tr({
              en: 'This helps us personalise your experience.',
              fr: 'Cela nous aide à personnaliser votre expérience.',
              ar: 'يساعدنا هذا على تخصيص تجربتك.',
            })}
          </p>
        </div>

        <div className="flex gap-3">
          {(['male', 'female'] as Gender[]).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGender(g)}
              className={`flex-1 flex flex-col items-center gap-2 px-4 py-5 rounded-xl border-2 transition-all ${
                gender === g
                  ? 'border-emerald-700 bg-emerald-50 text-emerald-800'
                  : 'border-stone-200 text-stone-500 hover:border-stone-300'
              }`}
            >
              {g === 'male' ? <User className="w-6 h-6" /> : <Users className="w-6 h-6" />}
              <span className="text-sm font-semibold">
                {g === 'male'
                  ? tr({ en: 'Male', fr: 'Homme', ar: 'ذكر' })
                  : tr({ en: 'Female', fr: 'Femme', ar: 'أنثى' })}
              </span>
            </button>
          ))}
        </div>

        <p className="text-xs text-stone-400 text-center">
          {tr({
            en: 'Female users get access to the Cycle Tracker.',
            fr: 'Les utilisatrices ont accès au Suivi du cycle.',
            ar: 'تحصل المستخدمات على الوصول إلى متتبع الدورة الشهرية.',
          })}
        </p>

        {error && (
          <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={isLoading || !gender}
          className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-900 py-3 text-sm font-semibold text-[#FAF7F0] hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {isLoading ? (
            <span className="h-4 w-4 border-2 border-white/40 border-t-transparent rounded-full animate-spin" />
          ) : (
            <>
              {tr({ en: 'Sign Up', fr: "S'inscrire", ar: 'إنشاء حساب' })}
              <ArrowRight className="w-4 h-4" />
            </>
          )}
        </button>
      </form>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      {mode === 'signup' && (
        <input
          type="text"
          value={name}
          onChange={(e) => { setName(e.target.value); setError(''); }}
          placeholder={tr({ en: 'Your name', fr: 'Votre nom', ar: 'اسمك' })}
          className={inputClass}
          autoComplete="name"
          required
        />
      )}

      <input
        type="email"
        value={email}
        onChange={(e) => { setEmail(e.target.value); setError(''); }}
        placeholder={tr({ en: 'Your email', fr: 'Votre email', ar: 'بريدك الإلكتروني' })}
        className={inputClass}
        autoComplete="username"
        required
      />

      <div className="relative">
        <input
          type={showPassword ? 'text' : 'password'}
          value={password}
          onChange={(e) => { setPassword(e.target.value); setError(''); }}
          placeholder={tr({ en: 'Your password', fr: 'Votre mot de passe', ar: 'كلمة المرور' })}
          className={inputClass + ' pr-10'}
          autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
          required
        />
        <button
          type="button"
          onClick={() => setShowPassword(!showPassword)}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-600 transition-colors"
          tabIndex={-1}
        >
          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>

      {error && (
        <p className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isLoading}
        className="w-full flex items-center justify-center gap-2 rounded-lg bg-emerald-900 py-3 text-sm font-semibold text-[#FAF7F0] hover:bg-emerald-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
      >
        {isLoading ? (
          <span className="h-4 w-4 border-2 border-white/40 border-t-transparent rounded-full animate-spin" />
        ) : (
          <>
            {mode === 'signin'
              ? tr({ en: 'Sign In', fr: 'Se connecter', ar: 'تسجيل الدخول' })
              : tr({ en: 'Continue', fr: 'Continuer', ar: 'متابعة' })}
            <ArrowRight className="w-4 h-4" />
          </>
        )}
      </button>
    </form>
  );
};

export default AuthForm;
