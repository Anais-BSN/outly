import React, { useState, useEffect } from 'react';
import {
  X,
  Flag,
  Ban,
  CheckCircle2,
  Loader2,
  AlertTriangle,
} from 'lucide-react';
import { ReportReason, ReportTargetType, UserProfile } from '../../types';
import { api } from '../../services/api';

export interface ReportTarget {
  targetType: ReportTargetType;
  targetId: string;
  targetUserId?: string | null;
  targetUserName?: string;
  targetLabel: string;
  groupId?: string | null;
}

interface ReportModalProps {
  target: ReportTarget | null;
  currentUser: UserProfile | null;
  onClose: () => void;
  onBlockUser?: (userId: string, userName: string) => Promise<void> | void;
}

const REPORT_REASONS: Array<{ id: ReportReason; label: string; description: string }> = [
  { id: 'inappropriate', label: 'Contenu inapproprié', description: 'Image, texte ou lien choquant ou non autorisé' },
  { id: 'harassment', label: 'Harcèlement', description: 'Propos blessants, menaces ou intimidation' },
  { id: 'spam', label: 'Spam', description: 'Publicité non sollicitée ou messages répétitifs' },
  { id: 'fake_profile', label: 'Faux profil', description: 'Usurpation d’identité ou compte suspect' },
  { id: 'other', label: 'Autre', description: 'Autre problème nécessitant une vérification' },
];

const TARGET_TYPE_LABELS: Record<ReportTargetType, string> = {
  event: 'cet événement',
  message: 'ce message',
  photo: 'cette photo',
  user: 'ce membre',
};

export const ReportModal: React.FC<ReportModalProps> = ({
  target,
  currentUser,
  onClose,
  onBlockUser,
}) => {
  const [reason, setReason] = useState<ReportReason>('inappropriate');
  const [comment, setComment] = useState('');
  const [alsoBlock, setAlsoBlock] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (target) {
      setReason('inappropriate');
      setComment('');
      setAlsoBlock(false);
      setSubmitting(false);
      setSubmitted(false);
      setErrorMsg(null);
    }
  }, [target]);

  if (!target || !currentUser) return null;

  const canBlockTargetUser =
    Boolean(onBlockUser) &&
    Boolean(target.targetUserId) &&
    target.targetUserId !== currentUser.id &&
    !String(target.targetUserId).startsWith('user-virt-');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    setSubmitting(true);
    setErrorMsg(null);

    try {
      await api.createReport({
        reporterId: currentUser.id,
        reporterName: currentUser.name || currentUser.firstName || 'Membre',
        targetType: target.targetType,
        targetId: target.targetId,
        targetUserId: target.targetUserId || null,
        targetLabel: target.targetLabel,
        groupId: target.groupId || null,
        reason,
        comment: comment.trim(),
      });

      if (alsoBlock && canBlockTargetUser && target.targetUserId && onBlockUser) {
        await onBlockUser(target.targetUserId, target.targetUserName || 'Utilisateur');
      }

      setSubmitted(true);
    } catch (err: any) {
      setErrorMsg(err?.message || "Impossible d'envoyer le signalement pour le moment.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-fade-in"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="report-modal-title"
        className="relative w-full max-w-md bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-[#C7B7A3]/70 dark:border-zinc-800 p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto custom-scrollbar animate-scale-in space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-[#6D2932] text-[#FFF9EB]">
              <Flag className="w-4 h-4" />
            </div>
            <div>
              <h3
                id="report-modal-title"
                className="text-base sm:text-lg font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]"
              >
                Signaler {TARGET_TYPE_LABELS[target.targetType]}
              </h3>
              <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400 truncate max-w-[230px]">
                {target.targetLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer"
            className="p-1.5 rounded-full hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 text-[#27272A] dark:text-zinc-400 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {submitted ? (
          <div className="py-4 text-center space-y-3 animate-fade-in">
            <div className="w-12 h-12 rounded-2xl bg-emerald-100 dark:bg-emerald-950/60 border border-emerald-300 dark:border-emerald-800 mx-auto flex items-center justify-center">
              <CheckCircle2 className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />
            </div>
            <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
              Signalement enregistré
            </h4>
            <p className="text-xs text-[#27272A]/80 dark:text-zinc-300 leading-relaxed">
              Merci pour votre vigilance. Notre équipe de modération examinera ce signalement rapidement.
              {alsoBlock && ' Les contenus de cet utilisateur sont désormais masqués pour vous.'}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-6 py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer"
            >
              Fermer
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-[#6D2932] dark:text-amber-200">
                Motif du signalement
              </label>
              <div className="space-y-1.5">
                {REPORT_REASONS.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => setReason(r.id)}
                    className={`w-full p-2.5 rounded-2xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                      reason === r.id
                        ? 'bg-[#6D2932] text-[#FFF9EB] border-[#6D2932] shadow-xs'
                        : 'bg-[#E8D8C4]/50 dark:bg-zinc-900 border-[#C7B7A3]/60 dark:border-zinc-800 text-[#27272A] dark:text-zinc-200 hover:border-[#6D2932]/60'
                    }`}
                  >
                    <div>
                      <span className="text-xs font-bold block">{r.label}</span>
                      <span
                        className={`text-[10px] block ${
                          reason === r.id ? 'text-[#E8D8C4]' : 'text-[#27272A]/65 dark:text-zinc-400'
                        }`}
                      >
                        {r.description}
                      </span>
                    </div>
                    <span
                      className={`w-4 h-4 rounded-full border-2 shrink-0 flex items-center justify-center ${
                        reason === r.id ? 'border-[#FFF9EB] bg-[#FFF9EB]/20' : 'border-[#C7B7A3]'
                      }`}
                    >
                      {reason === r.id && <span className="w-2 h-2 rounded-full bg-[#FFF9EB]" />}
                    </span>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                Précisions (facultatif)
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows={2}
                maxLength={600}
                placeholder="Ajoutez un contexte si utile pour l'équipe de modération..."
                className="w-full px-3 py-2 rounded-xl bg-[#E8D8C4]/55 dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB] focus:outline-none focus:ring-2 focus:ring-[#6D2932]"
              />
            </div>

            {canBlockTargetUser && (
              <label className="flex items-start gap-2.5 p-3 rounded-2xl bg-red-50/80 dark:bg-red-950/25 border border-red-200 dark:border-red-900/40 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alsoBlock}
                  onChange={(e) => setAlsoBlock(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded accent-[#6D2932] cursor-pointer"
                />
                <div className="text-xs">
                  <span className="font-bold text-red-700 dark:text-red-300 flex items-center gap-1">
                    <Ban className="w-3.5 h-3.5" />
                    <span>Bloquer aussi {target.targetUserName || 'cet utilisateur'}</span>
                  </span>
                  <span className="text-[11px] text-red-600/80 dark:text-red-300/75 block mt-0.5">
                    Ses messages et contenus seront masqués immédiatement pour vous.
                  </span>
                </div>
              </label>
            )}

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-red-100 dark:bg-red-950/50 border border-red-300 text-red-700 dark:text-red-300 text-xs font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-[#E8D8C4]/70 dark:bg-zinc-800 text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] hover:bg-[#E8D8C4] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="px-5 py-2 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
              >
                {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                <span>Envoyer le signalement</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
