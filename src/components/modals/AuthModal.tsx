import React, { useState, useEffect } from 'react';
import {
  X,
  Lock,
  Mail,
  User,
  AtSign,
  ArrowRight,
  Sparkles,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Calendar,
  RefreshCw,
  MailCheck
} from 'lucide-react';
import { UserProfile } from '../../types';
import { api } from '../../services/api';
import { CARTOON_AVATARS } from '../../constants/avatars';
import { validatePasswordSecurity } from '../../utils/passwordValidation';
import { LegalModal, LegalDocType } from './LegalModal';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAuthSuccess: (user: UserProfile) => void;
  canClose?: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  onClose,
  onAuthSuccess,
  canClose = true,
}) => {
  if (!isOpen) return null;

  const [authMode, setAuthMode] = useState<'login' | 'register' | 'forgot-password' | 'verify-pending'>('login');
  const [emailOrHandle, setEmailOrHandle] = useState('');
  const [password, setPassword] = useState('');
  const [showLoginPassword, setShowLoginPassword] = useState(false);

  // Email verification pending screen state
  const [pendingVerifyEmail, setPendingVerifyEmail] = useState('');
  const [resendCooldown, setResendCooldown] = useState(0);
  const [resendLoading, setResendLoading] = useState(false);
  const [resendInfo, setResendInfo] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Forgot password fields
  const [forgotEmail, setForgotEmail] = useState('');
  const [forgotSuccess, setForgotSuccess] = useState<string | null>(null);

  // Register fields
  const [name, setName] = useState('');
  const [handle, setHandle] = useState('');
  const [registerEmail, setRegisterEmail] = useState('');
  const [birthDate, setBirthDate] = useState('');
  const [parentalConsent, setParentalConsent] = useState(false);
  const [registerPassword, setRegisterPassword] = useState('');
  const [showRegisterPassword, setShowRegisterPassword] = useState(false);
  const [selectedAvatar, setSelectedAvatar] = useState(CARTOON_AVATARS[0].url);
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [honeypot, setHoneypot] = useState('');

  // Calcul d'âge en temps réel (Majorité numérique RGPD)
  const userAge: number | null = (() => {
    if (!birthDate) return null;
    const parts = birthDate.split('-');
    if (parts.length !== 3) return null;
    const year = parseInt(parts[0], 10);
    const month = parseInt(parts[1], 10) - 1;
    const day = parseInt(parts[2], 10);
    const birth = new Date(year, month, day);
    if (isNaN(birth.getTime())) return null;
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const m = today.getMonth() - birth.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  })();

  // Legal Modal states
  const [legalModalOpen, setLegalModalOpen] = useState(false);
  const [legalDoc, setLegalDoc] = useState<LegalDocType>('cgu');

  const [handleAvailable, setHandleAvailable] = useState<boolean | null>(null);
  const [checkingHandle, setCheckingHandle] = useState(false);

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleForgotPasswordInstant = async (providedInput?: string) => {
    const candidate = providedInput !== undefined ? providedInput : emailOrHandle;
    const raw = typeof candidate === 'string' ? candidate.trim() : '';
    const isEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(raw) || (typeof raw.includes === 'function' && raw.includes('@') && raw.includes('.'));

    setErrorMsg(null);

    if (isEmail) {
      setForgotEmail(raw);
      setAuthMode('forgot-password');
      setLoading(true);
      setForgotSuccess('Si un compte est associé à cette adresse, un e-mail de réinitialisation de mot de passe a été envoyé.');

      try {
        const res = await api.forgotPassword(raw);
        if (res.message) {
          setForgotSuccess(res.message);
        }
      } catch (err: any) {
        const safeErr = typeof err?.message === 'string' ? err.message : (typeof err?.error === 'string' ? err.error : 'Impossible d\'envoyer le lien de réinitialisation.');
        setErrorMsg(safeErr);
      } finally {
        setLoading(false);
      }
    } else {
      setForgotEmail(typeof raw === 'string' && raw.includes('@') ? raw : '');
      setForgotSuccess(null);
      setAuthMode('forgot-password');
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgotEmail || !forgotEmail.trim()) {
      setErrorMsg('Veuillez saisir votre adresse e-mail');
      return;
    }

    setLoading(true);
    setErrorMsg(null);
    setForgotSuccess(null);

    try {
      const res = await api.forgotPassword(forgotEmail.trim());
      setForgotSuccess(res.message || 'Si un compte est associé à cette adresse, un e-mail de réinitialisation de mot de passe a été envoyé.');
    } catch (err: any) {
      const safeErr = typeof err?.message === 'string' ? err.message : (typeof err?.error === 'string' ? err.error : 'Impossible d\'envoyer le lien de réinitialisation.');
      setErrorMsg(safeErr);
    } finally {
      setLoading(false);
    }
  };

  // Debounced check for handle availability
  useEffect(() => {
    if (!handle.trim()) {
      setHandleAvailable(null);
      return;
    }
    const clean = handle.startsWith('@') ? handle.trim() : `@${handle.trim()}`;
    if (clean.length < 3) {
      setHandleAvailable(null);
      return;
    }

    setCheckingHandle(true);
    const timer = setTimeout(async () => {
      try {
        const res = await api.checkHandle(clean);
        setHandleAvailable(res.available);
        if (!res.available) {
          setErrorMsg('Ce pseudo est déjà utilisé, veuillez en choisir un autre.');
        } else if (errorMsg === 'Ce pseudo est déjà utilisé, veuillez en choisir un autre.') {
          setErrorMsg(null);
        }
      } catch {
        // Ignorer les erreurs réseau temporaires
      } finally {
        setCheckingHandle(false);
      }
    }, 400);

    return () => clearTimeout(timer);
  }, [handle]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOrHandle.trim()) {
      setErrorMsg('Veuillez saisir votre e-mail ou pseudo');
      return;
    }
    if (!password.trim()) {
      setErrorMsg('Veuillez saisir votre mot de passe');
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      console.log('[AuthModal] Submitting login request for:', emailOrHandle.trim());
      const user = await api.login(emailOrHandle.trim(), password.trim());
      onAuthSuccess(user);
      onClose();
    } catch (err: any) {
      if (err?.data?.requiresEmailVerification) {
        setPendingVerifyEmail(err.data.email || (emailOrHandle.includes('@') ? emailOrHandle.trim() : ''));
        setResendCooldown(0);
        setResendInfo(null);
        setErrorMsg(null);
        setAuthMode('verify-pending');
        return;
      }
      const safeErr = typeof err?.message === 'string' ? err.message : (typeof err?.error === 'string' ? err.error : 'Identifiants invalides ou mot de passe incorrect');
      setErrorMsg(safeErr);
    } finally {
      setLoading(false);
    }
  };

  const handleResendVerification = async () => {
    if (!pendingVerifyEmail.trim() || resendCooldown > 0 || resendLoading) return;
    setResendLoading(true);
    setErrorMsg(null);
    setResendInfo(null);
    try {
      const res = await api.resendVerificationEmail(pendingVerifyEmail.trim());
      if (res.alreadyVerified) {
        setResendInfo(res.message || 'Votre adresse e-mail est déjà confirmée. Vous pouvez vous connecter.');
        setResendCooldown(0);
      } else {
        setResendInfo(res.message || "Un nouvel e-mail de vérification vient d'être envoyé.");
        setResendCooldown(res.cooldownSeconds || 60);
      }
    } catch (err: any) {
      if (err?.data?.retryAfterSeconds) {
        setResendCooldown(Number(err.data.retryAfterSeconds) || 60);
      }
      setErrorMsg(err?.message || "Impossible de renvoyer l'e-mail pour le moment.");
    } finally {
      setResendLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();

    // Protection anti-spam Honeypot
    if (honeypot.trim()) {
      console.warn('[Anti-Spam] Tentative d’inscription automatisée bloquée via honeypot');
      return;
    }

    if (!acceptTerms) {
      setErrorMsg('Veuillez accepter les Conditions Générales d’Utilisation et la Politique de confidentialité pour créer votre compte.');
      return;
    }

    if (!name.trim() || !registerEmail.trim()) {
      setErrorMsg('Le nom et l’e-mail sont requis');
      return;
    }

    if (!handle.trim()) {
      setErrorMsg('Le pseudo est obligatoire');
      return;
    }

    const cleanHandle = handle.startsWith('@') ? handle.trim() : `@${handle.trim()}`;

    // Vérifier la disponibilité avant de soumettre
    try {
      setLoading(true);
      setErrorMsg(null);
      const check = await api.checkHandle(cleanHandle);
      if (!check.available) {
        setErrorMsg('Ce pseudo est déjà utilisé, veuillez en choisir un autre.');
        setLoading(false);
        return;
      }
    } catch {
      // Continuer
    }

    const pwdValidation = validatePasswordSecurity(registerPassword);
    if (!pwdValidation.isValid) {
      setErrorMsg(pwdValidation.errorMessage || 'Le mot de passe ne respecte pas les critères de sécurité requis');
      setLoading(false);
      return;
    }

    if (!birthDate) {
      setErrorMsg('La date de naissance est obligatoire.');
      return;
    }

    if (userAge !== null && userAge < 13) {
      setErrorMsg('Vous devez avoir au moins 13 ans pour créer un compte Outlys.');
      return;
    }

    if (userAge !== null && (userAge === 13 || userAge === 14) && !parentalConsent) {
      setErrorMsg('Veuillez confirmer l’accord de vos parents ou représentants légaux pour créer votre compte.');
      return;
    }

    try {
      const user = await api.register({
        name: name.trim(),
        firstName: name.trim(),
        lastName: '',
        handle: cleanHandle,
        email: registerEmail.trim(),
        password: registerPassword,
        avatar: selectedAvatar,
        birthDate,
        parentalConsent,
        honeypot: honeypot.trim(),
      });
      if (user?.requiresEmailVerification || user?.emailVerified === false) {
        setPendingVerifyEmail(user.email || registerEmail.trim());
        setResendCooldown(60);
        setResendInfo(null);
        setErrorMsg(null);
        setAuthMode('verify-pending');
      } else {
        onAuthSuccess(user);
        onClose();
      }
    } catch (err: any) {
      const safeErr = typeof err?.message === 'string' ? err.message : (typeof err?.error === 'string' ? err.error : 'Erreur lors de la création du compte');
      setErrorMsg(safeErr);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      {/* Backdrop */}
      <div
        id="auth-modal-backdrop"
        onClick={() => {
          if (canClose) onClose();
        }}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-fade-in"
      />

      {/* Modal Card */}
      <div
        id="auth-modal-card"
        className="relative w-full max-w-md bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-[#C7B7A3]/60 dark:border-zinc-800 p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto custom-scrollbar animate-scale-in space-y-4"
      >
        {/* Header with Close */}
        <div className="flex items-center justify-between pb-2 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-[#6D2932] dark:text-[#FFF9EB]" />
            <h3 className="text-xl font-bold text-[#6D2932] dark:text-[#FFF9EB] font-serif">
              Bienvenue sur Outlys
            </h3>
          </div>
          {canClose && (
            <button
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 text-[#27272A] dark:text-zinc-400 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Tab Switcher: Connexion / Inscription (masqué en mode mot de passe oublié ou vérification e-mail) */}
        {authMode !== 'forgot-password' && authMode !== 'verify-pending' && (
          <div className="flex items-center bg-[#E8D8C4]/60 dark:bg-zinc-800 p-1 rounded-2xl border border-[#C7B7A3]/50">
            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setErrorMsg(null);
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                authMode === 'login'
                  ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
                  : 'text-[#27272A] dark:text-zinc-300'
              }`}
            >
              Se connecter
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode('register');
                setErrorMsg(null);
              }}
              className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                authMode === 'register'
                  ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
                  : 'text-[#27272A] dark:text-zinc-300'
              }`}
            >
              Créer un compte
            </button>
          </div>
        )}

        {/* Error Feedback */}
        {errorMsg ? (
          <div className="p-3 rounded-xl bg-red-100 dark:bg-red-950/50 border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{typeof errorMsg === 'string' ? errorMsg : ((errorMsg as any)?.message || (errorMsg as any)?.error || 'Une erreur est survenue')}</span>
          </div>
        ) : null}

        {/* SCREEN 4: EMAIL VERIFICATION PENDING */}
        {authMode === 'verify-pending' && (
          <div className="space-y-4 py-2 text-center animate-fade-in">
            <div className="w-14 h-14 rounded-2xl bg-[#E8D8C4] dark:bg-zinc-800 border border-[#C7B7A3] dark:border-zinc-700 mx-auto flex items-center justify-center text-[#6D2932] dark:text-amber-300">
              <MailCheck className="w-7 h-7" />
            </div>

            <div className="space-y-1.5">
              <h4 className="text-lg font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                Confirmez votre adresse e-mail
              </h4>
              <p className="text-xs text-[#27272A]/80 dark:text-zinc-300 leading-relaxed">
                Un lien d'activation vient d'être envoyé à{' '}
                <strong className="text-[#6D2932] dark:text-amber-200">{pendingVerifyEmail}</strong>.
                Cliquez sur ce lien pour activer votre compte Outlys (pensez à vérifier vos courriers indésirables).
              </p>
            </div>

            {resendInfo && (
              <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-start gap-2 text-left">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{resendInfo}</span>
              </div>
            )}

            <button
              type="button"
              id="auth-resend-verification-btn"
              onClick={handleResendVerification}
              disabled={resendLoading || resendCooldown > 0 || !pendingVerifyEmail}
              className="w-full py-2.5 px-4 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-sm cursor-pointer disabled:opacity-50 flex items-center justify-center gap-2"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${resendLoading ? 'animate-spin' : ''}`} />
              <span>
                {resendCooldown > 0
                  ? `Renvoyer l'e-mail dans ${resendCooldown} s`
                  : "Renvoyer l'e-mail de vérification"}
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                setAuthMode('login');
                setErrorMsg(null);
                setResendInfo(null);
              }}
              className="text-xs font-bold text-[#6D2932] dark:text-amber-200 hover:underline cursor-pointer"
            >
              ← Retour à la connexion
            </button>
          </div>
        )}

        {/* FORM 1: LOGIN */}
        {authMode === 'login' && (
          <form onSubmit={handleLogin} className="space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                E-mail ou @pseudo
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={emailOrHandle}
                  onChange={(e) => setEmailOrHandle(e.target.value)}
                  placeholder="thomas.dubois@outlys.fr ou @thomas"
                  required
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs sm:text-sm text-[#27272A] dark:text-[#FFF9EB] focus:ring-2 focus:ring-[#6D2932]"
                />
                <User className="w-4 h-4 text-[#6D2932] absolute left-3 top-3" />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                Mot de passe
              </label>
              <div className="relative">
                <input
                  type={showLoginPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-9 pr-10 py-2.5 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs sm:text-sm text-[#27272A] dark:text-[#FFF9EB] focus:ring-2 focus:ring-[#6D2932]"
                />
                <Lock className="w-4 h-4 text-[#6D2932] absolute left-3 top-3" />
                <button
                  type="button"
                  onClick={() => setShowLoginPassword(!showLoginPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#27272A]/60 dark:text-zinc-400 hover:text-[#6D2932] dark:hover:text-[#FFF9EB] transition-colors cursor-pointer p-0.5"
                  title={showLoginPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  aria-label={showLoginPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showLoginPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="button"
                id="login-btn-forgot-password"
                onClick={() => handleForgotPasswordInstant()}
                className="text-[11px] text-[#6D2932] dark:text-amber-300 hover:underline font-semibold cursor-pointer"
              >
                Mot de passe oublié ?
              </button>
            </div>

            <button
              type="submit"
              disabled={loading || !emailOrHandle.trim()}
              className="w-full py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
            >
              {loading ? 'Connexion en cours...' : 'Se connecter'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* FORM 3: FORGOT PASSWORD */}
        {authMode === 'forgot-password' && (
          <div className="space-y-3.5">
            <div className="text-center">
              <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                Mot de passe oublié
              </h4>
            </div>

            {forgotSuccess ? (
              <div className="space-y-3">
                <div className="p-3 rounded-xl bg-emerald-100 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-start gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{typeof forgotSuccess === 'string' ? forgotSuccess : ((forgotSuccess as any)?.message || 'E-mail de réinitialisation envoyé.')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setForgotSuccess(null);
                  }}
                  className="w-full py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  Retour à l'accueil
                </button>
              </div>
            ) : (
              <form onSubmit={handleForgotPassword} className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                    Adresse e-mail
                  </label>
                  <div className="relative">
                    <input
                      type="email"
                      value={forgotEmail}
                      onChange={(e) => setForgotEmail(e.target.value)}
                      placeholder="thomas@exemple.com"
                      required
                      className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs sm:text-sm text-[#27272A] dark:text-[#FFF9EB] focus:ring-2 focus:ring-[#6D2932]"
                    />
                    <Mail className="w-4 h-4 text-[#6D2932] absolute left-3 top-3" />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={loading || !forgotEmail.trim()}
                  className="w-full py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {loading ? 'Envoi en cours...' : 'Envoyer le lien'}
                  <ArrowRight className="w-4 h-4" />
                </button>

                <div className="text-center pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setAuthMode('login');
                      setErrorMsg(null);
                    }}
                    className="text-xs text-[#27272A]/70 dark:text-zinc-400 hover:text-[#6D2932] dark:hover:text-[#FFF9EB] font-medium transition-colors cursor-pointer"
                  >
                    ← Retour
                  </button>
                </div>
              </form>
            )}
          </div>
        )}

        {/* FORM 2: REGISTER */}
        {authMode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-3">
            {/* Nom d'affichage unique */}
            <div>
              <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                Nom *
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Votre nom ou nom d'affichage"
                  required
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 text-xs text-[#27272A] dark:text-[#FFF9EB] focus:ring-2 focus:ring-[#6D2932]"
                />
                <User className="w-3.5 h-3.5 text-[#6D2932] absolute left-2.5 top-2.5" />
              </div>
            </div>

            {/* Pseudo @handle (Mandatory) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB]">
                  Pseudo (@handle) *
                </label>
                {handle.trim().length >= 3 && (
                  <span className="text-[10px] font-semibold">
                    {checkingHandle ? (
                      <span className="text-[#27272A]/70 dark:text-zinc-400">Vérification...</span>
                    ) : handleAvailable === true ? (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                        <CheckCircle2 className="w-3 h-3 inline" /> Disponible
                      </span>
                    ) : handleAvailable === false ? (
                      <span className="text-red-600 dark:text-red-400">Déjà pris</span>
                    ) : null}
                  </span>
                )}
              </div>
              <div className="relative">
                <input
                  type="text"
                  value={handle}
                  onChange={(e) => setHandle(e.target.value)}
                  placeholder="@thomas"
                  required
                  className={`w-full pl-8 pr-3 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border text-xs text-[#27272A] dark:text-[#FFF9EB] ${
                    handleAvailable === false
                      ? 'border-red-500 focus:ring-red-500'
                      : 'border-[#C7B7A3]/60'
                  }`}
                />
                <AtSign className="w-3.5 h-3.5 text-[#6D2932] absolute left-2.5 top-2.5" />
              </div>
            </div>

            {/* Email */}
            <div>
              <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                E-mail *
              </label>
              <div className="relative">
                <input
                  type="email"
                  value={registerEmail}
                  onChange={(e) => setRegisterEmail(e.target.value)}
                  placeholder="thomas@exemple.com"
                  required
                  className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                />
                <Mail className="w-3.5 h-3.5 text-[#6D2932] absolute left-2.5 top-2.5" />
              </div>
            </div>

            {/* Date de naissance (Conformité RGPD et Majorité Numérique) */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB]">
                  Date de naissance *
                </label>
                <span className="text-[10px] text-[#27272A]/60 dark:text-zinc-400">
                  Majorité numérique requise
                </span>
              </div>
              <div className="relative">
                <input
                  type="date"
                  id="auth-register-birthdate-input"
                  value={birthDate}
                  onChange={(e) => {
                    setBirthDate(e.target.value);
                    setErrorMsg(null);
                  }}
                  max={new Date().toISOString().split('T')[0]}
                  required
                  className={`w-full pl-8 pr-3 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border text-xs text-[#27272A] dark:text-[#FFF9EB] ${
                    userAge !== null && userAge < 13
                      ? 'border-red-500 focus:ring-red-500'
                      : 'border-[#C7B7A3]/60'
                  }`}
                />
                <Calendar className="w-3.5 h-3.5 text-[#6D2932] absolute left-2.5 top-2.5" />
              </div>

              {/* Cas 1: Moins de 13 ans (Blocage strict) */}
              {userAge !== null && userAge < 13 && (
                <div className="mt-2 p-2.5 rounded-xl bg-red-100 dark:bg-red-950/40 border border-red-300 dark:border-red-900/60 flex items-start gap-2 text-red-800 dark:text-red-300 text-xs animate-fade-in">
                  <AlertCircle className="w-4 h-4 shrink-0 text-red-600 dark:text-red-400 mt-0.5" />
                  <span className="font-semibold leading-snug">
                    Vous devez avoir au moins 13 ans pour créer un compte Outlys.
                  </span>
                </div>
              )}

              {/* Cas 2: Entre 13 et 14 ans inclus (Accord parental obligatoire) */}
              {userAge !== null && (userAge === 13 || userAge === 14) && (
                <div className="mt-2 p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-800/60 flex items-start gap-2.5 animate-fade-in">
                  <input
                    type="checkbox"
                    id="auth-register-parental-consent"
                    checked={parentalConsent}
                    onChange={(e) => setParentalConsent(e.target.checked)}
                    className="mt-0.5 w-4 h-4 rounded text-[#6D2932] accent-[#6D2932] border-[#C7B7A3] focus:ring-[#6D2932] cursor-pointer shrink-0"
                    required
                  />
                  <label
                    htmlFor="auth-register-parental-consent"
                    className="text-[11px] leading-snug text-amber-900 dark:text-amber-200 cursor-pointer select-none font-medium"
                  >
                    Je confirme avoir l'accord de mes parents ou représentants légaux pour créer un compte et accepter le traitement de mes données.
                  </label>
                </div>
              )}

              {/* Cas 3: 15 ans ou plus (Majorité numérique autonome) */}
              {userAge !== null && userAge >= 15 && (
                <div className="mt-1 flex items-center gap-1.5 text-[11px] text-emerald-700 dark:text-emerald-400 font-medium animate-fade-in">
                  <CheckCircle2 className="w-3 h-3 shrink-0" />
                  <span>Majorité numérique vérifiée ({userAge} ans)</span>
                </div>
              )}
            </div>

            {/* Password */}
            <div>
              <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                Mot de passe *
              </label>
              <div className="relative">
                <input
                  type={showRegisterPassword ? 'text' : 'password'}
                  id="auth-register-password-input"
                  value={registerPassword}
                  onChange={(e) => setRegisterPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full pl-8 pr-10 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                />
                <Lock className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300 absolute left-2.5 top-2.5" />
                <button
                  type="button"
                  onClick={() => setShowRegisterPassword(!showRegisterPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-[#27272A]/60 dark:text-zinc-400 hover:text-[#6D2932] dark:hover:text-[#FFF9EB] transition-colors cursor-pointer p-0.5"
                  title={showRegisterPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                  aria-label={showRegisterPassword ? 'Masquer le mot de passe' : 'Afficher le mot de passe'}
                >
                  {showRegisterPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>

              {/* Security Checklist (shown when typing or registering) */}
              <div className="mt-2 p-2 rounded-xl bg-[#E8D8C4]/30 dark:bg-zinc-800/40 border border-[#C7B7A3]/30 dark:border-zinc-700/50 space-y-1">
                <div className="text-[10px] font-bold text-[#6D2932] dark:text-amber-200">
                  Critères de sécurité requis :
                </div>
                <div className="grid grid-cols-2 gap-x-2 gap-y-1">
                  {validatePasswordSecurity(registerPassword).criteria.map((crit) => (
                    <div
                      key={crit.id}
                      className={`text-[10px] flex items-center gap-1 transition-colors ${
                        crit.met
                          ? 'text-emerald-700 dark:text-emerald-400 font-semibold'
                          : 'text-[#27272A]/60 dark:text-zinc-400'
                      }`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${crit.met ? 'bg-emerald-500' : 'bg-zinc-400'}`} />
                      <span>{crit.label}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Avatar choice */}
            <div>
              <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                Avatar
              </label>
              <div className="grid grid-cols-4 gap-1.5 p-2 rounded-xl bg-[#E8D8C4]/40 dark:bg-zinc-800/40 border border-[#C7B7A3]/40">
                {CARTOON_AVATARS.slice(0, 4).map((av) => (
                  <button
                    key={av.id}
                    type="button"
                    onClick={() => setSelectedAvatar(av.url)}
                    className={`p-1 rounded-xl flex items-center justify-center transition-all cursor-pointer ${
                      selectedAvatar === av.url
                        ? 'ring-2 ring-[#6D2932] bg-[#FFF9EB] dark:bg-zinc-700'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={av.url} alt={av.name} className="w-8 h-8 rounded-full object-cover" />
                  </button>
                ))}
              </div>
            </div>

            {/* Protection anti-spam par champ piège invisible (Honeypot) */}
            <div
              style={{
                position: 'absolute',
                left: '-9999px',
                top: '-9999px',
                opacity: 0,
                width: 0,
                height: 0,
                overflow: 'hidden',
                pointerEvents: 'none',
              }}
              aria-hidden="true"
            >
              <label htmlFor="auth-register-website-hp">Site web personnel (ne pas remplir)</label>
              <input
                type="text"
                id="auth-register-website-hp"
                name="website"
                tabIndex={-1}
                autoComplete="off"
                value={honeypot}
                onChange={(e) => setHoneypot(e.target.value)}
              />
            </div>

            {/* Case à cocher obligatoire d'acceptation des CGU & Confidentialité */}
            <div className="flex items-start gap-2.5 p-2.5 rounded-xl bg-[#E8D8C4]/30 dark:bg-zinc-800/50 border border-[#C7B7A3]/40">
              <input
                type="checkbox"
                id="auth-register-terms-checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="mt-0.5 w-4 h-4 rounded text-[#6D2932] accent-[#6D2932] border-[#C7B7A3] focus:ring-[#6D2932] cursor-pointer"
                required
              />
              <label
                htmlFor="auth-register-terms-checkbox"
                className="text-[11px] leading-snug text-[#27272A]/85 dark:text-zinc-300 cursor-pointer select-none"
              >
                J'accepte les{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setLegalDoc('cgu');
                    setLegalModalOpen(true);
                  }}
                  className="font-bold text-[#6D2932] dark:text-amber-300 underline underline-offset-2 hover:opacity-80 cursor-pointer"
                >
                  Conditions Générales d'Utilisation
                </button>{' '}
                et la{' '}
                <button
                  type="button"
                  onClick={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    setLegalDoc('confidentialite');
                    setLegalModalOpen(true);
                  }}
                  className="font-bold text-[#6D2932] dark:text-amber-300 underline underline-offset-2 hover:opacity-80 cursor-pointer"
                >
                  Politique de confidentialité
                </button>
                .
              </label>
            </div>

            <button
              type="submit"
              disabled={
                loading ||
                !name.trim() ||
                !handle.trim() ||
                !registerEmail.trim() ||
                !birthDate ||
                handleAvailable === false ||
                !acceptTerms ||
                (userAge !== null && userAge < 13) ||
                (userAge !== null && (userAge === 13 || userAge === 14) && !parentalConsent)
              }
              className="w-full py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              {loading ? 'Création en cours...' : 'Créer mon compte'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>

      {/* Modale de lecture dédiée aux conditions & confidentialité */}
      {Boolean(legalModalOpen) ? (
        <LegalModal
          isOpen={true}
          onClose={() => setLegalModalOpen(false)}
          initialDoc={legalDoc}
        />
      ) : null}
    </div>
  );
};
