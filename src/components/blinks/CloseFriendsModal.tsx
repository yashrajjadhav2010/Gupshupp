import React, { useMemo, useState } from 'react';
import { Check, Search, Star, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface CloseFriendsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CloseFriendsModal({ isOpen, onClose }: CloseFriendsModalProps) {
  const { currentUser, users, follows, toggleCloseFriend } = useApp();
  const [search, setSearch] = useState('');

  const closeFriendsSet = useMemo(
    () => new Set(currentUser?.vault_settings?.closeFriendsIds || []),
    [currentUser?.vault_settings?.closeFriendsIds]
  );

  const followingSet = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      follows.filter((f) => f.follower_id === currentUser.id).map((f) => f.following_id)
    );
  }, [currentUser, follows]);

  const candidates = useMemo(() => {
    if (!currentUser) return [];
    const q = search.trim().toLowerCase();
    return users
      .filter((u) => {
        if (u.id === currentUser.id) return false;
        if (!q) return true;
        return (
          u.display_name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aCf = closeFriendsSet.has(a.id) ? 1 : 0;
        const bCf = closeFriendsSet.has(b.id) ? 1 : 0;
        if (aCf !== bCf) return bCf - aCf;
        const aFol = followingSet.has(a.id) ? 1 : 0;
        const bFol = followingSet.has(b.id) ? 1 : 0;
        if (aFol !== bFol) return bFol - aFol;
        return a.display_name.localeCompare(b.display_name);
      });
  }, [closeFriendsSet, currentUser, followingSet, search, users]);

  if (!isOpen || !currentUser) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[84dvh] shadow-2xl space-y-4"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-500/20 border border-emerald-500/40 flex items-center justify-center">
              <Star className="w-4 h-4 text-emerald-400 fill-emerald-400" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white">Close Friends</h2>
              <p className="text-[11px] text-zinc-400">
                <span className="font-mono-num text-emerald-400 font-semibold">
                  {closeFriendsSet.size}
                </span>{' '}
                {closeFriendsSet.size === 1 ? 'person' : 'people'} can see your green-ring Blinks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Close Friends"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search friends by name or @handle..."
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 min-h-0">
          {candidates.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No matching people found.
            </div>
          ) : (
            candidates.map((u) => {
              const selected = closeFriendsSet.has(u.id);
              return (
                <button
                  key={u.id}
                  type="button"
                  onClick={() => void toggleCloseFriend(u.id)}
                  className={`w-full min-h-[54px] px-3 py-2 rounded-2xl border flex items-center justify-between gap-3 text-left transition-colors ${
                    selected
                      ? 'bg-emerald-500/12 border-emerald-500/35'
                      : 'bg-[#0c0e14] border-white/[0.06] hover:bg-white/[0.04]'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <img
                      src={u.avatar_url || getUserAvatarFallback(u.handle)}
                      alt={u.display_name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white flex items-center gap-1 min-w-0">
                        <span className="truncate">{u.display_name}</span>
                        <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        @{u.handle}
                        {followingSet.has(u.id) ? ' · Following' : ''}
                      </div>
                    </div>
                  </div>
                  <span
                    className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                      selected
                        ? 'bg-emerald-500 border-emerald-400 text-zinc-950'
                        : 'border-white/25 text-transparent'
                    }`}
                  >
                    <Check className="w-3.5 h-3.5 stroke-[3]" />
                  </span>
                </button>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-2xl bg-gradient-to-r from-emerald-600 to-teal-600 text-white text-xs font-bold active:scale-[0.99] transition-transform"
        >
          Done
        </button>
      </div>
    </div>
  );
}
