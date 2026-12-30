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
  const navItems: Array<{ id: TabId; label: string; shortLabel?: string; count?: number }> = [
    { id: 'dashboard', label: 'Painel', shortLabel: 'Painel' },
    { id: 'approved', label: 'Aprovadas', count: approvedCount },
    { id: 'brands', label: 'Marcas', count: brandsCount },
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
    <header className="sticky top-0 z-40 px-3 sm:px-6 lg:px-8 pt-2.5 sm:pt-3 pb-1.5 no-print">
      <div className="max-w-7xl mx-auto liquid-glass px-3.5 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-3 md:gap-6">
        {/* Zone 1: Brand Mark */}
        <div className="flex items-center gap-2.5 min-w-0 shrink-0">
          <BrandLogo className="w-8 h-8 shrink-0" />
          <span className="text-sm sm:text-base font-bold tracking-tight whitespace-nowrap text-slate-900 dark:text-white">
            <span className="hidden xl:inline">Tratativa de Indenizações</span>
            <span className="xl:hidden">Indenizações</span>
          </span>
        </div>

        {/* Zone 2: Single-line Navigation (Desktop & Tablet) */}
        <nav
          aria-label="Navegação Principal"
          className="hidden md:flex items-center gap-1 lg:gap-1.5 liquid-pill-bar p-1 shrink-0"
        >
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSwitchTab(item.id)}
                className={`px-2.5 lg:px-3.5 py-1.5 rounded-[9px] text-xs lg:text-sm font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/40 ${
                  isActive
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white hover:bg-white/50 dark:hover:bg-white/5'
                }`}
              >
                <span>{item.label}</span>
                {typeof item.count === 'number' && (
                  <span
                    className={`text-[11px] font-semibold tabular-nums ${
                      isActive
                        ? 'text-sky-700 dark:text-sky-300'
                        : 'text-slate-400 dark:text-slate-500'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary Action & Compact Utilities */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          {pendingDeleteRequestsCount > 0 && onOpenPendingDeleteRequests && (
            <button
              type="button"
              onClick={onOpenPendingDeleteRequests}
              title={`${pendingDeleteRequestsCount} solicitação(ões) de exclusão pendente(s)`}
              aria-label={`${pendingDeleteRequestsCount} solicitações de exclusão pendentes`}
              className="px-2.5 py-2 rounded-[11px] bg-rose-500/12 hover:bg-rose-500/20 border border-rose-400/35 text-rose-700 dark:text-rose-200 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition"
            >
              <Bell className="w-4 h-4" />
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
              className="hidden xl:inline-flex apple-btn-secondary p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            title={theme === 'dark' ? 'Alternar para tema claro (T)' : 'Alternar para tema escuro (T)'}
            aria-label="Alternar tema"
            className="apple-btn-secondary p-2 text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white whitespace-nowrap shrink-0"
          >
            {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>

          <button
            type="button"
            onClick={onOpenBrandModal}
            title="Cadastrar Marca (Atalho: M)"
            className="hidden lg:flex apple-btn-secondary px-3 py-2 text-xs font-semibold items-center gap-1.5 text-slate-700 dark:text-slate-200 whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Marca</span>
          </button>

          <button
            type="button"
            onClick={onOpenClaimModal}
            title="Nova Tratativa (Atalho: N)"
            className="hidden md:flex apple-btn-primary px-3.5 py-2 text-xs font-semibold items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden lg:inline">Nova Tratativa</span>
            <span className="lg:hidden">Nova</span>
          </button>

          <button
            type="button"
            onClick={onOpenAccountModal}
            title={profileTooltip}
            aria-label={`Abrir perfil de ${fullName}`}
            className={`group apple-btn-secondary pl-1 pr-2 py-1 text-xs font-semibold flex items-center gap-2 whitespace-nowrap shrink-0 transition-all hover:border-sky-400/45 dark:hover:border-sky-400/35 ${
              activeTeamName ? 'border-indigo-400/35 dark:border-indigo-400/30' : ''
            }`}
          >
            {hasValidAvatar ? (
              <img
                src={userProfile.photoUrl}
                alt={fullName}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className={`w-7 h-7 rounded-[8px] object-cover ring-1 shrink-0 ${
                  activeTeamName
                    ? 'ring-indigo-500/45 dark:ring-indigo-400/45'
                    : 'ring-slate-900/10 dark:ring-white/20'
                }`}
              />
            ) : (
              <span
                className={`w-7 h-7 rounded-[8px] text-white text-[10px] font-bold flex items-center justify-center shrink-0 ${
                  activeTeamName
                    ? 'bg-gradient-to-br from-indigo-500 to-violet-600'
                    : 'bg-gradient-to-br from-sky-600 to-slate-700'
                }`}
              >
                {initials}
              </span>
            )}
            <span className="hidden xl:flex flex-col items-start leading-tight max-w-[110px] text-left">
              <span className="text-xs font-semibold text-slate-900 dark:text-white truncate max-w-full">
                {firstName}
              </span>
              <span
                className={`text-[10px] font-medium truncate max-w-full ${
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
