import React, { useMemo, useState } from 'react';
import { Edit3, Heart, MessageCircle, Music2, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { NOTE_THEMES } from '../../lib/constants';
import {
  canViewerSeeNote,
  formatNoteTimeLeft,
  getActiveNote,
  getLocallyLikedNoteIds,
} from '../../lib/notes';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { UserProfile } from '../../types';
import { MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { NoteComposerModal } from './NoteComposerModal';

interface NotesFeedProps {
  variant?: 'full' | 'compact';
  onSelectNoteUser: (user: UserProfile, orderedUsers: UserProfile[]) => void;
}

export const NotesFeed = React.memo(function NotesFeed({
  variant = 'full',
  onSelectNoteUser,
}: NotesFeedProps) {
  const { currentUser, users, follows, blockedUsers, notifications, messagesByChat } = useApp();
  const [composerOpen, setComposerOpen] = useState(false);

  const myActiveNote = getActiveNote(currentUser);
  const localLikedIds = getLocallyLikedNoteIds(currentUser?.id);

  const replyCountsByNoteId = useMemo(() => {
    if (!myActiveNote) return {};
    const counts: Record<string, number> = {};
    for (const msgs of Object.values(messagesByChat)) {
      for (const m of msgs) {
        if (!m.is_deleted && m.type === 'note_reply') {
          const nid = typeof m.media_meta?.noteId === 'string' ? m.media_meta.noteId : null;
          if (nid) counts[nid] = (counts[nid] || 0) + 1;
        }
      }
    }
    return counts;
  }, [messagesByChat, myActiveNote]);

  const orderedFriendNotesUsers = useMemo(() => {
    if (!currentUser) return [];
    const blockedIds = new Set(
      blockedUsers
        .filter((b) => b.blocker_id === currentUser.id)
        .map((b) => b.blocked_id)
    );
    const mutedIds = new Set(currentUser.vault_settings?.mutedUserIds || []);
    const followingIds = new Set(
      follows
        .filter((f) => f.follower_id === currentUser.id)
        .map((f) => f.following_id)
    );

    const others = users.filter((u) => {
      if (u.id === currentUser.id) return false;
      if (blockedIds.has(u.id) || mutedIds.has(u.id)) return false;
      return canViewerSeeNote(u, currentUser.id, followingIds);
    });

    others.sort((a, b) => {
      const aFollowed = followingIds.has(a.id) ? 1 : 0;
      const bFollowed = followingIds.has(b.id) ? 1 : 0;
      if (aFollowed !== bFollowed) return bFollowed - aFollowed;
      const aTime = Date.parse(a.active_note?.createdAt || '') || 0;
      const bTime = Date.parse(b.active_note?.createdAt || '') || 0;
      return bTime - aTime;
    });

    return others;
  }, [blockedUsers, currentUser, follows, users]);

  const allNavUsers = useMemo(() => {
    if (!currentUser) return orderedFriendNotesUsers;
    return myActiveNote
      ? [currentUser, ...orderedFriendNotesUsers]
      : orderedFriendNotesUsers;
  }, [currentUser, myActiveNote, orderedFriendNotesUsers]);

  if (!currentUser) return null;

  if (variant === 'compact') {
    return (
      <div className="px-2 py-2 border-b border-white/5 mb-1">
        <div className="flex items-center justify-between px-1.5 mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-fuchsia-400" />
            <span>Friend Notes</span>
            {orderedFriendNotesUsers.length > 0 && (
              <span className="text-zinc-500 font-mono-num">
                · {orderedFriendNotesUsers.length}
              </span>
            )}
          </span>
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="text-[11px] font-semibold text-fuchsia-400 hover:text-fuchsia-300"
          >
            {myActiveNote ? 'Edit Note' : '+ Leave Note'}
          </button>
        </div>

        <div className="flex items-stretch gap-2 overflow-x-auto no-scrollbar pb-0.5">
          {/* My Note Compact Bubble */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() =>
                myActiveNote
                  ? onSelectNoteUser(currentUser, allNavUsers)
                  : setComposerOpen(true)
              }
              className="w-[108px] rounded-2xl bg-[#11121A] hover:bg-[#161824] border border-white/10 p-2 text-left flex flex-col gap-1.5 transition-colors"
            >
              <div className="flex items-center gap-1.5">
                <img
                  src={optimizeCloudinaryUrl(
                    currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
                    { width: 96 }
                  )}
                  alt="Your note"
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-6 h-6 rounded-full object-cover shrink-0 border border-white/15"
                />
                <span className="text-[11px] font-bold text-white truncate">You</span>
              </div>
              <div className="text-[11px] text-zinc-300 line-clamp-2 leading-tight min-h-[26px]">
                {myActiveNote
                  ? myActiveNote.text || `🎵 ${myActiveNote.musicTrack?.title}`
                  : 'Share a quick thought...'}
              </div>
            </button>
            {myActiveNote && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setComposerOpen(true);
                }}
                aria-label="Edit your note"
                title="Edit your note"
                className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-white/10 hover:bg-white/20 text-zinc-200 flex items-center justify-center"
              >
                <Edit3 className="w-3 h-3" />
              </button>
            )}
          </div>

          {/* Friends' Compact Notes */}
          {orderedFriendNotesUsers.slice(0, 40).map((u) => {
            const note = getActiveNote(u)!;
            const nTheme = NOTE_THEMES.find((t) => t.id === note.themeId) || NOTE_THEMES[0];
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => onSelectNoteUser(u, allNavUsers)}
                className={`w-[132px] shrink-0 rounded-2xl p-2 text-left flex flex-col justify-between gap-1.5 transition-transform active:scale-[0.98] ${nTheme.cardClass}`}
              >
                <div className="flex items-center gap-1.5">
                  <img
                    src={optimizeCloudinaryUrl(
                      u.avatar_url || getUserAvatarFallback(u.handle),
                      { width: 96 }
                    )}
                    alt={u.display_name}
                    loading="lazy"
                    decoding="async"
                    referrerPolicy="no-referrer"
                    className="w-6 h-6 rounded-full object-cover border border-white/20 shrink-0"
                  />
                  <span className={`text-[11px] font-bold truncate ${nTheme.textClass}`}>
                    {u.display_name.split(' ')[0]}
                  </span>
                </div>
                <div className={`text-[11px] font-medium line-clamp-2 leading-tight ${nTheme.textClass}`}>
                  {note.text || `🎵 ${note.musicTrack?.title}`}
                </div>
              </button>
            );
          })}
        </div>

        <NoteComposerModal isOpen={composerOpen} onClose={() => setComposerOpen(false)} />
      </div>
    );
  }

  const myTheme = myActiveNote
    ? NOTE_THEMES.find((t) => t.id === myActiveNote.themeId) || NOTE_THEMES[0]
    : null;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-bold text-white">24h Notes</h3>
          {orderedFriendNotesUsers.length + (myActiveNote ? 1 : 0) > 0 && (
            <span className="text-[11px] font-mono-num text-zinc-500">
              · {orderedFriendNotesUsers.length + (myActiveNote ? 1 : 0)} active
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={() => setComposerOpen(true)}
          className="text-xs font-semibold text-fuchsia-400 hover:text-fuchsia-300 flex items-center gap-1"
        >
          {myActiveNote ? <Edit3 className="w-3.5 h-3.5" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{myActiveNote ? 'Edit Note' : 'Drop a Note'}</span>
        </button>
      </div>

      <div className="flex items-stretch gap-3 overflow-x-auto no-scrollbar pb-1">
        {/* Drop / View My Note Tile */}
        {myActiveNote && myTheme ? (
          <div className={`relative w-44 shrink-0 rounded-2xl p-3.5 flex flex-col justify-between gap-2 ${myTheme.cardClass}`}>
            <button
              type="button"
              onClick={() => onSelectNoteUser(currentUser, allNavUsers)}
              className="text-left flex-1 flex flex-col justify-between gap-2"
            >
              <div className="flex items-center gap-2 pr-6">
                <img
                  src={optimizeCloudinaryUrl(
                    currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
                    { width: 96 }
                  )}
                  alt={currentUser.display_name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <div className={`text-xs font-bold truncate ${myTheme.textClass}`}>Your Note</div>
                  <div className={`text-[10px] font-mono-num opacity-75 ${myTheme.textClass}`}>
                    {formatNoteTimeLeft(myActiveNote.expiresAt)}
                  </div>
                </div>
              </div>
              <p className={`text-xs font-medium line-clamp-2 ${myTheme.textClass}`}>
                {myActiveNote.text ? (
                  <MentionText
                    text={myActiveNote.text}
                    mentionClassName="font-bold underline decoration-current/60"
                    hashtagClassName="font-semibold opacity-90"
                  />
                ) : (
                  `🎵 ${myActiveNote.musicTrack?.title}`
                )}
              </p>
              {(() => {
                const myNotifLikes = notifications.filter(
                  (n) => n.type === 'blink_like' && n.entity_id === myActiveNote.id
                ).length;
                const myLikesCount = Math.max(myActiveNote.likes?.length || 0, myNotifLikes);
                const myReplyCount = replyCountsByNoteId[myActiveNote.id] || 0;
                return (
                  <div className="space-y-1">
                    {myActiveNote.musicTrack && (
                      <div className={`text-[10px] truncate flex items-center gap-1 ${myTheme.accentClass}`}>
                        <Music2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{myActiveNote.musicTrack.title}</span>
                      </div>
                    )}
                    {(myLikesCount > 0 || myReplyCount > 0) && (
                      <div className="flex items-center gap-2.5 text-[10px] font-semibold font-mono-num">
                        {myLikesCount > 0 && (
                          <span className="text-rose-300 flex items-center gap-1">
                            <Heart className="w-3 h-3 fill-rose-500 text-rose-500 shrink-0" />
                            <span>{myLikesCount}</span>
                          </span>
                        )}
                        {myReplyCount > 0 && (
                          <span className="text-fuchsia-200 flex items-center gap-1">
                            <MessageCircle className="w-3 h-3 shrink-0" />
                            <span>
                              {myReplyCount} {myReplyCount === 1 ? 'reply' : 'replies'}
                            </span>
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                );
              })()}
            </button>
            <button
              type="button"
              onClick={() => setComposerOpen(true)}
              aria-label="Edit your note"
              title="Edit your note"
              className="absolute top-2.5 right-2.5 w-7 h-7 rounded-lg bg-black/25 hover:bg-black/45 text-white flex items-center justify-center"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setComposerOpen(true)}
            className="w-36 shrink-0 rounded-2xl bg-[#11121A] border border-dashed border-white/20 hover:border-fuchsia-400/60 p-3 flex flex-col items-center justify-center gap-2 text-center transition-colors"
          >
            <img
              src={optimizeCloudinaryUrl(
                currentUser.avatar_url || getUserAvatarFallback(currentUser.handle),
                { width: 96 }
              )}
              alt={currentUser.display_name}
              loading="lazy"
              decoding="async"
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover"
            />
            <span className="text-xs font-semibold text-zinc-300">+ Leave a Note</span>
          </button>
        )}

        {orderedFriendNotesUsers.slice(0, 40).map((u) => {
          const note = getActiveNote(u)!;
          const nTheme = NOTE_THEMES.find((t) => t.id === note.themeId) || NOTE_THEMES[0];
          return (
            <button
              key={u.id}
              type="button"
              onClick={() => onSelectNoteUser(u, allNavUsers)}
              className={`w-44 shrink-0 rounded-2xl p-3.5 text-left flex flex-col justify-between gap-2 transition-transform hover:scale-[1.02] ${nTheme.cardClass}`}
            >
              <div className="flex items-center gap-2">
                <img
                  src={optimizeCloudinaryUrl(
                    u.avatar_url || getUserAvatarFallback(u.handle),
                    { width: 96 }
                  )}
                  alt={u.display_name}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/20 shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-bold truncate flex items-center gap-1 min-w-0 ${nTheme.textClass}`}
                  >
                    <span className="truncate">{u.display_name}</span>
                    <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                  </div>
                  <div className={`text-[10px] font-mono-num opacity-75 ${nTheme.textClass}`}>
                    {formatNoteTimeLeft(note.expiresAt)}
                  </div>
                </div>
              </div>
              <p className={`text-xs font-medium line-clamp-2 ${nTheme.textClass}`}>
                {note.text ? (
                  <MentionText
                    text={note.text}
                    mentionClassName="font-bold underline decoration-current/60"
                    hashtagClassName="font-semibold opacity-90"
                  />
                ) : (
                  `🎵 ${note.musicTrack?.title}`
                )}
              </p>
              {note.musicTrack && (
                <div
                  className={`text-[10px] truncate flex items-center gap-1 ${nTheme.accentClass}`}
                >
                  <Music2 className="w-3 h-3 shrink-0" />
                  <span className="truncate">{note.musicTrack.title}</span>
                </div>
              )}
              {(() => {
                const likedByMe =
                  (note.likes || []).includes(currentUser.id) || localLikedIds.includes(note.id);
                const count = Math.max(note.likes?.length || 0, likedByMe ? 1 : 0);
                return (
                  <div className="flex items-center justify-between gap-2 text-[10px] font-semibold">
                    {count > 0 ? (
                      <span className={`flex items-center gap-1 font-mono-num ${likedByMe ? 'text-rose-300' : nTheme.textClass}`}>
                        <Heart className={`w-3 h-3 shrink-0 ${likedByMe ? 'fill-rose-500 text-rose-500' : ''}`} />
                        <span>{count}</span>
                      </span>
                    ) : (
                      <span />
                    )}
                    <span className={`inline-flex items-center gap-1 opacity-80 ${nTheme.textClass}`}>
                      <MessageCircle className="w-3 h-3 shrink-0" />
                      <span>Reply</span>
                    </span>
                  </div>
                );
              })()}
            </button>
          );
        })}
      </div>

      <NoteComposerModal isOpen={composerOpen} onClose={() => setComposerOpen(false)} />
    </div>
  );
});
