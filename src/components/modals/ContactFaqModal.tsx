import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  X,
  HelpCircle,
  Mail,
  ChevronDown,
  ChevronUp,
  MessageCircleQuestion,
  Ban,
  UserCheck,
  MessageSquare,
  ArrowLeft,
  Send,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { BlockedUser, SupportMessage, UserProfile } from '../../types';
import { api } from '../../services/api';
import { realtimeService } from '../../services/realtime';
import { formatDateTime } from '../../utils/formatters';

interface ContactFaqModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser?: UserProfile | null;
  initialMode?: 'faq' | 'messages';
  blockedUsers?: BlockedUser[];
  onUnblockUser?: (blockedId: string) => void;
}

const OFFICIAL_EMAIL = 'boisson.ana@gmail.com';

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
    a: `Rendez-vous dans « Mon profil », puis tout en bas dans la zone « Suppression du compte ». L'effacement est immédiat et définitif. Pour toute autre demande liée au RGPD, vous pouvez nous écrire depuis la messagerie intégrée ou à ${OFFICIAL_EMAIL}.`,
  },
];

export const ContactFaqModal: React.FC<ContactFaqModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  initialMode = 'faq',
  blockedUsers = [],
  onUnblockUser,
}) => {
  const [mode, setMode] = useState<'faq' | 'messages'>(initialMode);
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const canUseMessaging = Boolean(currentUser?.id && currentUser.id !== 'user-me' && currentUser.id !== 'temp');

  const loadMessages = useCallback(async () => {
    if (!canUseMessaging || !currentUser?.id) return;
    setLoadingMessages(true);
    setErrorMsg(null);
    try {
      const list = await api.getSupportMessages(currentUser.id);
      if (Array.isArray(list)) {
        setMessages(list);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Impossible de charger vos échanges pour le moment.');
    } finally {
      setLoadingMessages(false);
    }
  }, [canUseMessaging, currentUser?.id]);

  useEffect(() => {
    if (isOpen) {
      setMode(initialMode);
      setErrorMsg(null);
      if (canUseMessaging) {
        loadMessages();
      }
    }
  }, [isOpen, initialMode, canUseMessaging, loadMessages]);

  useEffect(() => {
    if (!isOpen || !canUseMessaging || !currentUser?.id) return;
    const unsubscribe = realtimeService.subscribe((event) => {
      if (event.type === 'support:message' && event.data) {
        const incoming = event.data as SupportMessage;
        if (incoming.userId === currentUser.id) {
          setMessages((prev) => {
            if (prev.some((m) => m.id === incoming.id)) return prev;
            return [...prev, incoming];
          });
        }
      }
    });
    return () => {
      unsubscribe();
    };
  }, [isOpen, canUseMessaging, currentUser?.id]);

  useEffect(() => {
    if (mode === 'messages') {
      requestAnimationFrame(() => {
        messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
    }
  }, [mode, messages.length]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const trimmed = draft.trim();
    if (!trimmed || !canUseMessaging || !currentUser?.id || sending) return;

    setSending(true);
    setErrorMsg(null);
    try {
      const created = await api.sendSupportMessage(currentUser.id, trimmed);
      setDraft('');
      if (created && created.id) {
        setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      } else {
        await loadMessages();
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Erreur lors de l’envoi du message.');
    } finally {
      setSending(false);
    }
  };

  if (!isOpen) return null;

  const unreadAdminCount = messages.filter((m) => m.senderRole === 'admin' && !m.readByUser).length;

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
        className="relative w-full max-w-lg bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-[#C7B7A3]/70 dark:border-zinc-800 p-5 sm:p-6 z-10 max-h-[90vh] flex flex-col overflow-hidden animate-scale-in"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800 shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            {mode === 'messages' ? (
              <button
                type="button"
                onClick={() => setMode('faq')}
                aria-label="Retour à la FAQ"
                className="p-2 rounded-2xl bg-[#E8D8C4] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-200 hover:bg-[#C7B7A3]/70 transition-colors cursor-pointer shrink-0"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            ) : (
              <div className="p-2 rounded-2xl bg-[#6D2932] text-[#FFF9EB] shadow-xs shrink-0">
                <MessageCircleQuestion className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <h3
                id="contact-faq-modal-title"
                className="text-lg font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB] truncate"
              >
                {mode === 'messages' ? 'Messagerie Support' : 'Contact & Aide'}
              </h3>
              <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400 truncate">
                {mode === 'messages'
                  ? "Discutez directement avec l'équipe Outlys"
                  : 'Une question ? Notre équipe est là pour vous aider.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer Contact et Aide"
            className="p-1.5 rounded-full hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 text-[#27272A] dark:text-zinc-400 transition-colors cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Messagerie intégrée */}
        {mode === 'messages' ? (
          <div className="flex-1 flex flex-col min-h-0 pt-4 space-y-3">
            {/* Info e-mail alternatif */}
            <div className="px-3.5 py-2 rounded-2xl bg-[#E8D8C4]/55 dark:bg-zinc-900/70 border border-[#C7B7A3]/60 dark:border-zinc-800 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#27272A]/80 dark:text-zinc-300 shrink-0">
              <span>Vos échanges restent privés entre vous et l'équipe Outlys.</span>
              <a
                href={`mailto:${OFFICIAL_EMAIL}?subject=Aide%20%26%20Contact%20Outlys`}
                className="font-bold text-[#6D2932] dark:text-amber-300 hover:underline inline-flex items-center gap-1"
              >
                <Mail className="w-3 h-3" />
                <span>{OFFICIAL_EMAIL}</span>
              </a>
            </div>

            {errorMsg && (
              <div className="p-2.5 rounded-xl bg-red-100 dark:bg-red-950/40 border border-red-300 dark:border-red-900 text-red-700 dark:text-red-300 text-xs font-medium shrink-0">
                {errorMsg}
              </div>
            )}

            {/* Historique des messages */}
            <div className="flex-1 overflow-y-auto custom-scrollbar space-y-3 pr-1 min-h-[220px] max-h-[46vh]">
              {loadingMessages && messages.length === 0 ? (
                <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-[#27272A]/60 dark:text-zinc-400">
                  <Loader2 className="w-5 h-5 animate-spin text-[#6D2932] dark:text-amber-300" />
                  <span>Chargement de vos échanges...</span>
                </div>
              ) : messages.length === 0 ? (
                <div className="py-10 px-4 text-center rounded-2xl bg-[#E8D8C4]/35 dark:bg-zinc-900/60 border border-dashed border-[#C7B7A3] dark:border-zinc-700 space-y-2">
                  <MessageSquare className="w-7 h-7 text-[#6D2932]/70 dark:text-amber-300/70 mx-auto" />
                  <p className="text-xs font-bold text-[#6D2932] dark:text-[#FFF9EB]">
                    Démarrez une conversation avec Outlys
                  </p>
                  <p className="text-[11px] text-[#27272A]/75 dark:text-zinc-400 leading-relaxed">
                    Posez votre question, partagez une idée ou signalez un souci ci-dessous. La réponse de notre équipe apparaîtra directement ici et vous recevrez une notification.
                  </p>
                </div>
              ) : (
                messages.map((msg) => {
                  const isUser = msg.senderRole === 'user';
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[85%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                          isUser
                            ? 'bg-[#6D2932] text-[#FFF9EB] rounded-br-sm'
                            : 'bg-white dark:bg-zinc-800 text-[#27272A] dark:text-[#FFF9EB] border border-[#C7B7A3]/60 dark:border-zinc-700 rounded-bl-sm'
                        }`}
                      >
                        {!isUser && (
                          <div className="flex items-center gap-1 text-[10px] font-bold text-[#6D2932] dark:text-amber-300 mb-1">
                            <ShieldCheck className="w-3 h-3" />
                            <span>{msg.senderName || 'Équipe Outlys'}</span>
                          </div>
                        )}
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      </div>
                      <span className="text-[10px] text-[#27272A]/55 dark:text-zinc-500 mt-1 px-1">
                        {formatDateTime(msg.createdAt) || ''}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Champ d'envoi */}
            {canUseMessaging ? (
              <form
                onSubmit={handleSendMessage}
                className="pt-2 border-t border-[#C7B7A3]/40 dark:border-zinc-800 flex items-end gap-2 shrink-0"
              >
                <textarea
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  rows={2}
                  maxLength={2000}
                  placeholder="Écrivez votre message à l'équipe Outlys..."
                  className="flex-1 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-zinc-900 border border-[#C7B7A3] dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB] placeholder:text-[#27272A]/45 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#6D2932] resize-none"
                />
                <button
                  type="submit"
                  disabled={!draft.trim() || sending}
                  aria-label="Envoyer le message"
                  className="px-4 py-2.5 rounded-2xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer shadow-xs disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0 h-[42px]"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span className="hidden sm:inline">Envoyer</span>
                </button>
              </form>
            ) : (
              <div className="p-3 rounded-2xl bg-[#E8D8C4]/50 dark:bg-zinc-900 text-xs text-center text-[#27272A]/80 dark:text-zinc-300">
                Connectez-vous à votre compte pour utiliser la messagerie intégrée, ou écrivez à{' '}
                <a href={`mailto:${OFFICIAL_EMAIL}`} className="font-bold text-[#6D2932] underline">
                  {OFFICIAL_EMAIL}
                </a>
                .
              </div>
            )}
          </div>
        ) : (
          /* Mode Aide & FAQ */
          <div className="flex-1 overflow-y-auto custom-scrollbar pt-4 space-y-5 pr-0.5">
            {/* Contact Card */}
            <div className="p-4 rounded-2xl bg-[#E8D8C4]/70 dark:bg-zinc-800/80 border border-[#C7B7A3] dark:border-zinc-700 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="space-y-1">
                  <h4 className="text-sm font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                    Besoin d’un coup de main ?
                  </h4>
                  <p className="text-xs text-[#27272A]/85 dark:text-zinc-300 leading-relaxed">
                    Envoyez-nous un message directement dans l'application ou écrivez-nous par e-mail à{' '}
                    <a
                      href={`mailto:${OFFICIAL_EMAIL}?subject=Aide%20%26%20Contact%20Outlys`}
                      className="font-bold text-[#6D2932] dark:text-amber-300 underline underline-offset-2"
                    >
                      {OFFICIAL_EMAIL}
                    </a>{' '}
                    pour toute question, suggestion ou demande RGPD.
                  </p>
                </div>
                <button
                  type="button"
                  id="contact-open-support-chat-btn"
                  onClick={() => setMode('messages')}
                  className="px-4 py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-xs inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer relative"
                >
                  <MessageSquare className="w-4 h-4" />
                  <span>Nous écrire</span>
                  {unreadAdminCount > 0 && (
                    <span className="ml-0.5 px-1.5 py-0.2 rounded-full bg-amber-300 text-[#6D2932] text-[10px] font-extrabold">
                      {unreadAdminCount}
                    </span>
                  )}
                </button>
              </div>

              {messages.length > 0 && (
                <div className="pt-2 border-t border-[#C7B7A3]/60 dark:border-zinc-700/70 flex items-center justify-between text-[11px] text-[#27272A]/75 dark:text-zinc-300">
                  <span>
                    {messages.length} échange{messages.length > 1 ? 's' : ''} dans votre messagerie support
                  </span>
                  <button
                    type="button"
                    onClick={() => setMode('messages')}
                    className="font-bold text-[#6D2932] dark:text-amber-300 hover:underline cursor-pointer"
                  >
                    Voir l'historique →
                  </button>
                </div>
              )}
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
        )}
      </div>
    </div>
  );
};
