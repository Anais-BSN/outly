import React, { useState, useEffect } from 'react';
import {
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  HelpCircle,
  XCircle,
  ExternalLink,
  Loader2,
  Calendar,
  Sparkles,
  ArrowRight,
} from 'lucide-react';
import { PublicEventSummary } from '../types';
import { api } from '../services/api';
import { formatEventCardDate, formatEventCountdown } from '../utils/formatters';

interface PublicEventRsvpPageProps {
  token: string;
  onJoinOutlys: () => void;
}

export const PublicEventRsvpPage: React.FC<PublicEventRsvpPageProps> = ({
  token,
  onJoinOutlys,
}) => {
  const [event, setEvent] = useState<PublicEventSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const storageKey = `outlys_public_rsvp_${token}`;
  const [guestName, setGuestName] = useState<string>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      return saved?.guestName || '';
    } catch {
      return '';
    }
  });
  const [guestId, setGuestId] = useState<string | undefined>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      return saved?.guestId || undefined;
    } catch {
      return undefined;
    }
  });
  const [submittedStatus, setSubmittedStatus] = useState<'going' | 'maybe' | 'declined' | null>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || 'null');
      return saved?.status || null;
    } catch {
      return null;
    }
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setLoadError(null);
    api
      .getPublicEventByToken(token)
      .then((data) => {
        if (!active) return;
        setEvent(data);
      })
      .catch((err: any) => {
        if (!active) return;
        setLoadError(err?.message || "Ce lien d'invitation est introuvable ou expiré.");
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });
    return () => {
      active = false;
    };
  }, [token]);

  const handleRespond = async (status: 'going' | 'maybe' | 'declined') => {
    const cleanName = guestName.trim();
    if (!cleanName) {
      setValidationError('Indiquez votre prénom avant de répondre.');
      return;
    }
    if (isSubmitting) return;

    setIsSubmitting(true);
    setValidationError(null);
    try {
      const res = await api.submitPublicEventRsvp(token, {
        guestName: cleanName,
        status,
        guestId,
      });
      setGuestId(res.guestId);
      setSubmittedStatus(status);
      setEvent((prev) =>
        prev
          ? {
              ...prev,
              confirmedCount: res.confirmedCount,
              maybeCount: res.maybeCount,
            }
          : prev
      );
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            guestId: res.guestId,
            guestName: res.guestName,
            status,
          })
        );
      } catch {
        // Ignore storage errors
      }
    } catch (err: any) {
      setValidationError(err?.message || "Impossible d'enregistrer votre réponse pour le moment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FFF9EB] text-[#27272A] flex flex-col items-center justify-center p-6 space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-[#E8D8C4] flex items-center justify-center border border-[#C7B7A3]">
          <Loader2 className="w-7 h-7 text-[#6D2932] animate-spin" />
        </div>
        <p className="text-sm font-serif font-bold text-[#6D2932]">Chargement de l'invitation...</p>
      </div>
    );
  }

  if (loadError || !event) {
    return (
      <div className="min-h-screen bg-[#FFF9EB] text-[#27272A] flex flex-col items-center justify-center p-6">
        <div className="w-full max-w-md p-6 rounded-3xl bg-[#E8D8C4] border border-[#C7B7A3] text-center space-y-4 shadow-lg">
          <div className="w-12 h-12 rounded-2xl bg-[#6D2932] text-[#FFF9EB] mx-auto flex items-center justify-center">
            <Calendar className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-serif font-bold text-[#6D2932]">Invitation introuvable</h1>
          <p className="text-xs text-[#27272A]/80 leading-relaxed">
            {loadError || "Ce lien ne correspond à aucun événement actif."}
          </p>
          <button
            type="button"
            onClick={onJoinOutlys}
            className="px-5 py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer"
          >
            Découvrir Outlys
          </button>
        </div>
      </div>
    );
  }

  const countdown = formatEventCountdown(event.startDateTime, event.endDateTime, event);
  const formattedDate = formatEventCardDate(event.startDateTime, event.endDateTime, event);
  const mapsHref =
    event.gpsUrl ||
    (event.location?.trim()
      ? `https://maps.google.com/?q=${encodeURIComponent(event.location.trim())}`
      : '');

  const statusLabel =
    submittedStatus === 'going'
      ? "J'y vais"
      : submittedStatus === 'maybe'
      ? 'Peut-être'
      : submittedStatus === 'declined'
      ? 'Non'
      : '';

  return (
    <div className="min-h-screen bg-[#FFF9EB] text-[#27272A] flex flex-col items-center justify-between py-6 px-4">
      <div className="w-full max-w-lg space-y-5 my-auto">
        {/* Brand Header */}
        <div className="flex items-center justify-center gap-2">
          <span className="text-2xl font-serif font-bold tracking-tight text-[#6D2932]">Outlys</span>
          <span className="px-2.5 py-0.5 rounded-full bg-[#E8D8C4] border border-[#C7B7A3] text-[10px] font-bold text-[#6D2932]">
            Invitation
          </span>
        </div>

        {/* Event Card */}
        <div className="rounded-3xl overflow-hidden bg-[#E8D8C4] border border-[#C7B7A3] shadow-xl">
          {/* Cover Image */}
          <div className="relative h-44 sm:h-52 w-full bg-[#6D2932]">
            {event.bannerImage ? (
              <img
                src={event.bannerImage}
                alt={event.title}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#6D2932] via-[#541C24] to-[#3B1218]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent" />

            <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2">
              {countdown.label ? (
                <span className="px-3 py-1 rounded-full text-xs font-bold bg-[#FFF9EB]/95 text-[#6D2932] border border-[#C7B7A3] shadow-sm">
                  {countdown.label}
                </span>
              ) : (
                <span />
              )}

              <span className="px-3 py-1 rounded-full text-xs font-bold bg-black/55 text-[#FFF9EB] backdrop-blur-xs border border-white/20 flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-[#E8D8C4]" />
                <span>{`${event.confirmedCount} confirmé${event.confirmedCount > 1 ? 's' : ''}`}</span>
              </span>
            </div>

            <div className="absolute bottom-3.5 left-4 right-4 text-white">
              <p className="text-[11px] font-semibold text-[#E8D8C4] uppercase tracking-wider">
                {event.groupName}
              </p>
              <h1 className="text-xl sm:text-2xl font-serif font-bold text-[#FFF9EB] leading-tight mt-0.5">
                {event.title}
              </h1>
              <p className="text-xs text-[#E8D8C4]/90 mt-0.5">
                Organisé par {event.organizerName}
              </p>
            </div>
          </div>

          {/* Event Details & RSVP Form */}
          <div className="p-5 space-y-4">
            {/* Date & Location */}
            <div className="space-y-2.5">
              <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#FFF9EB] border border-[#C7B7A3]/60">
                <Clock className="w-4 h-4 text-[#6D2932] shrink-0" />
                <span className="text-xs sm:text-sm font-bold text-[#27272A]">
                  {formattedDate}
                </span>
              </div>

              {event.location && event.location.trim() && (
                <a
                  href={mapsHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#FFF9EB] border border-[#C7B7A3]/60 hover:border-[#6D2932] transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <MapPin className="w-4 h-4 text-[#6D2932] shrink-0" />
                    <span className="text-xs sm:text-sm font-bold text-[#27272A] truncate">
                      {event.location}
                    </span>
                  </div>
                  <ExternalLink className="w-3.5 h-3.5 text-[#6D2932] shrink-0" />
                </a>
              )}

              {event.description && event.description.trim() && (
                <p className="text-xs text-[#27272A]/80 leading-relaxed bg-[#FFF9EB]/65 p-3 rounded-2xl border border-[#C7B7A3]/40 whitespace-pre-line">
                  {event.description}
                </p>
              )}
            </div>

            {/* Guest Name & 1-Click RSVP */}
            <div className="pt-3 border-t border-[#C7B7A3]/60 space-y-3">
              <div>
                <label className="block text-xs font-bold text-[#6D2932] mb-1.5">
                  Votre prénom (sans création de compte)
                </label>
                <input
                  type="text"
                  value={guestName}
                  onChange={(e) => {
                    setGuestName(e.target.value);
                    if (validationError) setValidationError(null);
                  }}
                  placeholder="Ex: Lucas, Camille..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#FFF9EB] border border-[#C7B7A3] text-sm font-medium text-[#27272A] focus:outline-none focus:ring-2 focus:ring-[#6D2932]"
                />
              </div>

              {validationError && (
                <p className="text-xs font-semibold text-red-700">{validationError}</p>
              )}

              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleRespond('going')}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60 ${
                    submittedStatus === 'going'
                      ? 'bg-emerald-600 text-white shadow-md ring-2 ring-emerald-700/30'
                      : 'bg-[#FFF9EB] text-[#27272A] hover:bg-emerald-50 border border-[#C7B7A3]/70'
                  }`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>J'y vais</span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleRespond('maybe')}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60 ${
                    submittedStatus === 'maybe'
                      ? 'bg-amber-600 text-white shadow-md ring-2 ring-amber-700/30'
                      : 'bg-[#FFF9EB] text-[#27272A] hover:bg-amber-50 border border-[#C7B7A3]/70'
                  }`}
                >
                  <HelpCircle className="w-4 h-4" />
                  <span>Peut-être</span>
                </button>

                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => handleRespond('declined')}
                  className={`py-2.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer disabled:opacity-60 ${
                    submittedStatus === 'declined'
                      ? 'bg-zinc-600 text-white shadow-md ring-2 ring-zinc-700/30'
                      : 'bg-[#FFF9EB] text-[#27272A] hover:bg-zinc-200 border border-[#C7B7A3]/70'
                  }`}
                >
                  <XCircle className="w-4 h-4" />
                  <span>Non</span>
                </button>
              </div>

              {submittedStatus && (
                <div className="p-3 rounded-2xl bg-[#FFF9EB] border border-[#6D2932]/25 text-center space-y-1 animate-fade-in">
                  <p className="text-xs font-bold text-[#6D2932]">
                    Merci {guestName.trim()} ! Votre réponse « {statusLabel} » est enregistrée.
                  </p>
                  <p className="text-[11px] text-[#27272A]/70">
                    Vous pouvez modifier votre choix à tout moment sur cette page.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Discreet Join Outlys Button */}
        <div className="text-center pt-1">
          <button
            type="button"
            onClick={onJoinOutlys}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E8D8C4]/65 hover:bg-[#E8D8C4] border border-[#C7B7A3]/80 text-xs font-semibold text-[#6D2932] transition-all cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Rejoindre Outlys pour suivre le groupe et les photos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <p className="text-[11px] text-[#27272A]/50 pt-6">
        Outlys — Organisez vos sorties entre amis simplement
      </p>
    </div>
  );
};
