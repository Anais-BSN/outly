import React, { useState, useEffect, useMemo } from 'react';
import {
  Calendar,
  Clock,
  MapPin,
  Users,
  CheckCircle2,
  HelpCircle,
  XCircle,
  Plus,
  Sparkles,
  ExternalLink,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  ChevronUp,
  Edit,
  Trash2,
  Share2,
  Download,
  Package,
  Check,
  UserCheck,
  X,
  History,
  Copy,
  Flag
} from 'lucide-react';
import { EventItem, UserProfile, GroupMember, LogisticsTask, GalleryItem, Expense } from '../../types';
import { formatEventCardDate, formatEventCountdown, getLocalDateString } from '../../utils/formatters';
import { exportToGoogleCalendar, downloadIcsFile } from '../../utils/calendarExport';
import { EventHistoryModal } from '../modals/EventHistoryModal';
import { EventDetailView } from '../EventDetailView';
import { EventGuestInviteBox } from '../EventGuestInviteBox';
import { ReportTarget } from '../modals/ReportModal';

interface AgendaTabProps {
  events: EventItem[];
  currentUser: UserProfile;
  members: GroupMember[];
  groupId: string;
  tasks?: LogisticsTask[];
  galleryItems?: GalleryItem[];
  expenses?: Expense[];
  onOpenCreateEvent: (date?: string) => void;
  onOpenCalendarView: () => void;
  onRsvp: (eventId: string, status: 'going' | 'maybe' | 'declined') => void;
  onUpdateMemberRsvp?: (eventId: string, userId: string, status: 'going' | 'maybe' | 'declined') => void;
  onEditEvent?: (event: EventItem) => void;
  onDuplicateEvent?: (event: EventItem) => void;
  onDeleteEvent?: (eventId: string) => void;
  onOpenAddTask?: (eventId?: string) => void;
  onToggleCompleteTask?: (taskId: string) => void;
  onClaimTask?: (taskId: string) => void;
  onUnclaimTask?: (taskId: string) => void;
  onAssignTask?: (taskId: string, userId: string | null) => void;
  onDeleteTask?: (taskId: string) => void;
  onAddCarpool?: (
    eventId: string,
    data: { carLabel: string; departureLocation: string; seatsTotal: number; notes?: string }
  ) => Promise<void>;
  onToggleCarpoolSeat?: (
    eventId: string,
    carpoolId: string,
    targetUser?: { userId: string; userName: string; userAvatar?: string }
  ) => Promise<void>;
  onDeleteCarpool?: (eventId: string, carpoolId: string) => Promise<void>;
  onAddPlaylist?: (eventId: string, data: { title: string; url: string }) => Promise<void>;
  onDeletePlaylist?: (eventId: string, playlistId: string) => Promise<void>;
  onAddScheduleItem?: (
    eventId: string,
    data: { title: string; date?: string; time?: string; location?: string; note?: string }
  ) => Promise<void>;
  onUpdateScheduleItem?: (
    eventId: string,
    itemId: string,
    data: { title: string; date?: string; time?: string; location?: string; note?: string }
  ) => Promise<void>;
  onDeleteScheduleItem?: (eventId: string, itemId: string) => Promise<void>;
  onAddEventGuest?: (eventId: string, name: string, status: 'going' | 'maybe') => Promise<void>;
  onEventTokenGenerated?: (eventId: string, token: string) => void;
  onUploadEventPhoto?: (imageUrl: string, eventId: string, caption?: string) => Promise<void> | void;
  onOpenGalleryFiltered?: (eventId: string) => void;
  onOpenExpensesTab?: () => void;
  onReport?: (target: ReportTarget) => void;
  onViewImage?: (item: GalleryItem) => void;
  onViewAvatar?: (imageUrl: string, title?: string, subtitle?: string) => void;
}

