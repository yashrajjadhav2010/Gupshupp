import React, { useMemo, useState } from 'react';
import {
  Clock,
  Lock,
  MessageCircle,
  Search,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { INTEREST_OPTIONS } from '../../lib/constants';
import { getUserAvatarFallback } from '../../services/avatarService';
import { UserProfile } from '../../types';
import { NotesFeed } from '../notes/NotesFeed';
import { NoteViewerModal } from '../notes/NoteViewerModal';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface ExploreProps {
  onViewProfile: (userId: string) => void;
}

export function Explore({ onViewProfile }: ExploreProps) {
  const {
    currentUser,
    users,
    follows,
    followRequests,
    blockedUsers,
    onlineUserIds,
    followUser,
    unfollowUser,
    openOrCreateDirectChat,
  } = useApp();

  const [query, setQuery] = useState('');
  const [selectedInterest, setSelectedInterest] = useState('All');
  const [selectedNoteUser, setSelectedNoteUser] = useState<UserProfile | null>(null);

  const blockedIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      blockedUsers
        .filter((b) => b.blocker_id === currentUser.id)
        .map((b) => b.blocked_id)
    );
  }, [blockedUsers, currentUser]);

  const filteredUsers = useMemo(() => {
    if (!currentUser) return [];
    const q = query.trim().toLowerCase();

    return users.filter((u) => {
      if (u.id === currentUser.id || !u.onboarding_completed) return false;
      if (blockedIds.has(u.id)) return false;

      if (selectedInterest !== 'All' && !u.interests?.includes(selectedInterest)) {
        return false;
      }

      if (!q) return true;
      return (
        u.display_name.toLowerCase().includes(q) ||
        u.handle.toLowerCase().includes(q) ||
        u.bio.toLowerCase().includes(q) ||
        u.interests?.some((i) => i.toLowerCase().includes(q))
      );
    });
  }, [blockedIds, currentUser, query, selectedInterest, users]);

  if (!currentUser) return null;

  return (
    <div className="flex-1 h-full bg-[#08090f] overflow-y-auto pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-8">
      <div className="max-w-5xl mx-auto px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4 sm:p-6 space-y-5 sm:space-y-6">
        {/* Header & Search */}
        <div className="space-y-3.5">
          <div>
            <h1 className="text-2xl font-extrabold text-white tracking-tight">Explore</h1>
            <p className="text-xs text-zinc-400 mt-0.5">
              Discover people, 24h Notes, and shared interests across GupShup.
            </p>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-zinc-500 absolute left-4 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search people by name, @handle, or interest..."
              className="w-full pl-11 pr-4 py-3 rounded-2xl bg-[#11121A] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>

        {/* 24h Notes Feed */}
        <NotesFeed onSelectNoteUser={(u) => setSelectedNoteUser(u)} />

        {/* Category Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setSelectedInterest('All')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
              selectedInterest === 'All'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                : 'bg-[#11121A] border border-white/10 text-zinc-300 hover:bg-white/5'
            }`}
          >
            All People
          </button>
          {INTEREST_OPTIONS.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setSelectedInterest(item)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap shrink-0 transition-colors ${
                selectedInterest === item
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                  : 'bg-[#11121A] border border-white/10 text-zinc-300 hover:bg-white/5'
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        {/* People Grid */}
        {filteredUsers.length === 0 ? (
          <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center text-sm text-zinc-400">
            No people found matching your filter.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredUsers.map((u) => {
              const iFollow = follows.some(
                (f) => f.follower_id === currentUser.id && f.following_id === u.id
              );
              const followsMe = follows.some(
                (f) => f.follower_id === u.id && f.following_id === currentUser.id
              );
              const requested = followRequests.some(
                (r) =>
                  r.requester_id === currentUser.id &&
                  r.target_id === u.id &&
                  r.status === 'pending'
              );
              const isMutual = iFollow && followsMe;
              const isOnline = onlineUserIds.has(u.id) || u.is_online;

              return (
                <div
                  key={u.id}
                  className="rounded-2xl bg-[#11121A] border border-white/10 hover:border-white/20 p-4 flex flex-col justify-between gap-4 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => onViewProfile(u.id)}
                    className="text-left space-y-3"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={u.avatar_url || getUserAvatarFallback(u.handle)}
                            alt={u.display_name}
                            referrerPolicy="no-referrer"
                            className="w-12 h-12 rounded-full object-cover border border-white/10"
                          />
                          {isOnline && (
                            <span className="absolute bottom-0 right-0 w-3 h-3 rounded-full bg-[#22c55e] border-2 border-[#11121A]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate flex items-center gap-1">
                            <span className="truncate">{u.display_name}</span>
                            <VerificationBadge tier={getUserVerificationTier(u)} size="sm" />
                            {u.is_private && <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
                          </div>
                          <div className="text-xs text-zinc-400 truncate">
                            @{u.handle} · {u.vibe}
                          </div>
                        </div>
                      </div>
                    </div>

                    {u.bio && <p className="text-xs text-zinc-300 line-clamp-2">{u.bio}</p>}

                    <div className="text-[11px] text-zinc-400 truncate">
                      {isMutual ? 'Mutual connection · ' : ''}
                      {u.interests?.slice(0, 3).join(' · ')}
                    </div>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        iFollow || requested ? unfollowUser(u.id) : followUser(u.id)
                      }
                      className={`flex-1 min-h-[42px] py-2 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-95 transition-all ${
                        iFollow
                          ? 'bg-white/10 hover:bg-white/15 text-zinc-200'
                          : requested
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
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
                          <span>{u.is_private ? 'Request' : 'Follow'}</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => openOrCreateDirectChat(u.id)}
                      className="min-h-[42px] py-2 px-3.5 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 text-xs font-semibold flex items-center gap-1.5 active:scale-95 transition-all"
                    >
                      <MessageCircle className="w-3.5 h-3.5 text-fuchsia-400" />
                      <span>Chat</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <NoteViewerModal
        user={selectedNoteUser}
        onClose={() => setSelectedNoteUser(null)}
        onViewProfile={onViewProfile}
      />
    </div>
  );
}
