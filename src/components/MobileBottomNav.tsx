import React from 'react';
import {
  LayoutDashboard,
  CheckCircle2,
  Plus,
  Tag,
  BarChart3,
} from 'lucide-react';
import type { TabId } from '../types/indemnity';

interface MobileBottomNavProps {
  activeTab: TabId;
  approvedCount: number;
  brandsCount: number;
  overdueCount?: number;
  onSwitchTab: (tab: TabId) => void;
  onOpenClaimModal: () => void;
}

export const MobileBottomNav: React.FC<MobileBottomNavProps> = ({
  activeTab,
  approvedCount,
  brandsCount,
  overdueCount = 0,
  onSwitchTab,
  onOpenClaimModal,
}) => {
  const tabButtonClass = (isActive: boolean) =>
    `flex-1 min-w-0 min-h-[48px] py-1.5 px-1 rounded-xl flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium transition-transform active:scale-95 relative ${
      isActive
        ? 'text-sky-700 dark:text-sky-300 font-semibold'
        : 'text-slate-500 dark:text-slate-400 active:text-slate-900 dark:active:text-white'
    }`;

  const activeIndicator = (
    <span
      aria-hidden="true"
      className="absolute top-1 left-1/2 -translate-x-1/2 w-6 h-0.5 rounded-full bg-sky-600 dark:bg-sky-400"
    />
  );

  return (
    <nav
      aria-label="Navegação Mobile"
      className="mobile-bottom-nav fixed bottom-0 inset-x-0 z-40 md:hidden px-2 pt-1 pb-safe no-print"
    >
      <div className="max-w-lg mx-auto flex items-center justify-between gap-1">
        <button
          type="button"
          onClick={() => onSwitchTab('dashboard')}
          aria-current={activeTab === 'dashboard' ? 'page' : undefined}
          className={tabButtonClass(activeTab === 'dashboard')}
        >
          {activeTab === 'dashboard' && activeIndicator}
          <span className="relative">
            <LayoutDashboard className="w-5 h-5" />
            {overdueCount > 0 && (
              <span
                aria-label={`${overdueCount} tratativa(s) vencida(s)`}
                className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums"
              >
                {overdueCount > 99 ? '99+' : overdueCount}
              </span>
            )}
          </span>
          <span className="truncate">Painel</span>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('approved')}
          aria-current={activeTab === 'approved' ? 'page' : undefined}
          className={tabButtonClass(activeTab === 'approved')}
        >
          {activeTab === 'approved' && activeIndicator}
          <span className="relative">
            <CheckCircle2 className="w-5 h-5" />
            {approvedCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-emerald-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {approvedCount > 99 ? '99+' : approvedCount}
              </span>
            )}
          </span>
          <span className="truncate">Aprovadas</span>
        </button>

        <button
          type="button"
          onClick={onOpenClaimModal}
          aria-label="Nova Tratativa"
          className="apple-btn-primary -mt-4 w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 shadow-md ring-4 ring-white/90 dark:ring-slate-900/90"
        >
          <Plus className="w-5 h-5" />
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('brands')}
          aria-current={activeTab === 'brands' ? 'page' : undefined}
          className={tabButtonClass(activeTab === 'brands')}
        >
          {activeTab === 'brands' && activeIndicator}
          <span className="relative">
            <Tag className="w-5 h-5" />
            {brandsCount > 0 && (
              <span className="absolute -top-1.5 -right-2.5 px-1 min-w-[16px] h-4 rounded-full bg-sky-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {brandsCount > 99 ? '99+' : brandsCount}
              </span>
            )}
          </span>
          <span className="truncate">Marcas</span>
        </button>

        <button
          type="button"
          onClick={() => onSwitchTab('report')}
          aria-current={activeTab === 'report' ? 'page' : undefined}
          className={tabButtonClass(activeTab === 'report')}
        >
          {activeTab === 'report' && activeIndicator}
          <BarChart3 className="w-5 h-5" />
          <span className="truncate">Relatório</span>
        </button>
      </div>
    </nav>
  );
};