export const AgendaTab: React.FC<AgendaTabProps> = ({
  events,
  currentUser,
  members,
  groupId,
  tasks = [],
  galleryItems = [],
  expenses = [],
  onOpenCreateEvent,
  onOpenCalendarView,
  onRsvp,
  onUpdateMemberRsvp,
  onEditEvent,
  onDuplicateEvent,
  onDeleteEvent,
  onOpenAddTask,
  onToggleCompleteTask,
  onClaimTask,
  onUnclaimTask,
  onAssignTask,
  onDeleteTask,
  onAddCarpool,
  onToggleCarpoolSeat,
  onDeleteCarpool,
  onAddPlaylist,
  onDeletePlaylist,
  onAddScheduleItem,
  onUpdateScheduleItem,
  onDeleteScheduleItem,
  onAddEventGuest,
  onEventTokenGenerated,
  onUploadEventPhoto,
  onOpenGalleryFiltered,
  onOpenExpensesTab,
  onReport,
  onViewImage,
  onViewAvatar,
}) => {
  const safeEvents = Array.isArray(events) ? events.filter(Boolean) : [];
  const safeMembers = Array.isArray(members) ? members.filter(Boolean) : [];
  const [activeSubView, setActiveSubView] = useState<'events' | 'teams_scheduler'>('events');
  const [selectedEventId, setSelectedEventId] = useState<string | null>(null);
  const [selectedDate, setSelectedDate] = useState<string>(getLocalDateString(new Date()));
  const [availabilityData, setAvailabilityData] = useState<any>(null);
  const [loadingAvailability, setLoadingAvailability] = useState(false);

  // Modal / State for Attendee Details (stocké par ID pour rester synchronisé en temps réel)
  const [viewingAttendeesEventId, setViewingAttendeesEventId] = useState<string | null>(null);
  const viewingAttendeesEvent = useMemo(
    () => (viewingAttendeesEventId ? safeEvents.find((e) => e.id === viewingAttendeesEventId) || null : null),
    [viewingAttendeesEventId, safeEvents]
  );

  // Réinitialiser la vue détaillée lorsqu'on change de groupe
  useEffect(() => {
    setSelectedEventId(null);
    setViewingAttendeesEventId(null);
  }, [groupId]);

  const selectedEvent = useMemo(
    () => (selectedEventId ? safeEvents.find((e) => e.id === selectedEventId) || null : null),
    [selectedEventId, safeEvents]
  );

  // State for Event History Modal
  const [isEventHistoryOpen, setIsEventHistoryOpen] = useState(false);

  // State for Export Menu per event
  const [openExportMenuId, setOpenExportMenuId] = useState<string | null>(null);

  // State for expanded event Organisation sub-module
  const [expandedOrganisationEventId, setExpandedOrganisationEventId] = useState<string | null>(null);

  // Horloge temps réel pour basculer automatiquement les événements passés dans l'historique
  const [currentTimestamp, setCurrentTimestamp] = useState<number>(Date.now());

  useEffect(() => {
    // Actualisation automatique toutes les 30 secondes
    const interval = setInterval(() => {
      setCurrentTimestamp(Date.now());
    }, 30000);
    return () => clearInterval(interval);
  }, []);

  // Séparation dynamique entre événements à venir / en cours et historique des événements passés
  const { upcomingEvents, pastEvents } = useMemo(() => {
    const upcoming: EventItem[] = [];
    const past: EventItem[] = [];

    const getEventEndTimestamp = (ev: EventItem): number => {
      if (!ev || typeof ev !== 'object') return 0;
      const rawDate =
        ev.endDateTime ||
        (ev as any).end_datetime ||
        (ev as any).endDate ||
        (ev as any).end_date ||
        ev.startDateTime ||
        (ev as any).start_datetime ||
        (ev as any).startDate ||
        (ev as any).date;
      if (!rawDate) return 0;

      const dateStr = typeof rawDate === 'string'
        ? rawDate
        : ((rawDate as any) instanceof Date ? (rawDate as any).toISOString() : String(rawDate || ''));

      if (!dateStr || typeof dateStr !== 'string' || typeof dateStr.includes !== 'function') {
        return 0;
      }

      // Date brute sans heure explicite (ex: YYYY-MM-DD) -> fin de journée 23:59:59.999
      if (!dateStr.includes('T') && !dateStr.includes(':')) {
        const parts = dateStr.split('-');
        if (parts.length === 3) {
          const y = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10) - 1;
          const d = parseInt(parts[2], 10);
          return new Date(y, m, d, 23, 59, 59, 999).getTime();
        }
      }
      const parsed = new Date(dateStr).getTime();
      if (!isNaN(parsed)) return parsed;
      const fallbackStart = ev.startDateTime || (ev as any).start_datetime || (ev as any).startDate || (ev as any).date;
      return fallbackStart ? new Date(fallbackStart).getTime() || 0 : 0;
    };

    const eventList = Array.isArray(safeEvents) ? safeEvents : [];

    for (const ev of eventList) {
      if (!ev) continue;
      const endMs = getEventEndTimestamp(ev);
      const rawStart = ev.startDateTime || (ev as any).start_datetime || (ev as any).startDate || (ev as any).date;
      const startMs = rawStart ? new Date(rawStart).getTime() || 0 : 0;

      // Si l'événement est antérieur à la date/heure actuelle (ex: daté d'hier),
      // le placer automatiquement et directement dans l'historique des événements passés
      const isPast = (endMs > 0 && endMs < currentTimestamp) || 
                     (startMs > 0 && startMs < currentTimestamp && (!ev.endDateTime || endMs < currentTimestamp));

      if (isPast) {
        past.push(ev);
      } else {
        upcoming.push(ev);
      }
    }

    const getStartMs = (e: any) => {
      const raw = e?.startDateTime || e?.start_datetime || e?.startDate || e?.date;
      return raw ? new Date(raw).getTime() || 0 : 0;
    };
    upcoming.sort((a, b) => getStartMs(a) - getStartMs(b));
    past.sort((a, b) => getStartMs(b) - getStartMs(a));

    return { upcomingEvents: upcoming, pastEvents: past };
  }, [safeEvents, currentTimestamp]);

  // Charger les disponibilités style Assistant de planification
  useEffect(() => {
    if (activeSubView === 'teams_scheduler' && groupId) {
      setLoadingAvailability(true);
      try {
        computeLocalAvailability();
      } finally {
        setLoadingAvailability(false);
      }
    }
  }, [activeSubView, selectedDate, groupId, safeEvents, members]);

  const computeLocalAvailability = () => {
    const timeSlots = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2, '0')}:00`);

    const [selYear, selMonth, selDay] = selectedDate.split('-').map(Number);
    const dayStartLocal = new Date(selYear, selMonth - 1, selDay, 0, 0, 0).getTime();
    const dayEndLocal = new Date(selYear, selMonth - 1, selDay, 23, 59, 59, 999).getTime();

    const targetEvents = safeEvents.filter((ev) => {
      const start = new Date(ev.startDateTime).getTime();
      const end = ev.endDateTime ? new Date(ev.endDateTime).getTime() : start + 3600000;
      return start <= dayEndLocal && end >= dayStartLocal;
    });

    const membersAvailability = safeMembers.map((m) => {
      const slots = timeSlots.map((slot) => {
        const [hour] = slot.split(':').map(Number);
        const slotStart = new Date(selYear, selMonth - 1, selDay, hour, 0, 0).getTime();
        const slotEnd = new Date(selYear, selMonth - 1, selDay, hour + 1, 0, 0).getTime();

        const isBusy = targetEvents.some((ev) => {
          if (ev.rsvp?.[m.userId] !== 'going') return false;
          const evStart = new Date(ev.startDateTime).getTime();
          const evEnd = ev.endDateTime ? new Date(ev.endDateTime).getTime() : evStart + 3600000;
          return slotStart < evEnd && slotEnd > evStart;
        });

        return {
          time: slot,
          status: isBusy ? ('busy' as const) : ('free' as const),
          label: isBusy ? 'Occupé(e)' : 'Libre',
        };
      });

      return {
        memberId: m.userId,
        memberName: m.name || m.firstName || 'Membre',
        memberAvatar: m.avatar,
        slots,
      };
    });

    setAvailabilityData({
      date: selectedDate,
      timeSlots,
      members: membersAvailability,
    });
  };

  const handlePrevDay = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d - 1);
    setSelectedDate(getLocalDateString(dateObj));
  };

  const handleNextDay = () => {
    const [y, m, d] = selectedDate.split('-').map(Number);
    const dateObj = new Date(y, m - 1, d + 1);
    setSelectedDate(getLocalDateString(dateObj));
  };

  // Vue détaillée d'un événement (En-tête clair + Mini tableau de bord)
  if (selectedEvent) {
    return (
      <EventDetailView
        event={selectedEvent}
        currentUser={currentUser}
        members={safeMembers}
        tasks={tasks}
        galleryItems={galleryItems}
        expenses={expenses}
        onBack={() => setSelectedEventId(null)}
        onRsvp={onRsvp}
        onUpdateMemberRsvp={onUpdateMemberRsvp}
        onEditEvent={onEditEvent}
        onDuplicateEvent={onDuplicateEvent}
        onDeleteEvent={onDeleteEvent}
        onOpenAddTask={onOpenAddTask}
        onToggleCompleteTask={onToggleCompleteTask}
        onClaimTask={onClaimTask}
        onUnclaimTask={onUnclaimTask}
        onAssignTask={onAssignTask}
        onDeleteTask={onDeleteTask}
        onAddCarpool={onAddCarpool}
        onToggleCarpoolSeat={onToggleCarpoolSeat}
        onDeleteCarpool={onDeleteCarpool}
        onAddPlaylist={onAddPlaylist}
        onDeletePlaylist={onDeletePlaylist}
        onAddScheduleItem={onAddScheduleItem}
        onUpdateScheduleItem={onUpdateScheduleItem}
        onDeleteScheduleItem={onDeleteScheduleItem}
        onAddEventGuest={onAddEventGuest}
        onEventTokenGenerated={onEventTokenGenerated}
        onUploadEventPhoto={onUploadEventPhoto}
        onOpenGalleryFiltered={onOpenGalleryFiltered}
        onOpenExpensesTab={onOpenExpensesTab}
        onReport={onReport}
        onViewImage={onViewImage}
        onViewAvatar={onViewAvatar}
      />
    );
  }

  return (
    <div className="space-y-6 max-w-4xl mx-auto pb-16 px-4 sm:px-6 pt-4">
      {/* Top Header with Serifs and Actions */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h3 className="text-2xl sm:text-3xl font-serif font-bold mb-1 text-[#6D2932] dark:text-[#FFF9EB]">
            Agenda du groupe
          </h3>
          <p className="text-sm opacity-70 text-[#6D2932] dark:text-zinc-300">
            Organisez vos prochaines aventures et trouvez le créneau idéal pour tous.
          </p>
        </div>

        {/* View Switcher & Action buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Sub-view switcher */}
          <div className="flex items-center bg-[#E8D8C4]/60 dark:bg-zinc-800 p-1 rounded-full border border-[#C7B7A3]/50">
            <button
              onClick={() => setActiveSubView('events')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeSubView === 'events'
                  ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
                  : 'text-[#27272A] dark:text-zinc-300 hover:text-[#6D2932]'
              }`}
            >
              Événements ({safeEvents.length})
            </button>
            <button
              id="btn-teams-scheduler"
              onClick={() => setActiveSubView('teams_scheduler')}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer ${
                activeSubView === 'teams_scheduler'
                  ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
                  : 'text-[#27272A] dark:text-zinc-300 hover:text-[#6D2932]'
              }`}
            >
              Assistant de planification
            </button>
          </div>

          <button
            id="agenda-btn-calendar-view"
            onClick={onOpenCalendarView}
            className="p-2 border border-[#C7B7A3] bg-[#E8D8C4]/70 dark:bg-zinc-800 text-[#6D2932] dark:text-[#FFF9EB] rounded-full hover:bg-[#E8D8C4] transition-all cursor-pointer"
            title="Vue Calendrier Mensuel"
          >
            <Calendar className="w-4 h-4" />
          </button>

          <button
            id="agenda-btn-create-event"
            onClick={() => onOpenCreateEvent()}
            className="px-4 py-2 rounded-full text-xs font-bold bg-[#6D2932] text-[#FFF9EB] hover:bg-[#541C24] transition-all shadow-xs cursor-pointer active:scale-95 flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 stroke-[2.5]" />
            <span>Nouvel événement</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: TEAMS-STYLE COLLECTIVE SCHEDULING ASSISTANT */}
      {activeSubView === 'teams_scheduler' && (
        <div className="p-5 sm:p-6 rounded-3xl bg-[#FFF9EB] dark:bg-[#18181B] border border-[#C7B7A3]/70 dark:border-zinc-800 shadow-md space-y-5 animate-fade-in">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
            <div>
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#6D2932] dark:text-amber-300" />
                <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                  Assistant de planification
                </h4>
              </div>
              <p className="text-xs text-[#27272A]/70 dark:text-zinc-400 mt-0.5">
                Visualisez les disponibilités de chaque membre.
              </p>
            </div>

            {/* Date Navigator */}
            <div className="flex items-center gap-2 bg-[#E8D8C4]/60 dark:bg-zinc-800 p-1.5 rounded-2xl border border-[#C7B7A3]/50">
              <button
                onClick={handlePrevDay}
                className="p-1 rounded-lg hover:bg-[#E8D8C4] text-[#6D2932] dark:text-[#FFF9EB] cursor-pointer"
                title="Jour précédent"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-transparent text-xs font-bold text-[#6D2932] dark:text-[#FFF9EB] border-none focus:outline-none cursor-pointer"
              />
              <button
                onClick={handleNextDay}
                className="p-1 rounded-lg hover:bg-[#E8D8C4] text-[#6D2932] dark:text-[#FFF9EB] cursor-pointer"
                title="Jour suivant"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center gap-4 text-xs font-semibold">
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-md bg-emerald-500/80 border border-emerald-600" />
              <span className="text-[#27272A] dark:text-zinc-300">Libre</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="w-3.5 h-3.5 rounded-md bg-[#6D2932] dark:bg-red-900 border border-[#541C24]" />
              <span className="text-[#27272A] dark:text-zinc-300">Occupé(e)</span>
            </div>
          </div>

          {/* Schedule Grid */}
          {loadingAvailability ? (
            <div className="py-12 text-center text-xs font-semibold text-[#6D2932] dark:text-amber-200">
              Chargement des disponibilités en temps réel...
            </div>
          ) : availabilityData?.members?.length > 0 ? (
            <div className="overflow-x-auto custom-scrollbar pb-2">
              <table className="w-full min-w-[700px] border-collapse">
                <thead>
                  <tr>
                    <th className="p-2 text-left text-xs font-bold text-[#6D2932] dark:text-zinc-300 w-44">
                      Membre
                    </th>
                    {availabilityData.timeSlots.map((slot: string) => (
                      <th
                        key={slot}
                        className="p-1 text-center text-[10px] font-bold text-[#27272A]/70 dark:text-zinc-400 border-l border-[#C7B7A3]/30"
                      >
                        {slot}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {availabilityData.members.map((member: any) => (
                    <tr key={member.memberId} className="border-t border-[#C7B7A3]/40 dark:border-zinc-800">
                      <td className="p-2 flex items-center gap-2">
                        <img
                          src={member.memberAvatar || '/Avatar_Herisson.jpg'}
                          alt={member.memberName}
                          className="w-6 h-6 rounded-full object-cover ring-1 ring-[#C7B7A3]"
                        />
                        <span className="text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] truncate">
                          {member.memberName}
                        </span>
                      </td>

                      {member.slots.map((slot: any, idx: number) => {
                        const isFree = slot.status === 'free';
                        return (
                          <td key={idx} className="p-1 border-l border-[#C7B7A3]/30 text-center">
                            <div
                              title={`${member.memberName} : ${slot.label} à ${slot.time}`}
                              className={`h-7 rounded-lg transition-transform hover:scale-105 flex items-center justify-center text-[9px] font-bold ${
                                isFree
                                  ? 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300 border border-emerald-500/40'
                                  : 'bg-[#6D2932]/20 dark:bg-red-900/40 text-[#6D2932] dark:text-red-300 border border-[#6D2932]/40'
                              }`}
                            >
                              {slot.label}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-8 text-center text-xs text-[#27272A]/70 dark:text-zinc-400">
              Aucun membre dans ce groupe.
            </div>
          )}

          <div className="pt-2 flex items-center justify-end">
            <button
              onClick={() => onOpenCreateEvent(selectedDate)}
              className="px-4 py-2 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Créer une sortie</span>
            </button>
          </div>
        </div>
      )}

      {/* VIEW 2: STANDARD EVENTS LIST & PAST EVENTS HISTORY */}
      {activeSubView === 'events' && (
        <div className="space-y-6">
          {/* Section 1: Événements à venir */}
          <div className="space-y-3">
            <div className="flex items-center justify-between px-1">
              <h4 className="font-bold font-serif text-base text-[#6D2932] dark:text-[#FFF9EB] flex items-center gap-2">
                <Calendar className="w-4 h-4 text-[#6D2932] dark:text-[#FFF9EB]" />
                <span>{`Événements à venir (${upcomingEvents.length})`}</span>
              </h4>
            </div>

            {upcomingEvents.length === 0 ? (
              <div className="p-8 text-center bg-[#E8D8C4]/40 dark:bg-zinc-800/40 rounded-2xl border border-dashed border-[#C7B7A3] dark:border-zinc-700">
                <Calendar className="w-10 h-10 text-[#6D2932]/50 dark:text-zinc-500 mx-auto mb-2" />
                <p className="text-sm font-bold text-[#6D2932] dark:text-[#FFF9EB] font-serif">
                  Aucun événement à venir prévu pour le moment
                </p>
                <p className="text-xs text-[#27272A]/70 dark:text-zinc-400 mt-1">
                  Soyez le premier à proposer une sortie ou un week-end !
                </p>
                <button
                  onClick={() => onOpenCreateEvent()}
                  className="mt-3 px-4 py-2 rounded-full text-xs font-bold bg-[#6D2932] text-[#FFF9EB] hover:bg-[#541C24] cursor-pointer shadow-xs"
                >
                  Créer un événement
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {upcomingEvents.map((event) => {
                  const userRsvp = event.rsvp?.[currentUser.id] || 'pending';
                  const goingCount = Object.values(event.rsvp || {}).filter((s) => s === 'going').length;
                  const eventTasks = (Array.isArray(tasks) ? tasks : []).filter((t) => t && t.eventId === event.id);
                  const isOrgExpanded = expandedOrganisationEventId === event.id;
                  const countdown = formatEventCountdown(event.startDateTime, event.endDateTime, event);

                  return (
                    <div
                      key={event.id}
                      id={`event-card-${event.id}`}
                      onClick={() => setSelectedEventId(event.id)}
                      className="bg-[#E8D8C4] dark:bg-[#27272A] rounded-2xl p-4 border border-[#C7B7A3] dark:border-zinc-700 shadow-xs hover:shadow-md hover:border-[#6D2932]/50 transition-all flex flex-col justify-between space-y-3 cursor-pointer"
                    >
                      <div className="space-y-3">
                        {/* Title, Circular Thumbnail & Actions */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {event.bannerImage ? (
                              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden ring-2 ring-[#C7B7A3]/80 shadow-xs shrink-0 bg-[#6D2932]">
                                <img
                                  src={event.bannerImage}
                                  alt={event.title}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                            ) : (
                              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#6D2932] text-white flex items-center justify-center text-xs font-serif font-bold shadow-xs shrink-0">
                                {event.title.charAt(0) || 'E'}
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <h4 className="text-sm sm:text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB] leading-snug truncate">
                                  {typeof event.title === 'string' ? event.title : 'Événement'}
                                </h4>
                                {countdown.label && (
                                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-200 border border-[#C7B7A3]/70 dark:border-zinc-700 shrink-0">
                                    {countdown.label}
                                  </span>
                                )}
                              </div>
                              <span className="text-[10px] text-[#27272A]/70 dark:text-zinc-400">
                                Par {typeof event.organizerName === 'string' ? event.organizerName : 'Organisateur'}
                              </span>
                            </div>
                          </div>

                          {/* Actions */}
                          <div className="flex items-center gap-1 shrink-0" onClick={(e) => e.stopPropagation()}>
                            {onDuplicateEvent && (
                              <button
                                type="button"
                                onClick={() => onDuplicateEvent(event)}
                                title="Dupliquer cet événement"
                                className="p-1.5 rounded-lg text-[#6D2932] dark:text-zinc-300 hover:bg-[#FFF9EB]/80 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                              >
                                <Copy className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onEditEvent && (
                              <button
                                type="button"
                                onClick={() => onEditEvent(event)}
                                title="Modifier l'événement"
                                className="p-1.5 rounded-lg text-[#6D2932] dark:text-zinc-300 hover:bg-[#FFF9EB]/80 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                              >
                                <Edit className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onReport && event.organizerId !== currentUser.id && (
                              <button
                                type="button"
                                onClick={() =>
                                  onReport({
                                    targetType: 'event',
                                    targetId: event.id,
                                    targetUserId: event.organizerId,
                                    targetUserName: event.organizerName,
                                    targetLabel: event.title,
                                    groupId: event.groupId,
                                  })
                                }
                                title="Signaler cet événement"
                                className="p-1.5 rounded-lg text-[#6D2932]/80 dark:text-amber-200 hover:bg-[#FFF9EB]/80 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                              >
                                <Flag className="w-3.5 h-3.5" />
                              </button>
                            )}
                            {onDeleteEvent && (
                              <button
                                type="button"
                                onClick={() => {
                                  if (window.confirm(`Voulez-vous supprimer l'événement "${event.title}" ?`)) {
                                    onDeleteEvent(event.id);
                                  }
                                }}
                                title="Supprimer l'événement"
                                className="p-1.5 rounded-lg text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* Date & Time */}
                        <div className="flex items-center gap-1.5 text-xs text-[#27272A]/80 dark:text-zinc-300 font-semibold bg-[#FFF9EB]/60 dark:bg-zinc-800/60 p-2 rounded-xl border border-[#C7B7A3]/40 dark:border-zinc-700/60">
                          <Clock className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300 shrink-0" />
                          <span>
                            {typeof formatEventCardDate(event.startDateTime, event.endDateTime, event) === 'string'
                              ? formatEventCardDate(event.startDateTime, event.endDateTime, event)
                              : ''}
                          </span>
                        </div>

                        {/* Location */}
                        {event.location && typeof event.location === 'string' && (
                          <div className="flex items-center gap-1.5 text-xs text-[#27272A]/80 dark:text-zinc-300">
                            <MapPin className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300 shrink-0" />
                            <span className="truncate">{event.location}</span>
                            {event.gpsUrl && typeof event.gpsUrl === 'string' && (
                              <a
                                href={event.gpsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                className="text-[#6D2932] dark:text-amber-300 hover:underline shrink-0"
                              >
                                <ExternalLink className="w-3 h-3 inline" />
                              </a>
                            )}
                          </div>
                        )}

                        {/* Description */}
                        {event.description && typeof event.description === 'string' && (
                          <p className="text-xs text-[#27272A]/70 dark:text-zinc-400 line-clamp-2">
                            {event.description}
                          </p>
                        )}
                      </div>

                      {/* Footer: RSVPs & Attendance Action & Organisation */}
                      <div
                        className="pt-3 border-t border-[#C7B7A3]/50 dark:border-zinc-700 space-y-2.5"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {/* Clickable Attendee Count & Detail link */}
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setViewingAttendeesEventId(event.id)}
                            className="font-bold text-[#6D2932] dark:text-amber-200 hover:underline flex items-center gap-1 cursor-pointer"
                            title="Voir la liste détaillée des présences"
                          >
                            <Users className="w-3.5 h-3.5" />
                            <span>
                              {`${goingCount} confirmé${goingCount > 1 ? 's' : ''}`}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setSelectedEventId(event.id)}
                            className="font-bold text-[#6D2932] dark:text-amber-200 hover:underline flex items-center gap-0.5 cursor-pointer"
                          >
                            <span>Tableau de bord</span>
                            <ChevronRight className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* RSVP Buttons */}
                        <div className="grid grid-cols-3 gap-1.5">
                          <button
                            onClick={() => onRsvp(event.id, 'going')}
                            className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              userRsvp === 'going'
                                ? 'bg-emerald-600 text-white shadow-xs'
                                : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A] dark:text-zinc-300 hover:bg-emerald-50'
                            }`}
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>J'y vais</span>
                          </button>

                          <button
                            onClick={() => onRsvp(event.id, 'maybe')}
                            className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              userRsvp === 'maybe'
                                ? 'bg-amber-600 text-white shadow-xs'
                                : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A] dark:text-zinc-300 hover:bg-amber-50'
                            }`}
                          >
                            <HelpCircle className="w-3.5 h-3.5" />
                            <span>Peut-être</span>
                          </button>

                          <button
                            onClick={() => onRsvp(event.id, 'declined')}
                            className={`py-1.5 px-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                              userRsvp === 'declined'
                                ? 'bg-zinc-600 text-white shadow-xs'
                                : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A] dark:text-zinc-300 hover:bg-zinc-200'
                            }`}
                          >
                            <XCircle className="w-3.5 h-3.5" />
                            <span>Non</span>
                          </button>
                        </div>

                        {/* Export to Personal Calendar Button */}
                        <div className="relative">
                          <button
                            type="button"
                            onClick={() => setOpenExportMenuId(openExportMenuId === event.id ? null : event.id)}
                            className="w-full py-1.5 px-3 rounded-xl bg-[#FFF9EB]/80 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs font-semibold text-[#27272A] dark:text-[#FFF9EB] hover:bg-[#FFF9EB] flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                          >
                            <Share2 className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300" />
                            <span>Exporter vers mon agenda personnel</span>
                            <ChevronDown className="w-3 h-3 ml-1" />
                          </button>

                          {/* Export Dropdown Popover */}
                          {openExportMenuId === event.id && (
                            <div className="absolute left-0 right-0 top-full mt-1.5 p-2 bg-white dark:bg-zinc-900 rounded-2xl shadow-xl border border-[#C7B7A3] dark:border-zinc-700 z-20 space-y-1 animate-scale-in">
                              <button
                                type="button"
                                onClick={() => {
                                  exportToGoogleCalendar(event);
                                  setOpenExportMenuId(null);
                                }}
                                className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#E8D8C4]/60 dark:hover:bg-zinc-800 text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] flex items-center gap-2 cursor-pointer"
                              >
                                <ExternalLink className="w-3.5 h-3.5 text-blue-600" />
                                <span>Ajouter dans Google Agenda</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  downloadIcsFile(event);
                                  setOpenExportMenuId(null);
                                }}
                                className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#E8D8C4]/60 dark:hover:bg-zinc-800 text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] flex items-center gap-2 cursor-pointer"
                              >
                                <Download className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300" />
                                <span>Télécharger le fichier calendrier (.ics pour Apple & Outlook)</span>
                              </button>
                            </div>
                          )}
                        </div>

                        {/* Organisation & Items Sub-Module Button */}
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedOrganisationEventId(isOrgExpanded ? null : event.id)
                            }
                            className="w-full py-2 px-3 rounded-xl bg-[#6D2932]/10 dark:bg-zinc-800/80 border border-[#6D2932]/30 dark:border-zinc-700 text-xs font-bold text-[#6D2932] dark:text-amber-300 hover:bg-[#6D2932]/20 flex items-center justify-between cursor-pointer transition-colors"
                          >
                            <div className="flex items-center gap-2">
                              <Package className="w-4 h-4" />
                              <span>{`Organisation & matériel (${eventTasks.length} éléments)`}</span>
                            </div>
                            {isOrgExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </button>

                          {/* Expandable Event Tasks List (sans sous-titre redondant) */}
                          {isOrgExpanded && (
                            <div className="mt-2 p-3 bg-[#FFF9EB]/90 dark:bg-zinc-900 rounded-2xl border border-[#C7B7A3]/60 dark:border-zinc-800 space-y-2.5 animate-fade-in">
                              <div className="flex items-center justify-end">
                                {onOpenAddTask && (
                                  <button
                                    type="button"
                                    onClick={() => onOpenAddTask(event.id)}
                                    className="px-2.5 py-1 rounded-lg bg-[#6D2932] text-white text-[10px] font-bold hover:bg-[#541C24] flex items-center gap-1 cursor-pointer shadow-2xs"
                                  >
                                    <Plus className="w-3 h-3" />
                                    <span>Ajouter un élément</span>
                                  </button>
                                )}
                              </div>

                              {eventTasks.length === 0 ? (
                                <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400 py-2 text-center italic">
                                  Aucun objet ou tâche assigné pour l'instant. Cliquez sur "Ajouter" pour vous organiser !
                                </p>
                              ) : (
                                <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar pr-1">
                                  {eventTasks.map((t) => {
                                    const isAssignedToMe = t.assignedToId === currentUser.id;
                                    return (
                                      <div
                                        key={t.id}
                                        className={`p-2 rounded-xl border flex items-center justify-between gap-2 text-xs transition-all ${
                                          t.completed
                                            ? 'bg-[#E8D8C4]/40 dark:bg-zinc-800/40 border-[#C7B7A3]/40 line-through opacity-75'
                                            : 'bg-white dark:bg-zinc-800 border-[#C7B7A3]/60 dark:border-zinc-700'
                                        }`}
                                      >
                                        <div className="flex items-center gap-2 min-w-0 flex-1">
                                          {onToggleCompleteTask && (
                                            <button
                                              type="button"
                                              onClick={() => onToggleCompleteTask(t.id)}
                                              className={`w-4 h-4 rounded flex items-center justify-center shrink-0 cursor-pointer ${
                                                t.completed
                                                  ? 'bg-emerald-600 text-white'
                                                  : 'border border-[#C7B7A3] bg-[#FFF9EB] dark:bg-zinc-900'
                                              }`}
                                            >
                                              {t.completed && <Check className="w-3 h-3 stroke-[3]" />}
                                            </button>
                                          )}
                                          <span className="truncate font-semibold text-[#27272A] dark:text-[#FFF9EB]">
                                            {typeof t.title === 'string' ? t.title : ''}{' '}
                                            {t.quantity != null && typeof t.quantity !== 'object'
                                              ? (() => {
                                                  const str = String(t.quantity).trim();
                                                  const num = parseFloat(str);
                                                  if (!isNaN(num)) {
                                                    return num > 1 ? `×${num}` : '';
                                                  }
                                                  const clean = str.replace(/^[×xX\s]+/, '');
                                                  return clean ? `×${clean}` : '';
                                                })()
                                              : null}
                                          </span>
                                        </div>

                                        <div className="flex items-center gap-1.5 shrink-0">
                                          {t.assignedToId ? (
                                            <div className="flex items-center gap-1 bg-[#E8D8C4]/60 dark:bg-zinc-700 px-2 py-0.5 rounded-full text-[10px] font-bold text-[#6D2932] dark:text-amber-200">
                                              <span>{isAssignedToMe ? 'Moi' : typeof t.assignedToName === 'string' ? t.assignedToName : 'Assigné'}</span>
                                              {onUnclaimTask && (
                                                <button
                                                  type="button"
                                                  onClick={() => onUnclaimTask(t.id)}
                                                  className="text-red-600 dark:text-red-400 hover:text-red-800 ml-1 cursor-pointer font-bold px-0.5"
                                                  title="Désassigner"
                                                >
                                                  ✕
                                                </button>
                                              )}
                                            </div>
                                          ) : (
                                            onClaimTask && (
                                              <button
                                                type="button"
                                                onClick={() => onClaimTask(t.id)}
                                                className="px-2 py-0.5 rounded-full bg-[#6D2932] text-white text-[10px] font-bold hover:bg-[#541C24] cursor-pointer"
                                              >
                                                Je prends
                                              </button>
                                            )
                                          )}

                                          {onDeleteTask && (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (window.confirm(`Supprimer "${t.title}" ?`)) {
                                                  onDeleteTask(t.id);
                                                }
                                              }}
                                              className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                                              title="Supprimer"
                                            >
                                              <Trash2 className="w-3 h-3" />
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Section 2: Historique des événements passés (Affichage par défaut des 3 derniers + Bouton Tout voir) */}
          <div className="pt-6 border-t border-[#C7B7A3]/50 dark:border-zinc-800 space-y-3">
            <div className="flex items-center justify-between px-1">
              <div className="flex items-center gap-2">
                <History className="w-4 h-4 text-[#6D2932] dark:text-[#FFF9EB]" />
                <h4 className="font-bold font-serif text-base text-[#6D2932] dark:text-[#FFF9EB]">
                  Historique des événements
                </h4>
              </div>

              {pastEvents.length > 0 && (
                <button
                  type="button"
                  id="agenda-btn-view-all-history"
                  onClick={() => setIsEventHistoryOpen(true)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-bold bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-200 hover:bg-[#E8D8C4] dark:hover:bg-zinc-700 border border-[#C7B7A3]/60 dark:border-zinc-700 shadow-xs transition-all cursor-pointer active:scale-95"
                >
                  <History className="w-3.5 h-3.5" />
                  <span>Tout voir</span>
                </button>
              )}
            </div>

            {pastEvents.length === 0 ? (
              <div className="p-6 text-center bg-[#E8D8C4]/30 dark:bg-zinc-800/30 rounded-2xl border border-dashed border-[#C7B7A3]/60 dark:border-zinc-700 text-xs text-[#27272A]/70 dark:text-zinc-400 italic">
                Aucun événement passé pour l'instant.
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {pastEvents.slice(0, 3).map((event) => {
                  const userRsvp = event.rsvp?.[currentUser.id] || 'pending';
                  const goingCount = Object.values(event.rsvp || {}).filter((s) => s === 'going').length;

                  return (
                    <div
                      key={event.id}
                      onClick={() => setSelectedEventId(event.id)}
                      className="p-3.5 rounded-2xl bg-[#E8D8C4]/60 dark:bg-[#27272A]/80 border border-[#C7B7A3]/60 dark:border-zinc-700/80 shadow-xs flex flex-col justify-between space-y-2 hover:border-[#6D2932]/60 transition-colors cursor-pointer"
                    >
                      <div className="space-y-1.5">
                        <div className="flex items-start justify-between gap-2">
                          <h5 className="text-xs sm:text-sm font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB] truncate">
                            {typeof event.title === 'string' ? event.title : 'Événement'}
                          </h5>
                          {onDuplicateEvent && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onDuplicateEvent(event);
                              }}
                              title="Refaire cet événement"
                              className="p-1 rounded-lg text-[#6D2932] dark:text-amber-200 hover:bg-[#FFF9EB] dark:hover:bg-zinc-700 transition-colors cursor-pointer shrink-0"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                          )}
                        </div>
                        <div className="flex items-center gap-1 text-[11px] text-[#27272A]/80 dark:text-zinc-300">
                          <Clock className="w-3 h-3 text-[#6D2932] dark:text-amber-300 shrink-0" />
                          <span className="truncate">
                            {typeof formatEventCardDate(event.startDateTime, event.endDateTime, event) === 'string'
                              ? formatEventCardDate(event.startDateTime, event.endDateTime, event)
                              : ''}
                          </span>
                        </div>
                        {event.location && typeof event.location === 'string' && (
                          <div className="flex items-center gap-1 text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                            <MapPin className="w-3 h-3 text-[#6D2932] dark:text-amber-300 shrink-0" />
                            <span className="truncate">{event.location}</span>
                          </div>
                        )}
                      </div>

                      <div className="pt-2 border-t border-[#C7B7A3]/40 dark:border-zinc-700 flex items-center justify-between text-[11px]">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setViewingAttendeesEventId(event.id);
                          }}
                          className="font-bold text-[#6D2932] dark:text-amber-200 hover:underline flex items-center gap-1 cursor-pointer"
                          title="Voir la liste détaillée des présences"
                        >
                          <Users className="w-3 h-3" />
                          <span>{`${goingCount} participant${goingCount > 1 ? 's' : ''}`}</span>
                        </button>
                        {userRsvp === 'going' && (
                          <span className="text-emerald-600 dark:text-emerald-400 font-bold text-[10px] flex items-center gap-0.5">
                            <CheckCircle2 className="w-3 h-3" />
                            Présent
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL HISTORIQUE COMPLET DES ÉVÉNEMENTS */}
      <EventHistoryModal
        isOpen={isEventHistoryOpen}
        onClose={() => setIsEventHistoryOpen(false)}
        events={pastEvents}
        members={safeMembers}
        currentUser={currentUser}
        onRsvp={onRsvp}
        onViewAttendees={(ev) => setViewingAttendeesEventId(ev.id)}
        onSelectEvent={(ev) => setSelectedEventId(ev.id)}
      />

      {/* ATTENDEES BREAKDOWN MODAL - SINGLE CLEAN UNIFIED LIST + INVITÉ SANS COMPTE */}
      {viewingAttendeesEvent && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
            onClick={() => setViewingAttendeesEventId(null)}
          />

          <div className="relative w-full max-w-md bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-[#C7B7A3]/60 dark:border-zinc-800 p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto custom-scrollbar animate-scale-in space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-[#6D2932] dark:text-[#FFF9EB]" />
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-[#6D2932] dark:text-[#FFF9EB] font-serif">
                    Présences : {viewingAttendeesEvent.title}
                  </h3>
                  <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                    {typeof formatEventCardDate(viewingAttendeesEvent.startDateTime, viewingAttendeesEvent.endDateTime, viewingAttendeesEvent) === 'string'
                      ? formatEventCardDate(viewingAttendeesEvent.startDateTime, viewingAttendeesEvent.endDateTime, viewingAttendeesEvent)
                      : ''}
                  </p>
                </div>
              </div>

              <button
                onClick={() => setViewingAttendeesEventId(null)}
                className="p-1.5 rounded-full text-[#27272A] dark:text-zinc-400 hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Option Ajouter un invité sans compte directement dans la gestion des participants */}
            {onAddEventGuest && (
              <EventGuestInviteBox
                eventId={viewingAttendeesEvent.id}
                eventTitle={viewingAttendeesEvent.title}
                initialToken={viewingAttendeesEvent.publicRsvpToken}
                onAddManualGuest={(name, status) => onAddEventGuest(viewingAttendeesEvent.id, name, status)}
                onTokenGenerated={(token) =>
                  onEventTokenGenerated && onEventTokenGenerated(viewingAttendeesEvent.id, token)
                }
              />
            )}

            {/* Single clean list of all group members with discreet status badges */}
            {(() => {
              const rsvps = viewingAttendeesEvent.rsvp || {};
              const rawMembers = safeMembers || [];
              const seenIds = new Set<string>();
              const deduplicatedMembers = rawMembers.filter((m) => {
                const uid = m.userId || m.id;
                if (!uid || seenIds.has(uid)) return false;
                seenIds.add(uid);
                return true;
              });

              if (deduplicatedMembers.length === 0) {
                return (
                  <p className="text-xs text-center text-[#27272A]/70 dark:text-zinc-400 py-4 italic">
                    Aucun membre dans le groupe.
                  </p>
                );
              }

              return (
                <div className="space-y-2 max-h-80 overflow-y-auto custom-scrollbar pr-1">
                  {deduplicatedMembers.map((m) => {
                    const uid = m.userId || m.id;
                    const rsvpStatus = rsvps[uid];
                    const memberName = m.name || m.firstName || 'Membre';
                    const isVirt = Boolean(m.isVirtual || uid.startsWith('user-virt-'));

                    return (
                      <div
                        key={uid}
                        className="p-2.5 rounded-2xl bg-white dark:bg-zinc-900 border border-[#C7B7A3]/50 dark:border-zinc-800 flex items-center justify-between gap-3 shadow-xs hover:border-[#C7B7A3] transition-all"
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <img
                            src={m.avatar || '/Avatar_Herisson.jpg'}
                            alt={memberName}
                            title={`${memberName} (cliquer pour agrandir)`}
                            onClick={() => {
                              if (onViewAvatar && m.avatar) {
                                onViewAvatar(m.avatar, memberName);
                              }
                            }}
                            className="w-8 h-8 rounded-full object-cover ring-1 ring-[#C7B7A3]/60 cursor-pointer hover:scale-105 transition-transform shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <span className="text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] truncate block">
                              {memberName}
                            </span>
                            {isVirt && (
                              <span className="text-[9px] font-bold text-[#6D2932] dark:text-amber-200">
                                Invité sans compte
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Discreet Status Badge */}
                        <div className="shrink-0">
                          {isVirt && onUpdateMemberRsvp ? (
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => onUpdateMemberRsvp(viewingAttendeesEvent.id, uid, 'going')}
                                className={`px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                                  rsvpStatus === 'going'
                                    ? 'bg-emerald-600 text-white'
                                    : 'bg-[#E8D8C4]/60 dark:bg-zinc-800 text-[#27272A]/70 dark:text-zinc-400'
                                }`}
                              >
                                Oui
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateMemberRsvp(viewingAttendeesEvent.id, uid, 'maybe')}
                                className={`px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                                  rsvpStatus === 'maybe'
                                    ? 'bg-amber-600 text-white'
                                    : 'bg-[#E8D8C4]/60 dark:bg-zinc-800 text-[#27272A]/70 dark:text-zinc-400'
                                }`}
                              >
                                ?
                              </button>
                              <button
                                type="button"
                                onClick={() => onUpdateMemberRsvp(viewingAttendeesEvent.id, uid, 'declined')}
                                className={`px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer ${
                                  rsvpStatus === 'declined'
                                    ? 'bg-zinc-600 text-white'
                                    : 'bg-[#E8D8C4]/60 dark:bg-zinc-800 text-[#27272A]/70 dark:text-zinc-400'
                                }`}
                              >
                                Non
                              </button>
                            </div>
                          ) : rsvpStatus === 'going' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                              <CheckCircle2 className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                              <span>Confirmé</span>
                            </span>
                          ) : rsvpStatus === 'maybe' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                              <HelpCircle className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                              <span>Peut-être</span>
                            </span>
                          ) : rsvpStatus === 'declined' ? (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 border border-zinc-300/60 dark:border-zinc-700 flex items-center gap-1">
                              <XCircle className="w-3 h-3 text-zinc-500" />
                              <span>Décliné</span>
                            </span>
                          ) : (
                            <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#E8D8C4]/70 text-[#6D2932] dark:bg-zinc-800 dark:text-amber-200 border border-[#C7B7A3]/50 dark:border-zinc-700 flex items-center gap-1">
                              <HelpCircle className="w-3 h-3 text-[#6D2932] dark:text-amber-300" />
                              <span>Sans réponse</span>
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            })()}

            <div className="pt-2 border-t border-[#C7B7A3]/40 dark:border-zinc-800 flex justify-end">
              <button
                type="button"
                onClick={() => setViewingAttendeesEventId(null)}
                className="px-4 py-2.5 rounded-xl border border-[#C7B7A3]/60 dark:border-zinc-700 bg-[#E8D8C4]/60 dark:bg-zinc-800 text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] hover:bg-[#E8D8C4] dark:hover:bg-zinc-700 transition-all cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

