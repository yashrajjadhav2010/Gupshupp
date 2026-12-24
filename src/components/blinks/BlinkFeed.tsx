import React, { useEffect, useMemo, useRef } from 'react';
import { Cake, Loader2, Plus, Star } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { canViewerSeeBirthday, getBirthdayStatus } from '../../lib/birthdays';
import { canViewerSeeBlink, isCloseFriendsBlink } from '../../lib/blinkExtras';
import { getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { BlinkStory } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface BlinkFeedProps {
  onOpenCreator: () => void;
  onOpenViewer: (authorId: string) => void;
}

export const BlinkFeed = React.memo(function BlinkFeed({
  onOpenCreator,
  onOpenViewer,
}: BlinkFeedProps) {
  const {
    currentUser,
    usersById,
    follows,
    blinks,
    isUserOnline,
    hasMoreBlinks,
    loadingMoreBlinks,
    loadMoreBlinks,
  } = useApp();

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = scrollContainerRef.current;
    const sentinel = sentinelRef.current;
    if (!root || !sentinel || !hasMoreBlinks) return;

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting && hasMoreBlinks && !loadingMoreBlinks) {
            loadMoreBlinks();
          }
        }
      },
      {
        root,
        rootMargin: '0px 80px 0px 0px',
        threshold: 0.1,
      }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMoreBlinks, loadingMoreBlinks, loadMoreBlinks, blinks.length]);

  const { byAuthor, myBlinks, myHasCloseFriends, otherAuthors, followingIds } = useMemo(() => {
    const empty = {
      byAuthor: new Map<string, BlinkStory[]>(),
      myBlinks: [] as BlinkStory[],
      myHasCloseFriends: false,
      otherAuthors: [] as string[],
      followingIds: new Set<string>(),
    };
    if (!currentUser) return empty;
    const now = new Date();
    const mutedSet = new Set(currentUser.vault_settings?.mutedUserIds || []);
    const followSet = getFollowingIdSet(follows, currentUser.id);
    const map = new Map<string, BlinkStory[]>();
    for (const b of blinks) {
      if (
        !mutedSet.has(b.author_id) &&
        new Date(b.expires_at) > now &&
        canViewerSeeBlink(b, currentUser.id, usersById[b.author_id], followSet, usersById)
      ) {
        const list = map.get(b.author_id) || [];
        list.push(b);
        map.set(b.author_id, list);
      }
    }
    const mine = map.get(currentUser.id) || [];
    return {
      byAuthor: map,
      myBlinks: mine,
      myHasCloseFriends: mine.some((b) => isCloseFriendsBlink(b)),
      otherAuthors: Array.from(map.keys()).filter((id) => id !== currentUser.id),
      followingIds: followSet,
    };
  }, [blinks, currentUser, follows, usersById]);

  if (!currentUser) return null;

  return (
    <div className="px-4 py-2 border-b border-white/5">
      <div
        ref={scrollContainerRef}
        className="flex items-center gap-3.5 overflow-x-auto no-scrollbar py-1"
      >
        {/* Current User's Blink Ring / Add Story */}
        <div className="flex flex-col items-center gap-1 shrink-0 group">
          <div className="relative">
            <button
              type="button"
              onClick={() =>
                myBlinks.length > 0 ? onOpenViewer(currentUser.id) : onOpenCreator()
              }
              className={`w-[60px] h-[60px] sm:w-14 sm:h-14 rounded-full p-[2.5px] transition-transform duration-200 active:scale-95 group-hover:scale-105 ${
                myBlinks.length > 0
                  ? myHasCloseFriends
                    ? 'bg-gradient-to-tr from-emerald-400 via-green-500 to-teal-400'
                    : 'bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-amber-400'
                  : 'bg-white/10'
              }`}
            >
              <img
                src={optimizeCloudinaryUrl(
                  currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
                  { width: 140 }
                )}
                alt="Your Blink"
                loading="lazy"
                decoding="async"
                referrerPolicy="no-referrer"
                className="w-full h-full rounded-full object-cover border-2 border-[#09090b]"
              />
            </button>
            <button
              type="button"
              onClick={onOpenCreator}
              title="Add Blink"
              aria-label="Add Blink"
              className="absolute -bottom-0.5 -right-0.5 w-6 h-6 sm:w-5 sm:h-5 rounded-full bg-gradient-to-r from-violet-600 to-fuchsia-600 border-2 border-[#09090b] text-white flex items-center justify-center active:scale-90 hover:scale-110 transition-transform"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
          <span className="text-[11px] text-zinc-400 font-medium">Your Blink</span>
        </div>

        {/* Friends' Blinks */}
        {otherAuthors.map((authorId) => {
          const author = usersById[authorId];
          const stories = byAuthor.get(authorId) || [];
          const hasUnseen = stories.some(
            (s) => !s.viewers_data?.some((v) => v.userId === currentUser.id)
          );
          const hasCloseFriendsStory = stories.some((s) => isCloseFriendsBlink(s));
          const isOnline = isUserOnline(author || authorId);
          const isBirthdayToday = Boolean(
            author &&
              canViewerSeeBirthday(author, currentUser.id, followingIds) &&
              getBirthdayStatus(author.vault_settings?.birthday?.date)?.isToday
          );

          return (
            <button
              key={authorId}
              type="button"
              onClick={() => onOpenViewer(authorId)}
              className="flex flex-col items-center gap-1 shrink-0 group active:scale-95 transition-transform"
            >
              <div className="relative">
                <div
                  className={`w-[60px] h-[60px] sm:w-14 sm:h-14 rounded-full p-[2.5px] transition-transform duration-200 group-hover:scale-105 ${
                    isBirthdayToday
                      ? 'bg-gradient-to-tr from-amber-400 via-fuchsia-500 to-violet-500 shadow-md shadow-amber-900/30'
                      : hasCloseFriendsStory && hasUnseen
                      ? 'bg-gradient-to-tr from-emerald-400 via-green-500 to-teal-400 shadow-md shadow-emerald-900/40'
                      : hasUnseen
                      ? 'bg-gradient-to-tr from-violet-500 via-fuchsia-500 to-pink-500 shadow-md shadow-fuchsia-900/30'
                      : hasCloseFriendsStory
                      ? 'bg-emerald-700/70'
                      : 'bg-zinc-700'
                  }`}
                >
                  <img
                    src={optimizeCloudinaryUrl(
                      author?.avatar_url || getUserAvatarFallback(author?.handle || 'user'),
                      { width: 140 }
                    )}
                    alt={author?.display_name || 'User'}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-full h-full rounded-full object-cover border-2 border-[#09090b]"
                  />
                </div>
                {isBirthdayToday ? (
                  <span
                    title="Birthday Today!"
                    className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-amber-400 border-2 border-[#09090b] flex items-center justify-center"
                  >
                    <Cake className="w-2.5 h-2.5 text-zinc-950" />
                  </span>
                ) : hasCloseFriendsStory ? (
                  <span
                    title="Close Friends Blink"
                    className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-emerald-500 border-2 border-[#09090b] flex items-center justify-center"
                  >
                    <Star className="w-2.5 h-2.5 text-zinc-950 fill-zinc-950" />
                  </span>
                ) : (
                  isOnline && (
                    <span className="absolute bottom-0.5 right-0.5 w-3 h-3 rounded-full bg-[#22c55e] border-2 border-[#09090b]" />
                  )
                )}
              </div>
              <span className="text-[11px] text-zinc-300 max-w-[70px] truncate inline-flex items-center gap-0.5">
                <span className="truncate">{author?.display_name?.split(' ')[0] || 'Friend'}</span>
                <VerificationBadge tier={getUserVerificationTier(author)} size="xs" />
              </span>
            </button>
          );
        })}

        {/* Lazy Scroll Sentinel for Remaining Blinks */}
        {hasMoreBlinks && (
          <div
            ref={sentinelRef}
            className="shrink-0 w-10 h-14 flex items-center justify-center text-zinc-500"
          >
            {loadingMoreBlinks && <Loader2 className="w-4 h-4 animate-spin text-fuchsia-400" />}
          </div>
        )}
      </div>
    </div>
  );
});
