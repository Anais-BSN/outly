import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  ShieldCheck,
  FileText,
  Building2,
  Scale,
  Info,
} from 'lucide-react';
import { LegalContent, LegalDocType } from '../LegalContent';

export type { LegalDocType };

interface LegalModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDoc?: LegalDocType;
  isDarkMode?: boolean;
}

export const LegalModal: React.FC<LegalModalProps> = ({
  isOpen,
  onClose,
  initialDoc = 'mentions',
}) => {
  const [activeDoc, setActiveDoc] = useState<LegalDocType>(initialDoc);
  const tabRefs = useRef<Partial<Record<LegalDocType, HTMLButtonElement | null>>>({});

  useEffect(() => {
    if (isOpen) {
      setActiveDoc(initialDoc);
    }
  }, [isOpen, initialDoc]);

  useEffect(() => {
    if (!isOpen) return;
    const frameId = requestAnimationFrame(() => {
      const activeTabEl = tabRefs.current[activeDoc];
      if (activeTabEl) {
        activeTabEl.scrollIntoView({
          behavior: 'smooth',
          inline: 'center',
          block: 'nearest',
        });
      }
    });
    return () => cancelAnimationFrame(frameId);
  }, [isOpen, activeDoc]);

  if (!isOpen) return null;

  const tabs: Array<{ id: LegalDocType; label: string; icon: React.ReactNode }> = [
    { id: 'apropos', label: "À propos d'Outlys", icon: <Info className="w-3.5 h-3.5" /> },
    { id: 'mentions', label: 'Mentions légales', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'cgu', label: 'CGU', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'confidentialite', label: 'Confidentialité', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs animate-fade-in">
      <div
        className="relative w-full max-w-3xl max-h-[92vh] flex flex-col bg-[#FFF9EB] dark:bg-[#18181B] rounded-3xl border border-[#C7B7A3]/60 dark:border-zinc-800 shadow-2xl overflow-hidden animate-scale-in"
        role="dialog"
        aria-modal="true"
        aria-labelledby="legal-modal-title"
      >
        {/* Header */}
        <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-[#C7B7A3]/40 dark:border-zinc-800 flex items-center justify-between bg-[#E8D8C4]/40 dark:bg-zinc-900/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#6D2932] text-[#FFF9EB] shadow-xs">
              <Scale className="w-5 h-5" />
            </div>
            <h2
              id="legal-modal-title"
              className="font-serif font-bold text-lg sm:text-xl text-[#6D2932] dark:text-[#FFF9EB]"
            >
              À propos & Informations légales
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fermer la fenêtre légale"
            className="p-2 rounded-full text-[#6D2932] dark:text-zinc-400 hover:bg-[#E8D8C4] dark:hover:bg-zinc-800 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center gap-1.5 p-2 px-4 sm:px-6 border-b border-[#C7B7A3]/30 dark:border-zinc-800 bg-[#FFF9EB]/90 dark:bg-[#18181B] overflow-x-auto no-scrollbar scroll-smooth">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              onClick={() => setActiveDoc(tab.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all cursor-pointer whitespace-nowrap shrink-0 flex items-center gap-1.5 ${
                activeDoc === tab.id
                  ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
                  : 'text-[#27272A]/70 dark:text-zinc-400 hover:text-[#6D2932] hover:bg-[#E8D8C4]/60 dark:hover:bg-zinc-800'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto custom-scrollbar p-5 sm:p-6 text-sm text-[#27272A] dark:text-zinc-200 leading-relaxed font-sans">
          <LegalContent activeDoc={activeDoc} />
        </div>

        {/* Footer */}
        <div className="p-4 px-5 sm:px-6 border-t border-[#C7B7A3]/40 dark:border-zinc-800 bg-[#E8D8C4]/30 dark:bg-zinc-900/80 flex items-center justify-between">
          <span className="text-[11px] text-[#27272A]/60 dark:text-zinc-400 font-medium">
            Outlys — Conformité RGPD & Sécurité
          </span>

          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#5D0D18] text-[#FFF9EB] text-xs font-bold hover:bg-[#430810] active:scale-95 transition-all cursor-pointer shadow-sm"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
