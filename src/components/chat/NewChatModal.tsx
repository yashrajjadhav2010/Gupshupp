import React, { useState } from 'react';
import { Link2, Lock, MessageSquarePlus, Search, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface NewChatModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenJoinInvite?: () => void;
}

export function NewChatModal({ isOpen, onClose, onOpenJoinInvite }: NewChatModalProps) {
  const { currentUser, users, blockedUsers, openOrCreateDirectChat } = useApp();
  const [query, setQuery] = useState('');

  if (!isOpen || !currentUser) return null;

  const blockedIds = new Set(
    blockedUsers
      .filter((b) => b.blocker_id === currentUser.id)
      .map((b) => b.blocked_id)
  );

  const q = query.trim().toLowerCase();
  const candidates = users.filter((u) => {
    if (u.id === currentUser.id || !u.onboarding_completed || blockedIds.has(u.id)) {
      return false;
    }
    if (!q) return true;
    return (
      u.display_name.toLowerCase().includes(q) ||
      u.handle.toLowerCase().includes(q) ||
      u.vibe.toLowerCase().includes(q)
    );
  });

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 flex flex-col max-h-[82dvh] sm:max-h-[75dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <MessageSquarePlus className="w-4 h-4 text-fuchsia-400" />
            <span>New Message</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close new message"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative my-3">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name or @username..."
            autoFocus
            className="w-full min-h-[44px] pl-10 pr-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
          />
        </div>

        {onOpenJoinInvite && (
          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenJoinInvite();
            }}
            className="mb-3 w-full min-h-[42px] px-3 py-2 rounded-xl bg-violet-600/15 hover:bg-violet-600/25 border border-violet-500/30 text-xs font-semibold text-violet-200 flex items-center justify-between gap-2 transition-colors"
          >
            <span className="flex items-center gap-2">
              <Link2 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
              <span>Join Group via Invite Link or Code</span>
            </span>
            <span className="text-[11px] text-fuchsia-300">Open</span>
          </button>
        )}

        <div className="flex-1 overflow-y-auto space-y-1.5">
          {candidates.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No users match your search.
            </div>
          ) : (
            candidates.map((u) => (
              <button
                key={u.id}
                type="button"
                onClick={async () => {
                  await openOrCreateDirectChat(u.id);
                  onClose();
                }}
                className="w-full min-h-[56px] flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#0c0e14] hover:bg-white/5 active:scale-[0.99] border border-white/5 text-left transition-all"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={u.avatar_url || getUserAvatarFallback(u.handle)}
                    alt={u.display_name}
                    referrerPolicy="no-referrer"
                    className="w-10 h-10 rounded-full object-cover shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                      <span>{u.display_name}</span>
                      <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                      {u.is_private && <Lock className="w-3 h-3 text-zinc-400" />}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      @{u.handle} · {u.vibe}
                    </div>
                  </div>
                </div>
                <span className="text-xs font-semibold text-fuchsia-400 shrink-0">Chat</span>
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
