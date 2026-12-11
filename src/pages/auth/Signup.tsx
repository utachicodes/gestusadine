import React, { useState } from 'react';
import { useNavigate, useSearchParams, useLocation, Link } from 'react-router-dom';
import { useAuth } from '@/auth/AuthContext';
import { useTr } from '@/lib/i18n';
import { motion } from 'framer-motion';
import { ChevronLeft } from 'lucide-react';
import AuthForm from '@/components/auth/AuthForm';

const Signup = () => {
  const [pendingRedirect, setPendingRedirect] = useState<string | null>(null);

  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [searchParams] = useSearchParams();
  const upgradeTier = searchParams.get('upgrade');
  const from = (location.state as { from?: string } | null)?.from ?? '/dashboard';
  const tr = useTr();

  React.useEffect(() => {
    if (pendingRedirect && !loading && user) {
      navigate(pendingRedirect, { replace: true });
    }
  }, [pendingRedirect, loading, user, navigate]);

  return (
    <div
      className="relative min-h-screen w-full bg-[#FAF7F0] flex items-center justify-center px-4"
      style={{
        paddingTop: 'calc(4rem + env(safe-area-inset-top, 0px))',
        paddingBottom: 'calc(4rem + env(safe-area-inset-bottom, 0px))',
      }}
    >
      <div className="relative w-full max-w-sm">

        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-400 hover:text-stone-700 transition-colors mb-10"
        >
          <ChevronLeft className="w-4 h-4" /> {tr({ en: 'Home', fr: 'Accueil', ar: 'الرئيسية' })}
        </Link>

        <div className="text-center mb-8">
          <p className="font-arabic text-3xl text-emerald-800/80 mb-4" dir="rtl">اقْرَأْ</p>
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3 }}
          >
            <h1 className="text-4xl font-bold text-stone-900">
              {tr({ en: 'Create Account', fr: 'Créer un compte', ar: 'إنشاء حساب' })}
            </h1>
            <p className="mt-2 text-sm text-stone-500">
              {tr({ en: 'Join the XamSaDine community.', fr: 'Rejoignez la communauté XamSaDine.', ar: 'انضم إلى مجتمع XamSaDine.' })}
            </p>
          </motion.div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, delay: 0.1 }}
        >
          <AuthForm
            mode="signup"
            onSuccess={() => setPendingRedirect(upgradeTier ? `/dashboard?upgrade=${upgradeTier}` : from)}
          />

          <p className="text-center text-sm text-stone-500 mt-6">
            {tr({ en: 'Already have an account?', fr: 'Déjà un compte ?', ar: 'لديك حساب بالفعل؟' })}{' '}
            <Link
              to="/login"
              className="font-semibold text-emerald-800 hover:text-emerald-700 transition-colors"
            >
              {tr({ en: 'Sign In', fr: 'Se connecter', ar: 'تسجيل الدخول' })}
            </Link>
          </p>
        </motion.div>

        <p className="text-center text-xs text-stone-400 mt-8 leading-relaxed">
          {tr({
            en: 'By continuing, you agree to our',
            fr: 'En continuant, vous acceptez nos',
            ar: 'بمتابعتك، أنت توافق على',
          })}{' '}
          <Link to="/terms" className="underline underline-offset-2 hover:text-stone-600">
            {tr({ en: 'Terms', fr: 'Conditions', ar: 'الشروط' })}
          </Link>{' '}
          {tr({ en: 'and', fr: 'et notre', ar: 'و' })}{' '}
          <Link to="/privacy" className="underline underline-offset-2 hover:text-stone-600">
            {tr({ en: 'Privacy Policy', fr: 'Politique de confidentialité', ar: 'سياسة الخصوصية' })}
          </Link>.
        </p>
      </div>
    </div>
  );
};

export default Signup;
