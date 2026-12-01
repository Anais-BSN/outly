import React, { useState, useEffect, useRef } from 'react';
import {
  Scale,
  ArrowLeft,
  Building2,
  FileText,
  ShieldCheck,
  Info,
} from 'lucide-react';
import { LegalContent, LegalDocType } from './LegalContent';

interface LegalPageProps {
  initialDoc?: LegalDocType;
  onGoHome: () => void;
  isDarkMode?: boolean;
}

export const LegalPage: React.FC<LegalPageProps> = ({
  initialDoc = 'mentions',
  onGoHome,
  isDarkMode,
}) => {
  const [activeDoc, setActiveDoc] = useState<LegalDocType>(initialDoc);
  const tabRefs = useRef<Partial<Record<LegalDocType, HTMLButtonElement | null>>>({});

  useEffect(() => {
    setActiveDoc(initialDoc);
  }, [initialDoc]);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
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
  }, [activeDoc]);

  const tabs: Array<{ id: LegalDocType; label: string; icon: React.ReactNode }> = [
    { id: 'apropos', label: "À propos d'Outlys", icon: <Info className="w-3.5 h-3.5" /> },
    { id: 'mentions', label: 'Mentions légales', icon: <Building2 className="w-3.5 h-3.5" /> },
    { id: 'cgu', label: 'CGU', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'confidentialite', label: 'Confidentialité', icon: <ShieldCheck className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9EB] dark:bg-[#18181B] text-[#27272A] dark:text-[#FFF9EB] font-sans antialiased selection:bg-[#5D0D18] selection:text-[#FFF9EB]">
      {/* Top Navigation Bar */}
      <header className="sticky top-0 z-30 w-full px-4 sm:px-8 py-3.5 bg-[#FFF9EB]/90 dark:bg-[#18181B]/90 backdrop-blur-md border-b border-[#C7B7A3]/40 dark:border-zinc-800 flex items-center justify-between">
        <button
          type="button"
          onClick={onGoHome}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#E8D8C4]/60 dark:bg-zinc-800 text-[#6D2932] dark:text-zinc-200 text-xs font-bold hover:bg-[#E8D8C4] dark:hover:bg-zinc-700 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Retour à l'accueil</span>
        </button>

        <div className="flex items-center gap-2">
          <img
            src={isDarkMode ? '/Logo_Outlys_Fonce.png' : '/Logo_Outlys_Clair.png'}
            alt="Logo Outlys"
            className="h-8 w-auto object-contain cursor-pointer"
            onClick={onGoHome}
          />
        </div>
      </header>

      {/* Main Container */}
      <main className="flex-1 max-w-4xl w-full mx-auto p-4 sm:p-8 space-y-6">
        {/* Hero Section */}
        <div className="text-center space-y-2 py-4">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#6D2932]/10 dark:bg-amber-400/10 text-[#6D2932] dark:text-amber-200 text-xs font-bold uppercase tracking-wider">
            <Scale className="w-3.5 h-3.5" />
            <span>Outlys — Transparence & Confiance</span>
          </div>
          <h1 className="font-serif font-bold text-2xl sm:text-4xl text-[#6D2932] dark:text-[#FFF9EB]">
            À propos & Informations légales
          </h1>
          <p className="text-xs sm:text-sm text-[#27272A]/70 dark:text-zinc-400 max-w-xl mx-auto">
            Découvrez la vision d'Outlys, nos mentions légales, nos règles de communauté et nos engagements stricts pour votre vie privée.
          </p>
        </div>

        {/* Tab switcher */}
        <div className="flex items-center sm:justify-center gap-1.5 p-1.5 rounded-2xl bg-[#E8D8C4]/50 dark:bg-zinc-900 border border-[#C7B7A3]/50 dark:border-zinc-800 max-w-2xl mx-auto overflow-x-auto no-scrollbar scroll-smooth">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              ref={(el) => {
                tabRefs.current[tab.id] = el;
              }}
              type="button"
              onClick={() => setActiveDoc(tab.id)}
              className={`sm:flex-1 shrink-0 py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1.5 whitespace-nowrap ${
                activeDoc === tab.id
                  ? 'bg-[#6D2932] text-[#FFF9EB] shadow-xs'
                  : 'text-[#27272A]/70 dark:text-zinc-400 hover:text-[#6D2932] hover:bg-[#FFF9EB] dark:hover:bg-zinc-800'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="p-5 sm:p-8 rounded-3xl bg-white/80 dark:bg-zinc-900/70 border border-[#C7B7A3]/50 dark:border-zinc-800 shadow-sm text-sm text-[#27272A] dark:text-zinc-200 leading-relaxed font-sans">
          <LegalContent activeDoc={activeDoc} />
        </div>
      </main>
    </div>
  );
};
