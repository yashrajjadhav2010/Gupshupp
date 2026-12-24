import React, { useEffect, useMemo, useState } from 'react';
import { Clock, Heart, Search, UserCheck, UserPlus, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { SparkPost, UserProfile } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface SparkLikesModalProps {
  spark: SparkPost | null;
  onClose: () => void;
  onViewProfile: (userId: string) => void;
}

export function SparkLikesModal({ spark, onClose, onViewProfile }: SparkLikesModalProps) {
  const { currentUser, usersById, follows, followRequests, followUser, unfollowUser } = useApp();
  const [query, setQuery] = useState('');
  const [busyUserIds, setBusyUserIds] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setQuery('');
  }, [spark?.id]);

  const followingIds = useMemo(
    () => (currentUser ? getFollowingIdSet(follows, currentUser.id) : new Set<string>()),
    [currentUser, follows]
  );

  const requestedIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      followRequests
        .filter((r) => r.requester_id === currentUser.id && r.status === 'pending')
        .map((r) => r.target_id)
    );
  }, [currentUser, followRequests]);

  const likers = useMemo(() => {
    if (!spark) return [];
    const seen = new Set<string>();
    const uniqueIds: string[] = [];
    for (const uid of spark.likes) {
      if (!uid || seen.has(uid)) continue;
      seen.add(uid);
      uniqueIds.push(uid);
    }

    const entries = uniqueIds.map((uid) => {
      const user: UserProfile | undefined = usersById[uid];
      const isMe = uid === currentUser?.id;
      const displayName = user?.display_name || (isMe ? currentUser?.display_name : '') || 'Tashaan User';
      const handle = user?.handle || (isMe ? currentUser?.handle : '') || '';
      return { uid, user, isMe, displayName, handle };
    });

    entries.sort((a, b) => {
      if (a.isMe && !b.isMe) return -1;
      if (b.isMe && !a.isMe) return 1;
      const aFollow = followingIds.has(a.uid) ? 1 : 0;
      const bFollow = followingIds.has(b.uid) ? 1 : 0;
      if (aFollow !== bFollow) return bFollow - aFollow;
      return a.displayName.localeCompare(b.displayName);
    });

    const trimmed = query.trim().toLowerCase();
    if (!trimmed) return entries;
    return entries.filter(
      (entry) =>
        entry.displayName.toLowerCase().includes(trimmed) ||
        entry.handle.toLowerCase().includes(trimmed)
    );
  }, [currentUser, followingIds, query, spark, usersById]);

  if (!spark || !currentUser) return null;

  const handleToggleFollow = async (targetUserId: string, activeRelation: boolean) => {
    if (busyUserIds[targetUserId]) return;
    setBusyUserIds((prev) => ({ ...prev, [targetUserId]: true }));
    try {
      if (activeRelation) {
        await unfollowUser(targetUserId);
      } else {
        await followUser(targetUserId);
      }
    } finally {
      setBusyUserIds((prev) => {
        const next = { ...prev };
        delete next[targetUserId];
        return next;
      });
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Spark likes"
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[82dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Heart className="w-4 h-4 text-rose-400 fill-rose-400 shrink-0" />
            <span>Likes</span>
            <span className="text-xs font-mono-num text-zinc-400">{spark.likes.length}</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close likes"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search bar when list has more than 4 likes */}
        {spark.likes.length > 4 && (
          <div className="px-4 py-2.5 border-b border-white/[0.08] bg-[#0d0e16] shrink-0">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search people who liked..."
                className="w-full min-h-[38px] bg-white/[0.05] border border-white/10 rounded-xl pl-8 pr-3 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-400/50"
              />
            </div>
          </div>
        )}

        {/* Likers List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-1.5">
          {likers.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-xs font-semibold text-zinc-300">
                {query.trim() ? 'No matching users found' : 'No likes yet'}
              </p>
              <p className="text-[11px] text-zinc-500">
                {query.trim()
                  ? 'Try searching a different name or handle.'
                  : 'People who like this Spark will appear here.'}
              </p>
            </div>
          ) : (
            likers.map(({ uid, user, isMe, displayName, handle }) => {
              const iFollow = followingIds.has(uid);
              const requested = requestedIds.has(uid);
              const isBusy = Boolean(busyUserIds[uid]);

              return (
                <div
                  key={uid}
                  className="w-full min-h-[54px] px-3 py-2 rounded-2xl bg-[#0c0e14] border border-white/[0.06] flex items-center justify-between gap-2.5"
                >
                  <button
                    type="button"
                    disabled={!user}
                    onClick={() => {
                      if (!user) return;
                      onClose();
                      onViewProfile(uid);
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left group disabled:cursor-default"
                  >
                    <img
                      src={user?.avatar_url || getUserAvatarFallback(handle || uid)}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-xs font-bold text-white truncate group-hover:underline">
                          {displayName}
                        </span>
                        {isMe && (
                          <span className="text-[11px] text-zinc-400 font-medium shrink-0">
                            (You)
                          </span>
                        )}
                        <VerificationBadge tier={getUserVerificationTier(user)} size="xs" />
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {handle ? `@${handle}` : 'Tashaan member'}
                      </div>
                    </div>
                  </button>

                  {!isMe && user && (
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleToggleFollow(uid, iFollow || requested)}
                      className={`min-h-[36px] px-3 py-1.5 rounded-xl text-[11px] font-bold inline-flex items-center gap-1.5 shrink-0 active:scale-95 transition-all disabled:opacity-60 ${
                        iFollow
                          ? 'bg-white/10 hover:bg-white/15 text-zinc-200 border border-white/10'
                          : requested
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 text-white shadow-sm shadow-fuchsia-950/30'
                      }`}
                    >
                      {iFollow ? (
                        <>
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>Following</span>
                        </>
                      ) : requested ? (
                        <>
                          <Clock className="w-3.5 h-3.5" />
                          <span>Requested</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Follow</span>
                        </>
                      )}
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
