import React, { useState, useEffect } from 'react';
import {
  CheckCircle2,
  AlertCircle,
  Loader2,
  Mail,
  RefreshCw,
  ArrowRight,
} from 'lucide-react';
import { UserProfile } from '../types';
import { api } from '../services/api';

interface VerifyEmailPageProps {
  token: string;
  onVerified: (user?: UserProfile) => void;
  onGoHome: () => void;
}

export const VerifyEmailPage: React.FC<VerifyEmailPageProps> = ({
  token,
  onVerified,
  onGoHome,
}) => {
  const [status, setStatus] = useState<'loading' | 'success' | 'error'>('loading');
  const [message, setMessage] = useState<string>('');
  const [verifiedUser, setVerifiedUser] = useState<UserProfile | undefined>(undefined);
  const [resendEmail, setResendEmail] = useState<string>('');
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [resendSending, setResendSending] = useState<boolean>(false);
  const [resendFeedback, setResendFeedback] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    setStatus('loading');
    api
      .verifyEmail(token)
      .then((res) => {
        if (!active) return;
        setStatus('success');
        setMessage(res.message || 'Votre adresse e-mail est confirmée !');
        setVerifiedUser(res.user);
      })
      .catch((err: any) => {
        if (!active) return;
        setStatus('error');
        setMessage(err?.message || 'Ce lien de vérification est invalide ou expiré.');
        if (err?.data?.email) {
          setResendEmail(err.data.email);
        }
      });

    return () => {
      active = false;
    };
  }, [token]);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resendEmail.trim() || resendCooldown > 0 || resendSending) return;
    setResendSending(true);
    setResendFeedback(null);
    try {
      const res = await api.resendVerificationEmail(resendEmail.trim());
      setResendFeedback({
        text: res.message || "Un nouvel e-mail de vérification vient d'être envoyé.",
        isError: false,
      });
      setResendCooldown(res.cooldownSeconds || 60);
    } catch (err: any) {
      if (err?.data?.retryAfterSeconds) {
        setResendCooldown(Number(err.data.retryAfterSeconds) || 60);
      }
      setResendFeedback({
        text: err?.message || "Impossible de renvoyer l'e-mail pour le moment.",
        isError: true,
      });
    } finally {
      setResendSending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFF9EB] dark:bg-[#18181B] text-[#27272A] dark:text-[#FFF9EB] flex flex-col items-center justify-center p-4">
      <div className="w-full max-w-md rounded-3xl bg-[#E8D8C4] dark:bg-[#27272A] border border-[#C7B7A3] dark:border-zinc-700 p-6 sm:p-8 shadow-xl space-y-5 text-center animate-scale-in">
        <div className="text-2xl font-serif font-bold text-[#6D2932] dark:text-[#FFF9EB]">
          Outlys
        </div>

        {status === 'loading' && (
          <div className="py-6 space-y-3">
            <div className="w-14 h-14 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800 border border-[#C7B7A3] mx-auto flex items-center justify-center">
              <Loader2 className="w-7 h-7 text-[#6D2932] dark:text-amber-300 animate-spin" />
            </div>
            <h1 className="text-lg font-serif font-bold text-[#6D2932] dark:text-[#FFF9EB]">
              Vérification de votre adresse e-mail...
            </h1>
            <p className="text-xs text-[#27272A]/75 dark:text-zinc-400">
              Un instant, nous activons votre compte Outlys.
            </p>
          </div>
        )}

        {status === 'success' && (
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-8 h-8 text-emerald-600 dark:text-emerald-400" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-serif font-bold text-[#6D2932] dark:text-[#FFF9EB]">
                Compte confirmé !
              </h1>
              <p className="text-xs sm:text-sm text-[#27272A]/85 dark:text-zinc-300 leading-relaxed">
                {message}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onVerified(verifiedUser)}
              className="w-full py-3 px-5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs sm:text-sm font-bold hover:bg-[#541C24] transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Accéder à mon espace Outlys</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {status === 'error' && (
          <div className="space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-amber-100 dark:bg-amber-950/50 border border-amber-300 dark:border-amber-800 mx-auto flex items-center justify-center">
              <AlertCircle className="w-8 h-8 text-amber-700 dark:text-amber-300" />
            </div>
            <div className="space-y-1.5">
              <h1 className="text-xl font-serif font-bold text-[#6D2932] dark:text-[#FFF9EB]">
                Lien expiré ou invalide
              </h1>
              <p className="text-xs sm:text-sm text-[#27272A]/85 dark:text-zinc-300 leading-relaxed">
                {message}
              </p>
            </div>

            <form onSubmit={handleResend} className="space-y-2.5 text-left pt-2">
              <label className="block text-[11px] font-bold text-[#6D2932] dark:text-amber-200">
                Recevoir un nouveau lien de confirmation
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={resendEmail}
                  onChange={(e) => setResendEmail(e.target.value)}
                  placeholder="votre.email@exemple.com"
                  required
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3] dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                />
                <Mail className="w-4 h-4 text-[#6D2932] dark:text-amber-300 absolute left-3 top-2.5" />
              </div>

              {resendFeedback && (
                <p
                  className={`text-xs font-semibold ${
                    resendFeedback.isError
                      ? 'text-red-700 dark:text-red-400'
                      : 'text-emerald-700 dark:text-emerald-400'
                  }`}
                >
                  {resendFeedback.text}
                </p>
              )}

              <button
                type="submit"
                disabled={resendSending || resendCooldown > 0 || !resendEmail.trim()}
                className="w-full py-2.5 px-4 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer disabled:opacity-50 flex items-center justify-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${resendSending ? 'animate-spin' : ''}`} />
                <span>
                  {resendCooldown > 0
                    ? `Renvoyer dans ${resendCooldown} s`
                    : "Renvoyer l'e-mail de vérification"}
                </span>
              </button>
            </form>

            <button
              type="button"
              onClick={onGoHome}
              className="text-xs font-bold text-[#6D2932] dark:text-amber-200 hover:underline cursor-pointer"
            >
              Retour à la connexion
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
