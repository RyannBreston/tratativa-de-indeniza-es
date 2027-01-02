import React from 'react';
import { AlertTriangle, CheckCircle2, Info, X, XCircle } from 'lucide-react';
import type { ToastItem } from '../types/indemnity';

interface ToastContainerProps {
  toasts: ToastItem[];
  onDismiss: (id: string) => void;
}

export const ToastContainer: React.FC<ToastContainerProps> = ({ toasts, onDismiss }) => {
  const toneMap: Record<
    ToastItem['type'],
    { container: string; iconWrap: string; icon: React.ReactNode }
  > = {
    success: {
      container: 'ring-1 ring-emerald-500/45 text-emerald-950 dark:text-emerald-50',
      iconWrap: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300',
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
    error: {
      container: 'ring-1 ring-rose-500/50 text-rose-950 dark:text-rose-50',
      iconWrap: 'bg-rose-500/15 text-rose-700 dark:text-rose-300',
      icon: <XCircle className="w-4 h-4" />,
    },
    warning: {
      container: 'ring-1 ring-amber-500/50 text-amber-950 dark:text-amber-50',
      iconWrap: 'bg-amber-500/15 text-amber-700 dark:text-amber-300',
      icon: <AlertTriangle className="w-4 h-4" />,
    },
    info: {
      container: 'ring-1 ring-sky-500/45 text-slate-900 dark:text-white',
      iconWrap: 'bg-sky-500/15 text-sky-700 dark:text-sky-300',
      icon: <Info className="w-4 h-4" />,
    },
  };

  return (
    <div
      aria-live="polite"
      className="toast-container fixed top-[max(1rem,env(safe-area-inset-top))] inset-x-3 sm:inset-x-auto sm:top-5 sm:right-5 z-[100] flex flex-col gap-2.5 sm:max-w-sm sm:w-full pointer-events-none"
    >
      {toasts.map((t) => {
        const tone = toneMap[t.type];
        return (
          <div
            key={t.id}
            role={t.type === 'error' ? 'alert' : 'status'}
            className={`pointer-events-auto liquid-glass-modal px-3.5 py-3 text-xs sm:text-sm font-medium ${tone.container} flex items-center justify-between gap-2.5 shadow-xl modal-panel-animate`}
          >
            <div className="flex items-center gap-2.5 min-w-0 flex-1">
              <span
                className={`w-7 h-7 rounded-xl flex items-center justify-center shrink-0 ${tone.iconWrap}`}
              >
                {tone.icon}
              </span>
              <span className="min-w-0 flex-1 leading-snug">{t.message}</span>
            </div>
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
                className="p-1.5 rounded-lg opacity-65 hover:opacity-100 hover:bg-slate-900/5 dark:hover:bg-white/10 transition shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
};
