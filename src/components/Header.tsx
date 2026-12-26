import React from 'react';
import { Sun, Moon, Plus, Footprints, Users, Bell } from 'lucide-react';
import type { TabId, ThemeMode, UserProfileData } from '../types/indemnity';
import { PWAInstallButton } from './PWAInstallButton';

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

  const firstName = (userProfile.displayName || userProfile.email || 'Conta')
    .trim()
    .split(/\s+/)[0];
  const initials = (userProfile.displayName || userProfile.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  return (
    <header className="sticky top-0 z-40 px-4 sm:px-6 lg:px-8 pt-3 pb-2 no-print">
      <div className="max-w-7xl mx-auto liquid-glass px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-4">
        {/* Zone 1: Brand Title */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/25 shrink-0">
            <Footprints className="w-4.5 h-4.5" />
          </div>
          <span className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap shrink-0">
            Tratativa de Indenizações
          </span>
        </div>

        {/* Zone 2: Navigation Tabs */}
        <nav
          aria-label="Navegação Principal"
          className="liquid-pill-bar p-1 flex items-center gap-1 overflow-x-auto max-w-full order-3 lg:order-2 w-full lg:w-auto justify-between sm:justify-start"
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

          <button
            type="button"
            onClick={onToggleTheme}
            title="Alternar Tema Claro / Escuro"
            aria-label="Alternar tema"
            className="apple-btn-secondary p-2.5 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenBrandModal}
            title="Cadastrar Marca (Atalho: M)"
            className="apple-btn-secondary px-3 py-2 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span className="hidden xl:inline">Cadastrar Marca</span>
            <span className="xl:hidden">Marca</span>
          </button>

          <button
            type="button"
            onClick={onOpenClaimModal}
            title="Nova Tratativa (Atalho: N)"
            className="apple-btn-primary px-3.5 py-2 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">Nova Tratativa</span>
            <span className="sm:hidden">Nova</span>
          </button>

          <button
            type="button"
            onClick={onOpenAccountModal}
            title={
              activeTeamName
                ? `Equipe: ${activeTeamName} · ${userProfile.displayName}`
                : `Conta: ${userProfile.displayName} (${userProfile.email})`
            }
            className="apple-btn-secondary pl-1.5 pr-2.5 py-1.5 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0"
          >
            {userProfile.photoUrl ? (
              <img
                src={userProfile.photoUrl}
                alt={userProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-lg object-cover shrink-0"
              />
            ) : (
              <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white text-[10px] font-bold flex items-center justify-center shrink-0">
                {initials}
              </span>
            )}
            <span className="hidden md:inline max-w-[96px] truncate">
              {activeTeamName ? activeTeamName : firstName}
            </span>
            {activeTeamName && (
              <Users className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
