import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { Header } from './components/Header';
import { SidebarDrawer } from './components/SidebarDrawer';
import { GroupBanner } from './components/GroupBanner';
import { GroupTabs } from './components/GroupTabs';

// Tabs
import { AgendaTab } from './components/tabs/AgendaTab';
import { DiscussionTab } from './components/tabs/DiscussionTab';
import { SondagesTab } from './components/tabs/SondagesTab';
import { GalerieTab } from './components/tabs/GalerieTab';
import { LogistiqueTab } from './components/tabs/LogistiqueTab';
import { PartageFraisTab } from './components/tabs/PartageFraisTab';

// Modals
import { ProfileModal } from './components/modals/ProfileModal';
import { AuthModal } from './components/modals/AuthModal';
import { CalendarViewModal } from './components/modals/CalendarViewModal';
import { AddFriendsModal } from './components/modals/AddFriendsModal';
import { NotificationsModal } from './components/modals/NotificationsModal';
import { CreateGroupModal } from './components/modals/CreateGroupModal';
import { CreateEventModal } from './components/modals/CreateEventModal';
import { CreatePollModal } from './components/modals/CreatePollModal';
import { PollTieBreakModal } from './components/modals/PollTieBreakModal';
import { AddExpenseModal } from './components/modals/AddExpenseModal';
import { AddTaskModal } from './components/modals/AddTaskModal';
import { ImageViewerModal } from './components/modals/ImageViewerModal';
import { AddGroupMemberModal } from './components/modals/AddGroupMemberModal';
import { EditGroupModal } from './components/modals/EditGroupModal';
import { ConvertChoicePollModal } from './components/modals/ConvertChoicePollModal';
import { ResetPasswordModal } from './components/modals/ResetPasswordModal';
import { AvatarViewerModal } from './components/modals/AvatarViewerModal';
import { GroupMembersModal } from './components/modals/GroupMembersModal';
import { InviteReconcileModal } from './components/modals/InviteReconcileModal';
import { GroupCallModal } from './components/modals/GroupCallModal';
import { IncomingCallAlertModal } from './components/modals/IncomingCallAlertModal';
import { ExactAlarmPermissionModal } from './components/modals/ExactAlarmPermissionModal';
import { AppDownloadBanner } from './components/AppDownloadBanner';
import { DownloadAppPage } from './components/DownloadAppPage';
import { LegalPage } from './components/LegalPage';
import { LegalDocType } from './components/modals/LegalModal';
import { AdminSite } from './components/AdminSite';
import { isUserAdmin } from './utils/admin';
import { getFrontendOrigin } from './utils/env';
import { NotFoundPage } from './components/NotFoundPage';
import { PublicEventRsvpPage } from './components/PublicEventRsvpPage';
import { VerifyEmailPage } from './components/VerifyEmailPage';
import { HelpGuideModal } from './components/modals/HelpGuideModal';
import { ReportModal, ReportTarget } from './components/modals/ReportModal';
import { formatDateOnly } from './utils/formatters';

// API Client & Types
import { api } from './services/api';
import { realtimeService } from './services/realtime';
import { soundService } from './services/soundService';
import {
  saveNativeSession,
  getNativeSession,
  clearNativeSession,
  initPushNotifications,
  triggerHaptic,
  triggerHapticNotification,
  setupAppUrlListener,
  syncSystemBarsTheme,
  initLocalNotifications,
  sendNativeLocalNotification,
  sendNativeIncomingCallAlert,
  requestAllAppPermissions,
  isExactAlarmPermissionGranted,
  openExactAlarmSettings,
} from './services/nativeService';
import {
  TabType,
  UserProfile,
  Group,
  EventItem,
  ChatMessage,
  Poll,
  PollOption,
  GalleryItem,
  LogisticsTask,
  TaskCategory,
  Expense,
  ExpenseCategory,
  DebtSettlement,
  Friend,
  AppNotification,
  GroupMember,
  GroupCallSession,
  BlockedUser,
} from './types';
import { Loader2, RefreshCw, PlusCircle, UserPlus, Users } from 'lucide-react';

