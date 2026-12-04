import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  ShieldCheck,
  Users,
  Calendar,
  Layers,
  Image as ImageIcon,
  RefreshCw,
  ArrowLeft,
  Activity,
  Clock,
  Server,
  UserCheck,
  UserPlus,
  Coins,
  MessageSquare,
  PieChart,
  Eye,
  Flag,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Inbox,
  Send,
  Loader2,
  Mail,
  ShieldAlert,
  UserX,
  X,
  ChevronRight,
} from 'lucide-react';
import {
  UserProfile,
  ModerationReport,
  ReportStatus,
  ReportReason,
  ReportTargetType,
  SupportConversation,
  SupportMessage,
} from '../types';
import { api } from '../services/api';
import { realtimeService } from '../services/realtime';
import { isUserAdmin } from '../utils/admin';
import { formatDateTime } from '../utils/formatters';

interface AdminSiteProps {
  currentUser: UserProfile | null;
  onGoHome: () => void;
  isDarkMode?: boolean;
}

interface AdminStats {
  totalUsers: number;
  newUsers30d?: number;
  recentActiveUsers?: number;
  totalEvents: number;
  activeGroups: number;
  totalPhotos: number;
  financialVolume?: number;
  totalMessages?: number;
  avgGroupSize?: number;
  pendingReportsCount?: number;
  visits?: {
    today: number;
    last7d: number;
    last30d: number;
    last12m: number;
  };
}

const REASON_LABELS: Record<ReportReason | string, string> = {
  inappropriate: 'Contenu inapproprié',
  harassment: 'Harcèlement',
  spam: 'Spam',
  fake_profile: 'Faux profil',
  other: 'Autre',
};

const TARGET_TYPE_LABELS: Record<ReportTargetType | string, string> = {
  event: 'Événement',
  message: 'Message',
  photo: 'Photo',
  user: 'Profil membre',
};

const STATUS_META: Record<ReportStatus, { label: string; className: string }> = {
  pending: {
    label: 'En attente',
    className: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border-amber-300 dark:border-amber-800',
  },
  resolved: {
    label: 'Traité',
    className: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800',
  },
  ignored: {
    label: 'Ignoré',
    className: 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300 border-zinc-300 dark:border-zinc-700',
  },
};

const WARNING_TEMPLATES: Array<{ id: string; title: string; subtitle: string; body: string }> = [
  {
    id: 'harassment',
    title: 'Propos irrespectueux / Harcèlement',
    subtitle: 'Rappel ferme des règles de respect et risque de suppression en cas de récidive',
    body: "Bonjour,\n\nNous avons reçu un signalement concernant des propos irrespectueux ou assimilables à du harcèlement sur Outlys. Nous vous rappelons fermement nos règles de respect entre membres. En cas de récidive, votre compte pourra être définitivement supprimé.\n\nL'équipe de modération Outlys",
  },
  {
    id: 'inappropriate',
    title: 'Contenu inapproprié',
    subtitle: 'Avertissement suite à un contenu ou une photo non conforme aux règles',
    body: "Bonjour,\n\nUn contenu ou une photo que vous avez partagé(e) sur Outlys a été signalé(e) comme non conforme aux règles de notre communauté. Merci de veiller à ne publier que des contenus respectueux et adaptés à tous.\n\nL'équipe de modération Outlys",
  },
  {
    id: 'spam',
    title: 'Spam / Comportement abusif',
    subtitle: "Demande d'arrêter les envois répétés ou non sollicités",
    body: "Bonjour,\n\nVotre compte a fait l'objet d'un signalement pour des envois répétés ou des messages non sollicités (spam). Nous vous demandons de cesser immédiatement ce comportement afin d'éviter la suppression de votre compte.\n\nL'équipe de modération Outlys",
  },
  {
    id: 'general',
    title: 'Rappel général des règles',
    subtitle: 'Premier avertissement bienveillant avant sanction',
    body: "Bonjour,\n\nSuite à un signalement récent, nous souhaitons vous adresser un premier rappel bienveillant des règles de bonne conduite sur Outlys. Merci de contribuer à garder vos groupes conviviaux et respectueux pour tous.\n\nL'équipe de modération Outlys",
  },
];

