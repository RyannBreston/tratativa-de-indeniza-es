import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-4 inset-x-3 md:inset-x-auto md:left-4 z-50 no-print flex items-center gap-2 rounded-2xl px-3.5 py-2.5 text-xs font-semibold text-amber-950 dark:text-amber-100 bg-amber-100/95 dark:bg-amber-950/90 backdrop-blur-xl border border-amber-400/60 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-700 dark:text-amber-400" />
      <span className="leading-snug">Modo offline — alterações salvas localmente até reconectar</span>
    </div>
  );
};