export default function App() {
  // Loading & Error States
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Global App States - Initialized with localStorage persistence
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(null);
  const [groups, setGroups] = useState<Group[]>([]);
  const [activeGroupId, setActiveGroupId] = useState<string>(() => {
    return localStorage.getItem('outly_active_group_id') || '';
  });
  const [activeTab, setActiveTab] = useState<TabType>(() => {
    const savedTab = localStorage.getItem('outly_active_tab') as TabType;
    const validTabs: TabType[] = ['agenda', 'discussion', 'sondages', 'galerie', 'logistique', 'partage_frais'];
    return validTabs.includes(savedTab) ? savedTab : 'agenda';
  });

  // Persist Active Group and Active Tab
  useEffect(() => {
    if (activeGroupId) {
      localStorage.setItem('outly_active_group_id', activeGroupId);
    }
  }, [activeGroupId]);

  useEffect(() => {
    if (activeTab) {
      localStorage.setItem('outly_active_tab', activeTab);
    }
  }, [activeTab]);

  const activeTabRef = useRef<TabType>(activeTab);
  const activeGroupIdRef = useRef<string>(activeGroupId);

  useEffect(() => {
    activeTabRef.current = activeTab;
  }, [activeTab]);

  useEffect(() => {
    activeGroupIdRef.current = activeGroupId;
  }, [activeGroupId]);

  // Local Saved Sessions (Isolement strict des sessions locales mémorisées sur cet appareil)
  const [savedSessions, setSavedSessions] = useState<UserProfile[]>(() => {
    try {
      const stored = localStorage.getItem('outly_saved_sessions');
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });

  const saveLocalSession = useCallback((user: UserProfile) => {
    if (!user || !user.id) return;
    setSavedSessions((prev) => {
      const existsIndex = prev.findIndex((u) => u.id === user.id);
      let updated: UserProfile[];
      if (existsIndex >= 0) {
        updated = [...prev];
        updated[existsIndex] = { ...updated[existsIndex], ...user };
      } else {
        updated = [...prev, user];
      }
      try {
        localStorage.setItem('outly_saved_sessions', JSON.stringify(updated));
      } catch (err) {
        console.error('Failed to save session to localStorage:', err);
      }
      return updated;
    });
  }, []);

  const removeLocalSession = useCallback((userId: string) => {
    setSavedSessions((prev) => {
      const updated = prev.filter((u) => u.id !== userId);
      try {
        localStorage.setItem('outly_saved_sessions', JSON.stringify(updated));
      } catch (err) {
        console.error('Failed to remove session from localStorage:', err);
      }
      return updated;
    });
  }, []);

  // Core PostgreSQL Datasets
  const [events, setEvents] = useState<EventItem[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [polls, setPolls] = useState<Poll[]>([]);
  const [galleryItems, setGalleryItems] = useState<GalleryItem[]>([]);
  const [tasks, setTasks] = useState<LogisticsTask[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [settlements, setSettlements] = useState<DebtSettlement[]>([]);
  const [friends, setFriends] = useState<Friend[]>([]);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [blockedUsers, setBlockedUsers] = useState<BlockedUser[]>([]);
  const [isHelpGuideOpen, setIsHelpGuideOpen] = useState(false);
  const [reportTarget, setReportTarget] = useState<ReportTarget | null>(null);
  const [verifyEmailToken, setVerifyEmailToken] = useState<string | null>(() => {
    const p = window.location.pathname;
    if (p === '/verify-email' || p.startsWith('/verify-email/')) {
      const sp = new URLSearchParams(window.location.search);
      return sp.get('token') || p.replace('/verify-email', '').replace(/^\//, '').split('/')[0] || null;
    }
    return null;
  });

  // Modal / View states
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isFriendsOpen, setIsFriendsOpen] = useState(false);
  const [isNotificationsOpen, setIsNotificationsOpen] = useState(false);
  const [isCreateGroupOpen, setIsCreateGroupOpen] = useState(false);
  const [isAddGroupMemberOpen, setIsAddGroupMemberOpen] = useState(false);
  const [isCreateEventOpen, setIsCreateEventOpen] = useState(false);
  const [editingEvent, setEditingEvent] = useState<EventItem | null>(null);
  const [duplicatingEvent, setDuplicatingEvent] = useState<EventItem | null>(null);
  const [galleryEventFilterId, setGalleryEventFilterId] = useState<string | null>(null);
  const [publicRsvpToken, setPublicRsvpToken] = useState<string | null>(() => {
    const p = window.location.pathname;
    if (p.startsWith('/rsvp/')) {
      const tok = p.replace('/rsvp/', '').split('/')[0]?.trim();
      return tok || null;
    }
    return null;
  });
  const [isCreatePollOpen, setIsCreatePollOpen] = useState(false);
  const [editingPoll, setEditingPoll] = useState<Poll | null>(null);
  const [tieBreakPoll, setTieBreakPoll] = useState<Poll | null>(null);
  const [tieBreakOptions, setTieBreakOptions] = useState<PollOption[]>([]);
  const [convertChoiceData, setConvertChoiceData] = useState<{ poll: Poll; winningOption: PollOption | null } | null>(null);
  const [isAddExpenseOpen, setIsAddExpenseOpen] = useState(false);
  const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
  const [isDownloadPage, setIsDownloadPage] = useState<boolean>(() => {
    return window.location.pathname.startsWith('/telecharger') || window.location.pathname.startsWith('/download');
  });
  const [legalDocRoute, setLegalDocRoute] = useState<LegalDocType | null>(() => {
    const p = window.location.pathname.toLowerCase();
    if (p.startsWith('/a-propos') || p.startsWith('/apropos')) return 'apropos';
    if (p.startsWith('/mentions-legales') || p.startsWith('/mentions')) return 'mentions';
    if (p.startsWith('/cgu')) return 'cgu';
    if (p.startsWith('/politique-de-confidentialite') || p.startsWith('/confidentialite') || p.startsWith('/rgpd')) return 'confidentialite';
    return null;
  });
  const [isAdminPage, setIsAdminPage] = useState<boolean>(() => {
    return window.location.pathname.toLowerCase().startsWith('/admin');
  });
  const [isNotFoundPage, setIsNotFoundPage] = useState<boolean>(() => {
    const p = window.location.pathname.toLowerCase();
    if (p === '' || p === '/' || p === '/index.html') return false;
    if (p.startsWith('/telecharger') || p.startsWith('/download')) return false;
    if (p.startsWith('/reset-password') || p.startsWith('/verify-email')) return false;
    if (p.startsWith('/admin')) return false;
    if (p.startsWith('/a-propos') || p.startsWith('/apropos') || p.startsWith('/mentions') || p.startsWith('/cgu') || p.startsWith('/confidentialite') || p.startsWith('/rgpd') || p.startsWith('/politique')) return false;
    if (p.startsWith('/join') || p.startsWith('/invite') || p.startsWith('/group') || p.startsWith('/rsvp/')) return false;
    return true;
  });
  const [isAddTaskOpen, setIsAddTaskOpen] = useState(false);
  const [openSupportDirectly, setOpenSupportDirectly] = useState(false);
  const [isEditGroupOpen, setIsEditGroupOpen] = useState(false);
  const [isMembersListOpen, setIsMembersListOpen] = useState(false);
  const [eventIdForTask, setEventIdForTask] = useState<string | null>(null);
  const [viewingImage, setViewingImage] = useState<GalleryItem | null>(null);
  const [viewingAvatar, setViewingAvatar] = useState<{ url: string; title?: string; subtitle?: string } | null>(null);
  const [initialEventDate, setInitialEventDate] = useState<string | undefined>(undefined);

  // Group Call states (Audio & Vidéo)
  const [activeCallSession, setActiveCallSession] = useState<GroupCallSession | null>(null);
  const [isCallModalOpen, setIsCallModalOpen] = useState(false);
  const [incomingCallAlert, setIncomingCallAlert] = useState<GroupCallSession | null>(null);
  const [isExactAlarmModalOpen, setIsExactAlarmModalOpen] = useState(false);

  // Deep-link & Reset Password states
  const [isResetPasswordOpen, setIsResetPasswordOpen] = useState(false);
  const [resetPasswordToken, setResetPasswordToken] = useState('');
  const [pendingInviteToken, setPendingInviteToken] = useState<string | null>(() => {
    return localStorage.getItem('outly_pending_invite') || null;
  });
  const [inviteToast, setInviteToast] = useState<{ text: string; success: boolean } | null>(null);
  const [inviteReconcileData, setInviteReconcileData] = useState<{
    groupId: string;
    groupName: string;
    token: string;
    virtualMembers: GroupMember[];
  } | null>(null);

  // Dark Mode (strict toggle via profile button, decoupled from prefers-color-scheme)
  const [isDarkMode, setIsDarkMode] = useState<boolean>(() => {
    return localStorage.getItem('outly_theme') === 'dark';
  });

  // Load all data from PostgreSQL
  const loadData = useCallback(async (userId?: string) => {
    setIsLoading(true);
    setLoadError(null);
    try {
      let activeUserId = userId || localStorage.getItem('outly_user_id');

      // Si l'identifiant stocké est l'ancien fallback 'user-me', le rejeter immédiatement
      if (activeUserId === 'user-me') {
        activeUserId = null;
        localStorage.removeItem('outly_user_id');
        localStorage.removeItem('outly_auth_token');
        localStorage.removeItem('outly_user_profile');
        await clearNativeSession();
      }

      // Récupération automatique de la session persistante native si non trouvée en localStorage
      if (!activeUserId) {
        const nativeSession = await getNativeSession();
        if (nativeSession.userId && nativeSession.userId !== 'user-me') {
          activeUserId = nativeSession.userId;
          localStorage.setItem('outly_user_id', nativeSession.userId);
        }
      }

      // Si aucune session valide, purge immédiate et affichage de la page de connexion
      if (!activeUserId) {
        localStorage.removeItem('outly_user_id');
        localStorage.removeItem('outly_auth_token');
        localStorage.removeItem('outly_user_profile');
        await clearNativeSession();
        setCurrentUser(null);
        const isResetRoute = window.location.pathname.startsWith('/reset-password') || (window.location.search.includes('token=') && !window.location.pathname.startsWith('/verify-email'));
        const isVerifyRoute = window.location.pathname.startsWith('/verify-email');
        const isDownloadRoute = window.location.pathname.startsWith('/telecharger') || window.location.pathname.startsWith('/download');
        const isLegalRoute = window.location.pathname.startsWith('/a-propos') || window.location.pathname.startsWith('/apropos') || window.location.pathname.startsWith('/mentions') || window.location.pathname.startsWith('/cgu') || window.location.pathname.startsWith('/confidentialite') || window.location.pathname.startsWith('/politique') || window.location.pathname.startsWith('/rgpd');
        const isAdminRoute = window.location.pathname.startsWith('/admin');
        const isPublicRsvpRoute = window.location.pathname.startsWith('/rsvp/');
        if (!isResetRoute && !isVerifyRoute && !isDownloadRoute && !isLegalRoute && !isAdminRoute && !isPublicRsvpRoute && !isNotFoundPage) {
          setIsAuthOpen(true);
        }
        setIsLoading(false);
        setGroups([]);
        setEvents([]);
        setMessages([]);
        setPolls([]);
        setGalleryItems([]);
        setTasks([]);
        setExpenses([]);
        setSettlements([]);
        setFriends([]);
        setNotifications([]);
        return;
      }

      const [
        userRes,
        groupsRes,
        eventsRes,
        messagesRes,
        pollsRes,
        galleryRes,
        tasksRes,
        expensesRes,
        settlementsRes,
        friendsRes,
        notifsRes,
        blockedRes,
      ] = await Promise.all([
        api.getUser(activeUserId),
        api.getGroups(activeUserId),
        api.getEvents(undefined, activeUserId),
        api.getMessages(),
        api.getPolls(),
        api.getGallery(),
        api.getTasks(),
        api.getExpenses(),
        api.getSettlements(),
        api.getFriends(activeUserId),
        api.getNotifications(activeUserId),
        api.getBlockedUsers(activeUserId).catch(() => []),
      ]);

      if (userRes && typeof userRes === 'object' && userRes.id) {
        setCurrentUser(userRes);
        localStorage.setItem('outly_user_id', userRes.id);
        saveLocalSession(userRes);
        saveNativeSession(userRes);
        initPushNotifications(userRes.id);
      } else {
        setCurrentUser(null);
      }
      
      const themeFromDb = (userRes && userRes.themePreference) || (localStorage.getItem('outly_theme') as any) || 'light';
      const isDark = themeFromDb === 'dark';
      setIsDarkMode(isDark);
      syncSystemBarsTheme(isDark);

      const safeGroups = Array.isArray(groupsRes) ? groupsRes.filter(Boolean) : [];
      setGroups(safeGroups);
      if (safeGroups.length > 0) {
        setActiveGroupId((prev) => {
          const savedId = localStorage.getItem('outly_active_group_id');
          if (savedId && safeGroups.some((g) => g && g.id === savedId)) {
            return savedId;
          }
          if (prev && safeGroups.some((g) => g && g.id === prev)) {
            return prev;
          }
          return safeGroups[0].id;
        });
      } else {
        setActiveGroupId('');
      }
      setEvents(Array.isArray(eventsRes) ? eventsRes.filter(Boolean) : []);
      setMessages(Array.isArray(messagesRes) ? messagesRes.filter(Boolean) : []);
      setPolls(Array.isArray(pollsRes) ? pollsRes.filter(Boolean) : []);
      setGalleryItems(Array.isArray(galleryRes) ? galleryRes.filter(Boolean) : []);
      setTasks(Array.isArray(tasksRes) ? tasksRes.filter(Boolean) : []);
      setExpenses(Array.isArray(expensesRes) ? expensesRes.filter(Boolean) : []);
      setSettlements(Array.isArray(settlementsRes) ? settlementsRes.filter(Boolean) : []);
      setFriends(Array.isArray(friendsRes) ? friendsRes.filter(Boolean) : []);
      setNotifications(Array.isArray(notifsRes) ? notifsRes.filter(Boolean) : []);
      setBlockedUsers(Array.isArray(blockedRes) ? blockedRes.filter(Boolean) : []);
    } catch (err: any) {
      console.error('Failed to load data from PostgreSQL database:', err);
      // En cas d'erreur d'authentification ou session introuvable : purge immédiate et affichage du login sans fallback
      if (
        err.status === 401 ||
        err.status === 404 ||
        (err.message && (
          err.message.includes('401') ||
          err.message.includes('404') ||
          err.message.includes('Session') ||
          err.message.includes('authentifi') ||
          err.message.includes('introuvable') ||
          err.message.includes('non trouvé') ||
          err.message.includes('invalide')
        ))
      ) {
        localStorage.removeItem('outly_user_id');
        localStorage.removeItem('outly_auth_token');
        localStorage.removeItem('outly_user_profile');
        sessionStorage.clear();
        await clearNativeSession();
        setCurrentUser(null);
        setGroups([]);
        setEvents([]);
        setMessages([]);
        setPolls([]);
        setGalleryItems([]);
        setTasks([]);
        setExpenses([]);
        setSettlements([]);
        setFriends([]);
        setNotifications([]);
        setIsAuthOpen(true);
      } else {
        const rawErr = err?.message || err?.error || err;
        const safeErr = typeof rawErr === 'string' && rawErr.trim() ? rawErr : 'Impossible de se connecter à la base de données Outlys';
        setLoadError(safeErr);
      }
    } finally {
      setIsLoading(false);
    }
  }, [saveLocalSession]);

  // Flux d'événements temps réel (Server-Sent Events)
  useEffect(() => {
    if (!currentUser) {
      realtimeService.disconnect();
      return;
    }

    realtimeService.connect(currentUser.id);

    const unsubscribe = realtimeService.subscribe((event) => {
      switch (event.type) {
        case 'message:created':
          setMessages((prev) => {
            const exists = prev.some((m) => m.id === event.data?.id);
            if (exists) return prev;
            return [...prev, event.data];
          });
          const isViewingCurrentConversation =
            activeTabRef.current === 'discussion' &&
            activeGroupIdRef.current === event.data?.groupId &&
            typeof document !== 'undefined' &&
            document.visibilityState === 'visible';

          if (event.data && event.data.senderId !== currentUser.id && !isViewingCurrentConversation) {
            const senderName = event.data.senderName || 'Nouveau message';
            let messageBody = event.data.text || '';
            if (!messageBody && (event.data.imageUrl || (event.data.imageUrls && event.data.imageUrls.length > 0))) {
              messageBody = '📷 Photo';
            }
            sendNativeLocalNotification(senderName, messageBody, {
              type: 'chat_message',
              groupId: event.data.groupId,
              messageId: event.data.id,
            });
          }
          break;
        case 'message:updated':
          setMessages((prev) =>
            prev.map((m) => (m.id === event.data?.id ? event.data : m))
          );
          break;
        case 'message:deleted':
          setMessages((prev) => prev.filter((m) => m.id !== event.data?.id));
          break;
        case 'message:reaction':
          setMessages((prev) =>
            prev.map((m) =>
              m.id === event.data?.messageId
                ? { ...m, reactions: event.data.reactions }
                : m
            )
          );
          break;
        case 'message:read':
          if (event.data?.groupId && event.data?.userId) {
            setMessages((prev) =>
              prev.map((m) => {
                if (m.groupId === event.data.groupId) {
                  const currentReadBy = Array.isArray(m.readBy) ? m.readBy : [];
                  if (!currentReadBy.includes(event.data.userId)) {
                    return { ...m, readBy: [...currentReadBy, event.data.userId] };
                  }
                }
                return m;
              })
            );
          }
          break;
        case 'connection:restored':
          // Reconnexion transparente : les événements SSE assurent la synchronisation temps réel sans saturer la base de données
          console.debug('[Realtime] Connexion SSE rétablie');
          break;
        case 'notification:created':
          setNotifications((prev) => {
            const exists = prev.some((n) => n.id === event.data?.id);
            if (exists) return prev;
            return [event.data, ...prev];
          });
          if (event.data && (!event.data.userId || event.data.userId === currentUser.id)) {
            const isChatMessage = event.data.type === 'chat';
            const isViewingCurrentConversation =
              isChatMessage &&
              activeTabRef.current === 'discussion' &&
              activeGroupIdRef.current === event.data.groupId &&
              typeof document !== 'undefined' &&
              document.visibilityState === 'visible';

            if (!isViewingCurrentConversation) {
              setInviteToast({ text: event.data.message || event.data.title, success: true });
              setTimeout(() => setInviteToast(null), 5000);
              triggerHapticNotification('success');
              sendNativeLocalNotification(
                event.data.title || 'Outlys',
                event.data.message || 'Nouvelle notification',
                event.data
              );
            }
          }
          break;
        case 'notification:read':
          setNotifications((prev) =>
            prev.map((n) => (n.id === event.data?.id ? { ...n, read: true } : n))
          );
          break;
        case 'notification:read_all':
          setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
          break;
        case 'notification:dismissed':
          setNotifications((prev) => prev.filter((n) => n.id !== event.data?.id));
          break;
        case 'group:created':
          setGroups((prev) => {
            const exists = prev.some((g) => g.id === event.data?.id);
            if (exists) return prev;
            const tempIndex = prev.findIndex((g) => g.id.startsWith('grp-') && g.name === event.data?.name);
            if (tempIndex >= 0) {
              const updated = [...prev];
              updated[tempIndex] = event.data;
              return updated;
            }
            const isMember = event.data?.members?.some((m: any) => m.id === currentUser.id || m.userId === currentUser.id);
            if (isMember) {
              return [event.data, ...prev];
            }
            return prev;
          });
          break;
        case 'group:member_added':
          if (
            event.data?.userId === currentUser.id ||
            event.data?.member?.userId === currentUser.id ||
            event.data?.member?.id === currentUser.id
          ) {
            api.getGroups(currentUser.id).then((refreshedGroups) => {
              setGroups(refreshedGroups);
              setActiveGroupId((prev) => {
                if (prev && refreshedGroups.some((g) => g.id === prev)) return prev;
                return event.groupId || (refreshedGroups.length > 0 ? refreshedGroups[0].id : '');
              });
            }).catch(() => {});
          } else {
            setGroups((prev) =>
              prev.map((g) => {
                if (g.id === event.groupId) {
                  const members = g.members || [];
                  const targetUid = event.data?.member?.userId || event.data?.member?.id;
                  const exists = members.some(
                    (m) => (m.userId || m.id) === targetUid || m.id === event.data?.member?.id || m.userId === event.data?.member?.userId
                  );
                  if (exists) return g;
                  return { ...g, members: [...members, event.data.member] };
                }
                return g;
              })
            );
          }
          break;
        case 'group:member_merged':
          if (event.data?.groupId) {
            const { groupId, virtualUserId, targetUserId, member, expenses: updatedExpenses, settlements: updatedSettlements } = event.data;
            setGroups((prev) =>
              prev.map((g) => {
                if (g.id !== groupId) return g;
                const members = (g.members || []).filter(
                  (m) => (m.userId || m.id) !== virtualUserId && (m.userId || m.id) !== targetUserId
                );
                return { ...g, members: [...members, member] };
              })
            );
            if (updatedExpenses) {
              setExpenses(updatedExpenses);
            }
            if (updatedSettlements) {
              setSettlements(updatedSettlements);
            }
          }
          break;
        case 'group:updated':
          if (event.data) {
            const updatedGroup = event.data.group || event.data;
            if (updatedGroup?.id) {
              setGroups((prev) => {
                const exists = prev.some((g) => g.id === updatedGroup.id);
                if (exists) {
                  return prev.map((g) => (g.id === updatedGroup.id ? { ...g, ...updatedGroup } : g));
                }
                return [...prev, updatedGroup];
              });
            }
          }
          break;
        case 'group:member_removed':
          setGroups((prev) =>
            prev.map((g) => {
              if (g.id === event.groupId) {
                return {
                  ...g,
                  members: (g.members || []).filter((m) => m.userId !== event.data?.userId && m.id !== event.data?.userId),
                };
              }
              return g;
            })
          );
          if (event.data?.expenses) {
            setExpenses((prev) => {
              const others = prev.filter((e) => e.groupId !== event.groupId);
              return [...others, ...event.data.expenses];
            });
          }
          if (event.data?.settlements) {
            setSettlements((prev) => {
              const others = prev.filter((s) => s.groupId !== event.groupId);
              return [...others, ...event.data.settlements];
            });
          }
          break;
        case 'group:deleted':
          const deletedGrpId = event.groupId || event.data?.groupId;
          setGroups((prev) => prev.filter((g) => g.id !== deletedGrpId));
          setActiveGroupId((prev) => {
            if (prev === deletedGrpId) {
              localStorage.removeItem('outly_active_group_id');
              return '';
            }
            return prev;
          });
          break;
        case 'gallery:uploaded':
        case 'photo:uploaded':
          if (event.data) {
            setGalleryItems((prev) => {
              const raw = event.data;
              const newItem: GalleryItem = {
                id: raw.id || `gal-${Date.now()}`,
                groupId: raw.groupId || raw.group_id || '',
                eventId: raw.eventId || raw.event_id || null,
                imageUrl: raw.imageUrl || raw.image_url,
                uploaderId: raw.uploaderId || raw.uploader_id,
                uploaderName: raw.uploaderName || raw.uploader_name || 'Membre',
                uploaderAvatar: raw.uploaderAvatar || raw.uploader_avatar || '',
                caption: raw.caption || '',
                timestamp: raw.timestamp || new Date().toISOString(),
              };
              if (!newItem.imageUrl) return prev;
              const filtered = prev.filter(
                (item) => item.id !== newItem.id && item.imageUrl !== newItem.imageUrl
              );
              return [newItem, ...filtered];
            });
          }
          break;
        case 'gallery:deleted':
          setGalleryItems((prev) => prev.filter((item) => item.id !== event.data?.id));
          break;
        case 'poll:created':
          setPolls((prev) => {
            const exists = prev.some((p) => p.id === event.data?.id);
            if (exists) return prev;
            return [event.data, ...prev];
          });
          break;
        case 'poll:updated':
          setPolls((prev) =>
            prev.map((p) => (p.id === event.data?.id ? event.data : p))
          );
          break;
        case 'poll:voted':
          setPolls((prev) =>
            prev.map((p) => {
              if (p.id === event.data?.pollId) {
                return {
                   ...p,
                   options: (p.options || []).map((opt) =>
                     opt.id === event.data?.optionId ? { ...opt, votes: event.data.votes } : opt
                   ),
                 };
              }
              return p;
            })
          );
          break;
        case 'poll:deleted':
          setPolls((prev) => prev.filter((p) => p.id !== event.data?.pollId));
          break;
        case 'event:created':
          setEvents((prev) => {
            const exists = prev.some((e) => e.id === event.data?.id);
            if (exists) return prev;
            return [event.data, ...prev];
          });
          break;
        case 'event:updated':
          setEvents((prev) =>
            prev.map((e) => (e.id === event.data?.id ? event.data : e))
          );
          break;
        case 'event:deleted':
          setEvents((prev) => prev.filter((e) => e.id !== event.data?.eventId));
          break;
        case 'event:rsvp':
          setEvents((prev) =>
            prev.map((e) => {
              if (e.id === event.data?.eventId) {
                return {
                  ...e,
                  rsvp: { ...e.rsvp, [event.data.userId]: event.data.status },
                };
              }
              return e;
            })
          );
          break;
        case 'event:carpools_updated':
          if (event.data?.eventId && Array.isArray(event.data?.carpools)) {
            setEvents((prev) =>
              prev.map((e) =>
                e.id === event.data.eventId ? { ...e, carpools: event.data.carpools } : e
              )
            );
          }
          break;
        case 'event:playlists_updated':
          if (event.data?.eventId && Array.isArray(event.data?.playlists)) {
            setEvents((prev) =>
              prev.map((e) =>
                e.id === event.data.eventId ? { ...e, playlists: event.data.playlists } : e
              )
            );
          }
          break;
        case 'event:schedule_updated':
          if (event.data?.eventId && Array.isArray(event.data?.scheduleItems)) {
            setEvents((prev) =>
              prev.map((e) =>
                e.id === event.data.eventId ? { ...e, scheduleItems: event.data.scheduleItems } : e
              )
            );
          }
          break;
        case 'task:created':
          setTasks((prev) => {
            const exists = prev.some((t) => t.id === event.data?.id);
            if (exists) return prev;
            const tempIndex = prev.findIndex(
              (t) => t.id.startsWith('task-') && t.title === event.data?.title && t.groupId === event.data?.groupId
            );
            if (tempIndex >= 0) {
              const updated = [...prev];
              updated[tempIndex] = event.data;
              return updated;
            }
            return [...prev, event.data];
          });
          break;
        case 'task:toggled':
          setTasks((prev) =>
            prev.map((t) =>
              t.id === event.data?.id ? { ...t, completed: event.data.completed } : t
            )
          );
          break;
        case 'task:claimed':
        case 'task:unclaimed':
          setTasks((prev) =>
            prev.map((t) =>
              t.id === event.data?.id
                ? {
                    ...t,
                    assignedToId: event.data.assignedToId,
                    assignedToName: event.data.assignedToName,
                    assignedToAvatar: event.data.assignedToAvatar,
                  }
                : t
            )
          );
          break;
        case 'task:deleted':
          setTasks((prev) => prev.filter((t) => t.id !== event.data?.id));
          break;
        case 'expense:created':
          setExpenses((prev) => {
            const exists = prev.some((exp) => exp.id === event.data?.id);
            if (exists) return prev;
            const tempIndex = prev.findIndex(
              (exp) => exp.id.startsWith('exp-') && exp.title === event.data?.title && exp.groupId === event.data?.groupId
            );
            if (tempIndex >= 0) {
              const updated = [...prev];
              updated[tempIndex] = event.data;
              return updated;
            }
            return [event.data, ...prev];
          });
          break;
        case 'expense:deleted':
          setExpenses((prev) => prev.filter((exp) => exp.id !== event.data?.id));
          break;
        case 'expense:updated':
          if (event.data) {
            setExpenses((prev) =>
              prev.map((exp) => (exp.id === event.data?.id ? event.data : exp))
            );
          }
          break;
        case 'settlement:updated':
          if (event.data) {
            setSettlements((prev) => {
              const filtered = prev.filter(
                (s) =>
                  s.id !== event.data.id &&
                  !(
                    (!s.groupId || s.groupId === event.data.groupId) &&
                    s.fromUserId === event.data.fromUserId &&
                    s.toUserId === event.data.toUserId
                  )
              );
              return [event.data, ...filtered];
            });
          }
          break;
        case 'friend:requested':
        case 'friend:accepted':
        case 'friend:updated':
        case 'friend:deleted':
          api.getFriends(currentUser.id).then(setFriends).catch(() => {});
          break;
        case 'call:started':
          if (event.data?.groupId === activeGroupId) {
            setActiveCallSession(event.data);
          }
          if (event.data && event.data.initiatorId !== currentUser.id) {
            // Cas 4 : Déjà en ligne dans un appel
            if (isCallModalOpen) {
              soundService.playCallWaitingBeep();
            } else {
              // Cas 3 & Cas 1/2 : Afficher la modale d'alerte et émettre la notification native d'appel
              setIncomingCallAlert(event.data);
              sendNativeIncomingCallAlert(event.data);
            }
          }
          break;
        case 'call:joined':
          // Dès que le premier destinataire décroche, couper immédiatement la sonnerie d'attente
          soundService.stopRingtone();
          if (event.data?.groupId === activeGroupId || (activeCallSession && activeCallSession.callId === event.data?.callId)) {
            setActiveCallSession((prev) => {
              if (prev && prev.callId === event.data?.callId) {
                return { ...prev, participants: event.data.participants || prev.participants };
              }
              return event.data?.call || event.data;
            });
          }
          if (incomingCallAlert && incomingCallAlert.callId === event.data?.callId) {
            const hasJoined = (event.data?.participants || []).some((p: any) => p.userId === currentUser.id);
            if (hasJoined) {
              setIncomingCallAlert(null);
            }
          }
          break;
        case 'call:declined':
          if (event.data?.userId === currentUser.id) {
            setIncomingCallAlert(null);
          }
          break;
        case 'call:participant_left':
          if (event.data?.groupId === activeGroupId || (activeCallSession && activeCallSession.callId === event.data?.callId)) {
            setActiveCallSession((prev) => {
              if (prev && prev.callId === event.data?.callId) {
                const nextParticipants = event.data.participants || [];
                // Si tous les autres ont raccroché et qu'il ne reste plus qu'un participant
                if (nextParticipants.length <= 1) {
                  soundService.stopRingtone();
                }
                return { ...prev, participants: nextParticipants };
              }
              return prev;
            });
          }
          break;
        case 'call:solitary_participant':
          // Clôture automatique dès qu'il ne reste plus qu'une seule personne dans la communication
          if (
            isCallModalOpen &&
            (activeCallSession?.callId === event.data?.callId ||
             event.data?.remainingParticipantId === currentUser.id)
          ) {
            soundService.stopRingtone();
            soundService.playLeaveSound();
            setIsCallModalOpen(false);
            setActiveCallSession(null);
            setInviteToast({
              text: "Tous les autres membres ont raccroché. Le salon d'appel a été clôturé automatiquement.",
              success: true,
            });
            setTimeout(() => setInviteToast(null), 4500);
          }
          break;
        case 'call:state_updated':
          if (event.data?.groupId === activeGroupId || (activeCallSession && activeCallSession.callId === event.data?.callId)) {
            setActiveCallSession((prev) => {
              if (prev && prev.callId === event.data?.callId) {
                const participants = (prev.participants || []).map((p: any) => {
                  if (p.userId === event.data.userId) {
                    return {
                      ...p,
                      ...(event.data.isMuted !== undefined ? { isMuted: event.data.isMuted, muted: event.data.isMuted } : {}),
                      ...(event.data.muted !== undefined ? { isMuted: event.data.muted, muted: event.data.muted } : {}),
                      ...(event.data.isSpeaking !== undefined ? { isSpeaking: event.data.isSpeaking } : {}),
                    };
                  }
                  return p;
                });
                return { ...prev, participants };
              }
              return prev;
            });
          }
          break;
        case 'call:ended':
          soundService.stopRingtone();
          if (event.data?.groupId === activeGroupId || (activeCallSession && activeCallSession.callId === event.data?.callId)) {
            setActiveCallSession(null);
            setIsCallModalOpen(false);
          }
          setIncomingCallAlert(null);
          break;
      }
    });

    return () => {
      unsubscribe();
      realtimeService.disconnect();
    };
  }, [currentUser, activeGroupId, isCallModalOpen, incomingCallAlert, activeCallSession]);

  // Initialisation des notifications locales natives
  useEffect(() => {
    initLocalNotifications((action) => {
      if (action?.notification?.extra?.groupId) {
        setActiveGroupId(action.notification.extra.groupId);
        if (action.actionId === 'accept' && action.notification.extra.callId) {
          setIsCallModalOpen(true);
        }
      }
    });
  }, []);

  // Demande groupée des autorisations (Notifications, Micro, Caméra) dès l'ouverture / connexion
  useEffect(() => {
    if (currentUser) {
      const hasPrompted = localStorage.getItem('outlys_initial_permissions_prompted');
      if (!hasPrompted) {
        localStorage.setItem('outlys_initial_permissions_prompted', 'true');
        const timer = setTimeout(() => {
          requestAllAppPermissions().catch(() => {});
        }, 1200);
        return () => clearTimeout(timer);
      }
    }
  }, [currentUser]);

  // Vérification de l'autorisation système Android « Alarmes et rappels » au lancement
  useEffect(() => {
    let isMounted = true;
    const checkExactAlarm = async () => {
      try {
        const isGranted = await isExactAlarmPermissionGranted();
        if (!isGranted && isMounted) {
          const dismissedSession = sessionStorage.getItem('outlys_exact_alarm_dismissed');
          if (!dismissedSession) {
            setIsExactAlarmModalOpen(true);
          }
        }
      } catch (err) {
        console.debug('[ExactAlarm] Vérification au démarrage:', err);
      }
    };

    const timer = setTimeout(checkExactAlarm, 1500);

    // Re-vérifier automatiquement quand l'utilisateur revient des paramètres Android
    const handleRecheckOnFocus = async () => {
      try {
        const isGranted = await isExactAlarmPermissionGranted();
        if (isGranted && isMounted) {
          setIsExactAlarmModalOpen(false);
        }
      } catch (_) {}
    };

    window.addEventListener('focus', handleRecheckOnFocus);
    document.addEventListener('visibilitychange', handleRecheckOnFocus);

    return () => {
      isMounted = false;
      clearTimeout(timer);
      window.removeEventListener('focus', handleRecheckOnFocus);
      document.removeEventListener('visibilitychange', handleRecheckOnFocus);
    };
  }, []);

  // Suivi discret des visites : un seul appel par session navigateur
  useEffect(() => {
    try {
      if (!sessionStorage.getItem('outlys_visit_tracked')) {
        sessionStorage.setItem('outlys_visit_tracked', '1');
        api.trackVisit().catch(() => {});
      }
    } catch {
      // Ignorer si sessionStorage indisponible
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  // Handle URL deep-links & SPA routes (/reset-password, /invite/:token, /join/:token, /join/group-...)
  useEffect(() => {
    const handleIncomingUrl = (urlString: string) => {
      try {
        let cleanUrlString = urlString;
        const appOrigin = getFrontendOrigin();
        if (cleanUrlString.startsWith('outlys://')) {
          cleanUrlString = cleanUrlString.replace('outlys://', `${appOrigin}/`);
        }
        const url = new URL(cleanUrlString, appOrigin);
        const pathname = url.pathname;
        const tokenParam = url.searchParams.get('token');

        // 0. Public Event RSVP route (/rsvp/:token)
        if (pathname.startsWith('/rsvp/')) {
          const rsvpTok = pathname.replace('/rsvp/', '').split('/')[0]?.trim();
          if (rsvpTok) {
            setPublicRsvpToken(rsvpTok);
            setIsAuthOpen(false);
            setIsNotFoundPage(false);
            return;
          }
        }

        // 0a. Email Verification route (/verify-email?token=... or /verify-email/:token)
        if (pathname === '/verify-email' || pathname.startsWith('/verify-email/')) {
          const vTok = tokenParam || pathname.replace('/verify-email', '').replace(/^\//, '').split('/')[0]?.trim();
          if (vTok) {
            setVerifyEmailToken(vTok);
            setIsAuthOpen(false);
            setIsNotFoundPage(false);
            return;
          }
        }

        // 0b. Download page route (/telecharger, /download)
        if (pathname === '/telecharger' || pathname.startsWith('/telecharger/') || pathname === '/download' || pathname.startsWith('/download/')) {
          setIsDownloadPage(true);
          setIsAuthOpen(false);
          return;
        }

        // 1. Password reset route (supports /reset-password, /reset-password?token=..., /reset-password/:token, or ?token=...)
        if (pathname === '/reset-password' || pathname.startsWith('/reset-password/') || (tokenParam && !pathname.startsWith('/invite') && !pathname.startsWith('/join') && !pathname.startsWith('/verify-email'))) {
          const token = tokenParam || (pathname.startsWith('/reset-password') ? pathname.replace('/reset-password', '').replace(/^\//, '') : null);
          if (token) {
            setResetPasswordToken(token);
            setIsResetPasswordOpen(true);
            setIsAuthOpen(false);
            return;
          }
        }

        // 2. Invitation route (/invite/:token, /join/:token, /join/group-..., /invite?token=..., /join?token=...)
        let inviteToken: string | null = null;
        if (pathname.startsWith('/invite/')) {
          inviteToken = pathname.replace('/invite/', '').split('/')[0];
        } else if (pathname.startsWith('/join/')) {
          const segments = pathname.replace('/join/', '').split('/');
          if (tokenParam) {
            inviteToken = tokenParam;
          } else if (segments[0] && segments[0].length > 0) {
            inviteToken = segments[0];
          }
        } else if (tokenParam && (pathname === '/invite' || pathname === '/join' || pathname === '/')) {
          inviteToken = tokenParam;
        }

        if (inviteToken) {
          setPendingInviteToken(inviteToken);
          localStorage.setItem('outly_pending_invite', inviteToken);
        }
      } catch (err) {
        console.error('Error parsing deep-link route:', err);
      }
    };

    handleIncomingUrl(window.location.href);

    const handlePopState = () => {
      const p = window.location.pathname.toLowerCase();
      if (p.startsWith('/rsvp/')) {
        const tok = window.location.pathname.replace('/rsvp/', '').split('/')[0]?.trim();
        setPublicRsvpToken(tok || null);
      } else {
        setPublicRsvpToken(null);
      }
      if (p === '/verify-email' || p.startsWith('/verify-email/')) {
        const sp = new URLSearchParams(window.location.search);
        const vTok = sp.get('token') || window.location.pathname.replace('/verify-email', '').replace(/^\//, '').split('/')[0]?.trim();
        setVerifyEmailToken(vTok || null);
      } else {
        setVerifyEmailToken(null);
      }
      setIsDownloadPage(p.startsWith('/telecharger') || p.startsWith('/download'));
      setIsAdminPage(p.startsWith('/admin'));
      if (p.startsWith('/a-propos') || p.startsWith('/apropos')) setLegalDocRoute('apropos');
      else if (p.startsWith('/mentions-legales') || p.startsWith('/mentions')) setLegalDocRoute('mentions');
      else if (p.startsWith('/cgu')) setLegalDocRoute('cgu');
      else if (p.startsWith('/politique-de-confidentialite') || p.startsWith('/confidentialite') || p.startsWith('/rgpd')) setLegalDocRoute('confidentialite');
      else setLegalDocRoute(null);

      const isValid = p === '' || p === '/' || p === '/index.html' ||
        p.startsWith('/telecharger') || p.startsWith('/download') ||
        p.startsWith('/reset-password') || p.startsWith('/verify-email') || p.startsWith('/admin') ||
        p.startsWith('/a-propos') || p.startsWith('/apropos') || p.startsWith('/mentions') || p.startsWith('/cgu') || p.startsWith('/confidentialite') || p.startsWith('/rgpd') || p.startsWith('/politique') ||
        p.startsWith('/join') || p.startsWith('/invite') || p.startsWith('/group') || p.startsWith('/rsvp/');
      setIsNotFoundPage(!isValid);
    };
    window.addEventListener('popstate', handlePopState);

    const cleanup = setupAppUrlListener((incomingUrl) => {
      handleIncomingUrl(incomingUrl);
    });

    return () => {
      window.removeEventListener('popstate', handlePopState);
      cleanup();
    };
  }, []);

  // Process pending invitation once user is authenticated
  useEffect(() => {
    if (!currentUser || !pendingInviteToken) return;

    const processInvite = async () => {
      try {
        const inv = await api.getInvitationByToken(pendingInviteToken);
        if (!inv) {
          throw new Error('Invitation introuvable ou expirée');
        }

        if (inv.groupId) {
          // 1. Récupérer les données du groupe pour vérifier les membres
          const groupData = await api.getGroup(inv.groupId).catch(() => null);
          const members: GroupMember[] = groupData?.members || inv.members || [];
          const isAlreadyMember = members.some(
            (m: GroupMember) => (m.userId || m.id) === currentUser.id
          );

          if (isAlreadyMember) {
            await api.acceptInvitationByToken(pendingInviteToken, currentUser.id).catch(() => {});
            setPendingInviteToken(null);
            localStorage.removeItem('outly_pending_invite');
            window.history.replaceState({}, '', '/');
            await loadData(currentUser.id);
            setActiveGroupId(inv.groupId);
            setInviteToast({
              text: `Vous faites déjà partie du groupe "${groupData?.name || inv.groupName || 'Groupe'}" !`,
              success: true,
            });
            setTimeout(() => setInviteToast(null), 5000);
            return;
          }

          // 2. Détecter la présence de participants sans compte (hors comptes supprimés)
          const rawVirtuals: GroupMember[] = (Array.isArray(inv.virtualMembers) && inv.virtualMembers.length > 0)
            ? inv.virtualMembers
            : (Array.isArray(groupData?.virtualMembers) && groupData.virtualMembers.length > 0)
            ? groupData.virtualMembers
            : members.filter((m: GroupMember) => {
                const isVirt = Boolean(
                  m.isVirtual ||
                  (m.userId && m.userId.startsWith('user-virt-')) ||
                  (m.id && m.id.startsWith('user-virt-'))
                );
                return isVirt;
              });

          const virtuals = (rawVirtuals || []).filter((m: GroupMember) => {
            const isDeleted = Boolean(
              m.isDeleted ||
              m.status === 'deleted' ||
              (typeof m.name === 'string' && m.name.toLowerCase().includes('utilisateur supprimé')) ||
              (typeof m.firstName === 'string' && m.firstName.toLowerCase().includes('utilisateur supprimé'))
            );
            return !isDeleted;
          });

          if (virtuals.length > 0) {
            // Ne pas ajouter aveuglément comme nouveau membre !
            // Afficher l'écran de confirmation intermédiaire de rapprochement
            setInviteReconcileData({
              groupId: inv.groupId,
              groupName: groupData?.name || inv.groupName || 'Groupe',
              token: pendingInviteToken,
              virtualMembers: virtuals,
            });
            return;
          }

          // 3. Aucun participant sans compte : ajout normal en tant que nouveau membre
          await api.acceptInvitationByToken(pendingInviteToken, currentUser.id);
          setPendingInviteToken(null);
          localStorage.removeItem('outly_pending_invite');
          window.history.replaceState({}, '', '/');

          await loadData(currentUser.id);
          setActiveGroupId(inv.groupId);
          setInviteToast({
            text: `Vous avez rejoint le groupe "${inv.groupName || 'd\'escapade'}" ! 🎉`,
            success: true,
          });
          setTimeout(() => setInviteToast(null), 6000);
        } else {
          // Invitation ami
          await api.acceptInvitationByToken(pendingInviteToken, currentUser.id);
          setPendingInviteToken(null);
          localStorage.removeItem('outly_pending_invite');
          window.history.replaceState({}, '', '/');
          await loadData(currentUser.id);
          setInviteToast({
            text: `Vous êtes maintenant connecté avec ${inv.inviterFirstName || 'votre ami'} ! 🎉`,
            success: true,
          });
          setTimeout(() => setInviteToast(null), 6000);
        }
      } catch (err: any) {
        console.error('Error processing invitation:', err);
        setInviteToast({
          text: err.message || 'Invitation introuvable ou expirée',
          success: false,
        });
        setPendingInviteToken(null);
        localStorage.removeItem('outly_pending_invite');
        setTimeout(() => setInviteToast(null), 6000);
      }
    };

    processInvite();
  }, [currentUser, pendingInviteToken, loadData]);

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      document.body.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      document.body.classList.remove('dark');
    }
    syncSystemBarsTheme(isDarkMode);
  }, [isDarkMode]);

  useEffect(() => {
    initLocalNotifications();
  }, []);

  // Synchronisation du canal de groupe temps réel & appel actif lors du changement de groupe
  useEffect(() => {
    setGalleryEventFilterId(null);
    if (activeGroupId) {
      realtimeService.setActiveGroup(activeGroupId);
      api.getActiveCall(activeGroupId)
        .then((session) => setActiveCallSession(session))
        .catch(() => setActiveCallSession(null));
    } else {
      realtimeService.setActiveGroup('');
      setActiveCallSession(null);
    }
  }, [activeGroupId]);

  // Derived current group & active datasets
  const safeGroups = Array.isArray(groups) ? groups.filter(Boolean) : [];
  const activeGroup: Group =
    safeGroups.find((g) => g && g.id === activeGroupId) ||
    safeGroups[0] || {
      id: 'default',
      name: 'Mon Groupe',
      description: '',
      coverImage: 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?w=1000&auto=format&fit=crop&q=80',
      members: [],
      createdAt: new Date().toISOString(),
    };

  const blockedUserIds = useMemo(
    () => (Array.isArray(blockedUsers) ? blockedUsers.map((b) => b.blockedId).filter(Boolean) : []),
    [blockedUsers]
  );

  const blockedUserIdSet = useMemo(() => new Set(blockedUserIds), [blockedUserIds]);

  const groupEvents = useMemo(() => {
    const seen = new Set<string>();
    const safeEvents = Array.isArray(events) ? events.filter(Boolean) : [];
    return safeEvents.filter((e) => {
      if (!e || e.groupId !== activeGroupId) return false;
      if (e.organizerId && blockedUserIdSet.has(e.organizerId)) return false;
      if (seen.has(e.id)) return false;
      seen.add(e.id);
      return true;
    });
  }, [events, activeGroupId, blockedUserIdSet]);

  const groupMessages = (Array.isArray(messages) ? messages : []).filter(
    (m) => m && m.groupId === activeGroupId && !(m.senderId && blockedUserIdSet.has(m.senderId))
  );
  const groupPolls = (Array.isArray(polls) ? polls : []).filter((p) => p && p.groupId === activeGroupId);
  const groupGallery = (Array.isArray(galleryItems) ? galleryItems : []).filter(
    (item) => item && item.groupId === activeGroupId && !(item.uploaderId && blockedUserIdSet.has(item.uploaderId))
  );
  const groupTasks = (Array.isArray(tasks) ? tasks : []).filter((t) => t && t.groupId === activeGroupId);
  const groupExpenses = (Array.isArray(expenses) ? expenses : []).filter((exp) => exp && exp.groupId === activeGroupId);

  const unreadMessagesCount = groupMessages.filter(
    (m) =>
      !m.isSystem &&
      currentUser?.id &&
      m.senderId !== currentUser.id &&
      (!Array.isArray(m.readBy) || !m.readBy.includes(currentUser.id))
  ).length;

  const unreadNotifsCount = notifications.filter((n) => !n.read).length;

  // Marquer automatiquement les messages comme lus dès qu'on consulte l'onglet Discussion
  useEffect(() => {
    if (activeTab === 'discussion' && activeGroupId && currentUser?.id && unreadMessagesCount > 0) {
      api.markGroupMessagesAsRead(activeGroupId, currentUser.id).catch(() => {});
      setMessages((prev) =>
        prev.map((m) => {
          if (m.groupId === activeGroupId && (!Array.isArray(m.readBy) || !m.readBy.includes(currentUser.id))) {
            const currentReadBy = Array.isArray(m.readBy) ? m.readBy : [];
            return { ...m, readBy: [...currentReadBy, currentUser.id] };
          }
          return m;
        })
      );
    }
  }, [activeTab, activeGroupId, currentUser?.id, unreadMessagesCount]);

  // Handlers: Auth
  const handleAuthSuccess = (user: UserProfile) => {
    localStorage.setItem('outly_user_id', user.id);
    saveLocalSession(user);
    saveNativeSession(user);
    initPushNotifications(user.id);
    setCurrentUser(user);
    setIsAuthOpen(false);
    loadData(user.id);
  };

  const handleLogout = async () => {
    localStorage.removeItem('outly_user_id');
    localStorage.removeItem('outly_auth_token');
    await clearNativeSession();
    setCurrentUser(null);
    setIsProfileOpen(false);
    setIsDrawerOpen(false);
    setGroups([]);
    setEvents([]);
    setMessages([]);
    setPolls([]);
    setGalleryItems([]);
    setTasks([]);
    setExpenses([]);
    setFriends([]);
    setNotifications([]);
    setIsAuthOpen(true);
  };

  const handleSwitchUser = (user: UserProfile) => {
    localStorage.setItem('outly_user_id', user.id);
    saveNativeSession(user);
    initPushNotifications(user.id);
    setCurrentUser(user);
    loadData(user.id);
  };

  // Handlers: RSVP
  const handleRsvpChange = async (eventId: string, status: 'going' | 'maybe' | 'declined') => {
    if (!currentUser) return;
    // Optimistic UI update
    setEvents((prev) =>
      prev.map((e) => {
        if (e.id === eventId) {
          return {
            ...e,
            rsvp: {
              ...e.rsvp,
              [currentUser.id]: status,
            },
          };
        }
        return e;
      })
    );

    try {
      await api.updateRsvp(eventId, status, currentUser.id);
    } catch (err) {
      console.error('Error updating RSVP in PostgreSQL:', err);
    }
  };

  const handleUpdateMemberRsvp = async (
    eventId: string,
    targetUserId: string,
    status: 'going' | 'maybe' | 'declined'
  ) => {
    setEvents((prev) =>
      prev.map((e) =>
        e.id === eventId ? { ...e, rsvp: { ...e.rsvp, [targetUserId]: status } } : e
      )
    );
    try {
      await api.updateRsvp(eventId, status, targetUserId);
    } catch (err) {
      console.error('Error updating member RSVP in PostgreSQL:', err);
    }
  };

  const handleAddCarpool = async (
    eventId: string,
    data: { carLabel: string; departureLocation: string; seatsTotal: number; notes?: string }
  ) => {
    if (!currentUser) return;
    const res = await api.addEventCarpool(eventId, {
      driverId: currentUser.id,
      driverName: currentUser.name || currentUser.firstName || 'Conducteur',
      driverAvatar: currentUser.avatar,
      ...data,
    });
    if (Array.isArray(res.carpools)) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, carpools: res.carpools } : e))
      );
    }
  };

  const handleToggleCarpoolSeat = async (
    eventId: string,
    carpoolId: string,
    targetUser?: { userId: string; userName: string; userAvatar?: string }
  ) => {
    if (!currentUser) return;
    const participant = targetUser || {
      userId: currentUser.id,
      userName: currentUser.name || currentUser.firstName || 'Passager',
      userAvatar: currentUser.avatar,
    };
    const res = await api.toggleCarpoolSeat(eventId, carpoolId, participant);
    if (Array.isArray(res.carpools)) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, carpools: res.carpools } : e))
      );
    }
  };

  const handleDeleteCarpool = async (eventId: string, carpoolId: string) => {
    const res = await api.deleteEventCarpool(eventId, carpoolId);
    if (Array.isArray(res.carpools)) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, carpools: res.carpools } : e))
      );
    }
  };

  const handleAddPlaylist = async (eventId: string, data: { title: string; url: string }) => {
    if (!currentUser) return;
    const res = await api.addEventPlaylist(eventId, {
      ...data,
      addedById: currentUser.id,
      addedByName: currentUser.name || currentUser.firstName || 'Membre',
    });
    if (Array.isArray(res.playlists)) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, playlists: res.playlists } : e))
      );
    }
  };

  const handleDeletePlaylist = async (eventId: string, playlistId: string) => {
    const res = await api.deleteEventPlaylist(eventId, playlistId);
    if (Array.isArray(res.playlists)) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, playlists: res.playlists } : e))
      );
    }
  };

  const handleAddScheduleItem = async (
    eventId: string,
    data: { title: string; date?: string; time?: string; location?: string; note?: string }
  ) => {
    if (!currentUser) return;
    const res = await api.addEventScheduleItem(eventId, {
      ...data,
      addedById: currentUser.id,
      addedByName: currentUser.name || currentUser.firstName || 'Membre',
    });
    if (Array.isArray(res.scheduleItems)) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, scheduleItems: res.scheduleItems } : e))
      );
    }
  };

  const handleUpdateScheduleItem = async (
    eventId: string,
    itemId: string,
    data: { title: string; date?: string; time?: string; location?: string; note?: string }
  ) => {
    const res = await api.updateEventScheduleItem(eventId, itemId, data);
    if (Array.isArray(res.scheduleItems)) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, scheduleItems: res.scheduleItems } : e))
      );
    }
  };

  const handleDeleteScheduleItem = async (eventId: string, itemId: string) => {
    const res = await api.deleteEventScheduleItem(eventId, itemId);
    if (Array.isArray(res.scheduleItems)) {
      setEvents((prev) =>
        prev.map((e) => (e.id === eventId ? { ...e, scheduleItems: res.scheduleItems } : e))
      );
    }
  };

  const handleAddEventGuest = async (
    eventId: string,
    name: string,
    status: 'going' | 'maybe'
  ) => {
    const res = await api.addEventGuest(eventId, { name, status });
    if (res.member) {
      const targetGroupId = res.groupId || activeGroupId;
      setGroups((prev) =>
        prev.map((g) => {
          if (g.id !== targetGroupId) return g;
          const existingMembers = g.members || [];
          const uid = res.member.userId || res.member.id;
          if (existingMembers.some((m) => (m.userId || m.id) === uid)) return g;
          return { ...g, members: [...existingMembers, res.member] };
        })
      );
      const guestUid = res.member.userId || res.member.id;
      setEvents((prev) =>
        prev.map((e) =>
          e.id === eventId
            ? { ...e, rsvp: { ...e.rsvp, [guestUid]: status } }
            : e
        )
      );
    }
  };

  const handleEventTokenGenerated = (eventId: string, token: string) => {
    setEvents((prev) =>
      prev.map((e) => (e.id === eventId ? { ...e, publicRsvpToken: token } : e))
    );
  };

  // Handlers: Blocage & déblocage d'utilisateurs (Modération App Store / Play Store)
  const handleBlockUser = async (targetUserId: string, targetUserName: string) => {
    if (!currentUser || !targetUserId || targetUserId === currentUser.id) return;
    setBlockedUsers((prev) => {
      if (prev.some((b) => b.blockedId === targetUserId)) return prev;
      return [{ blockedId: targetUserId, blockedName: targetUserName || 'Utilisateur', createdAt: new Date().toISOString() }, ...prev];
    });
    setInviteToast({
      text: `${targetUserName || 'Cet utilisateur'} a été bloqué. Ses messages et contenus sont désormais masqués pour vous.`,
      success: true,
    });
    setTimeout(() => setInviteToast(null), 5000);
    try {
      await api.blockUser(currentUser.id, targetUserId, targetUserName);
    } catch (err) {
      console.error('Error blocking user in PostgreSQL:', err);
    }
  };

  const handleUnblockUser = async (targetUserId: string) => {
    if (!currentUser || !targetUserId) return;
    setBlockedUsers((prev) => prev.filter((b) => b.blockedId !== targetUserId));
    setInviteToast({
      text: 'Utilisateur débloqué. Ses contenus sont de nouveau visibles.',
      success: true,
    });
    setTimeout(() => setInviteToast(null), 4000);
    try {
      await api.unblockUser(currentUser.id, targetUserId);
    } catch (err) {
      console.error('Error unblocking user in PostgreSQL:', err);
    }
  };

  // Handlers: Chat Message & Emoji Reactions
  const handleSendMessage = async (text: string, imageUrl?: string, imageUrls?: string[]) => {
    if (!currentUser || !activeGroupId) return;
    triggerHaptic('light');
    const tempId = `msg-${Date.now()}`;
    const allImages = imageUrls && imageUrls.length > 0 ? imageUrls : imageUrl ? [imageUrl] : undefined;
    const primaryImageUrl = imageUrl || (imageUrls && imageUrls[0]) || undefined;

    const newMsg: ChatMessage = {
      id: tempId,
      groupId: activeGroupId,
      senderId: currentUser.id,
      senderName: currentUser.name || `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || 'Utilisateur',
      senderAvatar: currentUser.avatar,
      timestamp: new Date().toISOString(),
      text,
      imageUrl: primaryImageUrl,
      imageUrls: allImages,
      readBy: [currentUser.id],
      reactions: [],
    };

    setMessages((prev) => [...prev, newMsg]);

    if (allImages && allImages.length > 0) {
      setGalleryItems((prev) => {
        const newGalleryItems = allImages
          .filter((img) => !prev.some((item) => item.imageUrl === img))
          .map((img, idx) => ({
            id: `gal-${Date.now()}-${idx}`,
            groupId: activeGroupId,
            imageUrl: img,
            uploaderId: currentUser.id,
            uploaderName: currentUser.name || `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || 'Utilisateur',
            uploaderAvatar: currentUser.avatar,
            timestamp: new Date().toISOString(),
            caption: text || 'Photo partagée dans le fil',
          }));
        return [...newGalleryItems, ...prev];
      });
    }

    try {
      const savedMsg = await api.sendMessage({
        id: tempId,
        groupId: activeGroupId,
        senderId: currentUser.id,
        text,
        imageUrl: primaryImageUrl,
        imageUrls: allImages,
        timestamp: newMsg.timestamp,
        readBy: [currentUser.id],
        reactions: [],
      });
      // Replace with confirmed DB message
      setMessages((prev) => prev.map((m) => (m.id === tempId ? savedMsg : m)));
    } catch (err) {
      console.error('Error saving message in PostgreSQL:', err);
    }
  };

  const handleAddReaction = async (messageId: string, emoji: string) => {
    if (!currentUser) return;
    // Optimistic reaction update
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg.id !== messageId) return msg;

        let reactions = [...(msg.reactions || [])];
        const existingGroup = reactions.find((r) => r.emoji === emoji);

        if (existingGroup) {
          if (!Array.isArray(existingGroup.users)) {
            existingGroup.users = [currentUser.id];
          } else if (existingGroup.users.includes(currentUser.id)) {
            existingGroup.users = existingGroup.users.filter((u) => u !== currentUser.id);
          } else {
            existingGroup.users.push(currentUser.id);
          }
        } else {
          reactions.push({ emoji, users: [currentUser.id] });
        }

        reactions = reactions.filter((r) => r.users.length > 0);
        return { ...msg, reactions };
      })
    );

    try {
      await api.toggleMessageReaction(messageId, emoji, currentUser.id);
    } catch (err) {
      console.error('Error toggling reaction in PostgreSQL:', err);
    }
  };

  const handleEditMessage = async (messageId: string, newText: string) => {
    if (!currentUser) return;
    setMessages((prev) =>
      prev.map((m) => (m.id === messageId ? { ...m, text: newText } : m))
    );
    try {
      await api.editMessage(messageId, newText);
    } catch (err) {
      console.error('Error editing message in PostgreSQL:', err);
    }
  };

  const handleDeleteMessage = async (messageId: string) => {
    if (!currentUser) return;
    setMessages((prev) => prev.filter((m) => m.id !== messageId));
    try {
      await api.deleteMessage(messageId);
    } catch (err) {
      console.error('Error deleting message in PostgreSQL:', err);
    }
  };

  // Handlers: Appels Audio et Vidéo en temps réel (Salon ouvert)
  const handleStartCall = async (type: 'audio' | 'video') => {
    if (!activeGroupId || !currentUser) return;
    try {
      const res = await api.startCall(activeGroupId, type, currentUser.id);
      const session = res.call || res;
      setActiveCallSession(session);
      setIsCallModalOpen(true);
    } catch (err) {
      console.error('Erreur démarrage appel:', err);
    }
  };

  const handleJoinCall = async () => {
    if (!activeGroupId || !currentUser || !activeCallSession?.callId) return;
    try {
      const res = await api.joinCall(activeGroupId, activeCallSession.callId, currentUser);
      const session = res.call || res;
      setActiveCallSession(session);
      setIsCallModalOpen(true);
    } catch (err: any) {
      console.error('Erreur rejoindre appel:', err);
      setInviteToast({ text: "Impossible de rejoindre le salon d'appel.", success: false });
      setTimeout(() => setInviteToast(null), 5000);
    }
  };

  const handleAcceptIncomingCall = async () => {
    if (!incomingCallAlert || !currentUser) return;
    try {
      const targetGroupId = incomingCallAlert.groupId;
      const targetCallId = incomingCallAlert.callId;
      setActiveGroupId(targetGroupId);
      const res = await api.joinCall(targetGroupId, targetCallId, currentUser);
      const session = res.call || res;
      setActiveCallSession(session);
      setIsCallModalOpen(true);
      setIncomingCallAlert(null);
    } catch (err) {
      console.error('Erreur acceptation appel entrant:', err);
      setIncomingCallAlert(null);
    }
  };

  const handleDeclineIncomingCall = async () => {
    if (!incomingCallAlert || !currentUser) return;
    try {
      await api.declineCall(incomingCallAlert.groupId, incomingCallAlert.callId, currentUser.id);
    } catch (_) {}
    setIncomingCallAlert(null);
  };

  const handleCloseCallModal = () => {
    setIsCallModalOpen(false);
    if (activeGroupId) {
      api.getActiveCall(activeGroupId)
        .then((res) => setActiveCallSession(res.call || res))
        .catch(() => setActiveCallSession(null));
    }
  };

  // Handlers: Poll Vote
  const handleVotePoll = async (
    pollId: string,
    optionId: string,
    status: 'available' | 'unavailable' | 'yes' | 'no' = 'available'
  ) => {
    if (!currentUser) return;
    setPolls((prev) =>
      prev.map((poll) => {
        if (poll.id === pollId) {
          const updatedOptions = (poll.options || []).map((opt) => {
            if (opt.id === optionId) {
              const currentVotes = opt.votes || [];
              const otherVotes = currentVotes.filter((v) => v.userId !== currentUser.id);
              return {
                ...opt,
                votes: [
                  ...otherVotes,
                  {
                    userId: currentUser.id,
                    userName: currentUser.name || currentUser.firstName || 'Moi',
                    userAvatar: currentUser.avatar,
                    status,
                  },
                ],
              };
            }
            return opt;
          });
          return { ...poll, options: updatedOptions };
        }
        return poll;
      })
    );

    try {
      await api.votePoll(pollId, optionId, status, currentUser.id);
    } catch (err) {
      console.error('Error voting in PostgreSQL:', err);
    }
  };

  // Handlers: Convert Poll to Event
  const handleConvertPollToEvent = (poll: Poll, winningOption: PollOption | null, tiedOptions?: PollOption[]) => {
    if (tiedOptions && tiedOptions.length > 1) {
      setTieBreakPoll(poll);
      setTieBreakOptions(tiedOptions);
    } else if (poll.type === 'choice') {
      setConvertChoiceData({ poll, winningOption });
    } else if (winningOption) {
      executeConvertToEvent(poll, winningOption);
    }
  };

  const executeConvertToEvent = async (
    poll: Poll,
    option: PollOption,
    customDates?: { start: string; end?: string; location?: string }
  ) => {
    if (!currentUser) return;

    // 1. Clean Title
    const cleanTitle = poll.type === 'choice' && option.text
      ? `${poll.title} • ${option.text}`
      : poll.title
          .replace(/^(sondage\s*:\s*|sondage\s*-\s*|\[sondage\]\s*)/i, '')
          .replace(/\([^)]*date[^)]*\)/gi, '')
          .replace(/\([^)]*\d{1,2}[\/\-\.\s]\d{1,2}[^)]*\)/gi, '')
          .trim() || poll.title;

    // 2. Exact target start and end dates
    let startDateTime: string;
    let endDateTime: string | undefined;

    if (customDates) {
      startDateTime = customDates.start;
      endDateTime = customDates.end || customDates.start;
    } else if (option.startDate || option.dateValue) {
      startDateTime = option.startDate || option.dateValue!;
      endDateTime = option.endDate || option.endDateValue || startDateTime;
    } else {
      const matched = option.text.match(/\d{4}-\d{2}-\d{2}/);
      const targetDate = matched ? matched[0] : new Date().toISOString().split('T')[0];
      startDateTime = `${targetDate}T09:00:00.000Z`;
      endDateTime = startDateTime;
    }

    const newEventData: Partial<EventItem> = {
      groupId: poll.groupId,
      title: cleanTitle,
      startDateTime,
      endDateTime,
      location: customDates?.location || '',
      gpsUrl: customDates?.location ? `https://maps.google.com/?q=${encodeURIComponent(customDates.location)}` : undefined,
      description: '',
      bannerImage:
        'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&auto=format&fit=crop&q=80',
      organizerId: currentUser.id,
      organizerName: currentUser.firstName,
      organizerAvatar: currentUser.avatar,
      reminder24h: true,
      rsvp: {
        [currentUser.id]: 'going',
      },
    };

    try {
      const createdEvent = await api.createEvent(newEventData);
      setEvents((prev) => {
        if (prev.some((e) => e.id === createdEvent.id)) return prev;
        return [createdEvent, ...prev];
      });

      // 3. Single conversion & immediate deletion/archive from PostgreSQL
      await api.deletePoll(poll.id);
      setPolls((prev) => prev.filter((p) => p.id !== poll.id));

      // Close modals
      setTieBreakPoll(null);
      setTieBreakOptions([]);
      setConvertChoiceData(null);

      // Switch to agenda tab
      setActiveTab('agenda');

      const systemMsg: Partial<ChatMessage> = {
        id: `msg-sys-${Date.now()}`,
        groupId: poll.groupId,
        senderId: 'system',
        text: `L'événement "${cleanTitle}" a été planifié pour le ${new Date(startDateTime).toLocaleDateString('fr-FR')} dans l'Agenda.`,
        isSystem: true,
        systemType: 'event',
      };
      const savedMsg = await api.sendMessage(systemMsg);
      setMessages((prev) => [...prev, savedMsg]);
    } catch (err) {
      console.error('Error converting poll to event in PostgreSQL:', err);
    }
  };

  // Handlers: Gallery Upload & Delete
  const handleUploadGalleryImage = async (imageUrl: string, caption?: string, eventId?: string | null) => {
    if (!currentUser || !activeGroupId) return;
    const tempId = `gal-${Date.now()}`;
    const optimisticItem: GalleryItem = {
      id: tempId,
      groupId: activeGroupId,
      eventId: eventId || null,
      imageUrl,
      uploaderId: currentUser.id,
      uploaderName: currentUser.name || `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || 'Utilisateur',
      uploaderAvatar: currentUser.avatar,
      timestamp: new Date().toISOString(),
      caption,
    };

    // Optimistic UI update
    setGalleryItems((prev) => [optimisticItem, ...prev]);

    try {
      const newItem = await api.uploadGalleryItem({
        groupId: activeGroupId,
        eventId: eventId || null,
        imageUrl,
        uploaderId: currentUser.id,
        caption,
        timestamp: optimisticItem.timestamp,
      });
      setGalleryItems((prev) => prev.map((item) => (item.id === tempId ? newItem : item)));
    } catch (err) {
      console.error('Error uploading gallery image in PostgreSQL:', err);
      setGalleryItems((prev) => prev.filter((item) => item.id !== tempId));
    }
  };

  const handleDeleteGalleryItem = async (item: GalleryItem) => {
    setGalleryItems((prev) => prev.filter((g) => g.id !== item.id));
    try {
      await api.deleteGalleryItem(item.id);
    } catch (err) {
      console.error('Error deleting gallery item in PostgreSQL:', err);
    }
  };

  // Handlers: Tasks
  const handleToggleTaskComplete = async (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) => (t.id === taskId ? { ...t, completed: !t.completed } : t))
    );

    try {
      await api.toggleTaskComplete(taskId);
    } catch (err) {
      console.error('Error toggling task in PostgreSQL:', err);
    }
  };

  const handleClaimTask = async (taskId: string) => {
    if (!currentUser) return;
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              assignedToId: currentUser.id,
              assignedToName: currentUser.name || currentUser.firstName || 'Membre',
              assignedToAvatar: currentUser.avatar,
            }
          : t
      )
    );

    try {
      await api.claimTask(taskId, currentUser.id);
    } catch (err) {
      console.error('Error claiming task in PostgreSQL:', err);
    }
  };

  const handleUnclaimTask = async (taskId: string) => {
    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              assignedToId: null,
              assignedToName: null,
              assignedToAvatar: null,
            }
          : t
      )
    );

    try {
      await api.unclaimTask(taskId);
    } catch (err) {
      console.error('Error unclaiming task in PostgreSQL:', err);
    }
  };

  const handleAssignTask = async (taskId: string, targetUserId: string | null) => {
    if (!targetUserId) {
      await handleUnclaimTask(taskId);
      return;
    }
    const targetMember = activeGroup?.members?.find((m) => m.userId === targetUserId);
    const assignedName =
      targetMember?.name ||
      targetMember?.firstName ||
      (currentUser?.id === targetUserId
        ? currentUser.name || currentUser.firstName || 'Membre'
        : 'Membre');
    const assignedAvatar =
      targetMember?.avatar ||
      (currentUser?.id === targetUserId ? currentUser.avatar : undefined) ||
      null;

    setTasks((prev) =>
      prev.map((t) =>
        t.id === taskId
          ? {
              ...t,
              assignedToId: targetUserId,
              assignedToName: assignedName,
              assignedToAvatar: assignedAvatar,
            }
          : t
      )
    );

    try {
      await api.claimTask(taskId, targetUserId);
    } catch (err) {
      console.error('Error assigning task in PostgreSQL:', err);
    }
  };

  const handleAddTask = async (taskData: Partial<LogisticsTask>) => {
    if (!currentUser || !activeGroupId) return;
    const tempId = `task-${Date.now()}`;
    const targetEventId = taskData.eventId || eventIdForTask || undefined;
    const optimisticTask: LogisticsTask = {
      id: tempId,
      groupId: activeGroupId,
      eventId: targetEventId,
      title: taskData.title || 'Nouvelle tâche',
      quantity: taskData.quantity || '1',
      category: (taskData.category as TaskCategory) || 'Matériel',
      assignedToId: taskData.assignedToId || null,
      assignedToName: taskData.assignedToName || null,
      assignedToAvatar: taskData.assignedToAvatar || null,
      createdBy: currentUser.id,
      completed: false,
      createdAt: new Date().toISOString(),
    };

    // Optimistic UI update
    setTasks((prev) => [...prev, optimisticTask]);

    try {
      const newTask = await api.createTask({
        groupId: activeGroupId,
        eventId: targetEventId,
        title: taskData.title || 'Nouvelle tâche',
        quantity: taskData.quantity || '1',
        category: (taskData.category as TaskCategory) || 'Matériel',
        assignedToId: taskData.assignedToId || null,
        createdBy: currentUser.id,
      });
      setTasks((prev) => {
        const alreadyHasDbItem = prev.some((t) => t.id === newTask.id);
        if (alreadyHasDbItem) {
          return prev.filter((t) => t.id !== tempId);
        }
        return prev.map((t) => (t.id === tempId ? newTask : t));
      });
    } catch (err) {
      console.error('Error adding task in PostgreSQL:', err);
      setTasks((prev) => prev.filter((t) => t.id !== tempId));
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    try {
      await api.deleteTask(taskId);
    } catch (err) {
      console.error('Error deleting task in PostgreSQL:', err);
    }
  };

  // Handlers: Expenses & Settlements (Les transactions restent visibles uniquement dans l'onglet Partage des frais)
  const handleAddExpense = async (expenseData: Partial<Expense>) => {
    if (!currentUser || !activeGroupId) return;
    triggerHaptic('medium');
    const tempId = `exp-${Date.now()}`;
    const optimisticExp: Expense = {
      id: tempId,
      groupId: activeGroupId,
      title: expenseData.title || 'Dépense',
      amount: expenseData.amount || 0,
      date: expenseData.date || new Date().toISOString().split('T')[0],
      category: (expenseData.category as ExpenseCategory) || 'Autre',
      paidById: expenseData.paidById || currentUser.id,
      paidByName: currentUser.name || `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || 'Utilisateur',
      paidByAvatar: currentUser.avatar,
      splitMode: expenseData.splitMode || 'custom',
      participantIds: expenseData.participantIds || activeGroup.members.map((m) => m.userId || m.id),
      sharesSnapshot: expenseData.sharesSnapshot || {},
      createdAt: new Date().toISOString(),
    };

    // 1. Instantaneous optimistic state update
    setExpenses((prev) => [optimisticExp, ...prev]);

    try {
      const newExp = await api.createExpense({
        groupId: activeGroupId,
        title: expenseData.title || 'Dépense',
        amount: expenseData.amount || 0,
        date: expenseData.date || new Date().toISOString().split('T')[0],
        category: (expenseData.category as ExpenseCategory) || 'Autre',
        paidById: expenseData.paidById || currentUser.id,
        splitMode: 'custom',
        participantIds: expenseData.participantIds || activeGroup.members.map((m) => m.userId || m.id),
        sharesSnapshot: expenseData.sharesSnapshot || {},
      });

      // 2. Immediate direct state update with the real server entity
      setExpenses((prev) => {
        const filtered = prev.filter((e) => e.id !== tempId && e.id !== newExp.id);
        return [newExp, ...filtered];
      });

    } catch (err) {
      console.error('Error adding expense in PostgreSQL:', err);
      setExpenses((prev) => prev.filter((exp) => exp.id !== tempId));
    }
  };

  const handleUpdateExpense = async (expenseId: string, expenseData: Partial<Expense>) => {
    if (!currentUser || !activeGroupId) return;
    triggerHaptic('medium');

    // 1. Instantaneous optimistic state update
    setExpenses((prev) =>
      prev.map((exp) => (exp.id === expenseId ? { ...exp, ...expenseData } as Expense : exp))
    );

    try {
      const updated = await api.updateExpense(expenseId, expenseData);
      setExpenses((prev) =>
        prev.map((exp) => (exp.id === expenseId ? updated : exp))
      );

    } catch (err) {
      console.error('Error updating expense in PostgreSQL:', err);
      // Reload on error to ensure sync
      api.getExpenses(activeGroupId).then(setExpenses).catch(() => {});
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!currentUser || !activeGroupId) return;
    triggerHaptic('heavy');

    // 1. Instantaneous optimistic state update
    setExpenses((prev) => prev.filter((exp) => exp.id !== expenseId));

    try {
      await api.deleteExpense(expenseId);

    } catch (err) {
      console.error('Error deleting expense in PostgreSQL:', err);
      // Reload on error to ensure sync
      api.getExpenses(activeGroupId).then(setExpenses).catch(() => {});
    }
  };

  const navigateToDownload = () => {
    window.history.pushState({}, '', '/telecharger');
    setIsDownloadPage(true);
  };

  const handleToggleSettlementStatus = async (settlement: DebtSettlement) => {
    try {
      const newStatus: 'settled' | 'pending' = settlement.status || 'settled';
      const targetGroupId = activeGroupId || activeGroup?.id || (settlement.groupId && settlement.groupId !== 'group-current' ? settlement.groupId : 'group-current');
      const numericAmount = typeof settlement.amount === 'string' ? parseFloat(settlement.amount) : (Number(settlement.amount) || 0);

      const settlementId = settlement.id && !settlement.id.startsWith('settle-user-') && !settlement.id.startsWith('settle-')
        ? settlement.id
        : `settle_${targetGroupId}_${settlement.fromUserId}_${settlement.toUserId}`;

      const optimisticSettlement: DebtSettlement = {
        ...settlement,
        id: settlementId,
        groupId: targetGroupId,
        amount: numericAmount,
        status: newStatus,
        settledAt: newStatus === 'settled' ? (settlement.settledAt || new Date().toISOString()) : undefined,
      };

      // Instantaneous synchronous optimistic update in React state
      setSettlements((prev) => {
        const filtered = prev.filter(
          (s) =>
            s.id !== settlement.id &&
            s.id !== settlementId &&
            !(
              (!s.groupId || s.groupId === targetGroupId || s.groupId === 'group-current') &&
              s.fromUserId === settlement.fromUserId &&
              s.toUserId === settlement.toUserId
            )
        );
        return [optimisticSettlement, ...filtered];
      });

      const saved = await api.toggleSettlement({
        id: settlementId,
        groupId: targetGroupId,
        fromUserId: settlement.fromUserId,
        toUserId: settlement.toUserId,
        amount: numericAmount,
        status: newStatus,
      });

      if (saved) {
        setSettlements((prev) => {
          const filtered = prev.filter(
            (s) =>
              s.id !== settlement.id &&
              s.id !== settlementId &&
              s.id !== saved.id &&
              !(
                (!s.groupId || s.groupId === targetGroupId || s.groupId === 'group-current') &&
                s.fromUserId === saved.fromUserId &&
                s.toUserId === saved.toUserId
              )
          );
          return [saved, ...filtered];
        });

      }
    } catch (err) {
      console.error('Erreur lors du règlement de la dette en base:', err);
      setInviteToast({ text: 'Impossible de synchroniser le règlement avec le serveur.', success: false });
      setTimeout(() => setInviteToast(null), 4000);
    }
  };

  // Handlers: Create & Edit & Delete Group
  const handleCreateGroup = async (groupData: Partial<Group>, invitedFriendIds: string[]) => {
    if (!currentUser) return;
    const tempId = `grp-${Date.now()}`;
    const optimisticGroup: Group = {
      id: tempId,
      name: groupData.name || 'Nouveau Groupe',
      description: groupData.description || '',
      coverImage: groupData.coverImage || 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?w=1000&auto=format&fit=crop&q=80',
      members: [
        {
          id: `gm-${Date.now()}`,
          userId: currentUser.id,
          name: currentUser.name || `${currentUser.firstName || ''} ${currentUser.lastName || ''}`.trim() || 'Utilisateur',
          firstName: currentUser.name || currentUser.firstName,
          lastName: '',
          handle: currentUser.handle,
          avatar: currentUser.avatar,
          shares: currentUser.shares || 1,
          role: 'admin',
        },
      ],
      createdAt: new Date().toISOString(),
    };

    setGroups((prev) => [optimisticGroup, ...prev]);
    setActiveGroupId(tempId);
    setActiveTab('agenda');

    try {
      const newGroup = await api.createGroup(groupData, invitedFriendIds, currentUser.id);
      setGroups((prev) => {
        const alreadyHasDbItem = prev.some((g) => g.id === newGroup.id);
        if (alreadyHasDbItem) {
          return prev.filter((g) => g.id !== tempId);
        }
        return prev.map((g) => (g.id === tempId ? newGroup : g));
      });
      setActiveGroupId(newGroup.id);

      // Immediate cache invalidation & re-fetching
      api.getGroups(currentUser.id).then((refreshed) => {
        if (Array.isArray(refreshed) && refreshed.length > 0) {
          setGroups(refreshed);
        }
      }).catch(() => {});
    } catch (err) {
      console.error('Error creating group in PostgreSQL:', err);
      setGroups((prev) => prev.filter((g) => g.id !== tempId));
    }
  };

  const handleLeaveGroup = async () => {
    if (!currentUser || !activeGroupId) return;
    const leavingGroupId = activeGroupId;
    try {
      await api.leaveGroup(leavingGroupId, currentUser.id);
      const remainingGroups = groups.filter((g) => g.id !== leavingGroupId);
      setGroups(remainingGroups);
      if (remainingGroups.length > 0) {
        setActiveGroupId(remainingGroups[0].id);
      } else {
        setActiveGroupId('');
      }
    } catch (err) {
      console.error('Error leaving group in PostgreSQL:', err);
    }
  };

  const handleUpdateGroup = async (groupId: string, data: Partial<Group>) => {
    try {
      const updated = await api.updateGroup(groupId, { ...data, authorId: currentUser?.id });
      setGroups((prev) => prev.map((g) => (g.id === groupId ? { ...g, ...updated } : g)));
    } catch (err) {
      console.error('Error updating group in PostgreSQL:', err);
    }
  };

  const handleAddVirtualMember = async (groupId: string, firstName: string) => {
    try {
      const newMember = await api.addVirtualMember(groupId, { firstName });
      setGroups((prev) =>
        prev.map((g) => {
          if (g.id === groupId) {
            const currentMembers = g.members || [];
            const targetUid = newMember.userId || newMember.id;
            const exists = currentMembers.some(
              (m) => (m.userId || m.id) === targetUid || m.id === newMember.id || m.userId === newMember.userId
            );
            if (exists) return g;
            return {
              ...g,
              members: [...currentMembers, newMember],
            };
          }
          return g;
        })
      );
      return newMember;
    } catch (err) {
      console.error('Error adding virtual member in PostgreSQL:', err);
      throw err;
    }
  };

  const handleMergeGroupMember = async (
    groupId: string,
    virtualUserId: string,
    targetUserId: string
  ) => {
    try {
      const res = await api.mergeGroupMember(groupId, virtualUserId, targetUserId);
      if (res.member) {
        setGroups((prev) =>
          prev.map((g) => {
            if (g.id !== groupId) return g;
            const filtered = (g.members || []).filter(
              (m) => (m.userId || m.id) !== virtualUserId && (m.userId || m.id) !== targetUserId
            );
            return {
              ...g,
              members: [...filtered, res.member],
            };
          })
        );
      }
      if (res.expenses) {
        setExpenses(res.expenses);
      } else {
        setExpenses((prev) =>
          prev.map((exp) => {
            if (exp.groupId !== groupId) return exp;
            let changed = false;
            let newPaidById = exp.paidById;
            let newPaidByName = exp.paidByName;
            let newPaidByAvatar = exp.paidByAvatar;
            if (exp.paidById === virtualUserId) {
              newPaidById = targetUserId;
              newPaidByName = res.member?.name || exp.paidByName;
              newPaidByAvatar = res.member?.avatar || exp.paidByAvatar;
              changed = true;
            }
            let newParticipants = Array.isArray(exp.participantIds) ? exp.participantIds : [];
            if (Array.isArray(exp.participantIds) && exp.participantIds.includes(virtualUserId)) {
              newParticipants = exp.participantIds.map((id) => (id === virtualUserId ? targetUserId : id));
              newParticipants = [...new Set(newParticipants)];
              changed = true;
            }
            let newShares = { ...exp.sharesSnapshot };
            if (newShares[virtualUserId] !== undefined) {
              const vShare = newShares[virtualUserId];
              delete newShares[virtualUserId];
              if (newShares[targetUserId] === undefined) {
                newShares[targetUserId] = vShare;
              }
              changed = true;
            }
            if (changed) {
              return {
                ...exp,
                paidById: newPaidById,
                paidByName: newPaidByName,
                paidByAvatar: newPaidByAvatar,
                participantIds: newParticipants,
                sharesSnapshot: newShares,
              };
            }
            return exp;
          })
        );
      }
      if (res.settlements) {
        setSettlements(res.settlements);
      }
      return res;
    } catch (err) {
      console.error('Error merging virtual member in PostgreSQL:', err);
      throw err;
    }
  };

  const handleConfirmInviteMerge = async (virtualMember: GroupMember) => {
    if (!inviteReconcileData || !currentUser) return;
    const vUserId = virtualMember.userId || virtualMember.id;
    try {
      await handleMergeGroupMember(inviteReconcileData.groupId, vUserId, currentUser.id);
      if (inviteReconcileData.token) {
        await api.acceptInvitationByToken(inviteReconcileData.token, currentUser.id).catch(() => {});
      }
      setPendingInviteToken(null);
      localStorage.removeItem('outly_pending_invite');
      window.history.replaceState({}, '', '/');
      await loadData(currentUser.id);
      setActiveGroupId(inviteReconcileData.groupId);
      setInviteReconcileData(null);
      setInviteToast({
        text: `Votre compte a été rattaché à "${virtualMember.name || virtualMember.firstName}". Vos dépenses et dettes associées ont été récupérées ! ✨`,
        success: true,
      });
      setTimeout(() => setInviteToast(null), 6000);
    } catch (err: any) {
      console.error('Error merging member on invite:', err);
      setInviteToast({
        text: err.message || 'Erreur lors du rapprochement du compte',
        success: false,
      });
      setTimeout(() => setInviteToast(null), 6000);
    }
  };

  const handleContinueAsNewMember = async () => {
    if (!inviteReconcileData || !currentUser) return;
    try {
      await api.acceptInvitationByToken(inviteReconcileData.token, currentUser.id);
      setPendingInviteToken(null);
      localStorage.removeItem('outly_pending_invite');
      window.history.replaceState({}, '', '/');
      await loadData(currentUser.id);
      setActiveGroupId(inviteReconcileData.groupId);
      const groupName = inviteReconcileData.groupName;
      setInviteReconcileData(null);
      setInviteToast({
        text: `Vous avez rejoint le groupe "${groupName}" en tant que nouveau membre ! 🎉`,
        success: true,
      });
      setTimeout(() => setInviteToast(null), 6000);
    } catch (err: any) {
      console.error('Error adding new member from invite:', err);
      setInviteToast({
        text: err.message || 'Erreur lors de l\'adhésion au groupe',
        success: false,
      });
      setTimeout(() => setInviteToast(null), 6000);
    }
  };

  const handleRemoveGroupMember = async (groupId: string, memberIdOrUserId: string) => {
    try {
      const res = await api.removeGroupMember(groupId, memberIdOrUserId, currentUser?.id);
      setGroups((prev) =>
        prev.map((g) => {
          if (g.id === groupId) {
            return {
              ...g,
              members: (g.members || []).filter(
                (m) => m.id !== memberIdOrUserId && m.userId !== memberIdOrUserId
              ),
            };
          }
          return g;
        })
      );

      if (res.expenses) {
        setExpenses((prev) => {
          const others = prev.filter((e) => e.groupId !== groupId);
          return [...others, ...res.expenses!];
        });
      }
      if (res.settlements) {
        setSettlements((prev) => {
          const others = prev.filter((s) => s.groupId !== groupId);
          return [...others, ...res.settlements!];
        });
      }
      setInviteToast({
        text: `Le membre a été retiré et son historique comptable a été préservé sous 'Utilisateur supprimé' ! ⚖️`,
        success: true,
      });
      setTimeout(() => setInviteToast(null), 6000);
    } catch (err: any) {
      console.error('Error removing group member:', err);
      setInviteToast({
        text: err.message || 'Erreur lors du retrait du membre',
        success: false,
      });
      setTimeout(() => setInviteToast(null), 6000);
    }
  };

  const handleDeleteGroup = async () => {
    if (!activeGroupId) return;
    const groupToDelete = groups.find((g) => g.id === activeGroupId);
    const groupName = groupToDelete?.name || 'ce groupe';
    const confirmDelete = window.confirm(
      `Êtes-vous sûr de vouloir supprimer le groupe "${groupName}" ?`
    );
    if (!confirmDelete) return;

    const groupIdToDelete = activeGroupId;
    const remaining = groups.filter((g) => g.id !== groupIdToDelete);
    setGroups(remaining);
    setActiveGroupId(remaining.length > 0 ? remaining[0].id : '');

    try {
      await api.deleteGroup(groupIdToDelete, currentUser?.id);
    } catch (err) {
      console.error('Error deleting group in PostgreSQL:', err);
    }
  };

  // Handlers: Create, Edit & Delete Event
  const handleSaveEvent = async (eventData: Partial<EventItem>) => {
    if (!currentUser) return;
    try {
      if (eventData.id) {
        // Edit existing event
        const updated = await api.updateEvent(eventData.id, eventData);
        setEvents((prev) => prev.map((e) => (e.id === updated.id ? updated : e)));
        handleSendMessage(`L'événement "${updated.title}" a été modifié.`);
      } else {
        // Create new event (ou duplication d'un événement existant)
        const newEvent = await api.createEvent({
          ...eventData,
          groupId: activeGroupId,
          organizerId: currentUser.id,
        });
        setEvents((prev) => {
          if (prev.some((e) => e.id === newEvent.id)) return prev;
          return [newEvent, ...prev];
        });
        if (Array.isArray(newEvent.copiedTasks) && newEvent.copiedTasks.length > 0) {
          setTasks((prev) => {
            const existingIds = new Set(prev.map((t) => t.id));
            const uniqueNew = newEvent.copiedTasks!.filter((t) => !existingIds.has(t.id));
            return [...prev, ...uniqueNew];
          });
        }
        handleSendMessage(
          `Nouvel événement programmé : "${newEvent.title}" pour le ${new Date(newEvent.startDateTime).toLocaleDateString('fr-FR')}.`
        );
      }
      setEditingEvent(null);
      setDuplicatingEvent(null);
    } catch (err) {
      console.error('Error saving event in PostgreSQL:', err);
    }
  };

  const handleDeleteEvent = async (eventId: string) => {
    const deletedEvent = events.find((e) => e.id === eventId);
    setEvents((prev) => prev.filter((e) => e.id !== eventId));
    try {
      await api.deleteEvent(eventId);
      if (deletedEvent) {
        handleSendMessage(`L'événement "${deletedEvent.title}" a été supprimé.`);
      }
    } catch (err) {
      console.error('Error deleting event in PostgreSQL:', err);
    }
  };

  // Handlers: Polls
  const isCreatingPollRef = useRef(false);
  const lastCreatedPollTimestampRef = useRef<number>(0);
  const lastCreatedPollTitleRef = useRef<string>('');

  const handleCreatePoll = async (pollData: Partial<Poll>) => {
    if (!currentUser) return;
    const now = Date.now();
    const pollTitle = (pollData.title || '').trim();
    if (
      isCreatingPollRef.current ||
      (now - lastCreatedPollTimestampRef.current < 2500 && lastCreatedPollTitleRef.current === pollTitle)
    ) {
      return;
    }
    isCreatingPollRef.current = true;
    lastCreatedPollTimestampRef.current = now;
    lastCreatedPollTitleRef.current = pollTitle;

    try {
      const newPoll = await api.createPoll({
        ...pollData,
        groupId: activeGroupId,
        createdBy: currentUser.id,
      });
      setPolls((prev) => {
        const filtered = prev.filter((p) => p.id !== newPoll.id);
        return [newPoll, ...filtered];
      });
      // Le nouvel état est directement appliqué via la réponse serveur et diffusé par SSE
    } catch (err) {
      console.error('Error creating poll in PostgreSQL:', err);
    } finally {
      setTimeout(() => {
        isCreatingPollRef.current = false;
      }, 1000);
    }
  };

  const handleUpdatePoll = async (pollId: string, pollData: Partial<Poll>) => {
    try {
      const updated = await api.updatePoll(pollId, pollData);
      setPolls((prev) => prev.map((p) => (p.id === pollId ? updated : p)));
      setEditingPoll(null);
    } catch (err) {
      console.error('Error updating poll in PostgreSQL:', err);
    }
  };

  const handleDeletePoll = async (pollId: string) => {
    setPolls((prev) => prev.filter((p) => p.id !== pollId));
    try {
      await api.deletePoll(pollId);
    } catch (err) {
      console.error('Error deleting poll in PostgreSQL:', err);
    }
  };

  // Handlers: Friends
  const handleSendFriendRequest = async (handleOrEmail: string | string[]) => {
    if (!currentUser) throw new Error('Session non authentifiée');
    try {
      if (Array.isArray(handleOrEmail)) {
        const batchResult = await api.sendBatchFriendRequests(handleOrEmail, currentUser.id);
        if (batchResult.results && batchResult.results.length > 0) {
          const updatedFriends = await api.getFriends(currentUser.id);
          setFriends(updatedFriends);
        }
        return batchResult;
      }

      const newFriend = await api.sendFriendRequest(handleOrEmail, currentUser.id);
      setFriends((prev) => {
        const existing = prev.filter((f) => f.id !== newFriend.id);
        return [newFriend, ...existing];
      });
      return newFriend;
    } catch (err: any) {
      console.error('Error sending friend request in PostgreSQL:', err);
      throw err;
    }
  };

  const handleAcceptFriendRequest = async (friendId: string) => {
    if (!currentUser) return;
    setFriends((prev) =>
      prev.map((f) => (f.id === friendId ? { ...f, status: 'accepted' as const } : f))
    );
    try {
      await api.acceptFriendRequest(friendId, currentUser.id);
      const updatedFriends = await api.getFriends(currentUser.id);
      setFriends(updatedFriends);
    } catch (err) {
      console.error('Error accepting friend request in PostgreSQL:', err);
    }
  };

  const handleDeclineFriendRequest = async (friendId: string) => {
    if (!currentUser) return;
    setFriends((prev) => prev.filter((f) => f.id !== friendId));
    try {
      await api.declineFriendRequest(friendId, currentUser.id);
    } catch (err) {
      console.error('Error declining friend request in PostgreSQL:', err);
    }
  };

  const handleDeleteFriend = async (friendId: string) => {
    if (!currentUser) return;
    setFriends((prev) => prev.filter((f) => f.id !== friendId));
    try {
      await api.deleteFriend(friendId, currentUser.id);
    } catch (err) {
      console.error('Error deleting friend in PostgreSQL:', err);
    }
  };

  // Handlers: Profile Save
  const handleSaveProfile = async (updated: UserProfile) => {
    setCurrentUser(updated);
    saveLocalSession(updated);
    setIsDarkMode(updated.themePreference === 'dark');

    // Update members profile representation in local groups
    setGroups((prev) =>
      prev.map((g) => ({
        ...g,
        members: g.members.map((m) =>
          m.userId === updated.id || m.id === updated.id
            ? {
                ...m,
                name: updated.name || `${updated.firstName || ''} ${updated.lastName || ''}`.trim() || 'Utilisateur',
                avatar: updated.avatar,
                shares: updated.shares,
              }
            : m
        ),
      }))
    );

    try {
      await api.updateUser(updated.id, updated);
    } catch (err) {
      console.error('Error saving profile in PostgreSQL:', err);
    }
  };

  const handleDeleteAccount = async () => {
    if (!currentUser) return;
    try {
      const deletedId = currentUser.id;
      await api.deleteUser(deletedId);
      removeLocalSession(deletedId);
      localStorage.removeItem('outly_user_id');
      localStorage.removeItem('outly_auth_token');
      await clearNativeSession();
      setCurrentUser(null);
      setGroups([]);
      setEvents([]);
      setMessages([]);
      setPolls([]);
      setGalleryItems([]);
      setTasks([]);
      setExpenses([]);
      setFriends([]);
      setNotifications([]);
      setIsAuthOpen(true);
    } catch (err) {
      console.error('Error deleting account in PostgreSQL:', err);
    }
  };

  // Notifications
  const handleMarkAllNotifsAsRead = async () => {
    if (!currentUser) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    try {
      await api.markAllNotificationsRead(currentUser.id);
    } catch (err) {
      console.error('Error marking notifications read in PostgreSQL:', err);
    }
  };

  const handleMarkNotifAsRead = async (id: string) => {
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    try {
      await api.markNotificationRead(id);
    } catch (err) {
      console.error('Error marking notification read in PostgreSQL:', err);
    }
  };

  const handleDismissNotification = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    try {
      await api.dismissNotification(id);
    } catch (err) {
      console.error('Error dismissing notification in PostgreSQL:', err);
    }
  };

  const isUserInActiveGroup =
    Boolean(activeGroup) &&
    Boolean(currentUser) &&
    activeGroup.members?.some(
      (m) => m.userId === currentUser?.id || m.id === currentUser?.id
    );

  const nowMs = Date.now();
  const upcomingGroupEventsCount = groupEvents.filter((ev) => {
    let endMs = 0;
    const dateStr =
      ev.endDateTime ||
      (ev as any).end_datetime ||
      (ev as any).endDate ||
      (ev as any).end_date ||
      ev.startDateTime ||
      (ev as any).start_datetime ||
      (ev as any).startDate ||
      (ev as any).date;
    if (dateStr) {
      if (typeof dateStr === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const parts = dateStr.split('-');
        endMs = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10), 23, 59, 59, 999).getTime();
      } else {
        endMs = new Date(dateStr).getTime() || 0;
      }
    }
    const rawStart = ev.startDateTime || (ev as any).start_datetime || (ev as any).startDate || (ev as any).date;
    const startMs = rawStart ? new Date(rawStart).getTime() || 0 : 0;
    const hasEnd = Boolean(ev.endDateTime || (ev as any).end_datetime || (ev as any).endDate);
    const isPast =
      (endMs > 0 && endMs < nowMs) ||
      (startMs > 0 && startMs < nowMs && (!hasEnd || endMs < nowMs));
    return !isPast;
  }).length;

  const tabBadges = {
    agenda: upcomingGroupEventsCount,
    discussion: unreadMessagesCount,
    sondages: groupPolls.length,
    logistique: groupTasks.filter((t) => !t.completed).length,
    partage_frais: 0,
  };

  // Page dédiée de vérification d'adresse e-mail (/verify-email?token=...)
  if (verifyEmailToken) {
    return (
      <VerifyEmailPage
        token={verifyEmailToken}
        onVerified={(verifiedUser) => {
          setVerifyEmailToken(null);
          window.history.replaceState({}, '', '/');
          if (verifiedUser && verifiedUser.id) {
            handleAuthSuccess(verifiedUser);
          } else {
            setIsAuthOpen(true);
          }
        }}
        onGoHome={() => {
          setVerifyEmailToken(null);
          window.history.replaceState({}, '', '/');
          setIsAuthOpen(true);
        }}
      />
    );
  }

  // Page publique RSVP sans compte (/rsvp/:token) — accessible directement sans connexion
  if (publicRsvpToken) {
    return (
      <PublicEventRsvpPage
        token={publicRsvpToken}
        onJoinOutlys={() => {
          setPublicRsvpToken(null);
          window.history.pushState({}, '', '/');
          if (!currentUser) {
            setIsAuthOpen(true);
          }
        }}
      />
    );
  }

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#FFF9EB] dark:bg-[#18181B] text-[#27272A] dark:text-[#FFF9EB] flex flex-col items-center justify-center p-6 space-y-4">
        <div className="w-16 h-16 rounded-2xl bg-[#E8D8C4] dark:bg-zinc-800 flex items-center justify-center shadow-sm border border-[#C7B7A3]/50">
          <Loader2 className="w-8 h-8 text-[#6D2932] dark:text-amber-300 animate-spin" />
        </div>
        <div className="text-center">
          <h2 className="text-xl font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">Chargement des données Outlys</h2>
        </div>
      </div>
    );
  }

  if (loadError && groups.length === 0) {
    return (
      <div className="min-h-screen bg-[#FFF9EB] dark:bg-[#18181B] text-[#27272A] dark:text-[#FFF9EB] flex flex-col items-center justify-center p-6 space-y-4">
        <div className="p-4 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 rounded-xl max-w-md text-center">
          <h3 className="font-semibold text-lg mb-2">Erreur de connexion à la base de données</h3>
          <p className="text-sm">{typeof loadError === 'string' ? loadError : ((loadError as any)?.message || 'Une erreur de connexion est survenue.')}</p>
          <button
            onClick={() => loadData()}
            className="mt-4 px-4 py-2 bg-[#6D2932] text-white rounded-full font-medium hover:bg-[#541C24] transition inline-flex items-center gap-2 cursor-pointer"
          >
            <RefreshCw className="w-4 h-4" /> Réessayer
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className={`bg-[#FFF9EB] dark:bg-[#18181B] text-[#27272A] dark:text-[#FFF9EB] flex flex-col font-sans transition-colors duration-200 ${activeTab === 'discussion' && activeGroupId && isUserInActiveGroup ? 'h-[100dvh] max-h-[100dvh] overflow-hidden' : 'min-h-screen'}`}>
      {/* 2. Menu Burger / Lateral Drawer */}
      <SidebarDrawer
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        currentUser={currentUser}
        groups={groups}
        activeGroupId={activeGroupId}
        isDarkMode={isDarkMode}
        onViewAvatar={(url, title, subtitle) => setViewingAvatar({ url, title, subtitle })}
        onSelectGroup={(id) => {
          setActiveGroupId(id);
          setIsDrawerOpen(false);
          setIsDownloadPage(false);
          window.history.pushState({}, '', '/');
        }}
        onOpenProfile={() => {
          setIsDrawerOpen(false);
          setIsDownloadPage(false);
          window.history.pushState({}, '', '/');
          setIsProfileOpen(true);
        }}
        onOpenCalendar={() => {
          setIsDrawerOpen(false);
          setIsDownloadPage(false);
          window.history.pushState({}, '', '/');
          setIsCalendarOpen(true);
        }}
        onOpenAddFriends={() => {
          setIsDrawerOpen(false);
          setIsDownloadPage(false);
          window.history.pushState({}, '', '/');
          setIsFriendsOpen(true);
        }}
        onOpenNotifications={() => {
          setIsDrawerOpen(false);
          setIsDownloadPage(false);
          window.history.pushState({}, '', '/');
          setIsNotificationsOpen(true);
        }}
        onOpenCreateGroup={() => {
          setIsDrawerOpen(false);
          setIsDownloadPage(false);
          window.history.pushState({}, '', '/');
          setIsCreateGroupOpen(true);
        }}
        onOpenDownloadPage={() => {
          setIsDrawerOpen(false);
          navigateToDownload();
        }}
        onOpenAdmin={() => {
          setIsDrawerOpen(false);
          setIsAdminPage(true);
          setLegalDocRoute(null);
          setIsNotFoundPage(false);
          window.history.pushState({}, '', '/admin');
        }}
      />

      {legalDocRoute ? (
        <LegalPage
          initialDoc={legalDocRoute}
          onGoHome={() => {
            setLegalDocRoute(null);
            setIsNotFoundPage(false);
            window.history.pushState({}, '', '/');
          }}
          isDarkMode={isDarkMode}
        />
      ) : Boolean(isAdminPage) ? (
        Boolean(currentUser && isUserAdmin(currentUser)) ? (
          <AdminSite
            currentUser={currentUser}
            onGoHome={() => {
              setIsAdminPage(false);
              setIsNotFoundPage(false);
              window.history.pushState({}, '', '/');
            }}
            isDarkMode={isDarkMode}
          />
        ) : null
      ) : isNotFoundPage ? (
        <NotFoundPage
          onGoHome={() => {
            setIsNotFoundPage(false);
            window.history.pushState({}, '', '/');
          }}
          isDarkMode={isDarkMode}
        />
      ) : isDownloadPage ? (
        <DownloadAppPage
          onOpenDrawer={() => setIsDrawerOpen(true)}
          onGoHome={() => {
            setIsDownloadPage(false);
            setIsNotFoundPage(false);
            window.history.pushState({}, '', '/');
          }}
          isDarkMode={isDarkMode}
          onToggleDarkMode={() => setIsDarkMode((prev) => !prev)}
          currentUser={currentUser || undefined}
        />
      ) : (
        <>
          {/* 1. Header Fixe */}
          <Header
            currentUser={currentUser}
            onOpenDrawer={() => setIsDrawerOpen(true)}
            onOpenSearchFriends={() => setIsFriendsOpen(true)}
            onOpenNotifications={() => setIsNotificationsOpen(true)}
            onOpenHelpGuide={() => setIsHelpGuideOpen(true)}
            onGoHome={() => {
              setActiveGroupId('');
              localStorage.removeItem('outly_active_group_id');
            }}
            unreadNotificationsCount={unreadNotifsCount}
            isDarkMode={isDarkMode}
          />

          {/* Main Content Area */}
          <main className={`flex-1 flex flex-col min-h-0 ${activeTab === 'discussion' && activeGroupId && isUserInActiveGroup ? 'overflow-hidden p-0 pb-16' : 'pb-24 pt-2'}`}>
        {!currentUser ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
            <div className="w-12 h-12 rounded-full bg-[#E8D8C4] flex items-center justify-center animate-pulse text-[#6D2932] mb-3">
              <Users className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-[#6D2932] dark:text-zinc-300">
              Veuillez vous connecter pour accéder à votre espace Outlys.
            </p>
          </div>
        ) : groups.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center max-w-lg mx-auto my-auto space-y-4">
            <div className="w-16 h-16 rounded-3xl bg-[#E8D8C4] dark:bg-[#27272A] flex items-center justify-center text-[#6D2932] dark:text-amber-300 shadow-sm border border-[#C7B7A3]/50">
              <Users className="w-8 h-8" />
            </div>
            <div>
              <h3 className="text-xl font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB] mb-1.5">
                Bienvenue sur Outlys, {typeof currentUser.firstName === 'string' && currentUser.firstName ? currentUser.firstName : (typeof currentUser.name === 'string' && currentUser.name ? currentUser.name : 'Ami')} !
              </h3>
              <p className="text-xs sm:text-sm text-[#27272A]/80 dark:text-zinc-300 leading-relaxed">
                Vous ne faites partie d'aucun groupe actif pour le moment. Créez un nouveau groupe pour organiser vos sorties entre amis ou demandez à vos proches de vous inviter !
              </p>
            </div>
            <div className="flex flex-col sm:flex-row items-center gap-3 w-full justify-center pt-2">
              <button
                id="empty-state-btn-create-group"
                onClick={() => setIsCreateGroupOpen(true)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-md active:scale-95 cursor-pointer flex items-center justify-center gap-2"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Créer un groupe</span>
              </button>
              <button
                id="empty-state-btn-add-friends"
                onClick={() => setIsFriendsOpen(true)}
                className="w-full sm:w-auto px-5 py-2.5 rounded-full bg-[#E8D8C4] dark:bg-zinc-800 text-[#27272A] dark:text-[#FFF9EB] text-xs font-bold hover:bg-[#C7B7A3] transition-all shadow-xs active:scale-95 cursor-pointer flex items-center justify-center gap-2 border border-[#C7B7A3]/50"
              >
                <UserPlus className="w-4 h-4" />
                <span>Ajouter des amis</span>
              </button>
            </div>
          </div>
        ) : !activeGroupId || !isUserInActiveGroup ? (
          /* Tableau de bord / Liste des groupes */
          <div className="max-w-4xl mx-auto w-full px-4 sm:px-6 py-6 space-y-6 animate-fade-in">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl sm:text-3xl font-serif font-bold text-[#6D2932] dark:text-[#FFF9EB]">
                  Mes Groupes & Escapades
                </h2>
                <p className="text-sm opacity-70 text-[#6D2932] dark:text-zinc-300 mt-1">
                  Sélectionnez un groupe pour voir les événements, l'organisation et partager les frais.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setIsCreateGroupOpen(true)}
                  className="px-4 py-2 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-xs active:scale-95 cursor-pointer flex items-center gap-1.5"
                >
                  <PlusCircle className="w-4 h-4" />
                  <span>Nouveau groupe</span>
                </button>
                <button
                  onClick={() => setIsFriendsOpen(true)}
                  className="px-4 py-2 rounded-full bg-[#E8D8C4] dark:bg-zinc-800 text-[#27272A] dark:text-[#FFF9EB] text-xs font-bold hover:bg-[#C7B7A3] transition-all shadow-xs active:scale-95 cursor-pointer flex items-center gap-1.5 border border-[#C7B7A3]/50"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Amis</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {groups.map((group) => {
                const memberCount = group.members?.length || 0;
                return (
                  <div
                    key={group.id}
                    onClick={() => {
                      setActiveGroupId(group.id);
                      setActiveTab('agenda');
                    }}
                    className="group bg-[#E8D8C4] dark:bg-[#27272A] rounded-2xl overflow-hidden border border-[#C7B7A3] dark:border-zinc-700 shadow-xs hover:shadow-lg transition-all duration-200 cursor-pointer flex flex-col justify-between"
                  >
                    <div>
                      <div className="relative h-32 w-full overflow-hidden bg-zinc-800">
                        <img
                          src={group.coverImage || 'https://images.unsplash.com/photo-1510312305653-8ed496efae75?w=1000&auto=format&fit=crop&q=80'}
                          alt={group.name}
                          className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        />
                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent" />
                        <div className="absolute bottom-2 left-3 right-3 flex items-center justify-between text-white">
                          <span className="text-xs font-semibold bg-black/40 backdrop-blur-xs px-2 py-0.5 rounded-full">
                            {typeof memberCount === 'number' ? memberCount : 0} membre{(typeof memberCount === 'number' && memberCount > 1) ? 's' : ''}
                          </span>
                        </div>
                      </div>

                      <div className="p-4 space-y-1.5">
                        <h3 className="font-serif font-bold text-base text-[#6D2932] dark:text-[#FFF9EB] truncate">
                          {typeof group.name === 'string' ? group.name : 'Groupe'}
                        </h3>
                        {group.description && typeof group.description === 'string' ? (
                          <p className="text-xs text-[#27272A]/70 dark:text-zinc-400 line-clamp-2">
                            {group.description}
                          </p>
                        ) : null}
                      </div>
                    </div>

                    <div className="p-4 pt-0 flex items-center justify-between">
                      {/* Avatars Preview */}
                      <div className="flex -space-x-1.5 overflow-hidden">
                        {(group.members || []).slice(0, 4).map((m) => (
                          <img
                            key={m.userId || m.id}
                            src={m.avatar || '/Avatar_Herisson.jpg'}
                            alt={m.name}
                            className="inline-block h-6 w-6 rounded-full ring-2 ring-[#E8D8C4] dark:ring-[#27272A] object-cover"
                          />
                        ))}
                      </div>

                      <span className="text-xs font-bold text-[#6D2932] dark:text-amber-200 group-hover:underline">
                        Ouvrir →
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <>
            {/* 3. Group Cover Banner (masqué sur l'onglet Discussion pour offrir une interface de messagerie plein écran et épurée) */}
            {activeTab !== 'discussion' && (
              <>
                <GroupBanner
                  group={activeGroup}
                  currentUser={currentUser}
                  onInviteMember={() => setIsAddGroupMemberOpen(true)}
                  onOpenInviteModal={() => setIsAddGroupMemberOpen(true)}
                  onEditGroup={() => setIsEditGroupOpen(true)}
                  onOpenMembersList={() => setIsMembersListOpen(true)}
                  onLeaveGroup={handleLeaveGroup}
                  onDeleteGroup={handleDeleteGroup}
                  onViewAvatar={(url, title, subtitle) => setViewingAvatar({ url, title, subtitle })}
                />
                {/* Bannière promotionnelle Web : Téléchargez l'application Outlys (Exclusif web, masquée sur mobile natif) */}
                <AppDownloadBanner onNavigateToDownload={navigateToDownload} />
              </>
            )}

            {/* 4. Group Tabs */}
            <GroupTabs activeTab={activeTab} onTabChange={setActiveTab} badges={tabBadges} />

            {/* 5. Active Tab Views with Keep-Alive (0ms Instant Switching) */}
            <div className={`flex-1 ${activeTab === 'discussion' ? 'flex flex-col min-h-0 overflow-hidden h-full' : ''}`}>
              <div className={activeTab === 'agenda' ? 'block' : 'hidden'}>
                <AgendaTab
                  events={groupEvents}
                  currentUser={currentUser}
                  members={activeGroup.members}
                  groupId={activeGroupId}
                  tasks={groupTasks}
                  galleryItems={groupGallery}
                  expenses={groupExpenses}
                  onOpenCreateEvent={(date?: string) => {
                    setEditingEvent(null);
                    setDuplicatingEvent(null);
                    setInitialEventDate(date);
                    setIsCreateEventOpen(true);
                  }}
                  onOpenCalendarView={() => setIsCalendarOpen(true)}
                  onRsvp={handleRsvpChange}
                  onUpdateMemberRsvp={handleUpdateMemberRsvp}
                  onEditEvent={(event) => {
                    setDuplicatingEvent(null);
                    setEditingEvent(event);
                    setInitialEventDate(undefined);
                    setIsCreateEventOpen(true);
                  }}
                  onDuplicateEvent={(event) => {
                    setEditingEvent(null);
                    setDuplicatingEvent(event);
                    setInitialEventDate(undefined);
                    setIsCreateEventOpen(true);
                  }}
                  onDeleteEvent={handleDeleteEvent}
                  onOpenAddTask={(eventId?: string) => {
                    setEventIdForTask(eventId || null);
                    setIsAddTaskOpen(true);
                  }}
                  onToggleCompleteTask={handleToggleTaskComplete}
                  onClaimTask={handleClaimTask}
                  onUnclaimTask={handleUnclaimTask}
                  onAssignTask={handleAssignTask}
                  onDeleteTask={handleDeleteTask}
                  onAddCarpool={handleAddCarpool}
                  onToggleCarpoolSeat={handleToggleCarpoolSeat}
                  onDeleteCarpool={handleDeleteCarpool}
                  onAddPlaylist={handleAddPlaylist}
                  onDeletePlaylist={handleDeletePlaylist}
                  onAddScheduleItem={handleAddScheduleItem}
                  onUpdateScheduleItem={handleUpdateScheduleItem}
                  onDeleteScheduleItem={handleDeleteScheduleItem}
                  onAddEventGuest={handleAddEventGuest}
                  onEventTokenGenerated={handleEventTokenGenerated}
                  onUploadEventPhoto={(imageUrl, eventId, caption) =>
                    handleUploadGalleryImage(imageUrl, caption, eventId)
                  }
                  onOpenGalleryFiltered={(eventId) => {
                    setGalleryEventFilterId(eventId);
                    setActiveTab('galerie');
                  }}
                  onOpenExpensesTab={() => setActiveTab('partage_frais')}
                  onReport={(target) => setReportTarget(target)}
                  onViewImage={(item) => setViewingImage(item)}
                  onViewAvatar={(url, title, subtitle) => setViewingAvatar({ url, title, subtitle })}
                />
              </div>

              {/* Keep-Alive for DiscussionTab to preserve state and make tab switching instant (0ms) */}
              <div className={activeTab === 'discussion' ? 'flex flex-col flex-1 min-h-0 overflow-hidden h-full' : 'hidden'}>
                <DiscussionTab
                  messages={groupMessages}
                  currentUser={currentUser}
                  members={activeGroup.members}
                  groupName={activeGroup.name}
                  groupCoverImage={activeGroup.coverImage}
                  onSendMessage={handleSendMessage}
                  onAddReaction={handleAddReaction}
                  onEditMessage={handleEditMessage}
                  onDeleteMessage={handleDeleteMessage}
                  onReport={(target) => setReportTarget(target)}
                  onViewAvatar={(url, title, subtitle) => setViewingAvatar({ url, title, subtitle })}
                  onStartCall={handleStartCall}
                  activeCall={activeCallSession}
                  onJoinCall={handleJoinCall}
                  onBackToTabs={() => setActiveTab('agenda')}
                />
              </div>

              <div className={activeTab === 'sondages' ? 'block' : 'hidden'}>
                <SondagesTab
                  polls={groupPolls}
                  currentUser={currentUser}
                  members={activeGroup.members}
                  onOpenCreatePoll={() => {
                    setEditingPoll(null);
                    setIsCreatePollOpen(true);
                  }}
                  onVoteOption={handleVotePoll}
                  onConvertPollToEvent={handleConvertPollToEvent}
                  onEditPoll={(poll) => {
                    setEditingPoll(poll);
                    setIsCreatePollOpen(true);
                  }}
                  onDeletePoll={handleDeletePoll}
                />
              </div>

              <div className={activeTab === 'galerie' ? 'block' : 'hidden'}>
                <GalerieTab
                  galleryItems={groupGallery}
                  currentUser={currentUser}
                  members={activeGroup.members}
                  groupId={activeGroupId || activeGroup?.id}
                  events={groupEvents}
                  activeEventFilterId={galleryEventFilterId}
                  onSelectEventFilter={setGalleryEventFilterId}
                  onUploadImage={handleUploadGalleryImage}
                  onViewImage={(item) => setViewingImage(item)}
                />
              </div>

              <div className={activeTab === 'partage_frais' ? 'block' : 'hidden'}>
                <PartageFraisTab
                  expenses={groupExpenses}
                  currentUser={currentUser}
                  members={activeGroup.members}
                  settlements={settlements.filter((s) => !s.groupId || !activeGroupId || s.groupId === activeGroupId || s.groupId === 'group-current')}
                  groupId={activeGroupId || activeGroup?.id || 'group-current'}
                  onOpenAddExpense={() => {
                    setEditingExpense(null);
                    setIsAddExpenseOpen(true);
                  }}
                  onEditExpense={(expense) => {
                    setEditingExpense(expense);
                    setIsAddExpenseOpen(true);
                  }}
                  onDeleteExpense={handleDeleteExpense}
                  onToggleSettlementStatus={handleToggleSettlementStatus}
                  onViewAvatar={(url, title, subtitle) => setViewingAvatar({ url, title, subtitle })}
                />
              </div>
            </div>
          </>
        )}
      </main>
        </>
      )}

      {/* 6. All Interactive Application Modals */}
      {/* Floating Invite / Action Toast */}
      {inviteToast ? (
        <div className="fixed top-5 left-1/2 -translate-x-1/2 z-60 animate-bounce-in max-w-md px-4 py-3 rounded-2xl shadow-xl flex items-center gap-2.5 text-xs font-bold border backdrop-blur-md bg-[#FFF9EB] dark:bg-zinc-900 border-[#C7B7A3] dark:border-zinc-700 text-[#27272A] dark:text-[#FFF9EB]">
          <span className="text-base">{inviteToast.success ? '🎉' : '⚠️'}</span>
          <span>{typeof inviteToast.text === 'string' ? inviteToast.text : (typeof (inviteToast as any)?.message === 'string' ? (inviteToast as any).message : 'Information')}</span>
        </div>
      ) : null}

      {/* Reset Password Modal */}
      <ResetPasswordModal
        isOpen={isResetPasswordOpen}
        token={resetPasswordToken}
        onClose={() => {
          setIsResetPasswordOpen(false);
          setResetPasswordToken('');
          window.history.replaceState({}, '', '/');
        }}
        onSuccess={() => {
          setIsResetPasswordOpen(false);
          setResetPasswordToken('');
          window.history.replaceState({}, '', '/');
          setIsAuthOpen(true);
        }}
      />

      {/* Auth Modal (Inscription & Connexion & Google OAuth & Mot de passe oublié) */}
      <AuthModal
        isOpen={!isResetPasswordOpen && !isDownloadPage && (isAuthOpen || !currentUser)}
        onClose={() => setIsAuthOpen(false)}
        onAuthSuccess={handleAuthSuccess}
        canClose={Boolean(currentUser)}
      />

      {/* Profile Modal */}
      <ProfileModal
        isOpen={isProfileOpen}
        onClose={() => {
          setIsProfileOpen(false);
          setOpenSupportDirectly(false);
        }}
        openContactSupportDirectly={openSupportDirectly}
        onResetDirectSupport={() => setOpenSupportDirectly(false)}
        currentUser={currentUser || {
          id: 'temp',
          name: 'Invité',
          firstName: 'Invité',
          lastName: '',
          email: '',
          handle: '@invite',
          avatar: 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=150&auto=format&fit=crop&q=80',
          shares: 1,
          themePreference: 'light',
        }}
        availableUsers={savedSessions}
        onSaveProfile={handleSaveProfile}
        onLogout={handleLogout}
        onSwitchUser={handleSwitchUser}
        onOpenAddAccount={() => {
          setIsProfileOpen(false);
          setIsAuthOpen(true);
        }}
        onRemoveSavedAccount={removeLocalSession}
        onDeleteAccount={handleDeleteAccount}
      />

      {/* Aggregated Calendar Modal */}
      {currentUser && (
        <CalendarViewModal
          isOpen={isCalendarOpen}
          onClose={() => setIsCalendarOpen(false)}
          allEvents={events}
          groups={groups}
          currentUser={currentUser}
          onSelectGroupFromEvent={(groupId) => {
            setActiveGroupId(groupId);
            setActiveTab('agenda');
          }}
        />
      )}

      {/* Add Friends Modal */}
      {currentUser && (
        <AddFriendsModal
          isOpen={isFriendsOpen}
          onClose={() => setIsFriendsOpen(false)}
          friends={friends}
          currentUser={currentUser}
          onSendFriendRequest={handleSendFriendRequest}
          onAcceptFriendRequest={handleAcceptFriendRequest}
          onDeclineFriendRequest={handleDeclineFriendRequest}
          onDeleteFriend={handleDeleteFriend}
        />
      )}

      {/* Add Group Member Modal (Dedicated to the active group) */}
      {currentUser && (
        <AddGroupMemberModal
          isOpen={isAddGroupMemberOpen}
          onClose={() => setIsAddGroupMemberOpen(false)}
          group={activeGroup}
          currentUser={currentUser}
          friends={friends}
          onMemberAdded={(newMember) => {
            setGroups((prev) =>
              prev.map((g) =>
                g.id === activeGroupId
                  ? { ...g, members: [...(g.members || []), newMember] }
                  : g
              )
            );
          }}
          onMergeMember={handleMergeGroupMember}
        />
      )}

      {/* Notifications Modal */}
      <NotificationsModal
        isOpen={isNotificationsOpen}
        onClose={() => setIsNotificationsOpen(false)}
        notifications={notifications}
        groups={groups}
        onMarkAllAsRead={handleMarkAllNotifsAsRead}
        onMarkAsRead={handleMarkNotifAsRead}
        onDismissNotification={handleDismissNotification}
        onSelectGroupFromNotif={(groupId) => {
          setActiveGroupId(groupId);
        }}
        onOpenAddFriends={() => setIsFriendsOpen(true)}
        onOpenSupport={() => {
          setOpenSupportDirectly(true);
          setIsProfileOpen(true);
        }}
        onOpenAdminSite={() => {
          setIsAdminPage(true);
          try {
            window.history.pushState({}, '', '/admin');
          } catch {}
        }}
      />

      {/* Create Group Modal */}
      {currentUser && (
        <CreateGroupModal
          isOpen={isCreateGroupOpen}
          onClose={() => setIsCreateGroupOpen(false)}
          friends={friends}
          currentUser={currentUser}
          onCreateGroup={handleCreateGroup}
        />
      )}

      {/* Create / Edit / Duplicate Event Modal */}
      {currentUser && (
        <CreateEventModal
          isOpen={isCreateEventOpen}
          onClose={() => {
            setIsCreateEventOpen(false);
            setEditingEvent(null);
            setDuplicatingEvent(null);
            setInitialEventDate(undefined);
          }}
          currentUser={currentUser}
          groupId={activeGroupId}
          initialEvent={editingEvent}
          duplicateFromEvent={duplicatingEvent}
          duplicateTasksCount={
            duplicatingEvent
              ? groupTasks.filter((t) => t && t.eventId === duplicatingEvent.id).length
              : 0
          }
          duplicatePlaylistsCount={
            duplicatingEvent && Array.isArray(duplicatingEvent.playlists)
              ? duplicatingEvent.playlists.length
              : 0
          }
          duplicateScheduleCount={
            duplicatingEvent && Array.isArray(duplicatingEvent.scheduleItems)
              ? duplicatingEvent.scheduleItems.length
              : 0
          }
          initialDate={initialEventDate}
          onCreateEvent={handleSaveEvent}
          onDeleteEvent={handleDeleteEvent}
        />
      )}

      {/* Create / Edit Poll Modal */}
      {currentUser && (
        <CreatePollModal
          isOpen={isCreatePollOpen}
          onClose={() => {
            setIsCreatePollOpen(false);
            setEditingPoll(null);
          }}
          currentUser={currentUser}
          groupId={activeGroupId || activeGroup?.id || 'default'}
          onCreatePoll={handleCreatePoll}
          initialPoll={editingPoll}
          onUpdatePoll={handleUpdatePoll}
        />
      )}

      {/* Poll Tie Break Modal */}
      <PollTieBreakModal
        isOpen={Boolean(tieBreakPoll)}
        onClose={() => {
          setTieBreakPoll(null);
          setTieBreakOptions([]);
        }}
        poll={tieBreakPoll}
        tiedOptions={tieBreakOptions}
        onConfirmSelection={(chosenOption) => {
          if (tieBreakPoll) {
            executeConvertToEvent(tieBreakPoll, chosenOption);
          }
        }}
      />

      {/* Convert Choice Poll to Event Modal */}
      {convertChoiceData && (
        <ConvertChoicePollModal
          isOpen={Boolean(convertChoiceData)}
          onClose={() => setConvertChoiceData(null)}
          poll={convertChoiceData.poll}
          winningOption={convertChoiceData.winningOption}
          onConfirm={(startDateIso, endDateIso, location) => {
            if (convertChoiceData.winningOption) {
              executeConvertToEvent(
                convertChoiceData.poll,
                convertChoiceData.winningOption,
                { start: startDateIso, end: endDateIso, location }
              );
            }
          }}
        />
      )}

      {/* Add / Edit Expense Modal */}
      {currentUser && (
        <AddExpenseModal
          isOpen={isAddExpenseOpen}
          onClose={() => {
            setIsAddExpenseOpen(false);
            setEditingExpense(null);
          }}
          currentUser={currentUser}
          members={activeGroup.members}
          groupId={activeGroupId}
          initialExpense={editingExpense}
          onAddExpense={handleAddExpense}
          onUpdateExpense={handleUpdateExpense}
          onAddVirtualMember={(name) => handleAddVirtualMember(activeGroupId, name)}
        />
      )}

      {/* Add Task Modal */}
      {currentUser && (
        <AddTaskModal
          isOpen={isAddTaskOpen}
          onClose={() => {
            setIsAddTaskOpen(false);
            setEventIdForTask(null);
          }}
          currentUser={currentUser}
          members={activeGroup.members}
          groupId={activeGroupId}
          eventId={eventIdForTask}
          events={groupEvents}
          onAddTask={handleAddTask}
        />
      )}

      {/* Edit Group Modal */}
      {currentUser && activeGroup && (
        <EditGroupModal
          isOpen={isEditGroupOpen}
          onClose={() => setIsEditGroupOpen(false)}
          group={activeGroup}
          onUpdateGroup={(data) => handleUpdateGroup(activeGroupId, data)}
        />
      )}

      {/* Group Members & Exclusion Modal */}
      {currentUser && activeGroup && (
        <GroupMembersModal
          isOpen={isMembersListOpen}
          onClose={() => setIsMembersListOpen(false)}
          group={activeGroup}
          currentUser={currentUser}
          onRemoveMember={(memberId) => handleRemoveGroupMember(activeGroupId, memberId)}
          onOpenAddMember={() => {
            setIsMembersListOpen(false);
            setIsAddGroupMemberOpen(true);
          }}
          onReport={(target) => setReportTarget(target)}
          onViewAvatar={(url, title, subtitle) => setViewingAvatar({ url, title, subtitle })}
        />
      )}

      {/* Full-Screen Image Viewer Modal */}
      <ImageViewerModal
        item={viewingImage}
        onClose={() => setViewingImage(null)}
        onDeleteImage={handleDeleteGalleryItem}
        onReport={(target) => setReportTarget(target)}
        currentUser={currentUser || undefined}
        members={activeGroup.members}
      />

      {/* Guide d'utilisation (?) */}
      <HelpGuideModal
        isOpen={isHelpGuideOpen}
        onClose={() => setIsHelpGuideOpen(false)}
      />

      {/* Modale de Signalement */}
      <ReportModal
        target={reportTarget}
        currentUser={currentUser}
        onClose={() => setReportTarget(null)}
      />

      {/* Avatar Viewer Lightbox Modal */}
      <AvatarViewerModal
        isOpen={Boolean(viewingAvatar)}
        onClose={() => setViewingAvatar(null)}
        imageUrl={viewingAvatar?.url || ''}
        title={viewingAvatar?.title}
        subtitle={viewingAvatar?.subtitle}
      />

      {/* Invite Reconcile Modal (Rapprochement lors de l'adhésion par lien d'invitation) */}
      {inviteReconcileData && currentUser && (
        <InviteReconcileModal
          isOpen={Boolean(inviteReconcileData)}
          onClose={() => setInviteReconcileData(null)}
          groupName={inviteReconcileData.groupName}
          virtualMembers={inviteReconcileData.virtualMembers}
          currentUser={currentUser}
          onConfirmMerge={handleConfirmInviteMerge}
          onContinueAsNew={handleContinueAsNewMember}
        />
      )}

      {/* Group Call Modal (Appels Audio & Vidéo en direct - Salon ouvert) */}
      {currentUser && isCallModalOpen && activeCallSession && (
        <GroupCallModal
          isOpen={isCallModalOpen}
          onClose={handleCloseCallModal}
          callSession={activeCallSession}
          currentUser={currentUser}
          groupName={activeGroup?.name || 'Discussion de groupe'}
          groupMembers={activeGroup?.members || []}
          onCallTimeout={(msg) => {
            setInviteToast({ text: msg, success: false });
            setTimeout(() => setInviteToast(null), 5000);
          }}
        />
      )}

      {/* Incoming Call In-App Alert Modal */}
      {currentUser && incomingCallAlert && !isCallModalOpen && (
        <IncomingCallAlertModal
          isOpen={Boolean(incomingCallAlert)}
          callSession={incomingCallAlert}
          currentUser={currentUser}
          onAccept={handleAcceptIncomingCall}
          onDecline={handleDeclineIncomingCall}
        />
      )}

      {/* Boîte de dialogue explicative : Autorisation native Alarmes et rappels Android */}
      <ExactAlarmPermissionModal
        isOpen={isExactAlarmModalOpen}
        onClose={() => {
          setIsExactAlarmModalOpen(false);
          sessionStorage.setItem('outlys_exact_alarm_dismissed', 'true');
        }}
        onOpenSettings={() => {
          openExactAlarmSettings();
        }}
      />
    </div>
  );
}
