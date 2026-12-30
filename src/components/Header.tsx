import React, { useEffect, useState } from 'react';
import { Sun, Moon, Plus, Bell, Keyboard, ChevronDown } from 'lucide-react';
import type { TabId, ThemeMode, UserProfileData } from '../types/indemnity';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';

interface HeaderProps {
  activeTab: TabId;
  onSwitchTab: (tab: TabId) => void;
  approvedCount: number;
  brandsCount: number;
  theme: ThemeMode;
  userProfile: UserProfileData;
  activeTeamName?: string | null;
  pendingDeleteRequestsCount?: number;
  onOpenPendingDeleteRequests?: () => void;
  onToggleTheme: () => void;
  onOpenAccountModal: () => void;
  onOpenBrandModal: () => void;
  onOpenClaimModal: () => void;
  onOpenShortcutsModal?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onSwitchTab,
  approvedCount,
  brandsCount,
  theme,
  userProfile,
  activeTeamName,
  pendingDeleteRequestsCount = 0,
  onOpenPendingDeleteRequests,
  onToggleTheme,
  onOpenAccountModal,
  onOpenBrandModal,
  onOpenClaimModal,
  onOpenShortcutsModal,
}) => {
  const navItems: Array<{ id: TabId; label: string; count?: number; countTone?: string }> = [
    { id: 'dashboard', label: 'Painel Geral' },
    {
      id: 'approved',
      label: 'Aprovadas',
      count: approvedCount,
      countTone: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
    },
    {
      id: 'brands',
      label: 'Marcas',
      count: brandsCount,
      countTone: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
    },
    { id: 'report', label: 'Relatório' },
  ];

  const [avatarFailed, setAvatarFailed] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userProfile.photoUrl]);

  const fullName = (userProfile.displayName || userProfile.email || 'Conta').trim();
  const firstName = fullName.split(/\s+/)[0];
  const initials = (userProfile.displayName || userProfile.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');
  const hasValidAvatar = Boolean(userProfile.photoUrl && !avatarFailed);
  const subtitleLabel = activeTeamName
    ? activeTeamName
    : userProfile.roleTitle || userProfile.storeName || 'Conta pessoal';
  const profileTooltip = [
    fullName,
    userProfile.roleTitle || '',
    activeTeamName ? `Equipe: ${activeTeamName}` : userProfile.storeName || '',
    userProfile.email || '',
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-3 pb-1.5 sm:pb-2 no-print">
      <div className="max-w-7xl mx-auto liquid-glass px-3.5 sm:px-6 py-2.5 sm:py-3 flex flex-wrap items-center justify-between gap-2.5 sm:gap-4">
        {/* Zone 1: Brand Title */}
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 shrink">
          <BrandLogo className="w-8 h-8 sm:w-9 sm:h-9 shrink-0 drop-shadow-md" />
          <span className="text-sm sm:text-lg font-bold tracking-tight truncate sm:whitespace-nowrap">
            <span className="hidden sm:inline">Tratativa de Indenizações</span>
            <span className="sm:hidden">Indenizações</span>
          </span>
        </div>

        {/* Zone 2: Navigation Tabs (Desktop & Tablet; mobile uses MobileBottomNav) */}
        <nav
          aria-label="Navegação Principal"
          className="hidden md:flex liquid-pill-bar p-1 items-center gap-1 overflow-x-auto max-w-full order-3 lg:order-2 w-full lg:w-auto justify-start"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSwitchTab(item.id)}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  isActive
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white font-semibold shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span
                    className={`px-1.5 py-0.2 text-[11px] rounded-md font-semibold tabular-nums ${item.countTone}`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Actions */}
        <div className="flex items-center gap-2 order-2 lg:order-3 shrink-0">
          {pendingDeleteRequestsCount > 0 && onOpenPendingDeleteRequests && (
            <button
              type="button"
              onClick={onOpenPendingDeleteRequests}
              title={`${pendingDeleteRequestsCount} solicitação(ões) de exclusão pendente(s)`}
              aria-label={`${pendingDeleteRequestsCount} solicitações de exclusão pendentes`}
              className="relative px-2.5 py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/40 text-rose-700 dark:text-rose-200 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition"
            >
              <Bell className="w-4 h-4 animate-pulse motion-reduce:animate-none" />
              <span className="tabular-nums">{pendingDeleteRequestsCount}</span>
            </button>
          )}
          <PWAInstallButton compact />

          {onOpenShortcutsModal && (
            <button
              type="button"
              onClick={onOpenShortcutsModal}
              title="Atalhos de Teclado (?)"
              aria-label="Atalhos de teclado"
              className="hidden lg:inline-flex apple-btn-secondary p-2.5 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            title="Alternar Tema Claro / Escuro (Atalho: T)"
            aria-label="Alternar tema"
            className="apple-btn-secondary p-2 sm:p-2.5 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenBrandModal}
            title="Cadastrar Marca (Atalho: M)"
            className="hidden sm:flex apple-btn-secondary px-3 py-2 text-xs sm:text-sm font-semibold items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span className="hidden xl:inline">Cadastrar Marca</span>
            <span className="xl:hidden">Marca</span>
          </button>

          <button
            type="button"
            onClick={onOpenClaimModal}
            title="Nova Tratativa (Atalho: N)"
            className="hidden md:flex apple-btn-primary px-3.5 py-2 text-xs sm:text-sm font-semibold items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span>Nova Tratativa</span>
          </button>

          <button
            type="button"
            onClick={onOpenAccountModal}
            title={profileTooltip}
            aria-label={`Abrir perfil de ${fullName}`}
            className={`group apple-btn-secondary pl-1.5 pr-2 sm:pr-2.5 py-1 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all hover:border-sky-400/50 dark:hover:border-sky-400/35 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/50 ${
              activeTeamName
                ? 'border-indigo-400/35 dark:border-indigo-400/25'
                : 'border-slate-300/45 dark:border-white/15'
            }`}
          >
            <span className="relative shrink-0">
              {hasValidAvatar ? (
                <img
                  src={userProfile.photoUrl}
                  alt={fullName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className={`w-7 h-7 rounded-[10px] object-cover ring-2 transition-transform group-hover:scale-[1.03] ${
                    activeTeamName
                      ? 'ring-indigo-500/40 dark:ring-indigo-400/40'
                      : 'ring-sky-500/30 dark:ring-white/20'
                  }`}
                />
              ) : (
                <span
                  className={`w-7 h-7 rounded-[10px] text-white text-[10px] font-bold flex items-center justify-center ring-2 transition-transform group-hover:scale-[1.03] ${
                    activeTeamName
                      ? 'bg-gradient-to-br from-indigo-500 to-violet-600 ring-indigo-400/35'
                      : 'bg-gradient-to-br from-sky-500 to-indigo-600 ring-sky-400/30'
                  }`}
                >
                  {initials}
                </span>
              )}
              <span
                aria-hidden="true"
                className={`absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-slate-900 ${
                  activeTeamName ? 'bg-indigo-500' : 'bg-emerald-500'
                }`}
              />
            </span>
            <span className="hidden md:flex flex-col items-start leading-tight max-w-[116px] text-left">
              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-full">
                {firstName}
              </span>
              <span
                className={`hidden xl:block text-[10px] font-medium truncate max-w-full ${
                  activeTeamName
                    ? 'text-indigo-600 dark:text-indigo-300'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {subtitleLabel}
              </span>
            </span>
            <ChevronDown className="hidden sm:block w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-slate-700 dark:group-hover:text-slate-200 transition-colors shrink-0" />
          </button>
        </div>
      </div>
    </header>
  );
};
