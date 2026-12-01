import React from 'react';
import { X, Download, Trash2, Flag } from 'lucide-react';
import { GalleryItem, UserProfile, GroupMember } from '../../types';
import { formatDateTime } from '../../utils/formatters';
import { ReportTarget } from './ReportModal';

interface ImageViewerModalProps {
  item: GalleryItem | null;
  onClose: () => void;
  onDeleteImage?: (item: GalleryItem) => void;
  onReport?: (target: ReportTarget) => void;
  currentUser?: UserProfile;
  members?: GroupMember[];
}

export const ImageViewerModal: React.FC<ImageViewerModalProps> = ({
  item,
  onClose,
  onDeleteImage,
  onReport,
  currentUser,
  members = [],
}) => {
  if (!item) return null;

  const canDelete =
    Boolean(currentUser) &&
    (item.uploaderId === currentUser?.id ||
      members.some(
        (m) =>
          (m.userId === currentUser?.id || m.id === currentUser?.id) &&
          m.role === 'admin'
      ));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/85 backdrop-blur-sm animate-fade-in">
      <div className="relative max-w-4xl w-full flex flex-col items-center">
        {/* Close Button */}
        <button
          id="image-viewer-close-btn"
          onClick={onClose}
          className="absolute -top-10 right-0 sm:right-2 p-2 rounded-full bg-white/20 hover:bg-white/40 text-white transition-colors cursor-pointer"
        >
          <X className="w-6 h-6" />
        </button>

        {/* Main Image */}
        <div className="w-full max-h-[75vh] flex items-center justify-center rounded-2xl overflow-hidden bg-black/40 shadow-2xl">
          <img
            src={item.imageUrl}
            alt={item.caption || 'Image'}
            className="max-h-[75vh] w-auto object-contain rounded-xl"
          />
        </div>

        {/* Footer info banner */}
        <div className="w-full mt-3 p-3.5 rounded-2xl bg-[#FFF9EB] dark:bg-[#27272A] border border-[#C7B7A3]/60 dark:border-zinc-700 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-lg">
          <div>
            {item.caption && (
              <p className="text-sm font-bold text-[#27272A] dark:text-[#FFF9EB] mb-1">
                {item.caption}
              </p>
            )}
            <div className="flex items-center gap-3 text-xs text-[#27272A]/70 dark:text-zinc-400">
              <div className="flex items-center gap-1.5">
                <img
                  src={item.uploaderAvatar}
                  alt={item.uploaderName}
                  className="w-4 h-4 rounded-full object-cover"
                  referrerPolicy="no-referrer"
                />
                <span>Ajouté par <strong>{item.uploaderName}</strong></span>
              </div>
              <span>•</span>
              <span>{formatDateTime(item.timestamp)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 self-end sm:self-auto shrink-0 flex-wrap justify-end">
            {onReport && currentUser && item.uploaderId !== currentUser.id && (
              <button
                type="button"
                id="image-viewer-report-btn"
                onClick={() =>
                  onReport({
                    targetType: 'photo',
                    targetId: item.id,
                    targetUserId: item.uploaderId,
                    targetUserName: item.uploaderName,
                    targetLabel: item.caption || `Photo de ${item.uploaderName}`,
                    groupId: item.groupId,
                  })
                }
                className="px-3 py-2 rounded-xl bg-[#E8D8C4]/80 dark:bg-zinc-800 text-[#6D2932] dark:text-amber-200 text-xs font-bold hover:bg-[#E8D8C4] transition-all flex items-center gap-1.5 cursor-pointer"
                title="Signaler cette photo"
              >
                <Flag className="w-3.5 h-3.5" />
                <span>Signaler</span>
              </button>
            )}

            {canDelete && onDeleteImage && (
              <button
                id="image-viewer-delete-btn"
                onClick={() => {
                  if (window.confirm('Voulez-vous vraiment supprimer cette photo de la galerie ?')) {
                    onDeleteImage(item);
                    onClose();
                  }
                }}
                className="px-3 py-2 rounded-xl bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs font-bold hover:bg-red-200 transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
                title="Supprimer la photo"
              >
                <Trash2 className="w-4 h-4" />
                <span>Supprimer</span>
              </button>
            )}

            <a
              href={item.imageUrl}
              download={`outlys-photo-${item.id}.jpg`}
              target="_blank"
              rel="noreferrer"
              className="px-4 py-2 rounded-full bg-[#E8D8C4] text-[#27272A] text-xs font-bold hover:bg-[#C7B7A3] transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Download className="w-4 h-4" />
              <span>Télécharger</span>
            </a>

            <button
              type="button"
              id="image-viewer-footer-close-btn"
              onClick={onClose}
              className="px-6 py-2.5 rounded-full text-xs sm:text-sm font-bold bg-[#6D2932] text-[#FFF9EB] hover:bg-[#541C24] active:scale-95 transition-all shadow-xs cursor-pointer flex items-center justify-center gap-2"
            >
              <span>Fermer</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

