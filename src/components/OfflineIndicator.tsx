import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 no-print flex items-center gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold text-amber-900 dark:text-amber-100 bg-amber-100/90 dark:bg-amber-950/85 backdrop-blur-xl border border-amber-400/50 shadow-lg"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
      <span>Modo offline — alterações salvas localmente até reconectar</span>
    </div>
  );
};
