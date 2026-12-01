import React, { useState } from 'react';
import {
  X,
  HelpCircle,
  Mail,
  ChevronDown,
  ChevronUp,
  MessageCircleQuestion,
  Ban,
  UserCheck,
} from 'lucide-react';
import { BlockedUser } from '../../types';

interface ContactFaqModalProps {
  isOpen: boolean;
  onClose: () => void;
  blockedUsers?: BlockedUser[];
  onUnblockUser?: (blockedId: string) => void;
}

const FAQ_ITEMS = [
  {
    q: 'Comment inviter des amis avec ou sans compte ?',
    a: "Pour inviter un ami ayant un compte Outlys, cliquez sur « Inviter » dans votre groupe pour partager le lien d'invitation ou rechercher son @pseudo. Si un proche n'a pas de compte, ouvrez une sortie dans l'Agenda puis utilisez « Ajouter un invité sans compte » : vous pouvez soit entrer son prénom manuellement, soit lui envoyer un lien RSVP public pour qu'il réponde en un clic.",
  },
  {
    q: 'Comment fonctionne le partage des frais ?',
    a: "Dans l'onglet Partage des frais, ajoutez chaque dépense en indiquant qui a payé et qui participe (y compris les invités sans compte). Outlys tient compte du nombre de parts défini sur chaque profil et calcule automatiquement qui doit combien à qui pour équilibrer les comptes en un minimum de virements.",
  },
  {
    q: 'Mes groupes et mes photos sont-ils vraiment privés ?',
    a: "Oui. Seuls les membres invités dans votre groupe peuvent voir les discussions, les dépenses, les tâches et la galerie. Si vous partagez un lien RSVP public pour un événement, celui-ci affiche uniquement le titre, la date et le lieu de la sortie. Outlys n'affiche aucune publicité et ne revend jamais vos données.",
  },
  {
    q: 'Pourquoi dois-je vérifier mon adresse e-mail ?',
    a: "La vérification d'e-mail lors de la création d'un nouveau compte protège vos groupes contre les faux profils et garantit que vous pourrez recevoir vos invitations, rappels de sorties ou réinitialiser votre mot de passe en toute sécurité.",
  },
  {
    q: 'Comment signaler un contenu ou bloquer quelqu’un ?',
    a: "Un bouton « Signaler » est accessible directement sur chaque événement, message du chat (menu contextuel), photo de la galerie et profil membre. Vous pouvez également choisir « Bloquer cet utilisateur » pour masquer immédiatement tous ses messages et contenus dans votre espace.",
  },
  {
    q: 'Comment supprimer mon compte et toutes mes données ?',
    a: "Rendez-vous dans « Mon profil », puis tout en bas dans la zone « Suppression du compte ». L'effacement est immédiat et définitif. Pour toute autre demande liée au RGPD, vous pouvez nous écrire à contact@outlys.fr.",
  },
];

export const ContactFaqModal: React.FC<ContactFaqModalProps> = ({
  isOpen,
  onClose,
  blockedUsers = [],
  onUnblockUser,
}) => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div
        onClick={onClose}
        className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-fade-in"
      />

      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="contact-faq-modal-title"
        className="relative w-full max-w-lg bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-[#C7B7A3]/70 dark:border-zinc-800 p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto custom-scrollbar animate-scale-in space-y-5"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-[#6D2932] text-[#FFF9EB] shadow-xs">
              <MessageCircleQuestion className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="contact-faq-modal-title"
                className="text-lg font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]"
              >
                Contact & Aide
              </h3>
              <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                Une question ? Notre équipe est là pour vous aider.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer Contact et Aide"
            className="p-1.5 rounded-full hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 text-[#27272A] dark:text-zinc-400 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Contact Card */}
        <div className="p-4 rounded-2xl bg-[#E8D8C4]/70 dark:bg-zinc-800/80 border border-[#C7B7A3] dark:border-zinc-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="space-y-0.5">
            <h4 className="text-sm font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
              Besoin d’un coup de main ?
            </h4>
            <p className="text-xs text-[#27272A]/80 dark:text-zinc-300">
              Écrivez-nous directement à <strong>contact@outlys.fr</strong> pour toute question, suggestion ou demande RGPD.
            </p>
          </div>
          <a
            href="mailto:contact@outlys.fr?subject=Aide%20%26%20Contact%20Outlys"
            className="px-4 py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-xs inline-flex items-center justify-center gap-1.5 shrink-0"
          >
            <Mail className="w-4 h-4" />
            <span>Nous écrire</span>
          </a>
        </div>

        {/* FAQ Accordion */}
        <div className="space-y-2.5">
          <div className="flex items-center gap-1.5 px-1">
            <HelpCircle className="w-4 h-4 text-[#6D2932] dark:text-amber-300" />
            <h4 className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
              Questions fréquentes (FAQ)
            </h4>
          </div>

          <div className="space-y-2">
            {FAQ_ITEMS.map((item, idx) => {
              const isExpanded = openIndex === idx;
              return (
                <div
                  key={idx}
                  className="rounded-2xl border border-[#C7B7A3]/60 dark:border-zinc-800 bg-white/80 dark:bg-zinc-900/70 overflow-hidden transition-all"
                >
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isExpanded ? null : idx)}
                    className="w-full px-4 py-3 text-left flex items-center justify-between gap-2 text-xs font-bold text-[#6D2932] dark:text-[#FFF9EB] hover:bg-[#E8D8C4]/40 dark:hover:bg-zinc-800/60 transition-colors cursor-pointer"
                  >
                    <span>{item.q}</span>
                    {isExpanded ? (
                      <ChevronUp className="w-4 h-4 shrink-0 opacity-75" />
                    ) : (
                      <ChevronDown className="w-4 h-4 shrink-0 opacity-75" />
                    )}
                  </button>
                  {isExpanded && (
                    <div className="px-4 pb-3.5 pt-1 text-xs text-[#27272A]/85 dark:text-zinc-300 leading-relaxed border-t border-[#C7B7A3]/30 dark:border-zinc-800">
                      {item.a}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Utilisateurs bloqués (si présents) */}
        {blockedUsers.length > 0 && onUnblockUser && (
          <div className="p-3.5 rounded-2xl bg-[#E8D8C4]/40 dark:bg-zinc-900/70 border border-[#C7B7A3]/60 dark:border-zinc-800 space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-bold text-[#6D2932] dark:text-amber-200">
              <Ban className="w-3.5 h-3.5" />
              <span>Utilisateurs bloqués ({blockedUsers.length})</span>
            </div>
            <div className="space-y-1.5">
              {blockedUsers.map((b) => (
                <div
                  key={b.blockedId}
                  className="flex items-center justify-between gap-2 p-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-800 border border-[#C7B7A3]/50 dark:border-zinc-700 text-xs"
                >
                  <span className="font-semibold text-[#27272A] dark:text-[#FFF9EB] truncate">
                    {b.blockedName || 'Utilisateur'}
                  </span>
                  <button
                    type="button"
                    onClick={() => onUnblockUser(b.blockedId)}
                    className="px-2.5 py-1 rounded-lg bg-[#E8D8C4] dark:bg-zinc-700 text-[#6D2932] dark:text-amber-200 text-[11px] font-bold hover:bg-[#C7B7A3] transition-colors cursor-pointer flex items-center gap-1 shrink-0"
                  >
                    <UserCheck className="w-3 h-3" />
                    <span>Débloquer</span>
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Footer */}
        <div className="pt-2 border-t border-[#C7B7A3]/40 dark:border-zinc-800 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
