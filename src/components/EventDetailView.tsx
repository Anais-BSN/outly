import React, { useState, useRef, useMemo } from 'react';
import {
  ArrowLeft,
  Calendar,
  Clock,
  MapPin,
  Users,
  Package,
  Car,
  Music,
  Image as ImageIcon,
  CheckCircle2,
  HelpCircle,
  XCircle,
  Edit,
  Trash2,
  Copy,
  ExternalLink,
  Plus,
  Check,
  ChevronRight,
  Upload,
  Loader2,
  FileText,
  Flag,
  Circle,
  X,
} from 'lucide-react';
import {
  EventItem,
  EventCarpool,
  EventPlaylist,
  EventScheduleItem,
  PlaylistPlatform,
  UserProfile,
  GroupMember,
  LogisticsTask,
  GalleryItem,
  Expense,
} from '../types';
import {
  formatEventCardDate,
  formatEventCountdown,
  getLocalDateString,
} from '../utils/formatters';
import { compressImage } from '../utils/imageCompressor';
import { EventGuestInviteBox } from './EventGuestInviteBox';
import { ReportTarget } from './modals/ReportModal';

type DashboardModule = 'participants' | 'organisation' | 'covoiturage' | 'playlist' | 'photos' | 'planning';

interface EventDetailViewProps {
  event: EventItem;
  currentUser: UserProfile;
  members: GroupMember[];
  tasks: LogisticsTask[];
  galleryItems: GalleryItem[];
  expenses?: Expense[];
  onBack: () => void;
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

const formatScheduleDayLabel = (ymd: string): string => {
  const match = String(ymd || '').trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return 'Date à préciser';
  const dateObj = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  if (isNaN(dateObj.getTime())) return ymd;
  const formatted = new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(dateObj);
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
};

const extractLocalYmd = (iso?: string): string => {
  if (!iso || typeof iso !== 'string') return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(iso.trim())) return iso.trim();
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '';
  return getLocalDateString(d);
};

const PLATFORM_META: Record<
  PlaylistPlatform,
  { label: string; badgeClass: string }
> = {
  spotify: {
    label: 'Spotify',
    badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800',
  },
  deezer: {
    label: 'Deezer',
    badgeClass: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300 border-purple-200 dark:border-purple-800',
  },
  apple_music: {
    label: 'Apple Music',
    badgeClass: 'bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 border-rose-200 dark:border-rose-800',
  },
  youtube_music: {
    label: 'YouTube Music',
    badgeClass: 'bg-red-100 text-red-800 dark:bg-red-950/60 dark:text-red-300 border-red-200 dark:border-red-800',
  },
  other: {
    label: 'Playlist',
    badgeClass: 'bg-[#E8D8C4] text-[#6D2932] dark:bg-zinc-800 dark:text-amber-200 border-[#C7B7A3] dark:border-zinc-700',
  },
};

