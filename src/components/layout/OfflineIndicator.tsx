import React from 'react';
import { WifiOff } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export function OfflineIndicator() {
  const { isOnlineNetwork } = useApp();
  if (isOnlineNetwork) return null;

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-2xl bg-amber-500/95 text-zinc-950 text-xs font-bold shadow-xl flex items-center gap-2 backdrop-blur-md">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>You are offline — messages will sync once reconnected</span>
    </div>
  );
}
