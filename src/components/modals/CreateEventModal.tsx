import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Calendar,
  MapPin,
  Upload,
  Bell,
  Trash2,
  Check,
  Copy,
} from 'lucide-react';
import { EventItem, UserProfile } from '../../types';
import {
  parseIsoToLocalDate,
  parseToValidDate,
  getLocalDateString,
  createIsoFromLocalDateAndTime,
} from '../../utils/formatters';
import { ImageCropperModal } from './ImageCropperModal';

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUser: UserProfile;
  groupId: string;
  onCreateEvent: (eventData: Partial<EventItem>) => void;
  initialEvent?: EventItem | null;
  duplicateFromEvent?: EventItem | null;
  duplicateTasksCount?: number;
  duplicatePlaylistsCount?: number;
  duplicateScheduleCount?: number;
  initialDate?: string;
  onDeleteEvent?: (eventId: string) => void;
}

const PRESET_EVENT_BANNERS = [
  'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1519671482749-fd09be7ccebf?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?w=800&auto=format&fit=crop&q=80',
  'https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=800&auto=format&fit=crop&q=80',
];

export const CreateEventModal: React.FC<CreateEventModalProps> = ({
  isOpen,
  onClose,
  currentUser,
  groupId,
  onCreateEvent,
  initialEvent,
  duplicateFromEvent,
  duplicateTasksCount = 0,
  duplicatePlaylistsCount = 0,
  duplicateScheduleCount = 0,
  initialDate,
  onDeleteEvent,
}) => {
  if (!isOpen) return null;

  const isEditing = Boolean(initialEvent);
  const isDuplicating = !isEditing && Boolean(duplicateFromEvent);
  const sourceEvent = initialEvent || duplicateFromEvent || null;

  const getTodayDateStr = () => {
    if (initialDate) return initialDate;
    return getLocalDateString(new Date());
  };

  const getTomorrowDateStr = () => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return getLocalDateString(d);
  };

  const extractStartAndEnd = (ev?: EventItem | null) => {
    if (!ev) {
      const fallbackDate = getTodayDateStr();
      return {
        startDate: fallbackDate,
        startTime: '10:00',
        endDate: fallbackDate,
        endTime: '18:00',
      };
    }

    const rawStart =
      ev.startDateTime ||
      (ev as any).start_datetime ||
      (ev as any).startDate ||
      (ev as any).start_date ||
      (ev as any).date;
    const rawEnd =
      ev.endDateTime ||
      (ev as any).end_datetime ||
      (ev as any).endDate ||
      (ev as any).end_date;

    const parsedStart = parseIsoToLocalDate(rawStart);
    const parsedEnd = parseIsoToLocalDate(rawEnd);

    if (isDuplicating) {
      // Pour la duplication : garder les heures et la durée (en jours) mais proposer une nouvelle date (demain)
      const baseStartDate = getTomorrowDateStr();
      const origStart = parseToValidDate(rawStart);
      const origEnd = parseToValidDate(rawEnd);
      let spanDays = 0;
      if (origStart && origEnd && origEnd.getTime() > origStart.getTime()) {
        const sDay = new Date(origStart.getFullYear(), origStart.getMonth(), origStart.getDate());
        const eDay = new Date(origEnd.getFullYear(), origEnd.getMonth(), origEnd.getDate());
        spanDays = Math.max(0, Math.round((eDay.getTime() - sDay.getTime()) / (1000 * 60 * 60 * 24)));
      }
      const endObj = new Date();
      endObj.setDate(endObj.getDate() + 1 + spanDays);
      return {
        startDate: baseStartDate,
        startTime: parsedStart.time || '10:00',
        endDate: getLocalDateString(endObj),
        endTime: parsedEnd.time || '18:00',
      };
    }

    const finalStartDate = parsedStart.date || getTodayDateStr();
    const finalStartTime = parsedStart.time || '10:00';
    const finalEndDate = parsedEnd.date || finalStartDate;
    const finalEndTime = parsedEnd.time || (parsedEnd.date ? '18:00' : '18:00');

    return {
      startDate: finalStartDate,
      startTime: finalStartTime,
      endDate: finalEndDate < finalStartDate ? finalStartDate : finalEndDate,
      endTime: finalEndTime,
    };
  };

  const initialDates = extractStartAndEnd(sourceEvent);

  const [title, setTitle] = useState(sourceEvent?.title || '');
  const [startDate, setStartDate] = useState(initialDates.startDate);
  const [startTime, setStartTime] = useState(initialDates.startTime);
  const [endDate, setEndDate] = useState(initialDates.endDate);
  const [endTime, setEndTime] = useState(initialDates.endTime);
  const [location, setLocation] = useState(sourceEvent?.location || '');
  const [description, setDescription] = useState(sourceEvent?.description || '');
  const [bannerImage, setBannerImage] = useState(sourceEvent?.bannerImage || PRESET_EVENT_BANNERS[0]);
  const [reminder24h, setReminder24h] = useState(sourceEvent?.reminder24h ?? true);
  const [isCompressing] = useState(false);

  // Interactive Image Cropping State for Events
  const [isCropperOpen, setIsCropperOpen] = useState(false);
  const [imageToCrop, setImageToCrop] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Validation chronologique stricte : date_fin >= date_debut et synchronisation automatique pour les événements sur une journée
  const [isEndDateManuallyModified, setIsEndDateManuallyModified] = useState(
    Boolean(initialDates.endDate && initialDates.startDate && initialDates.endDate !== initialDates.startDate)
  );

  useEffect(() => {
    if (initialEvent || duplicateFromEvent) {
      const target = initialEvent || duplicateFromEvent!;
      const dates = extractStartAndEnd(target);
      setTitle(target.title || '');
      setStartDate(dates.startDate);
      setStartTime(dates.startTime);
      setEndDate(dates.endDate);
      setEndTime(dates.endTime);
      setIsEndDateManuallyModified(dates.endDate !== dates.startDate);
      setLocation(target.location || '');
      setDescription(target.description || '');
      setBannerImage(target.bannerImage || PRESET_EVENT_BANNERS[0]);
      setReminder24h(target.reminder24h ?? true);
      setIsCropperOpen(false);
      setImageToCrop(null);
    } else if (initialDate) {
      setTitle('');
      setStartDate(initialDate);
      setStartTime('10:00');
      setEndDate(initialDate);
      setEndTime('18:00');
      setIsEndDateManuallyModified(false);
      setLocation('');
      setDescription('');
      setBannerImage(PRESET_EVENT_BANNERS[0]);
      setReminder24h(true);
      setIsCropperOpen(false);
      setImageToCrop(null);
    } else {
      const today = getLocalDateString(new Date());
      setTitle('');
      setStartDate(today);
      setStartTime('10:00');
      setEndDate(today);
      setEndTime('18:00');
      setIsEndDateManuallyModified(false);
      setLocation('');
      setDescription('');
      setBannerImage(PRESET_EVENT_BANNERS[0]);
      setReminder24h(true);
      setIsCropperOpen(false);
      setImageToCrop(null);
    }
  }, [initialEvent, duplicateFromEvent, initialDate]);

  const handleStartDateChange = (newStart: string) => {
    const previousStart = startDate;
    setStartDate(newStart);
    if (!isEndDateManuallyModified || startDate === endDate || (endDate && newStart > endDate) || previousStart === endDate) {
      setEndDate(newStart);
    }
  };

  const handleEndDateChange = (newEnd: string) => {
    setIsEndDateManuallyModified(true);
    if (newEnd < startDate) {
      setEndDate(startDate);
    } else {
      setEndDate(newEnd);
    }
  };

  const handleStartTimeChange = (newTime: string) => {
    setStartTime(newTime);
    if (startDate === endDate && endTime && newTime > endTime) {
      setEndTime(newTime);
    }
  };

  const handleEndTimeChange = (newTime: string) => {
    if (startDate === endDate && newTime < startTime) {
      setEndTime(startTime);
    } else {
      setEndTime(newTime);
    }
  };

  // Upload d'image avec recadrage interactif repositionnable
  const handleLocalImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageToCrop(reader.result);
        setIsCropperOpen(true);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !startDate || !startTime || !endDate || !endTime) return;

    // Calculer les ISO strings exacts en heure locale du navigateur
    const startDateTime = createIsoFromLocalDateAndTime(startDate, startTime);
    const endDateTime = createIsoFromLocalDateAndTime(endDate, endTime);

    onCreateEvent({
      ...(initialEvent ? { id: initialEvent.id } : {}),
      ...(isDuplicating && duplicateFromEvent ? { duplicateFromEventId: duplicateFromEvent.id } : {}),
      groupId: initialEvent?.groupId || duplicateFromEvent?.groupId || groupId,
      title: title.trim(),
      startDateTime,
      endDateTime,
      location: location.trim(),
      gpsUrl: location.trim() ? `https://maps.google.com/?q=${encodeURIComponent(location.trim())}` : undefined,
      description: description.trim(),
      bannerImage,
      organizerId: initialEvent?.organizerId || currentUser.id,
      organizerName: initialEvent?.organizerName || currentUser.name || currentUser.firstName || 'Organisateur',
      organizerAvatar: initialEvent?.organizerAvatar || currentUser.avatar,
      reminder24h,
      rsvp: initialEvent?.rsvp || {
        [currentUser.id]: 'going',
      },
    });
    onClose();
  };

  const handleDelete = () => {
    if (initialEvent && onDeleteEvent) {
      if (window.confirm('Voulez-vous vraiment supprimer cet événement ?')) {
        onDeleteEvent(initialEvent.id);
        onClose();
      }
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
        {/* Backdrop */}
        <div
          id="create-event-modal-backdrop"
          onClick={onClose}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs animate-fade-in"
        />

        {/* Modal Card */}
        <div
          id="create-event-modal-card"
          className="relative w-full max-w-lg bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-[#C7B7A3]/60 dark:border-zinc-800 p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto custom-scrollbar animate-scale-in space-y-4"
        >
          {/* Header */}
          <div className="flex items-center justify-between pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
            <div className="flex items-center gap-2">
              {isDuplicating ? (
                <Copy className="w-5 h-5 text-[#6D2932] dark:text-[#FFF9EB]" />
              ) : (
                <Calendar className="w-5 h-5 text-[#6D2932] dark:text-[#FFF9EB]" />
              )}
              <h3 className="text-lg font-bold text-[#6D2932] dark:text-[#FFF9EB] font-serif">
                {isEditing
                  ? "Modifier l'événement"
                  : isDuplicating
                  ? "Dupliquer l'événement"
                  : 'Nouvel événement'}
              </h3>
            </div>
            <button
              id="create-event-close-btn"
              onClick={onClose}
              className="p-1.5 rounded-full hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 text-[#27272A] dark:text-zinc-400 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {isDuplicating && (
            <div className="p-3 rounded-2xl bg-[#E8D8C4]/70 dark:bg-zinc-800/80 border border-[#C7B7A3] dark:border-zinc-700 text-xs text-[#27272A] dark:text-zinc-200 flex items-start gap-2.5">
              <Copy className="w-4 h-4 text-[#6D2932] dark:text-amber-300 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold text-[#6D2932] dark:text-[#FFF9EB]">
                  Choisissez simplement la nouvelle date
                </p>
                <p className="text-[11px] opacity-80 mt-0.5">
                  Titre, lieu, description, image
                  {duplicateTasksCount > 0 ? `, ${duplicateTasksCount} élément${duplicateTasksCount > 1 ? 's' : ''} de matériel` : ''}
                  {duplicatePlaylistsCount > 0 ? `, ${duplicatePlaylistsCount} playlist${duplicatePlaylistsCount > 1 ? 's' : ''}` : ''}
                  {duplicateScheduleCount > 0 ? `, ${duplicateScheduleCount} étape${duplicateScheduleCount > 1 ? 's' : ''} de planning` : ''} seront automatiquement copiés.
                </p>
              </div>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                Titre de l'événement *
              </label>
              <input
                type="text"
                id="event-title-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Ex: Randonnée Crêtes du Jura & Pique-Nique"
                required
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs sm:text-sm text-[#27272A] dark:text-[#FFF9EB] focus:ring-2 focus:ring-[#6D2932]"
              />
            </div>

            {/* Start Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                  Date de début *
                </label>
                <input
                  type="date"
                  id="event-start-date-input"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs font-semibold text-[#27272A] dark:text-[#FFF9EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                  Heure de début *
                </label>
                <input
                  type="time"
                  id="event-start-time-input"
                  value={startTime}
                  onChange={(e) => handleStartTimeChange(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs font-semibold text-[#27272A] dark:text-[#FFF9EB]"
                />
              </div>
            </div>

            {/* End Date & Time */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                  Date de fin *
                </label>
                <input
                  type="date"
                  id="event-end-date-input"
                  value={endDate}
                  min={startDate}
                  onChange={(e) => handleEndDateChange(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs font-semibold text-[#27272A] dark:text-[#FFF9EB]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                  Heure de fin *
                </label>
                <input
                  type="time"
                  id="event-end-time-input"
                  value={endTime}
                  onChange={(e) => handleEndTimeChange(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs font-semibold text-[#27272A] dark:text-[#FFF9EB]"
                />
              </div>
            </div>

            {/* Location */}
            <div>
              <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                Lieu
              </label>
              <div className="relative">
                <input
                  type="text"
                  id="event-location-input"
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="Ex: Col de la Faucille, 01170 Gex"
                  className="w-full pl-9 pr-3.5 py-2.5 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs sm:text-sm text-[#27272A] dark:text-[#FFF9EB]"
                />
                <MapPin className="w-4 h-4 text-[#6D2932] dark:text-amber-200 absolute left-3 top-3" />
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                Description / Programme
              </label>
              <textarea
                id="event-desc-input"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Détails du point de rendez-vous, équipement à prévoir..."
                rows={2}
                className="w-full px-3.5 py-2 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 border border-[#C7B7A3]/60 dark:border-zinc-700 text-xs text-[#27272A] dark:text-[#FFF9EB]"
              />
            </div>

            {/* 24h Reminder Toggle */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-[#E8D8C4]/40 dark:bg-zinc-800/40 border border-[#C7B7A3]/50 dark:border-zinc-700">
              <div className="flex items-center gap-2">
                <Bell className="w-4 h-4 text-[#6D2932] dark:text-amber-300" />
                <div>
                  <span className="text-xs font-bold text-[#6D2932] dark:text-[#FFF9EB] block">
                    Rappel automatique 24 h avant
                  </span>
                  <span className="text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                    Envoie un e-mail et une notification aux participants
                  </span>
                </div>
              </div>
              <input
                type="checkbox"
                id="event-reminder-checkbox"
                checked={reminder24h}
                onChange={(e) => setReminder24h(e.target.checked)}
                className="w-4 h-4 rounded text-[#6D2932] focus:ring-[#6D2932]"
              />
            </div>

            {/* Image de l'événement (avec sélection de fichier local & recadrage interactif) */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold text-[#27272A] dark:text-[#FFF9EB]">
                  Image de l'événement
                </label>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isCompressing}
                  className="px-2.5 py-1 rounded-lg bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-xs flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>Importer une photo</span>
                </button>
              </div>

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleLocalImageSelect}
                accept="image/*"
                className="hidden"
              />

              {/* Current Selected Banner Preview */}
              <div className="relative w-full aspect-[2/1] rounded-2xl overflow-hidden border border-[#C7B7A3] shadow-xs bg-zinc-950">
                <img src={bannerImage} alt="Bannière sélectionnée" className="w-full h-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent flex items-end justify-between p-2.5">
                  <span className="text-[11px] font-bold text-white flex items-center gap-1">
                    <Check className="w-3.5 h-3.5 text-emerald-400" /> Image active
                  </span>
                </div>
              </div>

              {/* Choose from Preset Photos */}
              <div className="grid grid-cols-4 gap-2 pt-1">
                {PRESET_EVENT_BANNERS.map((imgUrl, i) => (
                  <div
                    key={i}
                    onClick={() => setBannerImage(imgUrl)}
                    className={`relative h-12 rounded-xl overflow-hidden cursor-pointer border-2 transition-all ${
                      bannerImage === imgUrl
                        ? 'border-[#6D2932] ring-2 ring-[#6D2932]/40 scale-105'
                        : 'border-transparent opacity-70 hover:opacity-100'
                    }`}
                  >
                    <img src={imgUrl} alt={`Preset ${i}`} className="w-full h-full object-cover" />
                  </div>
                ))}
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 flex items-center justify-between gap-3">
              {isEditing && onDeleteEvent ? (
                <button
                  type="button"
                  onClick={handleDelete}
                  className="px-3.5 py-2.5 rounded-full bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-bold hover:bg-red-200 transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Supprimer</span>
                </button>
              ) : (
                <div />
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl border border-[#C7B7A3]/60 dark:border-zinc-700 bg-[#E8D8C4]/60 dark:bg-zinc-800 text-xs font-bold text-[#27272A] dark:text-[#FFF9EB] hover:bg-[#E8D8C4] dark:hover:bg-zinc-700 transition-all cursor-pointer"
                >
                  Annuler
                </button>

                <button
                  type="submit"
                  id="create-event-submit-btn"
                  className="px-6 py-2.5 rounded-xl bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all shadow-md active:scale-95 cursor-pointer"
                >
                  {isEditing ? 'Enregistrer' : isDuplicating ? 'Créer la copie' : "Créer l'événement"}
                </button>
              </div>
            </div>
          </form>
        </div>
      </div>

      {/* Interactive Crop Modal for Events (2:1 Ratio) */}
      <ImageCropperModal
        isOpen={isCropperOpen}
        imageSrc={imageToCrop}
        aspectRatioType="event"
        title={isEditing ? 'Recadrer l\'image de l\'événement' : 'Ajuster l\'image de l\'événement'}
        subtitle="Format visuel 2:1 adapté aux événements"
        onClose={() => {
          setIsCropperOpen(false);
          setImageToCrop(null);
        }}
        onApplyCrop={(croppedDataUrl) => {
          setBannerImage(croppedDataUrl);
          setIsCropperOpen(false);
          setImageToCrop(null);
        }}
      />
    </>
  );
};
