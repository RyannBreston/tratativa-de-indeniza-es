import React from 'react';
import { X } from 'lucide-react';
import type { ToastItem } from '../types/indemnity';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  const colorMap: Record<ToastItem['type'], string> = {
    success:
      'border-emerald-400/50 bg-emerald-500/20 text-emerald-950 dark:text-emerald-100',
    error: 'border-rose-400/50 bg-rose-500/20 text-rose-950 dark:text-rose-100',
    warning:
      'border-amber-400/50 bg-amber-500/20 text-amber-950 dark:text-amber-100',
    info: 'border-sky-400/50 bg-sky-500/20 text-slate-900 dark:text-white',
  };

  return (
    <div className="toast-container fixed top-4 inset-x-3 sm:inset-x-auto sm:top-5 sm:right-5 z-[100] flex flex-col gap-2.5 sm:max-w-sm sm:w-full pointer-events-none">
      {toasts.map((t) => (
        <div
          key={t.id}
          role={t.type === 'error' ? 'alert' : 'status'}
          className={`pointer-events-auto liquid-glass-modal px-4 py-3 text-xs sm:text-sm font-medium border ${colorMap[t.type]} flex items-center justify-between gap-2.5 modal-panel-animate`}
        >
          <span className="min-w-0 flex-1 leading-snug">{t.message}</span>
          <div className="flex items-center gap-1.5 shrink-0">
            {t.action && (
              <button
                type="button"
                onClick={() => {
                  const fn = t.action?.onClick;
                  onDismiss(t.id);
                  fn?.();
                }}
                className="px-2.5 py-1 rounded-lg bg-slate-900/10 hover:bg-slate-900/20 dark:bg-white/15 dark:hover:bg-white/25 font-bold text-[11px] whitespace-nowrap transition-colors"
              >
                {t.action.label}
              </button>
            )}
            <button
              type="button"
              onClick={() => onDismiss(t.id)}
              aria-label="Fechar notificação"
              className="p-1 rounded-lg opacity-65 hover:opacity-100 transition-opacity shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};
