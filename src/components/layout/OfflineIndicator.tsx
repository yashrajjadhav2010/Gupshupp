import React from 'react';
import { Loader2, WifiOff } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';

export function OfflineIndicator() {
  const { isOnlineNetwork, pendingOutboxCount, isSyncingOutbox } = useApp();

  if (isOnlineNetwork && !isSyncingOutbox) return null;

  if (isOnlineNetwork && isSyncingOutbox) {
    return (
      <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-2xl bg-emerald-500/95 text-zinc-950 text-xs font-bold shadow-xl flex items-center gap-2 backdrop-blur-md">
        <Loader2 className="w-4 h-4 animate-spin shrink-0" />
        <span>
          Back online — syncing {pendingOutboxCount > 0 ? pendingOutboxCount : ''} queued{' '}
          {pendingOutboxCount === 1 ? 'message' : 'messages'}...
        </span>
      </div>
    );
  }

  return (
    <div className="fixed top-3 left-1/2 -translate-x-1/2 z-[120] px-4 py-2 rounded-2xl bg-amber-500/95 text-zinc-950 text-xs font-bold shadow-xl flex items-center gap-2 backdrop-blur-md">
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>
        Offline — viewing saved chats
        {pendingOutboxCount > 0
          ? ` · ${pendingOutboxCount} queued to send`
          : ''}
      </span>
    </div>
  );
}
