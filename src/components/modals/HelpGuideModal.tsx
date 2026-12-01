import React from 'react';
import {
  X,
  HelpCircle,
  Users,
  Calendar,
  BarChart2,
  Package,
  Image as ImageIcon,
  CheckCircle2,
} from 'lucide-react';

interface HelpGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const GUIDE_STEPS = [
  {
    number: 1,
    title: 'Crée ton groupe d’amis',
    description:
      'Ouvre un espace privé pour ta bande, un week-end ou un voyage, puis invite tes proches par lien, @pseudo ou e-mail.',
    icon: Users,
  },
  {
    number: 2,
    title: 'Planifie une sortie dans l’Agenda',
    description:
      'Ajoute un événement avec date, lieu et couverture. Clique dessus pour ouvrir sa fiche complète (décompte, présence avec ou sans compte, duplication).',
    icon: Calendar,
  },
  {
    number: 3,
    title: 'Vote facilement aux Sondages',
    description:
      'Compare plusieurs dates ou idées d’activités en un clin d’œil et transforme directement le choix gagnant en événement.',
    icon: BarChart2,
  },
  {
    number: 4,
    title: 'Partage matériel, covoiturage & frais',
    description:
      'Répartis qui apporte quoi, propose ta voiture ou réserve une place, partage vos playlists et suis les dépenses de chacun sans prise de tête.',
    icon: Package,
  },
  {
    number: 5,
    title: 'Retrouve vos souvenirs dans la Galerie',
    description:
      'Importe les photos de chaque sortie ou partage-les dans la discussion : tout est centralisé et téléchargeable en un geste.',
    icon: ImageIcon,
  },
];

export const HelpGuideModal: React.FC<HelpGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 overflow-y-auto">
      <div
        id="help-guide-modal-backdrop"
        onClick={onClose}
        className="fixed inset-0 bg-black/55 backdrop-blur-xs animate-fade-in"
      />

      <div
        id="help-guide-modal-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="help-guide-modal-title"
        className="relative w-full max-w-lg bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl shadow-2xl border border-[#C7B7A3]/70 dark:border-zinc-800 p-5 sm:p-6 z-10 max-h-[90vh] overflow-y-auto custom-scrollbar animate-scale-in space-y-4"
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-[#C7B7A3]/40 dark:border-zinc-800">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-2xl bg-[#6D2932] text-[#FFF9EB] shadow-xs">
              <HelpCircle className="w-5 h-5" />
            </div>
            <div>
              <h3
                id="help-guide-modal-title"
                className="text-lg sm:text-xl font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]"
              >
                Comment utiliser Outlys ?
              </h3>
              <p className="text-[11px] text-[#27272A]/70 dark:text-zinc-400">
                L’essentiel pour organiser vos sorties en 5 étapes simples
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer le guide"
            className="p-1.5 rounded-full hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 text-[#27272A] dark:text-zinc-400 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 5 Steps */}
        <div className="space-y-2.5">
          {GUIDE_STEPS.map((step) => {
            const Icon = step.icon;
            return (
              <div
                key={step.number}
                className="p-3.5 rounded-2xl bg-[#E8D8C4]/55 dark:bg-zinc-900/75 border border-[#C7B7A3]/60 dark:border-zinc-800 flex items-start gap-3"
              >
                <div className="relative w-10 h-10 rounded-2xl bg-[#FFF9EB] dark:bg-zinc-800 border border-[#C7B7A3]/70 dark:border-zinc-700 text-[#6D2932] dark:text-amber-300 flex items-center justify-center shrink-0 shadow-2xs">
                  <Icon className="w-4 h-4" />
                  <span className="absolute -top-1.5 -left-1.5 w-5 h-5 rounded-full bg-[#6D2932] text-[#FFF9EB] text-[10px] font-bold flex items-center justify-center shadow-xs">
                    {step.number}
                  </span>
                </div>

                <div className="min-w-0 flex-1">
                  <h4 className="text-xs sm:text-sm font-bold font-serif text-[#6D2932] dark:text-[#FFF9EB]">
                    {step.title}
                  </h4>
                  <p className="text-xs text-[#27272A]/80 dark:text-zinc-300 mt-0.5 leading-relaxed">
                    {step.description}
                  </p>
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-2 border-t border-[#C7B7A3]/40 dark:border-zinc-800 flex items-center justify-between gap-2">
          <span className="text-[11px] text-[#27272A]/65 dark:text-zinc-400 flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <span>Astuce : retrouve la FAQ complète dans Mon profil</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-full bg-[#6D2932] text-[#FFF9EB] text-xs font-bold hover:bg-[#541C24] transition-all cursor-pointer shadow-xs shrink-0"
          >
            C’est compris
          </button>
        </div>
      </div>
    </div>
  );
};
