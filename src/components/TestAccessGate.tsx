import React, { useState, useEffect } from 'react';
import { Lock, Eye, EyeOff, Loader2, ShieldAlert } from 'lucide-react';
import { isTestEnvironment } from '../utils/env';
import { api } from '../services/api';

const TEST_ACCESS_STORAGE_KEY = 'outlys_test_access_token';

interface TestAccessGateProps {
  children: React.ReactNode;
}

export const TestAccessGate: React.FC<TestAccessGateProps> = ({ children }) => {
  const isTestEnv = isTestEnvironment();

  // Règle absolue : en production (main / outlys.fr), l'écran est totalement inactif et transparent.
  if (!isTestEnv) {
    return <>{children}</>;
  }

  return <TestAccessGateGuard>{children}</TestAccessGateGuard>;
};

const TestAccessGateGuard: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [status, setStatus] = useState<'checking' | 'locked' | 'unlocked'>('checking');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const isDarkMode =
    typeof window !== 'undefined' && localStorage.getItem('outly_theme') === 'dark';

  useEffect(() => {
    let cancelled = false;

    const checkAccess = async () => {
      try {
        const storedToken =
          typeof window !== 'undefined' ? localStorage.getItem(TEST_ACCESS_STORAGE_KEY) || '' : '';

        const res = await api.getTestAccessStatus(storedToken);
        if (cancelled) return;

        if (!res.required || res.authorized) {
          setStatus('unlocked');
        } else {
          if (storedToken) {
            localStorage.removeItem(TEST_ACCESS_STORAGE_KEY);
          }
          setStatus('locked');
        }
      } catch {
        if (cancelled) return;
        setStatus('locked');
      }
    };

    checkAccess();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password || submitting) return;

    setSubmitting(true);
    setErrorMsg(null);
    try {
      const res = await api.verifyTestAccessPassword(password);
      if (res?.success && res?.token) {
        localStorage.setItem(TEST_ACCESS_STORAGE_KEY, res.token);
        setPassword('');
        setStatus('unlocked');
      } else {
        setErrorMsg("Mot de passe d'accès incorrect.");
      }
    } catch (err: any) {
      setErrorMsg(err?.message || "Mot de passe d'accès incorrect.");
    } finally {
      setSubmitting(false);
    }
  };

  if (status === 'unlocked') {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 bg-[#FFF9EB] dark:bg-[#18181B] text-[#27272A] dark:text-[#FFF9EB] font-sans antialiased">
      <div className="w-full max-w-md rounded-3xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/80 dark:border-zinc-800 shadow-2xl p-6 sm:p-8 space-y-6 animate-scale-in">
        {/* Logo + Badge MODE TEST */}
        <div className="flex flex-col items-center text-center space-y-3">
          <img
            src={isDarkMode ? '/Logo_Outlys_Fonce.png' : '/Logo_Outlys_Clair.png'}
            alt="Outlys"
            className="h-12 w-auto object-contain"
          />

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100/90 dark:bg-amber-950/60 text-[#6D2932] dark:text-amber-200 border border-amber-400/80 dark:border-amber-700/70 text-[11px] font-extrabold uppercase tracking-wider">
            <ShieldAlert className="w-3.5 h-3.5" />
            <span>MODE TEST</span>
          </span>

          <div className="space-y-1">
            <h1 className="font-serif font-bold text-xl sm:text-2xl text-[#6D2932] dark:text-[#FFF9EB]">
              Accès protégé
            </h1>
            <p className="text-xs sm:text-sm text-[#27272A]/75 dark:text-zinc-400 leading-relaxed">
              Cet espace correspond à la version de test d&apos;Outlys. Saisissez le mot de passe d&apos;accès pour continuer.
            </p>
          </div>
        </div>

        {status === 'checking' ? (
          <div className="py-8 flex flex-col items-center justify-center gap-2.5 text-xs text-[#27272A]/70 dark:text-zinc-400">
            <Loader2 className="w-6 h-6 animate-spin text-[#6D2932] dark:text-amber-300" />
            <span>Vérification de l&apos;accès en cours...</span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="test-access-password-input"
                className="block text-xs font-bold text-[#6D2932] dark:text-amber-200"
              >
                Mot de passe d&apos;accès test
              </label>
              <div className="relative">
                <input
                  id="test-access-password-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (errorMsg) setErrorMsg(null);
                  }}
                  placeholder="Entrez le mot de passe..."
                  autoFocus
                  required
                  className="w-full pl-9 pr-10 py-2.5 rounded-2xl bg-[#E8D8C4]/65 dark:bg-zinc-800 border border-[#C7B7A3] dark:border-zinc-700 text-sm text-[#27272A] dark:text-[#FFF9EB] placeholder:text-[#27272A]/45 dark:placeholder:text-zinc-500 focus:outline-none focus:ring-2 focus:ring-[#6D2932]"
                />
                <Lock className="w-4 h-4 text-[#6D2932] dark:text-amber-300 absolute left-3 top-3" />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  className="p-1.5 rounded-lg text-[#6D2932]/75 dark:text-zinc-400 hover:text-[#6D2932] absolute right-2 top-1.5 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-2xl bg-red-100 dark:bg-red-950/40 border border-red-300 dark:border-red-900/60 text-red-700 dark:text-red-300 text-xs font-semibold text-center">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={!password.trim() || submitting}
              className="w-full py-3 rounded-2xl bg-[#6D2932] text-[#FFF9EB] text-sm font-bold hover:bg-[#541C24] active:scale-[0.99] transition-all shadow-md cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Vérification...</span>
                </>
              ) : (
                <span>Accéder à la version test</span>
              )}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
