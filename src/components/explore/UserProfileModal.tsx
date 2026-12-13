import React from 'react';
import {
  BadgeCheck,
  Ban,
  Clock,
  ExternalLink,
  Lock,
  MessageCircle,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';

interface UserProfileModalProps {
  userId: string | null;
  onClose: () => void;
}

export function UserProfileModal({ userId, onClose }: UserProfileModalProps) {
  const {
    currentUser,
    usersById,
    follows,
    followRequests,
    blockedUsers,
    sparks,
    followUser,
    unfollowUser,
    toggleBlockUser,
    openOrCreateDirectChat,
  } = useApp();

  if (!userId || !currentUser) return null;
  const user = usersById[userId];
  if (!user) return null;

  const isMe = user.id === currentUser.id;
  const iFollow = follows.some(
    (f) => f.follower_id === currentUser.id && f.following_id === user.id
  );
  const followsMe = follows.some(
    (f) => f.follower_id === user.id && f.following_id === currentUser.id
  );
  const requested = followRequests.some(
    (r) =>
      r.requester_id === currentUser.id &&
      r.target_id === user.id &&
      r.status === 'pending'
  );
  const isBlocked = blockedUsers.some(
    (b) => b.blocker_id === currentUser.id && b.blocked_id === user.id
  );
  const followersCount = follows.filter((f) => f.following_id === user.id).length;
  const followingCount = follows.filter((f) => f.follower_id === user.id).length;
  const userSparks = sparks.filter((s) => s.author_id === user.id);
  const canViewPrivate = !user.is_private || iFollow || isMe;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] max-h-[90dvh] overflow-y-auto space-y-5 shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-400">@{user.handle}</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close profile"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Profile Identity */}
        <div className="flex items-center gap-4">
          <img
            src={user.avatar_url || getUserAvatarFallback(user.handle)}
            alt={user.display_name}
            referrerPolicy="no-referrer"
            className="w-20 h-20 rounded-full object-cover border-2 border-violet-500/40 shrink-0"
          />
          <div className="min-w-0 space-y-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <h2 className="text-lg font-extrabold text-white truncate">{user.display_name}</h2>
              {user.is_verified && <BadgeCheck className="w-4 h-4 text-blue-400 shrink-0" />}
              {user.is_private && <Lock className="w-3.5 h-3.5 text-zinc-400 shrink-0" />}
            </div>
            <div className="text-xs text-zinc-400">
              {user.vibe}
              {iFollow && followsMe ? ' · Mutual' : ''}
            </div>
            <div className="flex items-center gap-4 text-xs pt-1">
              <span>
                <b className="text-white font-mono-num">{followersCount}</b>{' '}
                <span className="text-zinc-400">followers</span>
              </span>
              <span>
                <b className="text-white font-mono-num">{followingCount}</b>{' '}
                <span className="text-zinc-400">following</span>
              </span>
              <span>
                <b className="text-white font-mono-num">{userSparks.length}</b>{' '}
                <span className="text-zinc-400">sparks</span>
              </span>
            </div>
          </div>
        </div>

        {user.bio && <p className="text-sm text-zinc-200 leading-relaxed">{user.bio}</p>}

        {user.links && user.links.length > 0 && (
          <div className="flex flex-wrap gap-3">
            {user.links.map((lnk, idx) => (
              <a
                key={idx}
                href={lnk.startsWith('http') ? lnk : `https://${lnk}`}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-fuchsia-400 hover:underline inline-flex items-center gap-1"
              >
                <ExternalLink className="w-3 h-3" />
                <span>{lnk.replace(/^https?:\/\//, '')}</span>
              </a>
            ))}
          </div>
        )}

        {user.profile_song && (
          <div className="space-y-1.5">
            <div className="text-[11px] font-bold text-zinc-400">Profile Anthem</div>
            <MusicMessageBubble track={user.profile_song} compact />
          </div>
        )}

        {!isMe && (
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => (iFollow || requested ? unfollowUser(user.id) : followUser(user.id))}
              className={`flex-1 py-2.5 px-4 rounded-2xl text-xs font-bold flex items-center justify-center gap-1.5 ${
                iFollow
                  ? 'bg-white/10 text-zinc-200'
                  : requested
                  ? 'bg-amber-500/20 text-amber-300'
                  : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
              }`}
            >
              {iFollow ? (
                <>
                  <UserCheck className="w-4 h-4" />
                  <span>Following</span>
                </>
              ) : requested ? (
                <>
                  <Clock className="w-4 h-4" />
                  <span>Requested</span>
                </>
              ) : (
                <>
                  <UserPlus className="w-4 h-4" />
                  <span>{user.is_private ? 'Request Follow' : 'Follow'}</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={async () => {
                await openOrCreateDirectChat(user.id);
                onClose();
              }}
              className="flex-1 py-2.5 px-4 rounded-2xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4 text-fuchsia-400" />
              <span>Message</span>
            </button>
            <button
              type="button"
              onClick={() => toggleBlockUser(user.id)}
              title={isBlocked ? 'Unblock' : 'Block'}
              className="p-2.5 rounded-2xl bg-rose-500/10 hover:bg-rose-500/20 text-rose-400"
            >
              <Ban className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Sparks Grid */}
        <div className="space-y-2 pt-2 border-t border-white/10">
          <div className="text-xs font-bold text-zinc-300">Sparks</div>
          {!canViewPrivate ? (
            <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-6 text-center space-y-1">
              <Lock className="w-6 h-6 text-zinc-500 mx-auto" />
              <div className="text-xs font-bold text-zinc-300">This account is private</div>
              <div className="text-[11px] text-zinc-500">Follow to see their Spark posts.</div>
            </div>
          ) : userSparks.length === 0 ? (
            <div className="rounded-2xl bg-[#0c0e14] border border-white/5 p-6 text-center text-xs text-zinc-500">
              No Spark posts yet.
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-1.5">
              {userSparks.map((s) => (
                <img
                  key={s.id}
                  src={s.image_url}
                  alt={s.caption || 'Spark'}
                  referrerPolicy="no-referrer"
                  className="w-full aspect-square rounded-xl object-cover border border-white/10"
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
