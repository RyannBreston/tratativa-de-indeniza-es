import React, { useEffect, useRef, useState } from 'react';
import {
  Sun,
  Moon,
  Plus,
  Bell,
  Keyboard,
  ChevronDown,
  Trash2,
  ArrowRight,
  ExternalLink,
  Shield,
} from 'lucide-react';
import type { TabId, ThemeMode, UserProfileData } from '../types/indemnity';
import { PWAInstallButton } from './PWAInstallButton';
import { BrandLogo } from './BrandLogo';

export interface PendingDeleteRequestItem {
  id: string;
  protocol: string;
  brandName: string;
  storeName: string;
  requestedByName: string;
  reason?: string;
}

interface HeaderProps {
  activeTab: TabId;
  onSwitchTab: (tab: TabId) => void;
  approvedCount: number;
  brandsCount: number;
  theme: ThemeMode;
  userProfile: UserProfileData;
  activeTeamName?: string | null;
  pendingDeleteRequestsCount?: number;
  pendingDeleteRequests?: PendingDeleteRequestItem[];
  onOpenPendingDeleteRequests?: () => void;
  onOpenDeleteRequestClaim?: (claimId: string) => void;
  onToggleTheme: () => void;
  onOpenAccountModal: () => void;
  onOpenBrandModal: () => void;
  onOpenClaimModal: () => void;
  onOpenShortcutsModal?: () => void;
  showDevOwnerButton?: boolean;
  isInspectingTeam?: boolean;
  onOpenDevOwnerPanel?: () => void;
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
  pendingDeleteRequests = [],
  onOpenPendingDeleteRequests,
  onOpenDeleteRequestClaim,
  onToggleTheme,
  onOpenAccountModal,
  onOpenBrandModal,
  onOpenClaimModal,
  onOpenShortcutsModal,
  showDevOwnerButton = false,
  isInspectingTeam = false,
  onOpenDevOwnerPanel,
}) => {
  const navItems: Array<{ id: TabId; label: string; shortLabel?: string; count?: number }> = [
    { id: 'dashboard', label: 'Painel', shortLabel: 'Painel' },
    { id: 'approved', label: 'Aprovadas', count: approvedCount },
    { id: 'brands', label: 'Marcas', count: brandsCount },
    { id: 'report', label: 'Relatório' },
  ];

  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isBellOpen, setIsBellOpen] = useState(false);
  const bellRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [userProfile.photoUrl]);

  useEffect(() => {
    if (!isBellOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (bellRef.current && !bellRef.current.contains(event.target as Node)) {
        setIsBellOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsBellOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isBellOpen]);

  useEffect(() => {
    if (pendingDeleteRequestsCount === 0) {
      setIsBellOpen(false);
    }
  }, [pendingDeleteRequestsCount]);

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

  const effectiveDeleteCount =
    pendingDeleteRequests.length > 0
      ? pendingDeleteRequests.length
      : pendingDeleteRequestsCount;

  return (
    <header className="sticky top-0 z-40 px-3 sm:px-6 lg:px-8 pt-[max(0.625rem,env(safe-area-inset-top))] sm:pt-3 pb-1.5 no-print">
      <div className="max-w-[1440px] mx-auto liquid-glass px-3.5 sm:px-5 h-14 sm:h-16 flex items-center justify-between gap-3 md:gap-6">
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
                aria-current={isActive ? 'page' : undefined}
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
          {effectiveDeleteCount > 0 && onOpenPendingDeleteRequests && (
            <div ref={bellRef} className="relative">
              <button
                type="button"
                aria-expanded={isBellOpen}
                aria-haspopup="dialog"
                onClick={() => {
                  if (pendingDeleteRequests.length > 0) {
                    setIsBellOpen((v) => !v);
                  } else {
                    onOpenPendingDeleteRequests();
                  }
                }}
                title={`${effectiveDeleteCount} solicitação(ões) de exclusão pendente(s)`}
                aria-label={`${effectiveDeleteCount} solicitações de exclusão pendentes`}
                className={`px-2.5 py-2 rounded-[11px] border text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition ${
                  isBellOpen
                    ? 'bg-rose-500/22 border-rose-400/55 text-rose-800 dark:text-rose-100 shadow-sm'
                    : 'bg-rose-500/12 hover:bg-rose-500/20 border-rose-400/35 text-rose-700 dark:text-rose-200'
                }`}
              >
                <Bell className="w-4 h-4" />
                <span className="tabular-nums">{effectiveDeleteCount}</span>
              </button>

              {isBellOpen && pendingDeleteRequests.length > 0 && (
                <div
                  role="dialog"
                  aria-label="Solicitações de exclusão pendentes"
                  className="liquid-glass-popover fixed sm:absolute inset-x-3 sm:inset-x-auto sm:right-0 top-[calc(max(0.625rem,env(safe-area-inset-top))+4.25rem)] sm:top-[calc(100%+10px)] z-50 sm:w-[340px] p-3.5 space-y-2.5 modal-panel-animate"
                >
                  <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-300/35 dark:border-white/10">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-7 h-7 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-300 flex items-center justify-center shrink-0">
                        <Trash2 className="w-3.5 h-3.5" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          Exclusões pendentes
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          {pendingDeleteRequests.length} aguardando autorização
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-0.5">
                    {pendingDeleteRequests.slice(0, 6).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setIsBellOpen(false);
                          if (onOpenDeleteRequestClaim) {
                            onOpenDeleteRequestClaim(item.id);
                          } else {
                            onOpenPendingDeleteRequests();
                          }
                        }}
                        className="w-full text-left p-2.5 rounded-xl bg-white/55 dark:bg-white/5 hover:bg-white/85 dark:hover:bg-white/10 border border-white/60 dark:border-white/10 transition flex items-start justify-between gap-2 group"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="flex items-center gap-1.5 text-xs">
                            <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                              {item.protocol}
                            </span>
                            <span className="text-slate-400">·</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                              {item.brandName}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                            {item.storeName} · Por {item.requestedByName}
                          </p>
                          {item.reason && (
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 line-clamp-1 italic">
                              &ldquo;{item.reason}&rdquo;
                            </p>
                          )}
                        </div>
                        <ExternalLink className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-600 dark:group-hover:text-sky-300 shrink-0 mt-0.5 transition-colors" />
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setIsBellOpen(false);
                      onOpenPendingDeleteRequests();
                    }}
                    className="w-full apple-btn-secondary py-2 px-3 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center justify-center gap-1.5"
                  >
                    <span>Filtrar todas no painel</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          )}
          <PWAInstallButton compact />

          {showDevOwnerButton && onOpenDevOwnerPanel && (
            <button
              type="button"
              onClick={onOpenDevOwnerPanel}
              title="Painel do Proprietário / DEV (Equipes, Lojas e Usuários)"
              aria-label="Abrir Painel do Proprietário / DEV"
              className={`apple-btn-secondary px-2 lg:px-2.5 py-2 text-xs font-bold flex items-center gap-1 whitespace-nowrap shrink-0 transition-all ${
                isInspectingTeam
                  ? 'border-sky-400/60 bg-sky-500/18 text-sky-700 dark:text-sky-200 shadow-sm shadow-sky-500/15'
                  : 'text-indigo-700 dark:text-indigo-300 border-indigo-400/35 hover:border-indigo-400/60'
              }`}
            >
              <Shield className="w-4 h-4 shrink-0" />
              <span className="hidden lg:inline">DEV</span>
            </button>
          )}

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
