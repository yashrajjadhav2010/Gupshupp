import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Edit3,
  Heart,
  Loader2,
  MessageCircle,
  Music2,
  Send,
  Smile,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { NOTE_THEMES } from '../../lib/constants';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import { splitTextWithEmojis } from '../../lib/animatedEmojis';
import {
  canViewerSeeNote,
  formatNoteAge,
  formatNoteTimeLeft,
  getActiveNote,
  getLocallyLikedNoteIds,
  NOTE_QUICK_REACTIONS,
} from '../../lib/notes';
import { getFollowingIdSet } from '../../lib/privacy';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserAvatarFallback } from '../../services/avatarService';
import { Message, UserProfile } from '../../types';
import { AnimatedEmojiPicker } from '../chat/AnimatedEmojiPicker';
import { MusicMessageBubble } from '../chat/MusicMessageBubble';
import { AnimatedEmoji } from '../common/AnimatedEmoji';
import { MentionSuggestionList, MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface NoteViewerModalProps {
  user: UserProfile | null;
  orderedUsers?: UserProfile[];
  onSelectUser?: (user: UserProfile) => void;
  onEditOwnNote?: () => void;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

export function NoteViewerModal({
  user,
  orderedUsers = [],
  onSelectUser,
  onEditOwnNote,
  onClose,
  onViewProfile,
  onHashtagClick,
}: NoteViewerModalProps) {
  const {
    currentUser,
    usersById,
    follows,
    notifications,
    messagesByChat,
    openOrCreateDirectChat,
    sendMessage,
    setActiveChatId,
    setActiveTab,
    clearNote,
    toggleNoteLike,
  } = useApp();
  const { currentTrack, isPlaying, playTrack, pause } = useMusicPlayer();

  const [replyText, setReplyText] = useState('');
  const [replyCursor, setReplyCursor] = useState(0);
  const [sending, setSending] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [showLikers, setShowLikers] = useState(false);
  const [showReplies, setShowReplies] = useState(true);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [heartBurstKey, setHeartBurstKey] = useState<number | null>(null);
  const [localLikeBump, setLocalLikeBump] = useState<Record<string, boolean>>({});
  const [feedback, setFeedback] = useState<{
    type: 'ok' | 'err';
    text: string;
    chatId?: string;
  } | null>(null);
  const replyInputRef = useRef<HTMLInputElement | null>(null);
  const lastTapRef = useRef<number>(0);

  const freshUser = user
    ? user.id === currentUser?.id
      ? currentUser
      : usersById[user.id] || user
    : null;
  const followingIds = getFollowingIdSet(follows, currentUser?.id);
  const canViewThisNote = canViewerSeeNote(freshUser, currentUser?.id, followingIds);
  const note = canViewThisNote ? getActiveNote(freshUser) : null;

  const navList = orderedUsers.filter((u) =>
    canViewerSeeNote(usersById[u.id] || u, currentUser?.id, followingIds)
  );
  const currentIdx = freshUser ? navList.findIndex((u) => u.id === freshUser.id) : -1;
  const hasPrev = currentIdx > 0;
  const hasNext = currentIdx !== -1 && currentIdx < navList.length - 1;

  useEffect(() => {
    setFeedback(null);
    setReplyText('');
    setReplyCursor(0);
    setShowLikers(false);
    setShowReplies(true);
    setShowEmojiPicker(false);
    setHeartBurstKey(null);
  }, [freshUser?.id, note?.id]);

  const noteReplies = useMemo<Message[]>(() => {
    if (!note?.id) return [];
    const matched: Message[] = [];
    for (const msgs of Object.values(messagesByChat)) {
      for (const m of msgs) {
        if (
          !m.is_deleted &&
          m.type === 'note_reply' &&
          m.media_meta?.noteId === note.id
        ) {
          matched.push(m);
        }
      }
    }
    return matched.sort(
      (a, b) => Date.parse(b.created_at) - Date.parse(a.created_at)
    );
  }, [messagesByChat, note?.id]);

  useEffect(() => {
    if (!note?.musicTrack?.previewUrl) return;
    playTrack(note.musicTrack, `note_${note.id}`);
    return () => {
      pause();
    };
  }, [freshUser?.id, note?.id, note?.musicTrack?.id, playTrack, pause]);

  if (!freshUser || !note || !currentUser) return null;

  const theme = NOTE_THEMES.find((t) => t.id === note.themeId) || NOTE_THEMES[0];
  const isMe = freshUser.id === currentUser.id;
  const isTrackPlaying =
    Boolean(note.musicTrack) && isPlaying && currentTrack?.id === note.musicTrack?.id;
  const quoteLabel =
    note.text || (note.musicTrack ? `🎵 ${note.musicTrack.title}` : '24h Note');

  const localLikedIds = getLocallyLikedNoteIds(currentUser.id);
  const notifLikerIds = isMe
    ? notifications
        .filter((n) => n.type === 'blink_like' && n.entity_id === note.id && n.actor_id !== currentUser.id)
        .map((n) => n.actor_id)
    : [];
  const likerIds = Array.from(new Set([...(note.likes || []), ...notifLikerIds]));
  const isLikedByMe =
    note.id in localLikeBump
      ? localLikeBump[note.id]
      : (note.likes || []).includes(currentUser.id) || localLikedIds.includes(note.id);
  const effectiveLikeCount = isMe
    ? likerIds.length
    : Math.max(
        likerIds.filter((id) => id !== currentUser.id).length + (isLikedByMe ? 1 : 0),
        0
      );

  const handleToggleLike = async (forceLikeOnly = false) => {
    if (isMe) return;
    if (forceLikeOnly && isLikedByMe) {
      setHeartBurstKey(Date.now());
      window.setTimeout(() => setHeartBurstKey(null), 900);
      return;
    }
    const next = await toggleNoteLike(freshUser.id);
    setLocalLikeBump((prev) => ({ ...prev, [note.id]: next }));
    if (next) {
      setHeartBurstKey(Date.now());
      window.setTimeout(() => setHeartBurstKey(null), 900);
    }
  };

  const handleCardTap = () => {
    if (isMe) return;
    const now = Date.now();
    if (now - lastTapRef.current < 280) {
      lastTapRef.current = 0;
      void handleToggleLike(true);
    } else {
      lastTapRef.current = now;
    }
  };

  const sendNoteResponse = async (rawText: string, stayOnScreen: boolean) => {
    const clean = rawText.trim();
    if (!clean || isMe || sending) return;
    if (containsRestrictedEmoji(clean)) {
      notifyRestrictedEmoji();
      setFeedback({ type: 'err', text: RESTRICTED_EMOJI_ERROR });
      return;
    }
    setSending(true);
    setFeedback(null);
    setShowEmojiPicker(false);
    try {
      const res = await openOrCreateDirectChat(freshUser.id, clean, {
        stayOnCurrentScreen: stayOnScreen,
      });

      if (res.chatId) {
        await sendMessage({
          chatId: res.chatId,
          text: clean,
          type: 'note_reply',
          mediaMeta: {
            quote: quoteLabel,
            noteId: note.id,
            noteAuthorId: freshUser.id,
            noteThemeId: note.themeId,
            noteExpiresAt: note.expiresAt,
            ...(note.musicTrack
              ? {
                  noteMusicTitle: note.musicTrack.title,
                  noteMusicArtist: note.musicTrack.artist,
                }
              : {}),
          },
        });
        setReplyText('');
        if (res.requested && stayOnScreen) {
          setFeedback({
            type: 'ok',
            text: `Message request & reply sent to @${freshUser.handle}`,
            chatId: res.chatId,
          });
        } else if (stayOnScreen) {
          setFeedback({
            type: 'ok',
            text: `Replied ${clean} to ${freshUser.display_name}`,
            chatId: res.chatId,
          });
        } else {
          onClose();
        }
        return;
      }

      if (res.requested) {
        setReplyText('');
        setFeedback({
          type: 'ok',
          text: `Message request sent to @${freshUser.handle}`,
        });
        return;
      }

      setFeedback({
        type: 'err',
        text: 'Could not open a chat to deliver your reply.',
      });
    } catch {
      setFeedback({
        type: 'err',
        text: 'Failed to send reply. Please try again.',
      });
    } finally {
      setSending(false);
    }
  };

  const handleReply = async (e: React.FormEvent) => {
    e.preventDefault();
    await sendNoteResponse(replyText, false);
  };

  const handleClearOwnNote = async () => {
    if (clearing) return;
    setClearing(true);
    try {
      await clearNote();
      onClose();
    } catch {
      setFeedback({ type: 'err', text: 'Could not clear note. Please try again.' });
    } finally {
      setClearing(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[65] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className={`w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-5 shadow-2xl ${theme.cardClass}`}
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/30 mx-auto -mt-1" />

        {/* Header: Author + Time Left + Prev/Next + Close */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            onClick={() => {
              if (onViewProfile) {
                onClose();
                onViewProfile(freshUser.id);
              }
            }}
            className="flex items-center gap-3 min-w-0 text-left"
          >
            <img
              src={freshUser.avatar_url || getUserAvatarFallback(freshUser.handle)}
              alt={freshUser.display_name}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-white/25 shrink-0"
            />
            <div className="min-w-0">
              <div
                className={`text-sm font-bold truncate flex items-center gap-1 ${theme.textClass}`}
              >
                <span className="truncate">{freshUser.display_name}</span>
                <VerificationBadge tier={getUserVerificationTier(freshUser)} size="xs" />
              </div>
              <div className={`text-[11px] opacity-80 truncate flex items-center gap-1 ${theme.textClass}`}>
                <span>@{freshUser.handle}</span>
                <span className="font-mono-num">
                  · {formatNoteAge(note.createdAt)} · {formatNoteTimeLeft(note.expiresAt)}
                </span>
              </div>
            </div>
          </button>

          <div className="flex items-center gap-1 shrink-0">
            {onSelectUser && navList.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={!hasPrev}
                  onClick={() => hasPrev && onSelectUser(navList[currentIdx - 1])}
                  aria-label="Previous note"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-black/25 text-white hover:bg-black/40 disabled:opacity-30 transition-all"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!hasNext}
                  onClick={() => hasNext && onSelectUser(navList[currentIdx + 1])}
                  aria-label="Next note"
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-black/25 text-white hover:bg-black/40 disabled:opacity-30 transition-all"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close note"
              className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-black/25 text-white hover:bg-black/40 active:scale-95 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Main Note Copy (Double-tap to heart!) */}
        <div
          onClick={handleCardTap}
          className="relative flex items-start justify-between gap-3 select-none"
        >
          <p className={`text-lg sm:text-xl font-bold leading-snug break-words flex-1 min-w-0 ${theme.textClass}`}>
            {note.text ? (
              <MentionText
                text={note.text}
                onMentionClick={
                  onViewProfile
                    ? (mentionedId) => {
                        onClose();
                        onViewProfile(mentionedId);
                      }
                    : undefined
                }
                onHashtagClick={
                  onHashtagClick
                    ? (tag) => {
                        onClose();
                        onHashtagClick(tag);
                      }
                    : undefined
                }
                mentionClassName="underline decoration-2 underline-offset-2 hover:opacity-80 font-extrabold"
                hashtagClassName="underline decoration-2 underline-offset-2 hover:opacity-80 font-extrabold"
              />
            ) : (
              <span className="opacity-90 flex items-center gap-2 text-base">
                <Music2 className="w-4 h-4 shrink-0" />
                <span>Sharing a 24h soundtrack</span>
              </span>
            )}
          </p>

          {!isMe && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                void handleToggleLike(false);
              }}
              aria-label={isLikedByMe ? 'Unlike note' : 'Like note'}
              className={`min-h-[38px] px-2.5 rounded-xl border flex items-center gap-1 text-xs font-bold shrink-0 active:scale-90 transition-all ${
                isLikedByMe
                  ? 'bg-rose-500/25 border-rose-400/50 text-rose-200'
                  : 'bg-black/25 hover:bg-black/40 border-white/15 text-white/90'
              }`}
            >
              <Heart className={`w-4 h-4 ${isLikedByMe ? 'fill-rose-500 text-rose-500' : ''}`} />
              {effectiveLikeCount > 0 && (
                <span className="font-mono-num">{effectiveLikeCount}</span>
              )}
            </button>
          )}

          {heartBurstKey && (
            <div
              key={heartBurstKey}
              className="pointer-events-none absolute inset-0 flex items-center justify-center z-20"
            >
              <Heart className="w-14 h-14 fill-rose-500 text-rose-400 animate-ping drop-shadow-xl" />
            </div>
          )}
        </div>

        {/* Attached Soundtrack */}
        {note.musicTrack && (
          <div className="space-y-2">
            {isTrackPlaying && (
              <div className={`flex items-center gap-1.5 text-[11px] font-semibold ${theme.accentClass}`}>
                <Music2 className="w-3.5 h-3.5 animate-pulse" />
                <span>Playing note soundtrack</span>
              </div>
            )}
            <MusicMessageBubble track={note.musicTrack} contextId={`note_${note.id}`} compact />
          </div>
        )}

        {feedback && (
          <div
            className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center justify-between gap-2 ${
              feedback.type === 'ok'
                ? 'bg-emerald-500/20 border border-emerald-400/35 text-emerald-100'
                : 'bg-rose-500/20 border border-rose-400/35 text-rose-100'
            }`}
          >
            <span className="truncate">{feedback.text}</span>
            {feedback.chatId && (
              <button
                type="button"
                onClick={() => {
                  setActiveChatId(feedback.chatId!);
                  setActiveTab('chats');
                  onClose();
                }}
                className="shrink-0 inline-flex items-center gap-0.5 px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[11px] font-bold text-white transition-colors"
              >
                <span>Open Chat</span>
                <ArrowUpRight className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* Own Note Management, Replies & Likers */}
        {isMe ? (
          <div className="pt-1 space-y-3">
            {noteReplies.length > 0 && (
              <div className="rounded-2xl bg-black/25 border border-white/15 p-2.5 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowReplies((s) => !s)}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <MessageCircle className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                    <span className={`text-xs font-semibold truncate ${theme.textClass}`}>
                      {noteReplies.length === 1
                        ? '1 reply to your note'
                        : `${noteReplies.length} replies to your note`}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-white/75 shrink-0">
                    {showReplies ? 'Hide' : 'View'}
                  </span>
                </button>

                {showReplies && (
                  <div className="max-h-40 overflow-y-auto space-y-1.5 pt-1 border-t border-white/10">
                    {noteReplies.map((replyMsg) => {
                      const sender = usersById[replyMsg.sender_id];
                      const segments = splitTextWithEmojis(replyMsg.text);
                      return (
                        <button
                          key={replyMsg.id}
                          type="button"
                          onClick={() => {
                            setActiveChatId(replyMsg.chat_id);
                            setActiveTab('chats');
                            onClose();
                          }}
                          className="w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-white/10 text-left transition-colors"
                        >
                          <img
                            src={
                              sender?.avatar_url ||
                              getUserAvatarFallback(sender?.handle || 'u')
                            }
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-1.5">
                              <span className="text-xs font-bold text-white truncate flex items-center gap-1">
                                <span className="truncate">
                                  {sender?.display_name || 'Friend'}
                                </span>
                                <VerificationBadge
                                  tier={getUserVerificationTier(sender)}
                                  size="xs"
                                />
                              </span>
                              <span className="text-[10px] text-white/60 font-mono-num shrink-0">
                                {formatNoteAge(replyMsg.created_at)}
                              </span>
                            </div>
                            <p className="text-xs text-white/85 truncate">
                              {segments.map((seg, idx) =>
                                seg.type === 'emoji' ? (
                                  <AnimatedEmoji
                                    key={`${replyMsg.id}-e-${idx}`}
                                    emoji={seg.value}
                                    size="inline"
                                    animate="always"
                                  />
                                ) : (
                                  <React.Fragment key={`${replyMsg.id}-t-${idx}`}>
                                    {seg.value}
                                  </React.Fragment>
                                )
                              )}
                            </p>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
            {likerIds.length > 0 && (
              <div className="rounded-2xl bg-black/25 border border-white/15 p-2.5 space-y-2">
                <button
                  type="button"
                  onClick={() => setShowLikers((s) => !s)}
                  className="w-full flex items-center justify-between gap-2 text-left"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="flex items-center -space-x-1.5 shrink-0">
                      {likerIds.slice(0, 3).map((lid) => {
                        const lu = usersById[lid];
                        return (
                          <img
                            key={lid}
                            src={lu?.avatar_url || getUserAvatarFallback(lu?.handle || 'u')}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover ring-2 ring-black/60"
                          />
                        );
                      })}
                    </div>
                    <span className={`text-xs font-semibold truncate ${theme.textClass}`}>
                      <Heart className="w-3.5 h-3.5 inline fill-rose-500 text-rose-500 mr-1 align-text-bottom" />
                      {likerIds.length === 1
                        ? `Liked by @${usersById[likerIds[0]]?.handle || 'someone'}`
                        : `Liked by ${likerIds.length} people`}
                    </span>
                  </div>
                  <span className="text-[11px] font-semibold text-white/75 shrink-0">
                    {showLikers ? 'Hide' : 'View'}
                  </span>
                </button>

                {showLikers && (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pt-1 border-t border-white/10">
                    {likerIds.map((lid) => {
                      const lu = usersById[lid];
                      return (
                        <button
                          key={lid}
                          type="button"
                          onClick={() => {
                            if (onViewProfile && lu) {
                              onClose();
                              onViewProfile(lu.id);
                            }
                          }}
                          className="w-full flex items-center gap-2.5 p-1.5 rounded-xl hover:bg-white/10 text-left transition-colors"
                        >
                          <img
                            src={lu?.avatar_url || getUserAvatarFallback(lu?.handle || 'u')}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                              <span className="truncate">{lu?.display_name || 'User'}</span>
                              <VerificationBadge tier={getUserVerificationTier(lu)} size="xs" />
                            </div>
                            <div className="text-[10px] text-white/70 truncate">
                              @{lu?.handle || 'user'}
                            </div>
                          </div>
                          <Heart className="w-3.5 h-3.5 fill-rose-500 text-rose-500 shrink-0" />
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <div className={`text-[11px] opacity-80 flex items-center gap-1 font-mono-num ${theme.textClass}`}>
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Expires in {formatNoteTimeLeft(note.expiresAt)}</span>
              </div>
              <div className="flex items-center gap-2">
                {onEditOwnNote && (
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onEditOwnNote();
                    }}
                    className="min-h-[38px] px-3.5 rounded-xl bg-black/30 hover:bg-black/45 border border-white/20 text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Edit</span>
                  </button>
                )}
                <button
                  type="button"
                  disabled={clearing}
                  onClick={() => void handleClearOwnNote()}
                  className="min-h-[38px] px-3.5 rounded-xl bg-rose-500/25 hover:bg-rose-500/35 border border-rose-400/35 text-xs font-bold text-rose-100 flex items-center gap-1.5 disabled:opacity-50"
                >
                  {clearing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="w-3.5 h-3.5" />
                  )}
                  <span>Clear</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="pt-1 space-y-2.5">
            {noteReplies.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setActiveChatId(noteReplies[0].chat_id);
                  setActiveTab('chats');
                  onClose();
                }}
                className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-black/25 hover:bg-black/40 border border-white/15 text-left transition-colors"
              >
                <span className="text-[11px] text-white/90 truncate">
                  <span className="font-semibold text-fuchsia-300">Your reply:</span>{' '}
                  {noteReplies[0].text}
                </span>
                <span className="inline-flex items-center gap-0.5 text-[11px] font-bold text-fuchsia-200 shrink-0">
                  <span>Open Chat</span>
                  <ArrowUpRight className="w-3 h-3" />
                </span>
              </button>
            )}

            {/* One-tap Animated Quick Reactions */}
            <div className="flex items-center justify-between gap-1.5">
              {NOTE_QUICK_REACTIONS.map((emoji) => (
                <button
                  key={emoji}
                  type="button"
                  disabled={sending}
                  onClick={() => void sendNoteResponse(emoji, true)}
                  aria-label={`React ${emoji} to note`}
                  className="flex-1 min-h-[42px] rounded-xl bg-black/25 hover:bg-black/40 border border-white/15 flex items-center justify-center active:scale-90 transition-transform disabled:opacity-50"
                >
                  <AnimatedEmoji emoji={emoji} size="md" animate="hover" />
                </button>
              ))}
            </div>

            {showEmojiPicker && (
              <div className="h-56 w-full">
                <AnimatedEmojiPicker
                  compact
                  onSelect={(emoji) => {
                    if (containsRestrictedEmoji(emoji)) {
                      notifyRestrictedEmoji();
                      setFeedback({ type: 'err', text: RESTRICTED_EMOJI_ERROR });
                      return;
                    }
                    const next = `${replyText}${emoji}`;
                    setReplyText(next);
                    setReplyCursor(next.length);
                    window.requestAnimationFrame(() => replyInputRef.current?.focus());
                  }}
                />
              </div>
            )}

            {(() => {
              const activeReplyMention = getActiveMentionQuery(replyText, replyCursor);
              return (
                <MentionSuggestionList
                  query={activeReplyMention ? activeReplyMention.query : null}
                  excludeUserId={currentUser.id}
                  placement="above"
                  onSelect={(u) => {
                    if (!activeReplyMention) return;
                    const { nextText, nextCursor } = applyMentionSuggestion(
                      replyText,
                      activeReplyMention.startIndex,
                      activeReplyMention.endIndex,
                      u.handle
                    );
                    setReplyText(nextText);
                    setReplyCursor(nextCursor);
                    window.requestAnimationFrame(() => {
                      replyInputRef.current?.focus();
                      replyInputRef.current?.setSelectionRange(nextCursor, nextCursor);
                    });
                  }}
                />
              );
            })()}
            <form onSubmit={handleReply} className="flex items-center gap-2">
              <div className="relative flex-1 min-w-0 flex items-center">
                <input
                  ref={replyInputRef}
                  type="text"
                  value={replyText}
                  onChange={(e) => {
                    const { value: cleaned } = sanitizeRestrictedInput(e.target.value, (msg) =>
                      setFeedback({ type: 'err', text: msg })
                    );
                    setReplyText(cleaned);
                    setReplyCursor(e.target.selectionStart ?? cleaned.length);
                  }}
                  onClick={(e) => setReplyCursor(e.currentTarget.selectionStart ?? replyText.length)}
                  onKeyUp={(e) => setReplyCursor(e.currentTarget.selectionStart ?? replyText.length)}
                  placeholder={`Reply to ${freshUser.display_name}'s note...`}
                  className="w-full min-w-0 pl-4 pr-10 py-3 rounded-2xl bg-black/35 border border-white/20 text-base sm:text-xs text-white placeholder:text-white/60 focus:outline-none focus:border-white/40"
                />
                <button
                  type="button"
                  onClick={() => setShowEmojiPicker((s) => !s)}
                  aria-label="Toggle animated emoji picker"
                  title="Animated emojis"
                  className={`absolute right-1.5 w-8 h-8 rounded-xl flex items-center justify-center transition-colors ${
                    showEmojiPicker
                      ? 'bg-fuchsia-500/30 text-fuchsia-200'
                      : 'text-white/70 hover:text-white hover:bg-white/10'
                  }`}
                >
                  <Smile className="w-4 h-4" />
                </button>
              </div>
              <button
                type="submit"
                disabled={sending || !replyText.trim()}
                aria-label="Send reply"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-50 text-white active:scale-95 transition-transform shrink-0"
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