export const EventDetailView: React.FC<EventDetailViewProps> = ({
  event,
  currentUser,
  members,
  tasks,
  galleryItems,
  expenses,
  onBack,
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
  onReport,
  onViewImage,
  onViewAvatar,
}) => {
  const [activeModule, setActiveModule] = useState<DashboardModule | null>(null);
  const [forceOpenGuestBox, setForceOpenGuestBox] = useState(false);

  // Carpool form state
  const [isAddingCar, setIsAddingCar] = useState(false);
  const [carLabel, setCarLabel] = useState('');
  const [departureLocation, setDepartureLocation] = useState('');
  const [seatsTotal, setSeatsTotal] = useState(3);
  const [carNotes, setCarNotes] = useState('');
  const [carSubmitting, setCarSubmitting] = useState(false);
  const [carError, setCarError] = useState<string | null>(null);
  const [togglingCarId, setTogglingCarId] = useState<string | null>(null);

  // Playlist form state
  const [isAddingPlaylist, setIsAddingPlaylist] = useState(false);
  const [playlistTitle, setPlaylistTitle] = useState('');
  const [playlistUrl, setPlaylistUrl] = useState('');
  const [playlistSubmitting, setPlaylistSubmitting] = useState(false);
  const [playlistError, setPlaylistError] = useState<string | null>(null);

  // Planning & horaires form state
  const eventDefaultDate = extractLocalYmd(event.startDateTime);
  const [isScheduleFormOpen, setIsScheduleFormOpen] = useState(false);
  const [editingScheduleId, setEditingScheduleId] = useState<string | null>(null);
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [scheduleDate, setScheduleDate] = useState(eventDefaultDate);
  const [scheduleTime, setScheduleTime] = useState('');
  const [scheduleLocation, setScheduleLocation] = useState('');
  const [scheduleNote, setScheduleNote] = useState('');
  const [scheduleSubmitting, setScheduleSubmitting] = useState(false);
  const [scheduleError, setScheduleError] = useState<string | null>(null);

  // Photo upload state
  const photoInputRef = useRef<HTMLInputElement>(null);
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false);
  const moduleSectionRef = useRef<HTMLDivElement>(null);

  const safeMembers = useMemo(() => {
    const seen = new Set<string>();
    return (Array.isArray(members) ? members : []).filter((m) => {
      const uid = m?.userId || m?.id;
      if (!uid || seen.has(uid)) return false;
      seen.add(uid);
      return true;
    });
  }, [members]);

  const rsvps = event.rsvp || {};
  const userRsvp = rsvps[currentUser.id] || 'pending';
  const goingCount = Object.values(rsvps).filter((s) => s === 'going').length;
  const maybeCount = Object.values(rsvps).filter((s) => s === 'maybe').length;
  const respondedCount = Object.values(rsvps).filter((s) => s === 'going' || s === 'maybe').length;

  const eventTasks = useMemo(
    () => (Array.isArray(tasks) ? tasks : []).filter((t) => t && t.eventId === event.id),
    [tasks, event.id]
  );

  const carpools: EventCarpool[] = Array.isArray(event.carpools) ? event.carpools : [];
  const totalFreeSeats = carpools.reduce((acc, car) => {
    const booked = Array.isArray(car.passengers) ? car.passengers.length : 0;
    return acc + Math.max(0, (Number(car.seatsTotal) || 0) - booked);
  }, 0);

  const playlists: EventPlaylist[] = Array.isArray(event.playlists) ? event.playlists : [];

  const sortedScheduleItems: EventScheduleItem[] = useMemo(() => {
    const raw = Array.isArray(event.scheduleItems) ? event.scheduleItems.filter(Boolean) : [];
    return [...raw].sort((a, b) => {
      const dateA = (a.date || '').trim();
      const dateB = (b.date || '').trim();
      if (dateA && !dateB) return -1;
      if (!dateA && dateB) return 1;
      if (dateA !== dateB) return dateA.localeCompare(dateB);

      const timeA = (a.time || '').trim();
      const timeB = (b.time || '').trim();
      if (timeA && !timeB) return -1;
      if (!timeA && timeB) return 1;
      if (timeA !== timeB) return timeA.localeCompare(timeB);

      return String(a.createdAt || '').localeCompare(String(b.createdAt || ''));
    });
  }, [event.scheduleItems]);

  const scheduleGroups = useMemo(() => {
    const startYmd = extractLocalYmd(event.startDateTime);
    const endYmd = extractLocalYmd(event.endDateTime);
    const isMultiDayEvent = Boolean(startYmd && endYmd && startYmd !== endYmd);
    const distinctDates = new Set(
      sortedScheduleItems.map((s) => (s.date || '').trim()).filter(Boolean)
    );
    const shouldGroupByDay = isMultiDayEvent || distinctDates.size > 1;

    if (!shouldGroupByDay) {
      return {
        grouped: false,
        sections: [{ dateKey: startYmd || '', label: '', items: sortedScheduleItems }],
      };
    }

    const byDate = new Map<string, EventScheduleItem[]>();
    for (const item of sortedScheduleItems) {
      const key = (item.date || '').trim();
      const list = byDate.get(key) || [];
      list.push(item);
      byDate.set(key, list);
    }

    const sections = Array.from(byDate.entries()).map(([dateKey, items]) => ({
      dateKey,
      label: dateKey ? formatScheduleDayLabel(dateKey) : 'Date à préciser',
      items,
    }));

    return { grouped: true, sections };
  }, [sortedScheduleItems, event.startDateTime, event.endDateTime]);

  const eventPhotos = useMemo(
    () => (Array.isArray(galleryItems) ? galleryItems : []).filter((g) => g && g.eventId === event.id),
    [galleryItems, event.id]
  );

  const countdown = formatEventCountdown(event.startDateTime, event.endDateTime, event);
  const formattedDate = formatEventCardDate(event.startDateTime, event.endDateTime, event);
  const mapsHref = event.gpsUrl || (event.location?.trim() ? `https://maps.google.com/?q=${encodeURIComponent(event.location.trim())}` : '');

  // Checklist « Complète les informations » (affiche faits et à faire, disparaît automatiquement une fois complété)
  const checklistItems = useMemo(() => {
    const hasLocation = Boolean(event.location && event.location.trim());
    const hasDescription = Boolean(event.description && event.description.trim());
    const hasParticipants = respondedCount >= 2;

    return [
      {
        id: 'location',
        label: 'Choisis le lieu',
        doneLabel: 'Lieu renseigné',
        done: hasLocation,
        icon: <MapPin className="w-3.5 h-3.5" />,
        onAction: () => onEditEvent && onEditEvent(event),
      },
      {
        id: 'description',
        label: 'Ajoute une description',
        doneLabel: 'Description ajoutée',
        done: hasDescription,
        icon: <FileText className="w-3.5 h-3.5" />,
        onAction: () => onEditEvent && onEditEvent(event),
      },
      {
        id: 'participants',
        label: 'Invite des participants',
        doneLabel: 'Participants invités',
        done: hasParticipants,
        icon: <Users className="w-3.5 h-3.5" />,
        onAction: () => {
          setActiveModule('participants');
          setForceOpenGuestBox(true);
          setTimeout(() => moduleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' }), 80);
        },
      },
    ];
  }, [event, respondedCount, onEditEvent]);

  const completedChecklistCount = checklistItems.filter((item) => item.done).length;
  const isChecklistIncomplete = completedChecklistCount < checklistItems.length;

  const selectModule = (mod: DashboardModule) => {
    setActiveModule((prev) => (prev === mod ? null : mod));
    setTimeout(() => {
      moduleSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
    }, 60);
  };

  const handleAddCarpoolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddCarpool || carSubmitting) return;
    setCarSubmitting(true);
    setCarError(null);
    try {
      await onAddCarpool(event.id, {
        carLabel: carLabel.trim(),
        departureLocation: departureLocation.trim(),
        seatsTotal,
        notes: carNotes.trim(),
      });
      setCarLabel('');
      setDepartureLocation('');
      setSeatsTotal(3);
      setCarNotes('');
      setIsAddingCar(false);
    } catch (err: any) {
      setCarError(err?.message || "Impossible d'ajouter votre voiture.");
    } finally {
      setCarSubmitting(false);
    }
  };

  const handleToggleSeatClick = async (
    carpoolId: string,
    targetUser?: { userId: string; userName: string; userAvatar?: string }
  ) => {
    if (!onToggleCarpoolSeat || togglingCarId) return;
    setTogglingCarId(carpoolId);
    setCarError(null);
    try {
      await onToggleCarpoolSeat(event.id, carpoolId, targetUser);
    } catch (err: any) {
      setCarError(err?.message || 'Impossible de modifier la réservation.');
    } finally {
      setTogglingCarId(null);
    }
  };

  const handleAddPlaylistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onAddPlaylist || !playlistTitle.trim() || !playlistUrl.trim() || playlistSubmitting) return;
    setPlaylistSubmitting(true);
    setPlaylistError(null);
    try {
      await onAddPlaylist(event.id, {
        title: playlistTitle.trim(),
        url: playlistUrl.trim(),
      });
      setPlaylistTitle('');
      setPlaylistUrl('');
      setIsAddingPlaylist(false);
    } catch (err: any) {
      setPlaylistError(err?.message || "Impossible d'ajouter la playlist.");
    } finally {
      setPlaylistSubmitting(false);
    }
  };

  const openNewScheduleForm = () => {
    setEditingScheduleId(null);
    setScheduleTitle('');
    setScheduleDate(extractLocalYmd(event.startDateTime));
    setScheduleTime('');
    setScheduleLocation('');
    setScheduleNote('');
    setScheduleError(null);
    setIsScheduleFormOpen(true);
  };

  const openEditScheduleForm = (item: EventScheduleItem) => {
    setEditingScheduleId(item.id);
    setScheduleTitle(item.title || '');
    setScheduleDate(item.date || extractLocalYmd(event.startDateTime));
    setScheduleTime(item.time || '');
    setScheduleLocation(item.location || '');
    setScheduleNote(item.note || '');
    setScheduleError(null);
    setIsScheduleFormOpen(true);
  };

  const closeScheduleForm = () => {
    setIsScheduleFormOpen(false);
    setEditingScheduleId(null);
    setScheduleError(null);
  };

  const handleSaveScheduleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!scheduleTitle.trim() || scheduleSubmitting) return;
    setScheduleSubmitting(true);
    setScheduleError(null);
    try {
      const payload = {
        title: scheduleTitle.trim(),
        date: scheduleDate.trim(),
        time: scheduleTime.trim(),
        location: scheduleLocation.trim(),
        note: scheduleNote.trim(),
      };
      if (editingScheduleId && onUpdateScheduleItem) {
        await onUpdateScheduleItem(event.id, editingScheduleId, payload);
      } else if (onAddScheduleItem) {
        await onAddScheduleItem(event.id, payload);
      }
      setScheduleTitle('');
      setScheduleDate(extractLocalYmd(event.startDateTime));
      setScheduleTime('');
      setScheduleLocation('');
      setScheduleNote('');
      setEditingScheduleId(null);
      setIsScheduleFormOpen(false);
    } catch (err: any) {
      setScheduleError(err?.message || "Impossible d'enregistrer cette étape.");
    } finally {
      setScheduleSubmitting(false);
    }
  };

  const handleEventPhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !onUploadEventPhoto) return;
    setIsUploadingPhoto(true);
    try {
      for (let i = 0; i < files.length; i++) {
        const compressed = await compressImage(files[i], 1280, 1280, 0.82);
        await onUploadEventPhoto(compressed, event.id, event.title);
      }
    } catch (err) {
      console.error('Erreur upload photo événement:', err);
    } finally {
      setIsUploadingPhoto(false);
      if (photoInputRef.current) photoInputRef.current.value = '';
    }
  };

  // Sous-titres dynamiques du mini tableau de bord
  const carpoolSubtitle =
    carpools.length === 0
      ? 'Aucune voiture'
      : `${carpools.length} voiture${carpools.length > 1 ? 's' : ''} · ${totalFreeSeats} place${totalFreeSeats > 1 ? 's' : ''}`;

  const playlistSubtitle =
    playlists.length === 0
      ? 'Aucune playlist'
      : `${playlists.length} playlist${playlists.length > 1 ? 's' : ''}`;

  const photosSubtitle =
    eventPhotos.length === 0
      ? 'Aucune photo'
      : `${eventPhotos.length} photo${eventPhotos.length > 1 ? 's' : ''}`;

  const tasksSubtitle =
    eventTasks.length === 0
      ? 'Aucun élément'
      : `${eventTasks.length} élément${eventTasks.length > 1 ? 's' : ''}`;

  const participantsSubtitle = `${goingCount} confirmé${goingCount > 1 ? 's' : ''}${maybeCount > 0 ? ` · ${maybeCount} peut-être` : ''}`;

  const scheduleSubtitle =
    sortedScheduleItems.length === 0
      ? 'À planifier'
      : `${sortedScheduleItems.length} étape${sortedScheduleItems.length > 1 ? 's' : ''}`;

  return (
    <div className="space-y-5 max-w-4xl mx-auto pb-20 px-4 sm:px-6 pt-3 animate-fade-in">
      {/* Top Bar: Back + Quick Actions */}
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <button
          type="button"
          onClick={onBack}
          className="px-3.5 py-2 rounded-full bg-[#E8D8C4]/80 dark:bg-zinc-800 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs font-bold text-[#6D2932] dark:text-[#FFF9EB] hover:bg-[#E8D8C4] dark:hover:bg-zinc-700 transition-all cursor-pointer flex items-center gap-1.5"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour</span>
        </button>

        <div className="flex items-center gap-1.5 flex-wrap">
          {onDuplicateEvent && (
            <button
              type="button"
              id="event-detail-duplicate-btn"
              onClick={() => onDuplicateEvent(event)}
              className="px-3 py-2 rounded-full bg-[#FFF9EB] dark:bg-zinc-800 border border-[#C7B7A3] dark:border-zinc-700 text-xs font-bold text-[#6D2932] dark:text-amber-200 hover:bg-[#E8D8C4]/80 dark:hover:bg-zinc-700 transition-all cursor-pointer flex items-center gap-1.5 shadow-2xs"
              title="Recréer cet événement sur une nouvelle date"
            >
              <Copy className="w-3.5 h-3.5" />
              <span>Dupliquer cet événement</span>
            </button>
          )}

          {onEditEvent && (
            <button
              type="button"
              onClick={() => onEditEvent(event)}
              className="px-3 py-2 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer flex items-center gap-1.5 shadow-xs"
            >
              <Edit className="w-3.5 h-3.5" />
              <span>Modifier</span>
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
              className="p-2 rounded-full bg-[#FFF9EB] dark:bg-zinc-800 border border-[#C7B7A3] dark:border-zinc-700 text-[#6D2932] dark:text-amber-200 hover:bg-[#E8D8C4] dark:hover:bg-zinc-700 transition-colors cursor-pointer"
            >
              <Flag className="w-4 h-4" />
            </button>
          )}

          {onDeleteEvent && (
            <button
              type="button"
              onClick={() => {
                if (window.confirm(`Voulez-vous supprimer l'événement "${event.title}" ?`)) {
                  onDeleteEvent(event.id);
                  onBack();
                }
              }}
              title="Supprimer l'événement"
              className="p-2 rounded-full bg-[#FFF9EB] dark:bg-zinc-800 border border-red-200 dark:border-red-900/50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* 1. EN-TÊTE RÉSUMÉ */}
      <div className="rounded-3xl overflow-hidden bg-[#E8D8C4] dark:bg-[#27272A] border border-[#C7B7A3] dark:border-zinc-700 shadow-md">
        {/* Photo de couverture */}
        <div className="relative h-44 sm:h-56 w-full bg-[#6D2932] overflow-hidden">
          {event.bannerImage ? (
            <img
              src={event.bannerImage}
              alt={event.title}
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-[#6D2932] via-[#541C24] to-[#3B1218]" />
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/30 to-black/15" />

          {/* Badges en haut de couverture */}
          <div className="absolute top-3.5 left-4 right-4 flex items-center justify-between gap-2">
            {countdown.label ? (
              <span
                className={`px-3 py-1 rounded-full text-xs font-bold shadow-md backdrop-blur-xs border ${
                  countdown.isLive
                    ? 'bg-emerald-600/95 text-white border-emerald-400/50'
                    : countdown.isToday
                    ? 'bg-[#6D2932]/95 text-[#FFF9EB] border-[#FFF9EB]/30'
                    : countdown.isPast
                    ? 'bg-zinc-900/75 text-zinc-200 border-white/20'
                    : 'bg-[#FFF9EB]/95 text-[#6D2932] border-[#C7B7A3]'
                }`}
              >
                {countdown.label}
              </span>
            ) : (
              <span />
            )}

            <button
              type="button"
              onClick={() => selectModule('participants')}
              className="px-3 py-1 rounded-full text-xs font-bold bg-black/55 hover:bg-black/70 text-[#FFF9EB] backdrop-blur-xs border border-white/20 flex items-center gap-1.5 cursor-pointer transition-colors"
            >
              <Users className="w-3.5 h-3.5 text-[#E8D8C4]" />
              <span>{`${goingCount} confirmé${goingCount > 1 ? 's' : ''}`}</span>
            </button>
          </div>

          {/* Titre & organisateur sur le bas de couverture */}
          <div className="absolute bottom-3.5 left-4 right-4 text-white">
            <h2 className="text-xl sm:text-2xl font-serif font-bold text-[#FFF9EB] leading-tight drop-shadow-sm">
              {event.title}
            </h2>
            <p className="text-xs text-[#E8D8C4] mt-0.5">
              Organisé par {event.organizerName || 'Organisateur'}
            </p>
          </div>
        </div>

        {/* Infos clés + RSVP rapide */}
        <div className="p-4 sm:p-5 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {/* Date et heure */}
            <div className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#FFF9EB]/85 dark:bg-zinc-900/75 border border-[#C7B7A3]/60 dark:border-zinc-700">
              <div className="w-8 h-8 rounded-xl bg-[#6D2932]/10 dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6D2932]/70 dark:text-zinc-400">
                  Date & horaires
                </span>
                <span className="text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] block leading-snug">
                  {formattedDate}
                </span>
              </div>
            </div>

            {/* Lieu cliquable */}
            {event.location && event.location.trim() ? (
              <a
                href={mapsHref}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#FFF9EB]/85 dark:bg-zinc-900/75 border border-[#C7B7A3]/60 dark:border-zinc-700 hover:border-[#6D2932] transition-colors group"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#6D2932]/10 dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6D2932]/70 dark:text-zinc-400">
                      Lieu
                    </span>
                    <span className="text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] block truncate group-hover:text-[#6D2932] dark:group-hover:text-amber-200">
                      {event.location}
                    </span>
                  </div>
                </div>
                <ExternalLink className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300 shrink-0" />
              </a>
            ) : (
              <button
                type="button"
                onClick={() => onEditEvent && onEditEvent(event)}
                className="flex items-center justify-between gap-2.5 p-3 rounded-2xl bg-[#FFF9EB]/60 dark:bg-zinc-900/50 border border-dashed border-[#C7B7A3] dark:border-zinc-700 hover:border-[#6D2932] transition-colors text-left cursor-pointer"
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-[#6D2932]/10 dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300 flex items-center justify-center shrink-0">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <div className="min-w-0">
                    <span className="block text-[10px] font-bold uppercase tracking-wider text-[#6D2932]/70 dark:text-zinc-400">
                      Lieu
                    </span>
                    <span className="text-xs font-semibold italic text-[#6D2932]/80 dark:text-zinc-400 block">
                      Ajouter un lieu...
                    </span>
                  </div>
                </div>
                <Plus className="w-4 h-4 text-[#6D2932] dark:text-amber-300 shrink-0" />
              </button>
            )}
          </div>

          {/* Description si renseignée */}
          {event.description && event.description.trim() && (
            <p className="text-xs sm:text-sm text-[#27272A]/85 dark:text-zinc-300 leading-relaxed bg-[#FFF9EB]/55 dark:bg-zinc-900/40 p-3 rounded-2xl border border-[#C7B7A3]/40 dark:border-zinc-800 whitespace-pre-line">
              {event.description}
            </p>
          )}

          {/* Barre RSVP rapide */}
          <div className="pt-1 border-t border-[#C7B7A3]/50 dark:border-zinc-700">
            <div className="grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => onRsvp(event.id, 'going')}
                className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  userRsvp === 'going'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A] dark:text-zinc-300 hover:bg-emerald-50 dark:hover:bg-zinc-700'
                }`}
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>J'y vais</span>
              </button>
              <button
                type="button"
                onClick={() => onRsvp(event.id, 'maybe')}
                className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  userRsvp === 'maybe'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A] dark:text-zinc-300 hover:bg-amber-50 dark:hover:bg-zinc-700'
                }`}
              >
                <HelpCircle className="w-3.5 h-3.5" />
                <span>Peut-être</span>
              </button>
              <button
                type="button"
                onClick={() => onRsvp(event.id, 'declined')}
                className={`py-2 px-2.5 rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-all cursor-pointer ${
                  userRsvp === 'declined'
                    ? 'bg-zinc-600 text-white shadow-xs'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A] dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-700'
                }`}
              >
                <XCircle className="w-3.5 h-3.5" />
                <span>Non</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* 2. CHECKLIST « COMPLÈTE LES INFORMATIONS » */}
      {isChecklistIncomplete && (
        <div className="p-4 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-900/80 border border-[#C7B7A3]/80 dark:border-zinc-800 shadow-2xs space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
              Complète les informations
            </h3>
            <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#E8D8C4] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-200">
              {completedChecklistCount}/{checklistItems.length}
            </span>
          </div>

          <div className="space-y-1.5">
            {checklistItems.map((item) =>
              item.done ? (
                <div
                  key={item.id}
                  className="px-3 py-2 rounded-xl bg-emerald-50/80 dark:bg-emerald-950/25 border border-emerald-200/80 dark:border-emerald-900/50 text-xs flex items-center justify-between gap-2"
                >
                  <div className="flex items-center gap-2 text-emerald-800 dark:text-emerald-300 font-semibold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                    <span className="line-through opacity-85">{item.doneLabel}</span>
                  </div>
                  <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                    Fait
                  </span>
                </div>
              ) : (
                <button
                  key={item.id}
                  type="button"
                  onClick={item.onAction}
                  className="w-full px-3 py-2 rounded-xl bg-[#E8D8C4]/65 dark:bg-zinc-800 hover:bg-[#6D2932] hover:text-[#FFF9EB] text-[#6D2932] dark:text-[#FFF9EB] border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs font-bold flex items-center justify-between gap-2 transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-2">
                    <Circle className="w-4 h-4 opacity-70 shrink-0" />
                    <span>{item.label}</span>
                  </div>
                  <span className="text-[11px] font-bold flex items-center gap-0.5 opacity-85 group-hover:opacity-100">
                    <span>Compléter</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </span>
                </button>
              )
            )}
          </div>
        </div>
      )}

      {/* 3. MINI TABLEAU DE BORD EN GRILLE (6 cartes compactes) */}
      <div className="space-y-2.5">
        <h3 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB] px-1">
          Tableau de bord de la sortie
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          {/* Card 1: Participants & Invités */}
          <button
            type="button"
            onClick={() => selectModule('participants')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 shadow-2xs ${
              activeModule === 'participants'
                ? 'bg-[#6D2932] text-[#FFF9EB] border-[#6D2932] shadow-md'
                : 'bg-[#E8D8C4]/85 dark:bg-[#27272A] border-[#C7B7A3] dark:border-zinc-700 hover:border-[#6D2932]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  activeModule === 'participants'
                    ? 'bg-white/15 text-[#FFF9EB]'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300'
                }`}
              >
                <Users className="w-4 h-4" />
              </div>
              <ChevronRight
                className={`w-4 h-4 transition-transform ${
                  activeModule === 'participants' ? 'rotate-90 text-[#FFF9EB]' : 'text-[#6D2932]/60 dark:text-zinc-400'
                }`}
              />
            </div>
            <div>
              <p
                className={`text-sm font-bold font-serif leading-snug ${
                  activeModule === 'participants' ? 'text-[#FFF9EB]' : 'text-[#6D2932] dark:text-[#FFF9EB]'
                }`}
              >
                Participants
              </p>
              <p
                className={`text-[11px] font-medium mt-0.5 truncate ${
                  activeModule === 'participants' ? 'text-[#E8D8C4]' : 'text-[#27272A]/75 dark:text-zinc-400'
                }`}
              >
                {participantsSubtitle}
              </p>
            </div>
          </button>

          {/* Card 2: Organisation & matériel */}
          <button
            type="button"
            onClick={() => selectModule('organisation')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 shadow-2xs ${
              activeModule === 'organisation'
                ? 'bg-[#6D2932] text-[#FFF9EB] border-[#6D2932] shadow-md'
                : 'bg-[#E8D8C4]/85 dark:bg-[#27272A] border-[#C7B7A3] dark:border-zinc-700 hover:border-[#6D2932]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  activeModule === 'organisation'
                    ? 'bg-white/15 text-[#FFF9EB]'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300'
                }`}
              >
                <Package className="w-4 h-4" />
              </div>
              <ChevronRight
                className={`w-4 h-4 transition-transform ${
                  activeModule === 'organisation' ? 'rotate-90 text-[#FFF9EB]' : 'text-[#6D2932]/60 dark:text-zinc-400'
                }`}
              />
            </div>
            <div>
              <p
                className={`text-sm font-bold font-serif leading-snug ${
                  activeModule === 'organisation' ? 'text-[#FFF9EB]' : 'text-[#6D2932] dark:text-[#FFF9EB]'
                }`}
              >
                Organisation & matériel
              </p>
              <p
                className={`text-[11px] font-medium mt-0.5 truncate ${
                  activeModule === 'organisation' ? 'text-[#E8D8C4]' : 'text-[#27272A]/75 dark:text-zinc-400'
                }`}
              >
                {tasksSubtitle}
              </p>
            </div>
          </button>

          {/* Card 3: Covoiturage / Transport */}
          <button
            type="button"
            onClick={() => selectModule('covoiturage')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 shadow-2xs ${
              activeModule === 'covoiturage'
                ? 'bg-[#6D2932] text-[#FFF9EB] border-[#6D2932] shadow-md'
                : 'bg-[#E8D8C4]/85 dark:bg-[#27272A] border-[#C7B7A3] dark:border-zinc-700 hover:border-[#6D2932]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  activeModule === 'covoiturage'
                    ? 'bg-white/15 text-[#FFF9EB]'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300'
                }`}
              >
                <Car className="w-4 h-4" />
              </div>
              <ChevronRight
                className={`w-4 h-4 transition-transform ${
                  activeModule === 'covoiturage' ? 'rotate-90 text-[#FFF9EB]' : 'text-[#6D2932]/60 dark:text-zinc-400'
                }`}
              />
            </div>
            <div>
              <p
                className={`text-sm font-bold font-serif leading-snug ${
                  activeModule === 'covoiturage' ? 'text-[#FFF9EB]' : 'text-[#6D2932] dark:text-[#FFF9EB]'
                }`}
              >
                Covoiturage & transport
              </p>
              <p
                className={`text-[11px] font-medium mt-0.5 truncate ${
                  activeModule === 'covoiturage' ? 'text-[#E8D8C4]' : 'text-[#27272A]/75 dark:text-zinc-400'
                }`}
              >
                {carpoolSubtitle}
              </p>
            </div>
          </button>

          {/* Card 4: Playlist */}
          <button
            type="button"
            onClick={() => selectModule('playlist')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 shadow-2xs ${
              activeModule === 'playlist'
                ? 'bg-[#6D2932] text-[#FFF9EB] border-[#6D2932] shadow-md'
                : 'bg-[#E8D8C4]/85 dark:bg-[#27272A] border-[#C7B7A3] dark:border-zinc-700 hover:border-[#6D2932]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  activeModule === 'playlist'
                    ? 'bg-white/15 text-[#FFF9EB]'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300'
                }`}
              >
                <Music className="w-4 h-4" />
              </div>
              <ChevronRight
                className={`w-4 h-4 transition-transform ${
                  activeModule === 'playlist' ? 'rotate-90 text-[#FFF9EB]' : 'text-[#6D2932]/60 dark:text-zinc-400'
                }`}
              />
            </div>
            <div>
              <p
                className={`text-sm font-bold font-serif leading-snug ${
                  activeModule === 'playlist' ? 'text-[#FFF9EB]' : 'text-[#6D2932] dark:text-[#FFF9EB]'
                }`}
              >
                Playlist
              </p>
              <p
                className={`text-[11px] font-medium mt-0.5 truncate ${
                  activeModule === 'playlist' ? 'text-[#E8D8C4]' : 'text-[#27272A]/75 dark:text-zinc-400'
                }`}
              >
                {playlistSubtitle}
              </p>
            </div>
          </button>

          {/* Card 5: Photos de la sortie */}
          <button
            type="button"
            onClick={() => selectModule('photos')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 shadow-2xs ${
              activeModule === 'photos'
                ? 'bg-[#6D2932] text-[#FFF9EB] border-[#6D2932] shadow-md'
                : 'bg-[#E8D8C4]/85 dark:bg-[#27272A] border-[#C7B7A3] dark:border-zinc-700 hover:border-[#6D2932]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  activeModule === 'photos'
                    ? 'bg-white/15 text-[#FFF9EB]'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300'
                }`}
              >
                <ImageIcon className="w-4 h-4" />
              </div>
              <ChevronRight
                className={`w-4 h-4 transition-transform ${
                  activeModule === 'photos' ? 'rotate-90 text-[#FFF9EB]' : 'text-[#6D2932]/60 dark:text-zinc-400'
                }`}
              />
            </div>
            <div>
              <p
                className={`text-sm font-bold font-serif leading-snug ${
                  activeModule === 'photos' ? 'text-[#FFF9EB]' : 'text-[#6D2932] dark:text-[#FFF9EB]'
                }`}
              >
                Photos de la sortie
              </p>
              <p
                className={`text-[11px] font-medium mt-0.5 truncate ${
                  activeModule === 'photos' ? 'text-[#E8D8C4]' : 'text-[#27272A]/75 dark:text-zinc-400'
                }`}
              >
                {photosSubtitle}
              </p>
            </div>
          </button>

          {/* Card 6: Planning & horaires */}
          <button
            type="button"
            onClick={() => selectModule('planning')}
            className={`p-3.5 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2.5 shadow-2xs ${
              activeModule === 'planning'
                ? 'bg-[#6D2932] text-[#FFF9EB] border-[#6D2932] shadow-md'
                : 'bg-[#E8D8C4]/85 dark:bg-[#27272A] border-[#C7B7A3] dark:border-zinc-700 hover:border-[#6D2932]'
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div
                className={`w-9 h-9 rounded-xl flex items-center justify-center ${
                  activeModule === 'planning'
                    ? 'bg-white/15 text-[#FFF9EB]'
                    : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-300'
                }`}
              >
                <Clock className="w-4 h-4" />
              </div>
              <ChevronRight
                className={`w-4 h-4 transition-transform ${
                  activeModule === 'planning' ? 'rotate-90 text-[#FFF9EB]' : 'text-[#6D2932]/60 dark:text-zinc-400'
                }`}
              />
            </div>
            <div>
              <p
                className={`text-sm font-bold font-serif leading-snug ${
                  activeModule === 'planning' ? 'text-[#FFF9EB]' : 'text-[#6D2932] dark:text-[#FFF9EB]'
                }`}
              >
                Planning & horaires
              </p>
              <p
                className={`text-[11px] font-medium mt-0.5 truncate ${
                  activeModule === 'planning' ? 'text-[#E8D8C4]' : 'text-[#27272A]/75 dark:text-zinc-400'
                }`}
              >
                {scheduleSubtitle}
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* 4. PANNEAU INTERACTIF DU MODULE SÉLECTIONNÉ */}
      <div ref={moduleSectionRef}>
        {/* MODULE: PARTICIPANTS & INVITÉS */}
        {activeModule === 'participants' && (
          <div className="p-4 sm:p-5 rounded-3xl bg-[#FFF9EB] dark:bg-[#18181B] border border-[#C7B7A3] dark:border-zinc-800 shadow-sm space-y-4 animate-fade-in">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Users className="w-4 h-4 text-[#6D2932] dark:text-amber-300" />
                <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                  Participants
                </h4>
              </div>
              <span className="text-xs font-bold text-[#6D2932] dark:text-amber-200">
                {participantsSubtitle}
              </span>
            </div>

            {/* Option Ajouter un invité sans compte (manuel + lien RSVP public) */}
            {onAddEventGuest && (
              <EventGuestInviteBox
                eventId={event.id}
                eventTitle={event.title}
                initialToken={event.publicRsvpToken}
                defaultOpen={forceOpenGuestBox}
                onAddManualGuest={(name, status) => onAddEventGuest(event.id, name, status)}
                onTokenGenerated={(token) => onEventTokenGenerated && onEventTokenGenerated(event.id, token)}
              />
            )}

            {/* Liste des participants */}
            <div className="space-y-2">
              {safeMembers.length === 0 ? (
                <p className="text-xs text-center text-[#27272A]/70 dark:text-zinc-400 py-4 italic">
                  Aucun membre dans le groupe.
                </p>
              ) : (
                safeMembers.map((m) => {
                  const uid = m.userId || m.id;
                  const status = rsvps[uid];
                  const memberName = m.name || m.firstName || 'Membre';
                  const isVirt = Boolean(m.isVirtual || uid.startsWith('user-virt-'));

                  return (
                    <div
                      key={uid}
                      className="p-2.5 rounded-2xl bg-[#E8D8C4]/45 dark:bg-zinc-900 border border-[#C7B7A3]/60 dark:border-zinc-800 flex items-center justify-between gap-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <img
                          src={m.avatar || '/Avatar_Herisson.jpg'}
                          alt={memberName}
                          onClick={() => onViewAvatar && m.avatar && onViewAvatar(m.avatar, memberName)}
                          className="w-8 h-8 rounded-full object-cover ring-1 ring-[#C7B7A3] cursor-pointer shrink-0"
                          referrerPolicy="no-referrer"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] truncate">
                              {memberName}
                            </span>
                            {isVirt && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-bold bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-200 border border-[#C7B7A3]/70 dark:border-zinc-700">
                                Invité sans compte
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isVirt && onUpdateMemberRsvp ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => onUpdateMemberRsvp(event.id, uid, 'going')}
                              title="Confirmé"
                              className={`px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all ${
                                status === 'going'
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A]/70 dark:text-zinc-400 hover:bg-emerald-50'
                              }`}
                            >
                              Oui
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateMemberRsvp(event.id, uid, 'maybe')}
                              title="Peut-être"
                              className={`px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all ${
                                status === 'maybe'
                                  ? 'bg-amber-600 text-white'
                                  : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A]/70 dark:text-zinc-400 hover:bg-amber-50'
                              }`}
                            >
                              ?
                            </button>
                            <button
                              type="button"
                              onClick={() => onUpdateMemberRsvp(event.id, uid, 'declined')}
                              title="Non"
                              className={`px-2 py-1 rounded-full text-[10px] font-bold cursor-pointer transition-all ${
                                status === 'declined'
                                  ? 'bg-zinc-600 text-white'
                                  : 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#27272A]/70 dark:text-zinc-400 hover:bg-zinc-200'
                              }`}
                            >
                              Non
                            </button>
                          </div>
                        ) : status === 'going' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 flex items-center gap-1">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Confirmé</span>
                          </span>
                        ) : status === 'maybe' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800 flex items-center gap-1">
                            <HelpCircle className="w-3 h-3" />
                            <span>Peut-être</span>
                          </span>
                        ) : status === 'declined' ? (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 border border-zinc-300/60 dark:border-zinc-700 flex items-center gap-1">
                            <XCircle className="w-3 h-3" />
                            <span>Décliné</span>
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full text-[10px] font-bold bg-[#FFF9EB] text-[#6D2932] dark:bg-zinc-800 dark:text-amber-200 border border-[#C7B7A3]/60 dark:border-zinc-700 flex items-center gap-1">
                            <HelpCircle className="w-3 h-3" />
                            <span>Sans réponse</span>
                          </span>
                        )}

                        {!isVirt && uid !== currentUser.id && onReport && (
                          <button
                            type="button"
                            onClick={() =>
                              onReport({
                                targetType: 'user',
                                targetId: uid,
                                targetUserId: uid,
                                targetUserName: memberName,
                                targetLabel: memberName,
                                groupId: event.groupId,
                              })
                            }
                            title={`Signaler ${memberName}`}
                            className="p-1 rounded-lg text-[#6D2932]/75 dark:text-amber-200 hover:bg-[#FFF9EB] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
                          >
                            <Flag className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {/* MODULE: ORGANISATION & MATÉRIEL */}
        {activeModule === 'organisation' && (
          <div className="p-4 sm:p-5 rounded-3xl bg-[#FFF9EB] dark:bg-[#18181B] border border-[#C7B7A3] dark:border-zinc-800 shadow-sm space-y-3.5 animate-fade-in">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Package className="w-4 h-4 text-[#6D2932] dark:text-amber-300" />
                <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                  Organisation & matériel
                </h4>
              </div>
              {onOpenAddTask && (
                <button
                  type="button"
                  onClick={() => onOpenAddTask(event.id)}
                  className="px-3 py-1.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] flex items-center gap-1 cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Ajouter un élément</span>
                </button>
              )}
            </div>

            {eventTasks.length === 0 ? (
              <p className="text-xs text-center text-[#27272A]/70 dark:text-zinc-400 py-6 italic">
                Aucun matériel ou tâche ajouté pour cette sortie.
              </p>
            ) : (
              <div className="space-y-2">
                {eventTasks.map((t) => {
                  return (
                    <div
                      key={t.id}
                      className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2 flex-nowrap text-xs transition-all ${
                        t.completed
                          ? 'bg-[#E8D8C4]/40 dark:bg-zinc-800/40 border-[#C7B7A3]/40 opacity-80'
                          : 'bg-[#E8D8C4]/35 dark:bg-zinc-900 border-[#C7B7A3]/60 dark:border-zinc-700'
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
                                : 'border border-[#C7B7A3] bg-[#FFF9EB] dark:bg-zinc-800'
                            }`}
                          >
                            {t.completed && <Check className="w-3 h-3 stroke-[3]" />}
                          </button>
                        )}
                        <span
                          className={`truncate font-semibold text-[#27272A] dark:text-[#FFF9EB] ${
                            t.completed ? 'line-through' : ''
                          }`}
                        >
                          {t.title}{' '}
                          {t.quantity != null && String(t.quantity).trim() && String(t.quantity).trim() !== '1'
                            ? `×${String(t.quantity).replace(/^[×xX\s]+/, '')}`
                            : ''}
                        </span>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <select
                          aria-label={`Attribuer ${t.title}`}
                          value={t.assignedToId || ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (onAssignTask) {
                              onAssignTask(t.id, val || null);
                            } else if (!val && onUnclaimTask) {
                              onUnclaimTask(t.id);
                            } else if (val === currentUser.id && onClaimTask) {
                              onClaimTask(t.id);
                            }
                          }}
                          className="w-[132px] sm:w-[175px] truncate px-2 py-1 rounded-xl bg-[#FFF9EB] dark:bg-zinc-800 border border-[#C7B7A3]/80 dark:border-zinc-700 text-[11px] font-bold text-[#6D2932] dark:text-amber-200 focus:outline-none focus:ring-2 focus:ring-[#6D2932] cursor-pointer"
                        >
                          <option value="">Personne / À attribuer</option>
                          {safeMembers.map((m) => {
                            const uid = m.userId || m.id;
                            const mName = m.name || m.firstName || 'Membre';
                            const label = uid === currentUser.id ? `${mName} (Moi)` : mName;
                            return (
                              <option key={uid} value={uid}>
                                {label}
                              </option>
                            );
                          })}
                        </select>

                        {onDeleteTask && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Supprimer "${t.title}" ?`)) {
                                onDeleteTask(t.id);
                              }
                            }}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

        {/* MODULE: COVOITURAGE / TRANSPORT */}
        {activeModule === 'covoiturage' && (
          <div className="p-4 sm:p-5 rounded-3xl bg-[#FFF9EB] dark:bg-[#18181B] border border-[#C7B7A3] dark:border-zinc-800 shadow-sm space-y-4 animate-fade-in">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Car className="w-4 h-4 text-[#6D2932] dark:text-amber-300" />
                <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                  Covoiturage & transport
                </h4>
              </div>

              {onAddCarpool && (
                <button
                  type="button"
                  onClick={() => setIsAddingCar((prev) => !prev)}
                  className="px-3 py-1.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] flex items-center gap-1 cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAddingCar ? 'Annuler' : 'Ajouter ma voiture'}</span>
                </button>
              )}
            </div>

            {isAddingCar && (
              <form
                onSubmit={handleAddCarpoolSubmit}
                className="p-3.5 rounded-2xl bg-[#E8D8C4]/55 dark:bg-zinc-800/70 border border-[#C7B7A3] dark:border-zinc-700 space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                      Véhicule
                    </label>
                    <input
                      type="text"
                      value={carLabel}
                      onChange={(e) => setCarLabel(e.target.value)}
                      placeholder="Ex: Clio grise, Van..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                      Places passagers disponibles *
                    </label>
                    <select
                      value={seatsTotal}
                      onChange={(e) => setSeatsTotal(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs font-bold text-[#27272A] dark:text-[#FFF9EB]"
                    >
                      {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
                        <option key={n} value={n}>
                          {n} place{n > 1 ? 's' : ''} libre{n > 1 ? 's' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                    Point de départ / heure
                  </label>
                  <input
                    type="text"
                    value={departureLocation}
                    onChange={(e) => setDepartureLocation(e.target.value)}
                    placeholder="Ex: Départ 8h30 depuis Lyon Part-Dieu"
                    className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={carSubmitting}
                    className="px-4 py-2 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {carSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Proposer cette voiture</span>
                  </button>
                </div>
              </form>
            )}

            {carError && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{carError}</p>
            )}

            {carpools.length === 0 ? (
              <p className="text-xs text-center text-[#27272A]/70 dark:text-zinc-400 py-5 italic">
                Aucune voiture proposée pour l'instant. Ajoutez la vôtre pour organiser le trajet !
              </p>
            ) : (
              <div className="space-y-2.5">
                {carpools.map((car) => {
                  const passengers = Array.isArray(car.passengers) ? car.passengers : [];
                  const seatsLeft = Math.max(0, (Number(car.seatsTotal) || 1) - passengers.length);
                  const isDriver = car.driverId === currentUser.id;
                  const isBookedByMe = passengers.some((p) => p.userId === currentUser.id);
                  const canDelete = isDriver || event.organizerId === currentUser.id;

                  return (
                    <div
                      key={car.id}
                      className="p-3.5 rounded-2xl bg-[#E8D8C4]/45 dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-800 space-y-2.5"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <img
                            src={car.driverAvatar || '/Avatar_Herisson.jpg'}
                            alt={car.driverName}
                            className="w-9 h-9 rounded-full object-cover ring-1 ring-[#C7B7A3] shrink-0"
                            referrerPolicy="no-referrer"
                          />
                          <div className="min-w-0">
                            <p className="text-xs sm:text-sm font-bold text-[#6D2932] dark:text-[#FFF9EB] truncate">
                              Voiture de {car.driverName}
                              {car.carLabel ? ` · ${car.carLabel}` : ''}
                            </p>
                            {car.departureLocation && (
                              <p className="text-[11px] text-[#27272A]/75 dark:text-zinc-400 flex items-center gap-1 mt-0.5">
                                <MapPin className="w-3 h-3 shrink-0 text-[#6D2932] dark:text-amber-300" />
                                <span className="truncate">{car.departureLocation}</span>
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <span
                            className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${
                              seatsLeft > 0
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                                : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 border-zinc-300 dark:border-zinc-700'
                            }`}
                          >
                            {seatsLeft > 0
                              ? `${seatsLeft} place${seatsLeft > 1 ? 's' : ''} libre${seatsLeft > 1 ? 's' : ''}`
                              : 'Complet'}
                          </span>
                          {canDelete && onDeleteCarpool && (
                            <button
                              type="button"
                              onClick={() => {
                                if (window.confirm('Supprimer cette voiture du covoiturage ?')) {
                                  onDeleteCarpool(event.id, car.id);
                                }
                              }}
                              className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                              title="Supprimer la voiture"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {/* Passagers inscrits + Assignation de participants + Bouton réserver */}
                      <div className="space-y-2.5 pt-2 border-t border-[#C7B7A3]/40 dark:border-zinc-800">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {passengers.length === 0 ? (
                            <span className="text-[11px] italic text-[#27272A]/60 dark:text-zinc-400">
                              Aucun passager assigné pour l’instant
                            </span>
                          ) : (
                            passengers.map((p) => (
                              <span
                                key={p.userId}
                                className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-0.5 rounded-full bg-[#FFF9EB] dark:bg-zinc-800 border border-[#C7B7A3]/70 dark:border-zinc-700 text-[11px] font-semibold text-[#27272A] dark:text-zinc-200"
                              >
                                <img
                                  src={p.userAvatar || '/Avatar_Herisson.jpg'}
                                  alt={p.userName}
                                  className="w-4 h-4 rounded-full object-cover"
                                />
                                <span>{p.userId === currentUser.id ? 'Moi' : p.userName}</span>
                                {onToggleCarpoolSeat && (
                                  <button
                                    type="button"
                                    disabled={togglingCarId === car.id}
                                    onClick={() =>
                                      handleToggleSeatClick(car.id, {
                                        userId: p.userId,
                                        userName: p.userName,
                                        userAvatar: p.userAvatar,
                                      })
                                    }
                                    title={`Retirer ${p.userName} de cette voiture`}
                                    className="p-0.5 rounded-full text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-950/50 transition-colors cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                )}
                              </span>
                            ))
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          {/* Sélecteur de passagers parmi tous les participants (membres + invités sans compte) */}
                          {onToggleCarpoolSeat && seatsLeft > 0 && (() => {
                            const bookedIds = new Set(passengers.map((p) => p.userId));
                            const availableParticipants = safeMembers.filter((m) => {
                              const uid = m.userId || m.id;
                              return uid && uid !== car.driverId && !bookedIds.has(uid);
                            });

                            if (availableParticipants.length === 0) return null;

                            return (
                              <select
                                aria-label="Ajouter un passager dans cette voiture"
                                value=""
                                disabled={togglingCarId === car.id}
                                onChange={(e) => {
                                  const selectedUid = e.target.value;
                                  if (!selectedUid) return;
                                  const member = availableParticipants.find(
                                    (m) => (m.userId || m.id) === selectedUid
                                  );
                                  if (member) {
                                    handleToggleSeatClick(car.id, {
                                      userId: selectedUid,
                                      userName: member.name || member.firstName || 'Participant',
                                      userAvatar: member.avatar || '/Avatar_Herisson.jpg',
                                    });
                                  }
                                }}
                                className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-xl bg-[#FFF9EB] dark:bg-zinc-800 border border-[#C7B7A3]/80 dark:border-zinc-700 text-[11px] font-bold text-[#6D2932] dark:text-amber-200 focus:outline-none focus:ring-2 focus:ring-[#6D2932] cursor-pointer"
                              >
                                <option value="">+ Assigner un passager...</option>
                                {availableParticipants.map((m) => {
                                  const uid = m.userId || m.id;
                                  const mName = m.name || m.firstName || 'Participant';
                                  const suffix = uid === currentUser.id
                                    ? ' (Moi)'
                                    : m.isVirtual || uid.startsWith('user-virt-')
                                    ? ' (Invité)'
                                    : '';
                                  return (
                                    <option key={uid} value={uid}>
                                      {mName}{suffix}
                                    </option>
                                  );
                                })}
                              </select>
                            );
                          })()}

                          {!isDriver && onToggleCarpoolSeat && (
                            <button
                              type="button"
                              disabled={togglingCarId === car.id || (!isBookedByMe && seatsLeft === 0)}
                              onClick={() => handleToggleSeatClick(car.id)}
                              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer disabled:opacity-50 shrink-0 ${
                                isBookedByMe
                                  ? 'bg-[#FFF9EB] dark:bg-zinc-800 text-[#6D2932] dark:text-amber-200 border border-[#6D2932]/40 hover:bg-red-50'
                                  : 'bg-[#6D2932] text-[#FFF9EB] hover:bg-[#541C24] shadow-2xs'
                              }`}
                            >
                              {togglingCarId === car.id
                                ? '...'
                                : isBookedByMe
                                ? 'Libérer ma place'
                                : 'Réserver ma place'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* MODULE: PLAYLIST */}
        {activeModule === 'playlist' && (
          <div className="p-4 sm:p-5 rounded-3xl bg-[#FFF9EB] dark:bg-[#18181B] border border-[#C7B7A3] dark:border-zinc-800 shadow-sm space-y-4 animate-fade-in">
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <Music className="w-4 h-4 text-[#6D2932] dark:text-amber-300" />
                <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                  Playlists de la sortie
                </h4>
              </div>

              {onAddPlaylist && (
                <button
                  type="button"
                  onClick={() => setIsAddingPlaylist((prev) => !prev)}
                  className="px-3 py-1.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] flex items-center gap-1 cursor-pointer shadow-2xs"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{isAddingPlaylist ? 'Annuler' : 'Ajouter un lien'}</span>
                </button>
              )}
            </div>

            {isAddingPlaylist && (
              <form
                onSubmit={handleAddPlaylistSubmit}
                className="p-3.5 rounded-2xl bg-[#E8D8C4]/55 dark:bg-zinc-800/70 border border-[#C7B7A3] dark:border-zinc-700 space-y-2.5"
              >
                <div>
                  <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                    Titre de la playlist *
                  </label>
                  <input
                    type="text"
                    value={playlistTitle}
                    onChange={(e) => setPlaylistTitle(e.target.value)}
                    placeholder="Ex: Roadtrip été, Soirée chalet..."
                    required
                    className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                    Lien Spotify, Deezer, Apple Music ou YouTube Music *
                  </label>
                  <input
                    type="url"
                    value={playlistUrl}
                    onChange={(e) => setPlaylistUrl(e.target.value)}
                    placeholder="https://open.spotify.com/playlist/..."
                    required
                    className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={playlistSubmitting || !playlistTitle.trim() || !playlistUrl.trim()}
                    className="px-4 py-2 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {playlistSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>Enregistrer la playlist</span>
                  </button>
                </div>
              </form>
            )}

            {playlistError && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{playlistError}</p>
            )}

            {playlists.length === 0 ? (
              <p className="text-xs text-center text-[#27272A]/70 dark:text-zinc-400 py-5 italic">
                Aucune playlist associée. Ajoutez un lien Spotify, Deezer, Apple Music ou YouTube Music !
              </p>
            ) : (
              <div className="space-y-2">
                {playlists.map((pl) => {
                  const meta = PLATFORM_META[pl.platform] || PLATFORM_META.other;
                  return (
                    <div
                      key={pl.id}
                      className="p-3 rounded-2xl bg-[#E8D8C4]/45 dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-800 flex items-center justify-between gap-3"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs sm:text-sm font-bold text-[#6D2932] dark:text-[#FFF9EB] truncate">
                            {pl.title}
                          </span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${meta.badgeClass}`}>
                            {meta.label}
                          </span>
                        </div>
                        {pl.addedByName && (
                          <p className="text-[11px] text-[#27272A]/65 dark:text-zinc-400 mt-0.5">
                            Ajoutée par {pl.addedByName}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <a
                          href={pl.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all flex items-center gap-1.5 shadow-2xs"
                        >
                          <span>Ouvrir</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>

                        {onDeletePlaylist && (
                          <button
                            type="button"
                            onClick={() => {
                              if (window.confirm(`Supprimer la playlist "${pl.title}" ?`)) {
                                onDeletePlaylist(event.id, pl.id);
                              }
                            }}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer"
                            title="Supprimer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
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

        {/* MODULE: PHOTOS DE LA SORTIE */}
        {activeModule === 'photos' && (
          <div className="p-4 sm:p-5 rounded-3xl bg-[#FFF9EB] dark:bg-[#18181B] border border-[#C7B7A3] dark:border-zinc-800 shadow-sm space-y-4 animate-fade-in">
            <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
              <div className="flex items-center gap-2">
                <ImageIcon className="w-4 h-4 text-[#6D2932] dark:text-amber-300" />
                <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                  Photos de la sortie ({eventPhotos.length})
                </h4>
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="file"
                  multiple
                  accept="image/*"
                  ref={photoInputRef}
                  onChange={handleEventPhotoSelect}
                  className="hidden"
                />

                {onUploadEventPhoto && (
                  <button
                    type="button"
                    disabled={isUploadingPhoto}
                    onClick={() => photoInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] flex items-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-2xs"
                  >
                    {isUploadingPhoto ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Upload className="w-3.5 h-3.5" />
                    )}
                    <span>Ajouter des photos</span>
                  </button>
                )}

                {onOpenGalleryFiltered && (
                  <button
                    type="button"
                    onClick={() => onOpenGalleryFiltered(event.id)}
                    className="px-3 py-1.5 rounded-full bg-[#E8D8C4] dark:bg-zinc-800 text-[#6D2932] dark:text-[#FFF9EB] text-xs font-bold hover:bg-[#C7B7A3]/80 flex items-center gap-1 cursor-pointer"
                  >
                    <span>Ouvrir la galerie</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                )}
              </div>
            </div>

            {eventPhotos.length === 0 ? (
              <div className="py-6 text-center space-y-2">
                <p className="text-xs text-[#27272A]/70 dark:text-zinc-400 italic">
                  Aucune photo rattachée à cet événement pour le moment.
                </p>
                {onOpenGalleryFiltered && (
                  <button
                    type="button"
                    onClick={() => onOpenGalleryFiltered(event.id)}
                    className="text-xs font-bold text-[#6D2932] dark:text-amber-300 hover:underline cursor-pointer"
                  >
                    Voir toute la galerie du groupe →
                  </button>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
                {eventPhotos.map((photo) => (
                  <button
                    key={photo.id}
                    type="button"
                    onClick={() => onViewImage && onViewImage(photo)}
                    className="aspect-square rounded-2xl overflow-hidden border border-[#C7B7A3]/60 dark:border-zinc-700 hover:scale-[1.02] transition-transform cursor-pointer bg-black/5"
                  >
                    <img
                      src={photo.imageUrl}
                      alt={photo.caption || event.title}
                      className="w-full h-full object-cover"
                      loading="lazy"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* MODULE: PLANNING & HORAIRES */}
        {activeModule === 'planning' && (
          <div className="p-4 sm:p-5 rounded-3xl bg-[#FFF9EB] dark:bg-[#18181B] border border-[#C7B7A3] dark:border-zinc-800 shadow-sm space-y-4 animate-fade-in">
            <div className="flex items-center justify-between gap-2 flex-wrap pb-2 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
              <div className="flex items-center gap-2 min-w-0">
                <Clock className="w-4 h-4 text-[#6D2932] dark:text-amber-300 shrink-0" />
                <h4 className="text-base font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB] truncate">
                  Planning & horaires
                </h4>
              </div>

              {onAddScheduleItem && (
                <button
                  type="button"
                  onClick={() => (isScheduleFormOpen ? closeScheduleForm() : openNewScheduleForm())}
                  className="px-3 py-1.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] flex items-center gap-1 cursor-pointer shadow-2xs shrink-0"
                >
                  {isScheduleFormOpen ? <X className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
                  <span>{isScheduleFormOpen ? 'Annuler' : 'Ajouter une étape'}</span>
                </button>
              )}
            </div>

            {isScheduleFormOpen && (
              <form
                onSubmit={handleSaveScheduleSubmit}
                className="p-3.5 rounded-2xl bg-[#E8D8C4]/55 dark:bg-zinc-800/70 border border-[#C7B7A3] dark:border-zinc-700 space-y-2.5"
              >
                <div>
                  <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                    Titre *
                  </label>
                  <input
                    type="text"
                    value={scheduleTitle}
                    onChange={(e) => setScheduleTitle(e.target.value)}
                    placeholder="Ex: Rendez-vous au parking, Dîner..."
                    required
                    className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                      Date
                    </label>
                    <input
                      type="date"
                      value={scheduleDate}
                      onChange={(e) => setScheduleDate(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                      Heure
                    </label>
                    <input
                      type="time"
                      value={scheduleTime}
                      onChange={(e) => setScheduleTime(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <div className="min-w-0">
                    <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                      Lieu
                    </label>
                    <input
                      type="text"
                      value={scheduleLocation}
                      onChange={(e) => setScheduleLocation(e.target.value)}
                      placeholder="Ex: Parking nord, Chalet..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                    />
                  </div>

                  <div className="min-w-0">
                    <label className="block text-[11px] font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                      Note
                    </label>
                    <input
                      type="text"
                      value={scheduleNote}
                      onChange={(e) => setScheduleNote(e.target.value)}
                      placeholder="Précision rapide..."
                      className="w-full px-3 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={closeScheduleForm}
                    className="px-3.5 py-2 rounded-xl bg-[#FFF9EB] dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-700 text-xs font-bold text-[#27272A] dark:text-zinc-300 hover:bg-[#E8D8C4]/50 cursor-pointer"
                  >
                    Annuler
                  </button>
                  <button
                    type="submit"
                    disabled={scheduleSubmitting || !scheduleTitle.trim()}
                    className="px-4 py-2 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] cursor-pointer disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {scheduleSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>{editingScheduleId ? 'Enregistrer' : "Ajouter l'étape"}</span>
                  </button>
                </div>
              </form>
            )}

            {scheduleError && (
              <p className="text-xs font-semibold text-red-600 dark:text-red-400">{scheduleError}</p>
            )}

            {sortedScheduleItems.length === 0 ? (
              <p className="text-xs text-center text-[#27272A]/70 dark:text-zinc-400 py-6 italic">
                Aucune étape planifiée pour le moment. Construisez le déroulé de la sortie étape par étape.
              </p>
            ) : (
              <div className="space-y-4">
                {scheduleGroups.sections.map((section, sectionIdx) => (
                  <div key={section.dateKey || `section-${sectionIdx}`} className="space-y-2.5">
                    {scheduleGroups.grouped && section.label && (
                      <div className="flex items-center gap-1.5 px-1">
                        <Calendar className="w-3.5 h-3.5 text-[#6D2932] dark:text-amber-300 shrink-0" />
                        <span className="text-xs font-bold font-serif text-[#6D2932] dark:text-amber-200">
                          {section.label}
                        </span>
                      </div>
                    )}

                    <div className="relative border-l-2 border-[#C7B7A3]/80 dark:border-zinc-700 ml-2 pl-4 space-y-2.5">
                      {section.items.map((item) => (
                        <div
                          key={item.id}
                          className="relative p-3 rounded-2xl bg-[#E8D8C4]/45 dark:bg-zinc-900 border border-[#C7B7A3]/70 dark:border-zinc-800 space-y-1.5"
                        >
                          <span className="absolute -left-[22px] top-4 w-2.5 h-2.5 rounded-full bg-[#6D2932] dark:bg-amber-300 ring-4 ring-[#FFF9EB] dark:ring-[#18181B]" />

                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                {item.time ? (
                                  <span className="px-2 py-0.5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-[10px] font-bold tracking-wide shrink-0">
                                    {item.time}
                                  </span>
                                ) : null}
                                <span className="text-xs sm:text-sm font-bold text-[#27272A] dark:text-[#FFF9EB] break-words">
                                  {item.title}
                                </span>
                              </div>

                              {(item.location || item.note) && (
                                <div className="space-y-0.5 pt-0.5">
                                  {item.location && (
                                    <p className="text-[11px] text-[#27272A]/80 dark:text-zinc-300 flex items-start gap-1.5 break-words">
                                      <MapPin className="w-3 h-3 text-[#6D2932] dark:text-amber-300 shrink-0 mt-0.5" />
                                      <span className="min-w-0 break-words">{item.location}</span>
                                    </p>
                                  )}
                                  {item.note && (
                                    <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400 flex items-start gap-1.5 break-words">
                                      <FileText className="w-3 h-3 text-[#6D2932]/75 dark:text-zinc-400 shrink-0 mt-0.5" />
                                      <span className="min-w-0 break-words">{item.note}</span>
                                    </p>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5 shrink-0">
                              {onUpdateScheduleItem && (
                                <button
                                  type="button"
                                  onClick={() => openEditScheduleForm(item)}
                                  className="p-1.5 text-[#6D2932] dark:text-amber-200 hover:bg-[#FFF9EB] dark:hover:bg-zinc-800 rounded-lg cursor-pointer transition-colors"
                                  title="Modifier cette étape"
                                  aria-label={`Modifier ${item.title}`}
                                >
                                  <Edit className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {onDeleteScheduleItem && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (window.confirm(`Supprimer l'étape "${item.title}" ?`)) {
                                      onDeleteScheduleItem(event.id, item.id);
                                    }
                                  }}
                                  className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-lg cursor-pointer transition-colors"
                                  title="Supprimer cette étape"
                                  aria-label={`Supprimer ${item.title}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
