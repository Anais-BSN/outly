import React, { useState } from 'react';
import {
  UserPlus,
  Link2,
  Copy,
  Check,
  Share2,
  CheckCircle2,
  HelpCircle,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import { api, getHostBaseUrl } from '../services/api';

interface EventGuestInviteBoxProps {
  eventId: string;
  eventTitle: string;
  initialToken?: string;
  onAddManualGuest: (name: string, status: 'going' | 'maybe') => Promise<void>;
  onTokenGenerated?: (token: string) => void;
  defaultOpen?: boolean;
}

export const EventGuestInviteBox: React.FC<EventGuestInviteBoxProps> = ({
  eventId,
  eventTitle,
  initialToken,
  onAddManualGuest,
  onTokenGenerated,
  defaultOpen = false,
}) => {
  const [isOpen, setIsOpen] = useState(defaultOpen);
  const [mode, setMode] = useState<'manual' | 'link'>('manual');

  // Manual guest state
  const [guestName, setGuestName] = useState('');
  const [guestStatus, setGuestStatus] = useState<'going' | 'maybe'>('going');
  const [isAdding, setIsAdding] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Public RSVP link state
  const [rsvpLink, setRsvpLink] = useState<string>(() =>
    initialToken ? `${getHostBaseUrl()}/rsvp/${initialToken}` : ''
  );
  const [isGeneratingLink, setIsGeneratingLink] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = guestName.trim();
    if (!trimmed || isAdding) return;

    setIsAdding(true);
    setErrorMsg(null);
    setFeedback(null);
    try {
      await onAddManualGuest(trimmed, guestStatus);
      setGuestName('');
      setFeedback(`${trimmed} a été ajouté(e) aux participants et aux frais partagés.`);
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setErrorMsg(err?.message || "Impossible d'ajouter cet invité.");
    } finally {
      setIsAdding(false);
    }
  };

  const handleGenerateLink = async () => {
    if (isGeneratingLink) return;
    setIsGeneratingLink(true);
    setErrorMsg(null);
    try {
      const res = await api.getEventRsvpLink(eventId);
      const localAwareUrl = `${getHostBaseUrl()}/rsvp/${res.token}`;
      setRsvpLink(localAwareUrl);
      if (onTokenGenerated) onTokenGenerated(res.token);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de générer le lien RSVP.');
    } finally {
      setIsGeneratingLink(false);
    }
  };

  const handleCopyLink = async () => {
    let targetUrl = rsvpLink;
    if (!targetUrl) {
      setIsGeneratingLink(true);
      try {
        const res = await api.getEventRsvpLink(eventId);
        targetUrl = `${getHostBaseUrl()}/rsvp/${res.token}`;
        setRsvpLink(targetUrl);
        if (onTokenGenerated) onTokenGenerated(res.token);
      } catch (err: any) {
        setErrorMsg(err?.message || 'Impossible de générer le lien RSVP.');
        setIsGeneratingLink(false);
        return;
      } finally {
        setIsGeneratingLink(false);
      }
    }

    try {
      await navigator.clipboard.writeText(targetUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      const input = document.createElement('input');
      input.value = targetUrl;
      document.body.appendChild(input);
      input.select();
      document.execCommand('copy');
      document.body.removeChild(input);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    }
  };

  const handleNativeShare = async () => {
    let targetUrl = rsvpLink;
    if (!targetUrl) {
      await handleGenerateLink();
      return;
    }
    if (navigator.share) {
      try {
        await navigator.share({
          title: `Invitation : ${eventTitle}`,
          text: `Tu es invité(e) à "${eventTitle}" ! Indique ta présence en un clic :`,
          url: targetUrl,
        });
      } catch {
        // User cancelled native share
      }
    } else {
      handleCopyLink();
    }
  };

  if (!isOpen) {
    return (
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="w-full py-2.5 px-3.5 rounded-2xl border border-dashed border-[#6D2932]/50 dark:border-amber-300/40 bg-[#E8D8C4]/45 dark:bg-zinc-800/60 hover:bg-[#E8D8C4]/80 dark:hover:bg-zinc-800 text-xs font-bold text-[#6D2932] dark:text-amber-200 flex items-center justify-center gap-2 transition-all cursor-pointer"
      >
        <UserPlus className="w-4 h-4" />
        <span>Ajouter un invité sans compte</span>
      </button>
    );
  }

  return (
    <div className="p-3.5 rounded-2xl bg-[#E8D8C4]/55 dark:bg-zinc-800/70 border border-[#C7B7A3] dark:border-zinc-700 space-y-3 animate-fade-in">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <UserPlus className="w-4 h-4 text-[#6D2932] dark:text-amber-300" />
          <span className="text-xs font-bold text-[#6D2932] dark:text-[#FFF9EB]">
            Ajouter un invité sans compte
          </span>
        </div>
        {!defaultOpen && (
          <button
            type="button"
            onClick={() => setIsOpen(false)}
            className="text-[11px] font-semibold text-[#27272A]/60 dark:text-zinc-400 hover:text-[#6D2932] cursor-pointer"
          >
            Fermer
          </button>
        )}
      </div>

      {/* Mode Switcher */}
      <div className="grid grid-cols-2 gap-1.5 bg-[#FFF9EB]/80 dark:bg-zinc-900 p-1 rounded-xl border border-[#C7B7A3]/50 dark:border-zinc-700">
        <button
          type="button"
          onClick={() => setMode('manual')}
          className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            mode === 'manual'
              ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
              : 'text-[#27272A] dark:text-zinc-300 hover:text-[#6D2932]'
          }`}
        >
          <UserPlus className="w-3.5 h-3.5" />
          <span>Ajout manuel rapide</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode('link');
            if (!rsvpLink) handleGenerateLink();
          }}
          className={`py-1.5 px-2.5 rounded-lg text-[11px] font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            mode === 'link'
              ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
              : 'text-[#27272A] dark:text-zinc-300 hover:text-[#6D2932]'
          }`}
        >
          <Link2 className="w-3.5 h-3.5" />
          <span>Lien RSVP public</span>
        </button>
      </div>

      {mode === 'manual' ? (
        <form onSubmit={handleManualSubmit} className="space-y-2.5">
          <p className="text-[11px] text-[#27272A]/75 dark:text-zinc-400">
            Ajoutez un proche en un clin d'œil : il sera compté dans les présences et disponible dans les frais partagés sans créer de compte.
          </p>

          <input
            type="text"
            value={guestName}
            onChange={(e) => setGuestName(e.target.value)}
            placeholder="Prénom ou nom du proche (ex: Camille)"
            required
            className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB] focus:outline-none focus:ring-2 focus:ring-[#6D2932]"
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => setGuestStatus('going')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                  guestStatus === 'going'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-[#FFF9EB] dark:bg-zinc-900 text-[#27272A] dark:text-zinc-300 border border-[#C7B7A3]/60 dark:border-zinc-700'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>J'y vais</span>
              </button>
              <button
                type="button"
                onClick={() => setGuestStatus('maybe')}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer ${
                  guestStatus === 'maybe'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-[#FFF9EB] dark:bg-zinc-900 text-[#27272A] dark:text-zinc-300 border border-[#C7B7A3]/60 dark:border-zinc-700'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Peut-être</span>
              </button>
            </div>

            <button
              type="submit"
              disabled={!guestName.trim() || isAdding}
              className="px-4 py-1.5 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-xs"
            >
              {isAdding ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
              <span>Ajouter</span>
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-2.5">
          <p className="text-[11px] text-[#27272A]/75 dark:text-zinc-400">
            Partagez ce lien léger : votre invité verra la date et le lieu, saisira son prénom et répondra « J'y vais / Peut-être / Non » en un clic.
          </p>

          {isGeneratingLink ? (
            <div className="py-3 flex items-center justify-center gap-2 text-xs text-[#6D2932] dark:text-amber-200">
              <Loader2 className="w-4 h-4 animate-spin" />
              <span>Préparation du lien d'invitation...</span>
            </div>
          ) : rsvpLink ? (
            <div className="space-y-2">
              <div className="flex items-center gap-1.5 p-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700">
                <input
                  type="text"
                  readOnly
                  value={rsvpLink}
                  onFocus={(e) => e.currentTarget.select()}
                  className="flex-1 bg-transparent text-[11px] font-medium text-[#27272A] dark:text-zinc-200 focus:outline-none truncate"
                />
                <a
                  href={rsvpLink}
                  target="_blank"
                  rel="noopener noreferrer"
                  title="Aperçu de la page RSVP"
                  className="p-1.5 rounded-lg text-[#6D2932] dark:text-amber-300 hover:bg-[#E8D8C4]/70 dark:hover:bg-zinc-800 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="flex-1 py-2 px-3 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer flex items-center justify-center gap-1.5 shadow-xs"
                >
                  {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Lien copié !' : 'Copier le lien RSVP'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleNativeShare}
                  className="py-2 px-3 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-[#6D2932] dark:text-[#FFF9EB] text-xs font-bold hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 transition-all cursor-pointer flex items-center gap-1.5"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Partager</span>
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={handleGenerateLink}
              className="w-full py-2 px-3 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer flex items-center justify-center gap-1.5"
            >
              <Link2 className="w-3.5 h-3.5" />
              <span>Générer le lien RSVP sans compte</span>
            </button>
          )}
        </div>
      )}

      {feedback && (
        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>{feedback}</span>
        </p>
      )}
      {errorMsg && (
        <p className="text-[11px] font-semibold text-red-600 dark:text-red-400">
          {errorMsg}
        </p>
      )}
    </div>
  );
};
