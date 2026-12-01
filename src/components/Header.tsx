import React from 'react';
import { Menu, Search, Bell, HelpCircle } from 'lucide-react';
import { UserProfile, AppNotification } from '../types';

interface HeaderProps {
  onOpenDrawer: () => void;
  onOpenSearchFriends: () => void;
  onOpenNotifications: () => void;
  onOpenHelpGuide?: () => void;
  onGoHome?: () => void;
  notifications?: AppNotification[];
  unreadNotificationsCount?: number;
  currentUser?: UserProfile;
  isDarkMode?: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenDrawer,
  onOpenSearchFriends,
  onOpenNotifications,
  onOpenHelpGuide,
  onGoHome,
  notifications = [],
  unreadNotificationsCount,
  currentUser,
  isDarkMode = false,
}) => {
  const unreadCount =
    typeof unreadNotificationsCount === 'number'
      ? unreadNotificationsCount
      : Array.isArray(notifications)
      ? notifications.filter((n) => n && !n.read).length
      : 0;

  return (
    <header className="sticky top-0 z-30 w-full bg-[#E8D8C4] dark:bg-[#18181B] border-b border-[#C7B7A3] dark:border-zinc-800 transition-colors">
      <div className="max-w-4xl mx-auto px-3 sm:px-6 h-16 grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        {/* Left: Burger Menu */}
        <div className="flex items-center justify-start">
          <button
            id="header-burger-btn"
            onClick={onOpenDrawer}
            aria-label="Ouvrir le menu"
            className="p-2 rounded-full text-[#6D2932] dark:text-[#FFF9EB] hover:bg-[#FFF9EB]/60 dark:hover:bg-zinc-800 transition-all active:scale-95 cursor-pointer"
          >
            <Menu className="w-6 h-6 stroke-[2.2]" />
          </button>
        </div>

        {/* Center: Brand Logo (Clickable to return Home/Dashboard) */}
        <div className="flex items-center justify-center h-full select-none shrink-0">
          <button
            id="header-logo-btn"
            onClick={onGoHome}
            aria-label="Retour à l'accueil"
            title="Retour à l'accueil"
            className="h-full py-1.5 flex items-center justify-center cursor-pointer transition-transform hover:scale-105 active:scale-95 bg-transparent border-none p-0 focus:outline-none"
          >
            <img
              src={isDarkMode ? '/Logo_Outlys_Fonce.png' : '/Logo_Outlys_Clair.png'}
              alt="Logo Outlys"
              className="h-10 sm:h-12 w-auto object-contain select-none"
            />
          </button>
        </div>

        {/* Right: Search Friends + Notifications + Help Guide (?) */}
        <div className="flex items-center justify-end gap-1 sm:gap-2.5">
          <button
            id="header-search-btn"
            onClick={onOpenSearchFriends}
            aria-label="Rechercher ou ajouter des amis"
            title="Rechercher par @pseudo ou e-mail"
            className="p-1.5 sm:p-2 rounded-full text-[#6D2932] dark:text-[#FFF9EB] hover:bg-[#FFF9EB]/60 dark:hover:bg-zinc-800 transition-all active:scale-95 relative cursor-pointer"
          >
            <Search className="w-5 h-5 stroke-[2.2]" />
          </button>

          <button
            id="header-notifications-btn"
            onClick={onOpenNotifications}
            aria-label="Notifications"
            title="Notifications"
            className="p-1.5 sm:p-2 rounded-full text-[#6D2932] dark:text-[#FFF9EB] hover:bg-[#FFF9EB]/60 dark:hover:bg-zinc-800 transition-all active:scale-95 relative cursor-pointer"
          >
            <Bell className="w-5 h-5 stroke-[2.2]" />
            {typeof unreadCount === 'number' && unreadCount > 0 ? (
              <span className="absolute top-1 right-1 min-w-[17px] h-[17px] px-1 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center ring-2 ring-[#E8D8C4] dark:ring-[#18181B] shadow-xs">
                {unreadCount}
              </span>
            ) : null}
          </button>

          {onOpenHelpGuide && (
            <button
              id="header-help-guide-btn"
              onClick={onOpenHelpGuide}
              aria-label="Comment utiliser Outlys ?"
              title="Guide d'utilisation"
              className="p-1.5 sm:p-2 rounded-full text-[#6D2932]/85 dark:text-[#FFF9EB]/85 hover:text-[#6D2932] hover:bg-[#FFF9EB]/60 dark:hover:bg-zinc-800 transition-all active:scale-95 cursor-pointer"
            >
              <HelpCircle className="w-5 h-5 stroke-[2.1]" />
            </button>
          )}

          {/* Quick Profile Avatar Shortcut */}
          {currentUser && (
            <button
              id="header-profile-avatar-btn"
              onClick={onOpenDrawer}
              className="hidden sm:block ml-0.5 p-0.5 rounded-full ring-2 ring-[#C7B7A3] hover:ring-[#6D2932] transition-all cursor-pointer"
              title={currentUser.name || currentUser.firstName || 'Profil'}
            >
              <img
                src={currentUser.avatar || '/Avatar_Herisson.jpg'}
                alt={currentUser.name || currentUser.firstName || 'Avatar'}
                className="w-7 h-7 rounded-full object-cover"
                referrerPolicy="no-referrer"
              />
            </button>
          )}
        </div>
      </div>
    </header>
  );
};
