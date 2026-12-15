import React from 'react';
import {
  BookOpen,
  Clock,
  Cpu,
  Download,
  GraduationCap,
  Home,
  LogIn,
  Moon,
  Puzzle,
  Sun,
  Swords,
  User as UserIcon,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { AppTab, BoardTheme, UserStats } from '../types/chess';
import { BrandLogo } from './BrandLogo';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  stats: UserStats;
  isSignedIn: boolean;
  onOpenAuth: () => void;
  onOpenProfile: () => void;
  darkMode: boolean;
  onToggleDarkMode: () => void;
  muted: boolean;
  onToggleMute: () => void;
  boardTheme: BoardTheme;
  onChangeBoardTheme: (theme: BoardTheme) => void;
  onOpenInstallModal: () => void;
  isInstalled: boolean;
}

const NAV_ITEMS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Asosiy sahifa', icon: Home },
  { id: 'play', label: "O'ynash", icon: Swords },
  { id: 'bots', label: 'Shaxmat AI', icon: Cpu },
  { id: 'puzzles', label: 'Boshqotirma', icon: Puzzle },
  { id: 'clock', label: 'Shaxmat soati', icon: Clock },
  { id: 'courses', label: 'Darslar va tahlil', icon: GraduationCap },
  { id: 'mentors', label: 'Mentorlar', icon: Users },
  { id: 'library', label: 'Kutubxona', icon: BookOpen },
];

const MOBILE_TABS: { id: AppTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'home', label: 'Asosiy', icon: Home },
  { id: 'courses', label: 'Darslar', icon: GraduationCap },
  { id: 'play', label: "O'ynash", icon: Swords },
  { id: 'puzzles', label: 'Mashq', icon: Puzzle },
  { id: 'library', label: 'Kitoblar', icon: BookOpen },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onSelectTab,
  stats,
  isSignedIn,
  onOpenAuth,
  onOpenProfile,
  darkMode,
  onToggleDarkMode,
  muted,
  onToggleMute,
  boardTheme,
  onChangeBoardTheme,
  onOpenInstallModal,
  isInstalled,
}) => {
  return (
    <>
      {/* Desktop Sidebar Rail */}
      <aside className="hidden lg:flex flex-col w-64 shrink-0 bg-[#12243F] text-white border-r border-slate-800/80 min-h-screen sticky top-0 h-screen">
        {/* Brand Header */}
        <div className="px-6 py-5 border-b border-white/10 flex items-center justify-between">
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 rounded-lg cursor-pointer"
          >
            <BrandLogo variant="light" />
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1" aria-label="Asosiy navigatsiya">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-[#1976E8] text-white shadow-sm'
                    : 'text-slate-300 hover:text-white hover:bg-white/8'
                }`}
              >
                <Icon className="w-[18px] h-[18px] shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bottom Profile, Preferences & Install */}
        <div className="p-4 border-t border-white/10 space-y-3">
          {isSignedIn ? (
            <button
              type="button"
              onClick={onOpenProfile}
              className="w-full flex items-center gap-3 px-2.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 transition-colors text-left cursor-pointer"
            >
              <div className="w-9 h-9 rounded-lg bg-[#1976E8] flex items-center justify-center text-xs font-bold text-white shrink-0">
                {stats.playerName.slice(0, 2).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-white truncate">
                  {stats.username ? `@${stats.username}` : stats.playerName}
                </p>
                <p className="text-[11px] text-slate-300 font-mono-tabular">
                  ELO {stats.elo} · Mashq {stats.puzzleRating}
                </p>
              </div>
              <UserIcon className="w-4 h-4 text-slate-300 shrink-0" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenAuth}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-[#1976E8] hover:bg-[#1460C2] text-white text-xs font-bold transition-colors cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Kirish / Roʻyxatdan oʻtish</span>
            </button>
          )}

          {/* Board theme quick selector */}
          <div className="flex items-center justify-between px-1">
            <span className="text-[11px] font-medium text-slate-300">Taxta rangi</span>
            <div className="flex items-center gap-1.5">
              {(
                [
                  { id: 'uzchess', color: '#5B87B3', label: 'UZChess Koʻk' },
                  { id: 'wood', color: '#B58863', label: 'Yogʻoch' },
                  { id: 'emerald', color: '#5A8F58', label: 'Zumrad' },
                ] as const
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  title={t.label}
                  aria-label={t.label}
                  onClick={() => onChangeBoardTheme(t.id)}
                  style={{ backgroundColor: t.color }}
                  className={`w-5 h-5 rounded-md border transition-transform cursor-pointer ${
                    boardTheme === t.id
                      ? 'border-white scale-110 ring-2 ring-[#1976E8]'
                      : 'border-white/30 opacity-80 hover:opacity-100'
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Audio + Dark Mode */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onToggleMute}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              {muted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
              <span>{muted ? 'Ovozsiz' : 'Ovoz'}</span>
            </button>
            <button
              type="button"
              onClick={onToggleDarkMode}
              className="flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg bg-white/8 hover:bg-white/15 text-xs font-medium text-slate-200 transition-colors cursor-pointer"
            >
              {darkMode ? <Sun className="w-3.5 h-3.5" /> : <Moon className="w-3.5 h-3.5" />}
              <span>{darkMode ? 'Yorugʻ' : 'Tungi'}</span>
            </button>
          </div>

          {!isInstalled && (
            <button
              type="button"
              onClick={onOpenInstallModal}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl bg-white text-[#12243F] hover:bg-slate-100 text-xs font-bold transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-[#1976E8]" />
              <span>PC ga oʻrnatish</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile / Tablet Bottom Navigation Bar */}
      <nav
        className="lg:hidden fixed bottom-0 inset-x-0 z-40 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 px-2 py-1.5 flex items-center justify-around"
        aria-label="Mobil navigatsiya"
      >
        {MOBILE_TABS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          const isCenter = item.id === 'play';

          if (isCenter) {
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-label={item.label}
                className="flex flex-col items-center justify-center -mt-4 cursor-pointer"
              >
                <span className="w-12 h-12 rounded-full bg-[#1976E8] text-white flex items-center justify-center shadow-lg">
                  <Icon className="w-5 h-5" />
                </span>
                <span className="text-[11px] font-medium mt-0.5 text-[#1976E8]">
                  {item.label}
                </span>
              </button>
            );
          }

          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectTab(item.id)}
              className={`flex flex-col items-center justify-center py-1 px-2 rounded-lg transition-colors cursor-pointer ${
                isActive ? 'text-[#1976E8]' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] font-medium mt-0.5">{item.label}</span>
            </button>
          );
        })}
      </nav>
    </>
  );
};