export const AdminSite: React.FC<AdminSiteProps> = ({
  currentUser,
  onGoHome,
}) => {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [reports, setReports] = useState<ModerationReport[]>([]);
  const [reportFilter, setReportFilter] = useState<'all' | ReportStatus>('all');
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);
  const [supportConversations, setSupportConversations] = useState<SupportConversation[]>([]);
  const [selectedSupportUserId, setSelectedSupportUserId] = useState<string | null>(null);
  const [mobileSupportChatOpen, setMobileSupportChatOpen] = useState<boolean>(false);
  const [supportReplyDraft, setSupportReplyDraft] = useState<string>('');
  const [sendingSupportReply, setSendingSupportReply] = useState<boolean>(false);
  const [supportNotice, setSupportNotice] = useState<string | null>(null);
  const supportMessagesEndRef = useRef<HTMLDivElement | null>(null);
  const mobileSupportMessagesEndRef = useRef<HTMLDivElement | null>(null);

  // Modales d'actions de modération (Avertissement & Suppression de compte)
  const [warningReport, setWarningReport] = useState<ModerationReport | null>(null);
  const [selectedWarningTemplateId, setSelectedWarningTemplateId] = useState<string>('general');
  const [warningDraft, setWarningDraft] = useState<string>(WARNING_TEMPLATES[3].body);
  const [sendingWarning, setSendingWarning] = useState<boolean>(false);
  const [warningError, setWarningError] = useState<string | null>(null);

  const [deletingReport, setDeletingReport] = useState<ModerationReport | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<boolean>(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [moderationBanner, setModerationBanner] = useState<string | null>(null);
  const [adminEmail, setAdminEmail] = useState<string>('');
  const [lastUpdated, setLastUpdated] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isForbidden, setIsForbidden] = useState<boolean>(false);

  const loadSupportConversations = useCallback(async () => {
    if (!currentUser || !currentUser.id || !isUserAdmin(currentUser)) return;
    try {
      const res = await api.getAdminSupportConversations(currentUser.id);
      if (res && Array.isArray(res.conversations)) {
        setSupportConversations(res.conversations);
        setSelectedSupportUserId((prev) => {
          if (prev && res.conversations.some((c) => c.userId === prev)) return prev;
          return res.conversations.length > 0 ? res.conversations[0].userId : null;
        });
      }
    } catch (err) {
      console.error('[AdminSite] Erreur chargement messagerie support:', err);
    }
  }, [currentUser]);

  const fetchStats = useCallback(async () => {
    if (!currentUser || !currentUser.id || !isUserAdmin(currentUser)) {
      setIsForbidden(true);
      setLoading(false);
      return;
    }

    setLoading(true);
    setErrorMsg(null);

    try {
      const [statsRes, reportsRes, supportRes] = await Promise.all([
        api.getAdminStats(currentUser.id),
        api.getAdminReports(currentUser.id).catch(() => ({ success: false, reports: [] })),
        api
          .getAdminSupportConversations(currentUser.id)
          .catch(() => ({ success: false, conversations: [] as SupportConversation[] })),
      ]);

      if (statsRes && statsRes.stats) {
        setStats(statsRes.stats);
        setAdminEmail(typeof statsRes.adminEmail === 'string' ? statsRes.adminEmail : (currentUser.email || ''));
        setLastUpdated(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
        setIsForbidden(false);
      } else {
        throw new Error('Données statistiques invalides reçues du serveur.');
      }

      if (reportsRes && Array.isArray(reportsRes.reports)) {
        setReports(reportsRes.reports);
      }

      if (supportRes && Array.isArray(supportRes.conversations)) {
        setSupportConversations(supportRes.conversations);
        setSelectedSupportUserId((prev) => {
          if (prev && supportRes.conversations.some((c) => c.userId === prev)) return prev;
          return supportRes.conversations.length > 0 ? supportRes.conversations[0].userId : null;
        });
      }
    } catch (err: any) {
      console.error('[AdminSite] Erreur chargement statistiques:', err);
      if (err.status === 403 || (typeof err?.message === 'string' && err.message.toLowerCase().includes('réservé'))) {
        setIsForbidden(true);
      } else {
        const messageStr = typeof err?.message === 'string'
          ? err.message
          : (typeof err?.error === 'string'
              ? err.error
              : (typeof err === 'string' ? err : 'Impossible de récupérer les statistiques administratives.'));
        setErrorMsg(messageStr);
      }
    } finally {
      setLoading(false);
    }
  }, [currentUser]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    if (!currentUser?.id || !isUserAdmin(currentUser)) return;
    const unsubscribe = realtimeService.subscribe((event) => {
      if (event.type === 'support:message' && event.data) {
        const incoming = event.data as SupportMessage;
        if (!incoming?.userId || !incoming?.id) {
          loadSupportConversations();
          return;
        }
        setSupportConversations((prev) => {
          const existing = prev.find((c) => c.userId === incoming.userId);
          if (existing) {
            if (existing.messages.some((m) => m.id === incoming.id)) return prev;
            const isIncomingUserMsg = incoming.senderRole === 'user';
            const updatedConv: SupportConversation = {
              ...existing,
              userName: incoming.userName || existing.userName,
              userEmail: incoming.userEmail || existing.userEmail,
              userAvatar: incoming.userAvatar || existing.userAvatar,
              unreadCount: isIncomingUserMsg ? (existing.unreadCount || 0) + 1 : 0,
              lastMessage: incoming.content,
              lastSenderRole: incoming.senderRole,
              lastMessageAt: incoming.createdAt,
              messages: [...existing.messages, incoming],
            };
            const others = prev.filter((c) => c.userId !== incoming.userId);
            return [updatedConv, ...others];
          }
          const newConv: SupportConversation = {
            userId: incoming.userId,
            userName: incoming.userName || 'Utilisateur',
            userEmail: incoming.userEmail || '',
            userAvatar: incoming.userAvatar || '',
            unreadCount: incoming.senderRole === 'user' ? 1 : 0,
            lastMessage: incoming.content,
            lastSenderRole: incoming.senderRole,
            lastMessageAt: incoming.createdAt,
            messages: [incoming],
          };
          return [newConv, ...prev];
        });
      }
    });
    return () => {
      unsubscribe();
    };
  }, [currentUser, loadSupportConversations]);

  const selectedSupportConv =
    supportConversations.find((c) => c.userId === selectedSupportUserId) || null;

  useEffect(() => {
    if (selectedSupportConv) {
      requestAnimationFrame(() => {
        supportMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
        mobileSupportMessagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      });
    }
  }, [selectedSupportUserId, selectedSupportConv?.messages?.length, mobileSupportChatOpen]);

  const handleSelectSupportConversation = async (conv: SupportConversation) => {
    setSelectedSupportUserId(conv.userId);
    setMobileSupportChatOpen(true);
    setSupportNotice(null);
    if (conv.unreadCount > 0 && currentUser?.id) {
      setSupportConversations((prev) =>
        prev.map((c) =>
          c.userId === conv.userId
            ? {
                ...c,
                unreadCount: 0,
                messages: c.messages.map((m) =>
                  m.senderRole === 'user' ? { ...m, readByAdmin: true } : m
                ),
              }
            : c
        )
      );
      try {
        await api.markAdminSupportRead(currentUser.id, conv.userId);
      } catch (err) {
        console.error('Erreur marquage lu conversation support:', err);
      }
    }
  };

  const openWarningModal = (rep: ModerationReport) => {
    const defaultTplId =
      rep.reason === 'harassment'
        ? 'harassment'
        : rep.reason === 'inappropriate'
        ? 'inappropriate'
        : rep.reason === 'spam'
        ? 'spam'
        : 'general';
    const tpl = WARNING_TEMPLATES.find((t) => t.id === defaultTplId) || WARNING_TEMPLATES[3];
    setSelectedWarningTemplateId(tpl.id);
    setWarningDraft(tpl.body);
    setWarningError(null);
    setWarningReport(rep);
  };

  const handleConfirmSendWarning = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser?.id || !warningReport || !warningDraft.trim() || sendingWarning) return;
    setSendingWarning(true);
    setWarningError(null);
    try {
      const res = await api.warnAdminReport(currentUser.id, warningReport.id, warningDraft.trim());
      if (res && res.report) {
        setReports((prev) => prev.map((r) => (r.id === warningReport.id ? res.report : r)));
      }
      setWarningReport(null);
      setModerationBanner(
        res?.emailSent
          ? "Avertissement envoyé (notification cloche, Contact & aide et e-mail) — signalement marqué comme traité."
          : "Avertissement envoyé (notification cloche et Contact & aide) — signalement marqué comme traité."
      );
      loadSupportConversations();
    } catch (err: any) {
      setWarningError(err?.message || "Impossible d'envoyer l'avertissement.");
    } finally {
      setSendingWarning(false);
    }
  };

  const handleConfirmDeleteAccount = async () => {
    if (!currentUser?.id || !deletingReport || deletingAccount) return;
    setDeletingAccount(true);
    setDeleteError(null);
    try {
      const res = await api.deleteAdminReportUser(currentUser.id, deletingReport.id);
      if (res && res.report) {
        setReports((prev) => prev.map((r) => (r.id === deletingReport.id ? res.report : r)));
      }
      setDeletingReport(null);
      setModerationBanner(
        res?.emailSent
          ? 'Compte supprimé et e-mail de notification envoyé — signalement marqué comme traité.'
          : 'Compte supprimé définitivement — signalement marqué comme traité.'
      );
      fetchStats();
    } catch (err: any) {
      setDeleteError(err?.message || 'Impossible de supprimer ce compte.');
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSendSupportReply = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!currentUser?.id || !selectedSupportConv || !supportReplyDraft.trim() || sendingSupportReply) {
      return;
    }

    setSendingSupportReply(true);
    setSupportNotice(null);
    try {
      const res = await api.replyAdminSupportConversation(
        currentUser.id,
        selectedSupportConv.userId,
        supportReplyDraft.trim()
      );
      setSupportReplyDraft('');
      if (res && res.message) {
        const created = res.message;
        setSupportConversations((prev) =>
          prev.map((c) => {
            if (c.userId !== selectedSupportConv.userId) return c;
            const exists = c.messages.some((m) => m.id === created.id);
            return {
              ...c,
              unreadCount: 0,
              lastMessage: created.content,
              lastSenderRole: 'admin',
              lastMessageAt: created.createdAt,
              messages: exists ? c.messages : [...c.messages, created],
            };
          })
        );
      } else {
        await loadSupportConversations();
      }
      setSupportNotice("Réponse envoyée et notification transmise à l'utilisateur.");
    } catch (err: any) {
      console.error('Erreur réponse support:', err);
      setErrorMsg(err?.message || "Impossible d'envoyer la réponse.");
    } finally {
      setSendingSupportReply(false);
    }
  };

  const handleReportStatusChange = async (reportId: string, newStatus: ReportStatus) => {
    if (!currentUser) return;
    setUpdatingReportId(reportId);
    try {
      const res = await api.updateAdminReportStatus(currentUser.id, reportId, newStatus);
      if (res && res.report) {
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, status: newStatus, updatedAt: res.report.updatedAt } : r))
        );
      } else {
        setReports((prev) =>
          prev.map((r) => (r.id === reportId ? { ...r, status: newStatus } : r))
        );
      }
    } catch (err: any) {
      console.error('Erreur mise à jour statut signalement:', err);
      setErrorMsg(err?.message || 'Impossible de modifier le statut du signalement.');
    } finally {
      setUpdatingReportId(null);
    }
  };

  // Écran d'accès refusé (Sécurité stricte)
  if (!currentUser || isForbidden || !isUserAdmin(currentUser)) {
    return null;
  }

  const displayUsers = typeof stats?.totalUsers === 'number' && !isNaN(stats.totalUsers)
    ? stats.totalUsers
    : (loading ? '-' : 0);

  const displayNewUsers30d = typeof stats?.newUsers30d === 'number' && !isNaN(stats.newUsers30d)
    ? stats.newUsers30d
    : (loading ? '-' : 0);

  const displayRecentActive = typeof stats?.recentActiveUsers === 'number' && !isNaN(stats.recentActiveUsers)
    ? stats.recentActiveUsers
    : (loading ? '-' : 0);

  const displayEvents = typeof stats?.totalEvents === 'number' && !isNaN(stats.totalEvents)
    ? stats.totalEvents
    : (loading ? '-' : 0);

  const displayGroups = typeof stats?.activeGroups === 'number' && !isNaN(stats.activeGroups)
    ? stats.activeGroups
    : (loading ? '-' : 0);

  const displayPhotos = typeof stats?.totalPhotos === 'number' && !isNaN(stats.totalPhotos)
    ? stats.totalPhotos
    : (loading ? '-' : 0);

  const displayFinancialVolume = typeof stats?.financialVolume === 'number' && !isNaN(stats.financialVolume)
    ? new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 }).format(stats.financialVolume)
    : (loading ? '-' : '0,00 €');

  const displayMessages = typeof stats?.totalMessages === 'number' && !isNaN(stats.totalMessages)
    ? stats.totalMessages
    : (loading ? '-' : 0);

  const displayAvgGroupSize = typeof stats?.avgGroupSize === 'number' && !isNaN(stats.avgGroupSize)
    ? `${stats.avgGroupSize} membres`
    : (loading ? '-' : '0 membre');

  const visits = stats?.visits || { today: 0, last7d: 0, last30d: 0, last12m: 0 };
  const pendingCount = reports.filter((r) => r.status === 'pending').length;
  const totalUnreadSupport = supportConversations.reduce((sum, c) => sum + (c.unreadCount || 0), 0);
  const filteredReports = reportFilter === 'all' ? reports : reports.filter((r) => r.status === reportFilter);

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9EB] dark:bg-[#18181B] text-[#27272A] dark:text-[#FFF9EB] font-sans antialiased selection:bg-[#5D0D18] selection:text-[#FFF9EB]">
      {/* Top Header */}
      <header className="sticky top-0 z-30 w-full px-4 sm:px-8 py-3.5 bg-[#FFF9EB]/90 dark:bg-[#18181B]/90 backdrop-blur-md border-b border-[#C7B7A3]/40 dark:border-zinc-800 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onGoHome}
            className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 text-[#6D2932] dark:text-zinc-200 text-xs font-bold hover:bg-[#E8D8C4] dark:hover:bg-zinc-700 transition-colors cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Quitter l'administration</span>
          </button>

          <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-100/80 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-[11px] font-bold border border-emerald-300 dark:border-emerald-800/50">
            <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>Session Administrateur vérifiée ({typeof adminEmail === 'string' && adminEmail ? adminEmail : (typeof currentUser?.email === 'string' && currentUser.email ? currentUser.email : '-')})</span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={fetchStats}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer shadow-xs disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Actualiser</span>
          </button>
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-6xl w-full mx-auto p-4 sm:p-8 space-y-6">
        {/* Title & Overview Banner */}
        <div className="p-6 sm:p-8 rounded-3xl bg-gradient-to-br from-[#E8D8C4]/80 via-[#FFF9EB] to-[#E8D8C4]/50 dark:from-zinc-900 dark:via-zinc-900/80 dark:to-zinc-800/50 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2 px-3 py-0.5 rounded-full bg-[#6D2932]/10 dark:bg-amber-400/10 text-[#6D2932] dark:text-amber-200 text-xs font-bold uppercase tracking-wider">
              <Activity className="w-3.5 h-3.5" />
              <span>Tableau de bord analytique & modération</span>
            </div>
            <h1 className="font-serif font-bold text-2xl sm:text-3xl text-[#6D2932] dark:text-[#FFF9EB]">
              Outlys AdminSite
            </h1>
            <p className="text-xs sm:text-sm text-[#27272A]/70 dark:text-zinc-400">
              Indicateurs de croissance, fréquentation, engagement et file de modération en temps réel.
            </p>
          </div>

          <div className="flex flex-col items-start sm:items-end gap-1 text-xs text-[#27272A]/60 dark:text-zinc-400">
            <div className="flex items-center gap-1.5 font-medium">
              <Clock className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300" />
              <span>Dernier relevé : {typeof lastUpdated === 'string' && lastUpdated ? lastUpdated : '-'}</span>
            </div>
            <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-bold flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              API & Base de données en ligne
            </span>
          </div>
        </div>

        {errorMsg ? (
          <div className="p-4 rounded-2xl bg-red-100 dark:bg-red-950/40 border border-red-300 text-red-700 dark:text-red-300 text-xs font-medium">
            <span>{typeof errorMsg === 'string' ? errorMsg : 'Une erreur est survenue'}</span>
          </div>
        ) : null}

        {/* 9 KPI CARDS (TOUTES LES CARTES EXISTANTES + NOUVEAUX COMPTES 30 JOURS) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {/* 1. Utilisateurs Inscrits (mis en avant) */}
          <div className="p-5 rounded-3xl bg-[#E8D8C4]/75 dark:bg-zinc-900 border-2 border-[#6D2932]/40 dark:border-amber-300/30 shadow-sm flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Utilisateurs inscrits
              </span>
              <div className="p-2.5 rounded-2xl bg-[#6D2932] text-[#FFF9EB]">
                <Users className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-3xl sm:text-4xl text-[#6D2932] dark:text-[#FFF9EB]">
                {displayUsers}
              </div>
              <p className="text-[11px] text-[#27272A]/75 dark:text-zinc-400 mt-1">
                Total des comptes enregistrés
              </p>
            </div>
          </div>

          {/* 2. Nouveaux comptes (30 jours) */}
          <div className="p-5 rounded-3xl bg-white/85 dark:bg-zinc-900/70 border border-[#C7B7A3]/60 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Nouveaux comptes (30j)
              </span>
              <div className="p-2.5 rounded-2xl bg-rose-500/10 text-[#6D2932] dark:text-rose-300">
                <UserPlus className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-3xl sm:text-4xl text-[#27272A] dark:text-[#FFF9EB]">
                {displayNewUsers30d}
              </div>
              <p className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 mt-1">
                Comptes créés sur les 30 derniers jours
              </p>
            </div>
          </div>

          {/* 3. Utilisateurs Actifs Récents (7 derniers jours) */}
          <div className="p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Actifs récents (7j)
              </span>
              <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                <UserCheck className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-3xl sm:text-4xl text-[#27272A] dark:text-[#FFF9EB]">
                {displayRecentActive}
              </div>
              <p className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 mt-1">
                Connectés ou actifs sous 7 jours
              </p>
            </div>
          </div>

          {/* 4. Événements Créés */}
          <div className="p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Événements créés
              </span>
              <div className="p-2.5 rounded-2xl bg-amber-500/10 text-amber-700 dark:text-amber-300">
                <Calendar className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-3xl sm:text-4xl text-[#27272A] dark:text-[#FFF9EB]">
                {displayEvents}
              </div>
              <p className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 mt-1">
                Sorties et événements planifiés
              </p>
            </div>
          </div>

          {/* 5. Groupes Actifs */}
          <div className="p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Groupes actifs
              </span>
              <div className="p-2.5 rounded-2xl bg-teal-500/10 text-teal-700 dark:text-teal-300">
                <Layers className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-3xl sm:text-4xl text-[#27272A] dark:text-[#FFF9EB]">
                {displayGroups}
              </div>
              <p className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 mt-1">
                Espaces de partage collaboratifs
              </p>
            </div>
          </div>

          {/* 6. Photos Partagées */}
          <div className="p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Photos partagées
              </span>
              <div className="p-2.5 rounded-2xl bg-purple-500/10 text-purple-700 dark:text-purple-300">
                <ImageIcon className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-3xl sm:text-4xl text-[#27272A] dark:text-[#FFF9EB]">
                {displayPhotos}
              </div>
              <p className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 mt-1">
                Médias hébergés dans les galeries
              </p>
            </div>
          </div>

          {/* 7. Volume Financier */}
          <div className="p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Volume financier
              </span>
              <div className="p-2.5 rounded-2xl bg-emerald-500/10 text-emerald-700 dark:text-emerald-300">
                <Coins className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-2xl sm:text-3xl text-[#27272A] dark:text-[#FFF9EB] tracking-tight">
                {displayFinancialVolume}
              </div>
              <p className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 mt-1">
                Total des dépenses partagées
              </p>
            </div>
          </div>

          {/* 8. Engagement (Messages de groupe) */}
          <div className="p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Engagement (Chat)
              </span>
              <div className="p-2.5 rounded-2xl bg-blue-500/10 text-blue-700 dark:text-blue-300">
                <MessageSquare className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-3xl sm:text-4xl text-[#27272A] dark:text-[#FFF9EB]">
                {displayMessages}
              </div>
              <p className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 mt-1">
                Messages envoyés dans les groupes
              </p>
            </div>
          </div>

          {/* 9. Taille Moyenne des Groupes */}
          <div className="p-5 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-xs flex flex-col justify-between space-y-4 hover:shadow-md transition-shadow">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-[#6D2932] dark:text-amber-200">
                Taille moy. groupes
              </span>
              <div className="p-2.5 rounded-2xl bg-indigo-500/10 text-indigo-700 dark:text-indigo-300">
                <PieChart className="w-5 h-5" />
              </div>
            </div>
            <div>
              <div className="font-serif font-bold text-2xl sm:text-3xl text-[#27272A] dark:text-[#FFF9EB]">
                {displayAvgGroupSize}
              </div>
              <p className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 mt-1">
                Ratio membres par groupe
              </p>
            </div>
          </div>
        </div>

        {/* BLOC SUIVI DES VISITES (Jour / 7 jours / 30 jours / 12 mois) */}
        <div className="p-6 rounded-3xl bg-[#E8D8C4]/65 dark:bg-zinc-900/70 border border-[#C7B7A3]/70 dark:border-zinc-800 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-[#6D2932] text-[#FFF9EB]">
                <Eye className="w-4 h-4" />
              </div>
              <div>
                <h2 className="font-serif font-bold text-lg text-[#6D2932] dark:text-[#FFF9EB]">
                  Suivi des visites
                </h2>
                <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                  Sessions navigateur comptabilisées de manière anonyme et légère
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="p-4 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800/80 border border-[#C7B7A3]/60 dark:border-zinc-700">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D2932]/80 dark:text-amber-200 block">
                Aujourd'hui
              </span>
              <span className="font-serif font-bold text-2xl sm:text-3xl text-[#27272A] dark:text-[#FFF9EB] block mt-1">
                {loading ? '-' : visits.today.toLocaleString('fr-FR')}
              </span>
              <span className="text-[10px] text-[#27272A]/60 dark:text-zinc-400">visite{visits.today > 1 ? 's' : ''}</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800/80 border border-[#C7B7A3]/60 dark:border-zinc-700">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D2932]/80 dark:text-amber-200 block">
                7 derniers jours
              </span>
              <span className="font-serif font-bold text-2xl sm:text-3xl text-[#27272A] dark:text-[#FFF9EB] block mt-1">
                {loading ? '-' : visits.last7d.toLocaleString('fr-FR')}
              </span>
              <span className="text-[10px] text-[#27272A]/60 dark:text-zinc-400">visite{visits.last7d > 1 ? 's' : ''}</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800/80 border border-[#C7B7A3]/60 dark:border-zinc-700">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D2932]/80 dark:text-amber-200 block">
                30 derniers jours
              </span>
              <span className="font-serif font-bold text-2xl sm:text-3xl text-[#27272A] dark:text-[#FFF9EB] block mt-1">
                {loading ? '-' : visits.last30d.toLocaleString('fr-FR')}
              </span>
              <span className="text-[10px] text-[#27272A]/60 dark:text-zinc-400">visite{visits.last30d > 1 ? 's' : ''}</span>
            </div>

            <div className="p-4 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800/80 border border-[#C7B7A3]/60 dark:border-zinc-700">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#6D2932]/80 dark:text-amber-200 block">
                12 derniers mois
              </span>
              <span className="font-serif font-bold text-2xl sm:text-3xl text-[#27272A] dark:text-[#FFF9EB] block mt-1">
                {loading ? '-' : visits.last12m.toLocaleString('fr-FR')}
              </span>
              <span className="text-[10px] text-[#27272A]/60 dark:text-zinc-400">visite{visits.last12m > 1 ? 's' : ''}</span>
            </div>
          </div>
        </div>

        {/* Infrastructure & Security Card */}
        <div className="p-6 rounded-3xl bg-white/60 dark:bg-zinc-900/50 border border-[#C7B7A3]/40 dark:border-zinc-800 space-y-4">
          <h2 className="font-serif font-bold text-lg text-[#6D2932] dark:text-[#FFF9EB] flex items-center gap-2">
            <Server className="w-4 h-4" />
            <span>Infrastructure & Tiers Techniques</span>
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
            <div className="p-3.5 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800/60 border border-[#C7B7A3]/30 dark:border-zinc-700/60 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#6D2932] dark:text-amber-200">Hébergement Vercel</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                  Opérationnel
                </span>
              </div>
              <p className="text-[#27272A]/70 dark:text-zinc-400">
                Serveur Node.js & Edge Network mondial.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800/60 border border-[#C7B7A3]/30 dark:border-zinc-700/60 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#6D2932] dark:text-amber-200">Base Neon PostgreSQL</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                  Connecté
                </span>
              </div>
              <p className="text-[#27272A]/70 dark:text-zinc-400">
                Autoscaling serverless & sauvegardes automatiques.
              </p>
            </div>

            <div className="p-3.5 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800/60 border border-[#C7B7A3]/30 dark:border-zinc-700/60 space-y-1">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#6D2932] dark:text-amber-200">Temps Réel Pusher</span>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-800 dark:text-emerald-300 font-bold text-[10px]">
                  Actif
                </span>
              </div>
              <p className="text-[#27272A]/70 dark:text-zinc-400">
                Canaux chiffrés pour notifications & messagerie.
              </p>
            </div>
          </div>
        </div>

        {/* SECTION MESSAGES & SUPPORT */}
        <div className="p-6 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/60 dark:border-zinc-800 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#6D2932] text-[#FFF9EB]">
                <Inbox className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-serif font-bold text-lg text-[#6D2932] dark:text-[#FFF9EB]">
                    Messages & Support
                  </h2>
                  {totalUnreadSupport > 0 && (
                    <span className="px-2.5 py-0.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-[11px] font-bold shadow-2xs">
                      {totalUnreadSupport} non lu{totalUnreadSupport > 1 ? 's' : ''}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-full bg-[#E8D8C4] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-200 text-[11px] font-bold">
                    {supportConversations.length} conversation{supportConversations.length > 1 ? 's' : ''}
                  </span>
                </div>
                <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                  Consultez les messages envoyés depuis Contact & aide et répondez directement aux utilisateurs
                </p>
              </div>
            </div>
          </div>

          {supportConversations.length === 0 ? (
            <div className="py-10 text-center rounded-2xl bg-[#FFF9EB]/70 dark:bg-zinc-800/40 border border-dashed border-[#C7B7A3]/70 dark:border-zinc-700 space-y-1.5">
              <MessageSquare className="w-8 h-8 text-[#6D2932]/50 dark:text-amber-300/60 mx-auto" />
              <p className="text-sm font-serif font-bold text-[#6D2932] dark:text-[#FFF9EB]">
                Aucun message reçu pour le moment
              </p>
              <p className="text-xs text-[#27272A]/65 dark:text-zinc-400">
                Les demandes envoyées depuis Profil → Contact & aide apparaîtront ici en temps réel.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              {/* Liste verticale des conversations (seule vue affichée sur mobile avant clic) */}
              <div className="lg:col-span-4 space-y-2 max-h-[480px] overflow-y-auto custom-scrollbar pr-0.5">
                {supportConversations.map((conv) => {
                  const isSelected = conv.userId === selectedSupportUserId;
                  return (
                    <button
                      key={conv.userId}
                      type="button"
                      onClick={() => handleSelectSupportConversation(conv)}
                      className={`w-full text-left p-3 rounded-2xl border transition-all cursor-pointer flex items-center gap-3 ${
                        isSelected
                          ? 'bg-[#E8D8C4]/85 dark:bg-zinc-800 lg:border-[#6D2932] lg:dark:border-amber-300/60 border-[#C7B7A3]/60 dark:border-zinc-700 shadow-xs'
                          : 'bg-[#FFF9EB]/85 dark:bg-zinc-900/60 border-[#C7B7A3]/50 dark:border-zinc-800 hover:bg-[#E8D8C4]/45 dark:hover:bg-zinc-800/60'
                      }`}
                    >
                      <div className="relative shrink-0">
                        {conv.userAvatar ? (
                          <img
                            src={conv.userAvatar}
                            alt={conv.userName}
                            className="w-11 h-11 rounded-full object-cover border border-[#C7B7A3]"
                          />
                        ) : (
                          <div className="w-11 h-11 rounded-full bg-[#6D2932] text-[#FFF9EB] font-bold text-sm flex items-center justify-center">
                            {(conv.userName || 'U').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        {conv.unreadCount > 0 && (
                          <span className="absolute -top-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#6D2932] border-2 border-[#FFF9EB] dark:border-zinc-900" />
                        )}
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`text-xs sm:text-sm truncate ${
                              conv.unreadCount > 0
                                ? 'font-extrabold text-[#6D2932] dark:text-[#FFF9EB]'
                                : 'font-bold text-[#27272A] dark:text-[#FFF9EB]'
                            }`}
                          >
                            {conv.userName || 'Utilisateur'}
                          </span>
                          <span className="text-[10px] text-[#27272A]/55 dark:text-zinc-400 shrink-0">
                            {formatDateTime(conv.lastMessageAt) || ''}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <p
                            className={`text-xs truncate ${
                              conv.unreadCount > 0
                                ? 'font-semibold text-[#27272A] dark:text-zinc-100'
                                : 'text-[#27272A]/75 dark:text-zinc-400'
                            }`}
                          >
                            {conv.lastSenderRole === 'admin' ? 'Vous : ' : ''}
                            {conv.lastMessage}
                          </p>
                          <div className="flex items-center gap-1 shrink-0">
                            {conv.unreadCount > 0 && (
                              <span className="min-w-[20px] h-5 px-1.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-[10px] font-extrabold inline-flex items-center justify-center">
                                {conv.unreadCount}
                              </span>
                            )}
                            <ChevronRight className="w-4 h-4 text-[#6D2932]/50 dark:text-zinc-500 lg:hidden" />
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>

              {/* Fil de conversation actif (ordinateur côte à côte uniquement) */}
              <div className="hidden lg:flex lg:col-span-8 rounded-2xl bg-[#FFF9EB]/90 dark:bg-zinc-900/80 border border-[#C7B7A3]/60 dark:border-zinc-800 flex-col min-h-[420px] max-h-[480px] overflow-hidden">
                {selectedSupportConv ? (
                  <>
                    {/* En-tête conversation */}
                    <div className="px-4 py-3 bg-[#E8D8C4]/55 dark:bg-zinc-800/80 border-b border-[#C7B7A3]/50 dark:border-zinc-700 flex items-center justify-between gap-2 shrink-0">
                      <div className="flex items-center gap-2.5 min-w-0">
                        {selectedSupportConv.userAvatar ? (
                          <img
                            src={selectedSupportConv.userAvatar}
                            alt={selectedSupportConv.userName}
                            className="w-8 h-8 rounded-full object-cover border border-[#C7B7A3] shrink-0"
                          />
                        ) : (
                          <div className="w-8 h-8 rounded-full bg-[#6D2932] text-[#FFF9EB] font-bold text-xs flex items-center justify-center shrink-0">
                            {(selectedSupportConv.userName || 'U').slice(0, 1).toUpperCase()}
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold text-[#6D2932] dark:text-[#FFF9EB] truncate">
                            {selectedSupportConv.userName}
                          </p>
                          {selectedSupportConv.userEmail && (
                            <a
                              href={`mailto:${selectedSupportConv.userEmail}`}
                              className="text-[11px] text-[#27272A]/70 dark:text-zinc-400 hover:underline inline-flex items-center gap-1 truncate"
                            >
                              <Mail className="w-3 h-3 shrink-0" />
                              <span className="truncate">{selectedSupportConv.userEmail}</span>
                            </a>
                          )}
                        </div>
                      </div>
                      <span className="text-[11px] font-semibold text-[#27272A]/65 dark:text-zinc-400 shrink-0">
                        {selectedSupportConv.messages.length} message
                        {selectedSupportConv.messages.length > 1 ? 's' : ''}
                      </span>
                    </div>

                    {/* Messages */}
                    <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
                      {selectedSupportConv.messages.map((msg) => {
                        const isAdminMsg = msg.senderRole === 'admin';
                        return (
                          <div
                            key={msg.id}
                            className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                          >
                            <div
                              className={`max-w-[82%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                                isAdminMsg
                                  ? 'bg-[#6D2932] text-[#FFF9EB] rounded-br-sm'
                                  : 'bg-white dark:bg-zinc-800 text-[#27272A] dark:text-[#FFF9EB] border border-[#C7B7A3]/60 dark:border-zinc-700 rounded-bl-sm'
                              }`}
                            >
                              <p className="text-[10px] font-bold opacity-80 mb-0.5">
                                {isAdminMsg ? msg.senderName || 'Équipe Outlys' : selectedSupportConv.userName}
                              </p>
                              <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                            </div>
                            <span className="text-[10px] text-[#27272A]/55 dark:text-zinc-500 mt-1 px-1">
                              {formatDateTime(msg.createdAt) || ''}
                            </span>
                          </div>
                        );
                      })}
                      <div ref={supportMessagesEndRef} />
                    </div>

                    {/* Formulaire de réponse */}
                    <form
                      onSubmit={handleSendSupportReply}
                      className="p-3 border-t border-[#C7B7A3]/50 dark:border-zinc-800 bg-[#E8D8C4]/30 dark:bg-zinc-900/90 space-y-2 shrink-0"
                    >
                      {supportNotice && (
                        <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1">
                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                          <span>{supportNotice}</span>
                        </p>
                      )}
                      <div className="flex items-end gap-2">
                        <textarea
                          value={supportReplyDraft}
                          onChange={(e) => setSupportReplyDraft(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.shiftKey) {
                              e.preventDefault();
                              handleSendSupportReply();
                            }
                          }}
                          rows={2}
                          maxLength={2000}
                          placeholder={`Répondre à ${selectedSupportConv.userName}...`}
                          className="flex-1 px-3 py-2 rounded-xl bg-white dark:bg-zinc-800 border border-[#C7B7A3] dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB] placeholder:text-[#27272A]/45 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#6D2932] resize-none"
                        />
                        <button
                          type="submit"
                          disabled={!supportReplyDraft.trim() || sendingSupportReply}
                          className="px-4 py-2.5 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer shadow-xs disabled:opacity-45 disabled:cursor-not-allowed flex items-center gap-1.5 shrink-0 h-[42px]"
                        >
                          {sendingSupportReply ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                          ) : (
                            <Send className="w-4 h-4" />
                          )}
                          <span>Répondre</span>
                        </button>
                      </div>
                    </form>
                  </>
                ) : (
                  <div className="flex-1 flex items-center justify-center p-6 text-xs text-[#27272A]/60 dark:text-zinc-400">
                    Sélectionnez une conversation à gauche pour lire les messages et répondre.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* FILE DE MODÉRATION (SIGNALEMENTS) */}
        <div className="p-6 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/60 dark:border-zinc-800 space-y-4 shadow-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-[#6D2932] text-[#FFF9EB]">
                <Flag className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-serif font-bold text-lg text-[#6D2932] dark:text-[#FFF9EB]">
                    File de modération (Signalements)
                  </h2>
                  {pendingCount > 0 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300 border border-amber-300 dark:border-amber-800 text-[11px] font-bold">
                      {pendingCount} en attente
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                  Suivez, avertissez ou sanctionnez les signalements transmis par les membres Outlys
                </p>
              </div>
            </div>

            {/* Filter Pills */}
            <div className="flex items-center gap-1 bg-[#E8D8C4]/60 dark:bg-zinc-800 p-1 rounded-xl border border-[#C7B7A3]/50 dark:border-zinc-700 self-start sm:self-auto">
              {(
                [
                  { id: 'all', label: `Tous (${reports.length})` },
                  { id: 'pending', label: 'En attente' },
                  { id: 'resolved', label: 'Traités' },
                  { id: 'ignored', label: 'Ignorés' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setReportFilter(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all cursor-pointer ${
                    reportFilter === tab.id
                      ? 'bg-[#6D2932] text-[#FFF9EB] shadow-2xs'
                      : 'text-[#27272A]/75 dark:text-zinc-300 hover:text-[#6D2932]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {moderationBanner && (
            <div className="p-3 rounded-2xl bg-emerald-50 dark:bg-emerald-950/35 border border-emerald-300 dark:border-emerald-800 text-emerald-800 dark:text-emerald-300 text-xs font-semibold flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>{moderationBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setModerationBanner(null)}
                className="p-1 rounded-lg hover:bg-emerald-100 dark:hover:bg-emerald-900/50 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {filteredReports.length === 0 ? (
            <div className="py-10 text-center rounded-2xl bg-[#FFF9EB]/70 dark:bg-zinc-800/40 border border-dashed border-[#C7B7A3]/70 dark:border-zinc-700 space-y-1.5">
              <CheckCircle2 className="w-8 h-8 text-emerald-600/70 dark:text-emerald-400/70 mx-auto" />
              <p className="text-sm font-serif font-bold text-[#6D2932] dark:text-[#FFF9EB]">
                Aucun signalement dans cette catégorie
              </p>
              <p className="text-xs text-[#27272A]/65 dark:text-zinc-400">
                Tout est calme pour le moment sur la communauté Outlys.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredReports.map((rep) => {
                const statusInfo = STATUS_META[rep.status] || STATUS_META.pending;
                const isAccountDeleted = rep.actionTaken === 'user_deleted';
                const canTargetMember =
                  !isAccountDeleted &&
                  (Boolean(rep.targetUserId) || rep.targetType === 'user' || rep.targetType === 'message' || rep.targetType === 'event' || rep.targetType === 'photo');

                return (
                  <div
                    key={rep.id}
                    className="p-4 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800/70 border border-[#C7B7A3]/60 dark:border-zinc-700 space-y-3"
                  >
                    <div className="flex flex-col md:flex-row md:items-start justify-between gap-3">
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#E8D8C4] dark:bg-zinc-700 text-[#6D2932] dark:text-amber-200">
                            {TARGET_TYPE_LABELS[rep.targetType] || rep.targetType}
                          </span>
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-red-100/80 dark:bg-red-950/50 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-900/60 flex items-center gap-1">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            <span>{REASON_LABELS[rep.reason] || rep.reason}</span>
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${statusInfo.className}`}>
                            {statusInfo.label}
                          </span>

                          {rep.actionTaken === 'warned' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-200 border border-amber-300/80 dark:border-amber-800 flex items-center gap-1">
                              <ShieldAlert className="w-3 h-3" />
                              <span>
                                Avertissement envoyé{rep.actionAt ? ` le ${formatDateTime(rep.actionAt)}` : ''}
                              </span>
                            </span>
                          )}

                          {rep.actionTaken === 'user_deleted' && (
                            <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-red-600 text-white flex items-center gap-1">
                              <UserX className="w-3 h-3" />
                              <span>Compte supprimé</span>
                            </span>
                          )}
                        </div>

                        <p className="text-xs sm:text-sm font-bold text-[#27272A] dark:text-[#FFF9EB] break-words">
                          Cible : {rep.targetLabel || rep.targetId}
                          {rep.targetUserName ? (
                            <span className="font-normal text-[#27272A]/75 dark:text-zinc-400">
                              {' '}
                              — {rep.targetUserName}
                              {rep.targetUserHandle ? ` (${rep.targetUserHandle})` : ''}
                            </span>
                          ) : null}
                        </p>

                        {rep.comment && rep.comment.trim() && (
                          <p className="text-xs text-[#27272A]/80 dark:text-zinc-300 bg-[#E8D8C4]/45 dark:bg-zinc-900/60 p-2 rounded-xl border border-[#C7B7A3]/40 dark:border-zinc-700">
                            « {rep.comment} »
                          </p>
                        )}

                        <p className="text-[11px] text-[#27272A]/65 dark:text-zinc-400">
                          Signalé par <strong>{rep.reporterName || rep.reporterId}</strong> •{' '}
                          {formatDateTime(rep.createdAt) || rep.createdAt}
                        </p>
                      </div>

                      {/* Sélecteur de statut modifiable */}
                      <div className="flex items-center gap-1.5 flex-wrap shrink-0">
                        {(
                          [
                            { id: 'pending', label: 'En attente', icon: Clock },
                            { id: 'resolved', label: 'Traité', icon: CheckCircle2 },
                            { id: 'ignored', label: 'Ignoré', icon: XCircle },
                          ] as const
                        ).map((opt) => {
                          const Icon = opt.icon;
                          const active = rep.status === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={updatingReportId === rep.id || active}
                              onClick={() => handleReportStatusChange(rep.id, opt.id)}
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 transition-all cursor-pointer disabled:cursor-default ${
                                active
                                  ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
                                  : 'bg-[#E8D8C4]/70 dark:bg-zinc-900 text-[#27272A] dark:text-zinc-300 hover:bg-[#E8D8C4] dark:hover:bg-zinc-700 border border-[#C7B7A3]/50 dark:border-zinc-700'
                              }`}
                            >
                              <Icon className="w-3 h-3" />
                              <span>{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Actions concrètes de modération : Avertir / Supprimer le compte */}
                    <div className="pt-2.5 border-t border-[#C7B7A3]/40 dark:border-zinc-700/70 flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={!canTargetMember}
                        onClick={() => openWarningModal(rep)}
                        className="px-3 py-1.5 rounded-xl bg-[#E8D8C4] dark:bg-zinc-900 text-[#6D2932] dark:text-amber-200 border border-[#C7B7A3] dark:border-zinc-700 hover:bg-[#6D2932] hover:text-[#FFF9EB] text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Envoyer un avertissement</span>
                      </button>

                      <button
                        type="button"
                        disabled={!canTargetMember}
                        onClick={() => {
                          setDeleteError(null);
                          setDeletingReport(rep);
                        }}
                        className="px-3 py-1.5 rounded-xl bg-red-600 text-white hover:bg-red-700 text-[11px] font-bold flex items-center gap-1.5 transition-all cursor-pointer shadow-2xs disabled:opacity-45 disabled:cursor-not-allowed"
                      >
                        <UserX className="w-3.5 h-3.5" />
                        <span>Supprimer le compte</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </main>

      {/* VUE MOBILE PLEIN ÉCRAN FAÇON INSTAGRAM / SNAPCHAT POUR LA CONVERSATION SUPPORT */}
      {mobileSupportChatOpen && selectedSupportConv && (
        <div className="fixed inset-0 z-50 lg:hidden flex flex-col bg-[#FFF9EB] dark:bg-[#18181B] animate-fade-in">
          {/* Barre supérieure avec bouton retour ← */}
          <div className="px-3 py-3 bg-[#FFF9EB] dark:bg-[#18181B] border-b border-[#C7B7A3]/50 dark:border-zinc-800 flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setMobileSupportChatOpen(false)}
              aria-label="Retour aux conversations"
              className="p-2 rounded-full bg-[#E8D8C4]/80 dark:bg-zinc-800 text-[#6D2932] dark:text-[#FFF9EB] hover:bg-[#E8D8C4] cursor-pointer shrink-0"
            >
              <ArrowLeft className="w-5 h-5" />
            </button>

            {selectedSupportConv.userAvatar ? (
              <img
                src={selectedSupportConv.userAvatar}
                alt={selectedSupportConv.userName}
                className="w-9 h-9 rounded-full object-cover border border-[#C7B7A3] shrink-0"
              />
            ) : (
              <div className="w-9 h-9 rounded-full bg-[#6D2932] text-[#FFF9EB] font-bold text-xs flex items-center justify-center shrink-0">
                {(selectedSupportConv.userName || 'U').slice(0, 1).toUpperCase()}
              </div>
            )}

            <div className="min-w-0 flex-1">
              <p className="text-sm font-bold text-[#6D2932] dark:text-[#FFF9EB] truncate">
                {selectedSupportConv.userName}
              </p>
              {selectedSupportConv.userEmail && (
                <p className="text-[11px] text-[#27272A]/65 dark:text-zinc-400 truncate">
                  {selectedSupportConv.userEmail}
                </p>
              )}
            </div>
          </div>

          {/* Fil de messages plein écran */}
          <div className="flex-1 overflow-y-auto custom-scrollbar p-4 space-y-3">
            {selectedSupportConv.messages.map((msg) => {
              const isAdminMsg = msg.senderRole === 'admin';
              return (
                <div
                  key={msg.id}
                  className={`flex flex-col ${isAdminMsg ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[84%] px-3.5 py-2.5 rounded-2xl text-xs leading-relaxed shadow-2xs ${
                      isAdminMsg
                        ? 'bg-[#6D2932] text-[#FFF9EB] rounded-br-sm'
                        : 'bg-white dark:bg-zinc-800 text-[#27272A] dark:text-[#FFF9EB] border border-[#C7B7A3]/60 dark:border-zinc-700 rounded-bl-sm'
                    }`}
                  >
                    <p className="text-[10px] font-bold opacity-80 mb-0.5">
                      {isAdminMsg ? msg.senderName || 'Équipe Outlys' : selectedSupportConv.userName}
                    </p>
                    <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                  </div>
                  <span className="text-[10px] text-[#27272A]/55 dark:text-zinc-500 mt-1 px-1">
                    {formatDateTime(msg.createdAt) || ''}
                  </span>
                </div>
              );
            })}
            <div ref={mobileSupportMessagesEndRef} />
          </div>

          {/* Champ de réponse collé en bas */}
          <form
            onSubmit={handleSendSupportReply}
            className="p-3 border-t border-[#C7B7A3]/50 dark:border-zinc-800 bg-[#FFF9EB] dark:bg-zinc-900 shrink-0 space-y-1.5"
          >
            {supportNotice && (
              <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1 px-1">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                <span>{supportNotice}</span>
              </p>
            )}
            <div className="flex items-end gap-2">
              <textarea
                value={supportReplyDraft}
                onChange={(e) => setSupportReplyDraft(e.target.value)}
                rows={1}
                maxLength={2000}
                placeholder={`Écrire à ${selectedSupportConv.userName}...`}
                className="flex-1 px-3.5 py-2.5 rounded-2xl bg-white dark:bg-zinc-800 border border-[#C7B7A3] dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB] placeholder:text-[#27272A]/45 dark:placeholder:text-zinc-500 focus:outline-none focus:border-[#6D2932] resize-none max-h-28"
              />
              <button
                type="submit"
                disabled={!supportReplyDraft.trim() || sendingSupportReply}
                aria-label="Envoyer la réponse"
                className="px-4 py-2.5 rounded-2xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer shadow-xs disabled:opacity-45 flex items-center gap-1.5 shrink-0 h-[40px]"
              >
                {sendingSupportReply ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Envoyer</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODALE : ENVOYER UN AVERTISSEMENT */}
      {warningReport && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            onClick={() => !sendingWarning && setWarningReport(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-fade-in"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-lg bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-[#C7B7A3]/70 dark:border-zinc-800 p-5 sm:p-6 z-10 max-h-[92vh] overflow-y-auto custom-scrollbar animate-scale-in space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-[#6D2932] text-[#FFF9EB]">
                  <ShieldAlert className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                    Envoyer un avertissement
                  </h3>
                  <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                    Destinataire :{' '}
                    <strong>
                      {warningReport.targetUserName || warningReport.targetLabel || 'Membre signalé'}
                    </strong>
                    {warningReport.targetUserHandle ? ` (${warningReport.targetUserHandle})` : ''}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => !sendingWarning && setWarningReport(null)}
                className="p-1.5 rounded-full hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 text-[#27272A] dark:text-zinc-400 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleConfirmSendWarning} className="space-y-4">
              <div className="space-y-2">
                <label className="block text-xs font-bold text-[#6D2932] dark:text-amber-200">
                  Choisir un modèle pré-rédigé
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {WARNING_TEMPLATES.map((tpl) => {
                    const active = selectedWarningTemplateId === tpl.id;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        onClick={() => {
                          setSelectedWarningTemplateId(tpl.id);
                          setWarningDraft(tpl.body);
                        }}
                        className={`p-2.5 rounded-2xl border text-left transition-all cursor-pointer ${
                          active
                            ? 'bg-[#6D2932] text-[#FFF9EB] border-[#6D2932] shadow-xs'
                            : 'bg-[#E8D8C4]/50 dark:bg-zinc-900 border-[#C7B7A3]/60 dark:border-zinc-800 text-[#27272A] dark:text-zinc-200 hover:border-[#6D2932]'
                        }`}
                      >
                        <span className="text-xs font-bold block">{tpl.title}</span>
                        <span
                          className={`text-[10px] block mt-0.5 leading-snug ${
                            active ? 'text-[#E8D8C4]' : 'text-[#27272A]/65 dark:text-zinc-400'
                          }`}
                        >
                          {tpl.subtitle}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="block text-xs font-bold text-[#6D2932] dark:text-amber-200">
                  Message d'avertissement (modifiable avant envoi)
                </label>
                <textarea
                  value={warningDraft}
                  onChange={(e) => setWarningDraft(e.target.value)}
                  rows={5}
                  maxLength={2000}
                  required
                  className="w-full px-3 py-2.5 rounded-2xl bg-white dark:bg-zinc-900 border border-[#C7B7A3] dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB] focus:outline-none focus:ring-2 focus:ring-[#6D2932]"
                />
                <p className="text-[11px] text-[#27272A]/65 dark:text-zinc-400">
                  L'avertissement sera envoyé dans sa cloche de notifications, visible dans son espace Contact & aide, et transmis par e-mail. Le signalement passera automatiquement en « Traité ».
                </p>
              </div>

              {warningError && (
                <div className="p-2.5 rounded-xl bg-red-100 dark:bg-red-950/50 border border-red-300 text-red-700 dark:text-red-300 text-xs font-semibold">
                  {warningError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  disabled={sendingWarning}
                  onClick={() => setWarningReport(null)}
                  className="px-4 py-2 rounded-xl bg-[#E8D8C4]/70 dark:bg-zinc-800 text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] hover:bg-[#E8D8C4] cursor-pointer"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  disabled={!warningDraft.trim() || sendingWarning}
                  className="px-5 py-2 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
                >
                  {sendingWarning ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  <span>Envoyer l'avertissement</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODALE : CONFIRMATION DE SUPPRESSION DÉFINITIVE DU COMPTE */}
      {deletingReport && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            onClick={() => !deletingAccount && setDeletingReport(null)}
            className="fixed inset-0 bg-black/60 backdrop-blur-xs animate-fade-in"
          />
          <div
            role="dialog"
            aria-modal="true"
            className="relative w-full max-w-md bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-red-300 dark:border-red-900/60 p-5 sm:p-6 z-10 animate-scale-in space-y-4"
          >
            <div className="flex items-center justify-between pb-3 border-b border-red-200/70 dark:border-red-900/40">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-2xl bg-red-600 text-white">
                  <UserX className="w-4 h-4" />
                </div>
                <h3 className="text-base sm:text-lg font-bold font-serif text-red-700 dark:text-red-400">
                  Supprimer ce compte ?
                </h3>
              </div>
              <button
                type="button"
                onClick={() => !deletingAccount && setDeletingReport(null)}
                className="p-1.5 rounded-full hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 text-[#27272A] dark:text-zinc-400 cursor-pointer"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3 text-xs text-[#27272A] dark:text-zinc-200 leading-relaxed">
              <div className="p-3 rounded-2xl bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-900/50 space-y-1">
                <p className="font-bold text-red-800 dark:text-red-300">
                  Compte concerné :{' '}
                  {deletingReport.targetUserName || deletingReport.targetLabel || 'Compte signalé'}
                  {deletingReport.targetUserHandle ? ` (${deletingReport.targetUserHandle})` : ''}
                </p>
                <p className="text-red-700/90 dark:text-red-300/85">
                  Attention : cette action est <strong>définitive et irréversible</strong>. Le compte utilisateur ainsi que toutes ses données associées (messages, photos, sorties, groupes créés) seront supprimés de la base de données.
                </p>
              </div>
            </div>

            {deleteError && (
              <div className="p-2.5 rounded-xl bg-red-100 dark:bg-red-950/50 border border-red-300 text-red-700 dark:text-red-300 text-xs font-semibold">
                {deleteError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={deletingAccount}
                onClick={() => setDeletingReport(null)}
                className="px-4 py-2 rounded-xl bg-[#E8D8C4]/70 dark:bg-zinc-800 text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] hover:bg-[#E8D8C4] cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                disabled={deletingAccount}
                onClick={handleConfirmDeleteAccount}
                className="px-5 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700 transition-all cursor-pointer disabled:opacity-50 flex items-center gap-1.5 shadow-sm"
              >
                {deletingAccount ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserX className="w-3.5 h-3.5" />}
                <span>Supprimer définitivement</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
