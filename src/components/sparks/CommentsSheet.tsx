import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AtSign,
  Check,
  ChevronDown,
  ChevronUp,
  EyeOff,
  Heart,
  Lock,
  MessageSquareOff,
  Pin,
  Send,
  Shield,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { parseSparkCommentBody } from '../../lib/commentMeta';
import { containsHiddenWord } from '../../lib/safetyFilters';
import {
  getSparkCollab,
  getSparkCommentPolicy,
  isSparkAuthorOrCollab,
} from '../../lib/sparkContent';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserAvatarFallback } from '../../services/avatarService';
import { SparkComment, SparkPost, UserProfile } from '../../types';
import { GifPicker } from '../chat/GifPicker';
import { MentionSuggestionList, MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface CommentsSheetProps {
  spark: SparkPost | null;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

export function CommentsSheet({
  spark,
  onClose,
  onViewProfile,
  onHashtagClick,
}: CommentsSheetProps) {
  const {
    currentUser,
    usersById,
    follows,
    sparkCommentsBySpark,
    loadSparkComments,
    addSparkComment,
    approveRestrictedComment,
    deleteSparkComment,
    toggleSparkCommentLike,
    togglePinSparkComment,
  } = useApp();
  const [text, setText] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [whisperMode, setWhisperMode] = useState(false);
  const [viewFilter, setViewFilter] = useState<'all' | 'whispers'>('all');
  const [replyTarget, setReplyTarget] = useState<{
    parentId: string;
    handle: string;
    isWhisper?: boolean;
  } | null>(null);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});
  const [showHiddenDrawer, setShowHiddenDrawer] = useState(false);
  const [pinNotice, setPinNotice] = useState('');
  const [showGifPicker, setShowGifPicker] = useState(false);
  const [pendingGif, setPendingGif] = useState<{
    url: string;
    previewUrl: string;
    title: string;
  } | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (spark) {
      loadSparkComments(spark.id);
      setReplyTarget(null);
      setWhisperMode(false);
      setViewFilter('all');
      setShowHiddenDrawer(false);
      setPinNotice('');
      setShowGifPicker(false);
      setPendingGif(null);
    }
  }, [spark?.id]);

  useEffect(() => {
    if (!pinNotice) return;
    const t = window.setTimeout(() => setPinNotice(''), 2500);
    return () => window.clearTimeout(t);
  }, [pinNotice]);

  const rawComments = spark ? sparkCommentsBySpark[spark.id] || [] : [];
  const isCreatorOrCollab = Boolean(
    spark && currentUser && isSparkAuthorOrCollab(spark, currentUser.id)
  );
  const myRestrictedIds = currentUser?.vault_settings?.restrictedUserIds || [];
  const hiddenWords = currentUser?.vault_settings?.hiddenWords || [];

  const { visibleComments, hiddenWordFiltered } = useMemo(() => {
    const allowed = rawComments.filter((c) => {
      const parsed = parseSparkCommentBody(c.text);
      const isRestrictedForViewer =
        parsed.restricted || (isCreatorOrCollab && myRestrictedIds.includes(c.author_id));
      if (isRestrictedForViewer) {
        if (!currentUser) return false;
        if (!isCreatorOrCollab && c.author_id !== currentUser.id) return false;
      }
      if (!parsed.whisper) return true;
      if (!currentUser) return false;
      return isCreatorOrCollab || c.author_id === currentUser.id;
    });

    const clean: SparkComment[] = [];
    const filtered: { comment: SparkComment; parsed: ReturnType<typeof parseSparkCommentBody> }[] = [];
    for (const c of allowed) {
      const parsed = parseSparkCommentBody(c.text);
      const isMine = Boolean(currentUser && c.author_id === currentUser.id);
      if (!isMine && containsHiddenWord(parsed.text, hiddenWords)) {
        filtered.push({ comment: c, parsed });
      } else {
        clean.push(c);
      }
    }
    return { visibleComments: clean, hiddenWordFiltered: filtered };
  }, [currentUser, hiddenWords, isCreatorOrCollab, myRestrictedIds, rawComments]);

  const whisperCount = useMemo(
    () => visibleComments.filter((c) => parseSparkCommentBody(c.text).whisper).length,
    [visibleComments]
  );

  const { topLevelComments, repliesByParent } = useMemo(() => {
    const parsedList = visibleComments
      .map((c) => ({
        comment: c,
        parsed: parseSparkCommentBody(c.text),
      }))
      .filter((entry) => (viewFilter === 'whispers' ? entry.parsed.whisper : true));

    const idSet = new Set(parsedList.map((e) => e.comment.id));
    const roots: { comment: SparkComment; parsed: ReturnType<typeof parseSparkCommentBody> }[] = [];
    const byParent: Record<
      string,
      { comment: SparkComment; parsed: ReturnType<typeof parseSparkCommentBody> }[]
    > = {};

    for (const entry of parsedList) {
      const pid = entry.parsed.parentId;
      if (pid && idSet.has(pid)) {
        if (!byParent[pid]) byParent[pid] = [];
        byParent[pid].push(entry);
      } else {
        roots.push(entry);
      }
    }

    // Sort pinned comments to top while preserving order within each group
    roots.sort((a, b) => Number(b.parsed.pinned) - Number(a.parsed.pinned));

    return { topLevelComments: roots, repliesByParent: byParent };
  }, [viewFilter, visibleComments]);

  if (!spark) return null;

  const commentPolicy = getSparkCommentPolicy(spark);
  const sparkAuthor = usersById[spark.author_id];
  const sparkCollab = getSparkCollab(spark);
  const acceptedCollabId = sparkCollab?.status === 'accepted' ? sparkCollab.userId : null;
  const isFollower = Boolean(
    currentUser &&
      follows.some((f) => f.follower_id === currentUser.id && f.following_id === spark.author_id)
  );
  const canComment =
    isCreatorOrCollab ||
    commentPolicy === 'everyone' ||
    (commentPolicy === 'followers' && isFollower);

  const activeMention = getActiveMentionQuery(text, cursorPos);

  const handleSelectMention = (user: UserProfile) => {
    if (!activeMention) return;
    const { nextText, nextCursor } = applyMentionSuggestion(
      text,
      activeMention.startIndex,
      activeMention.endIndex,
      user.handle
    );
    setText(nextText);
    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleInsertAt = () => {
    const pos =
      typeof inputRef.current?.selectionStart === 'number'
        ? inputRef.current.selectionStart
        : text.length;
    const before = text.slice(0, pos);
    const after = text.slice(pos);
    const needsSpace = before.length > 0 && !/[\s([{"']$/.test(before);
    const addition = needsSpace ? ' @' : '@';
    const nextText = `${before}${addition}${after}`;
    const nextCursor = before.length + addition.length;
    setText(nextText);
    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleReplyTo = (rootCommentId: string, handle: string, isWhisper = false) => {
    if (!canComment) return;
    setReplyTarget({ parentId: rootCommentId, handle, isWhisper });
    if (isWhisper) {
      setWhisperMode(true);
    }
    const prefix = `@${handle} `;
    const nextText = text.toLowerCase().startsWith(prefix.toLowerCase())
      ? text
      : `${prefix}${text.trimStart()}`;
    setText(nextText);
    setCursorPos(nextText.length);
    requestAnimationFrame(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        inputRef.current.setSelectionRange(nextText.length, nextText.length);
      }
    });
  };

  const handleOpenProfile = (userId: string) => {
    if (!onViewProfile) return;
    onClose();
    onViewProfile(userId);
  };

  const handleOpenHashtag = (tag: string) => {
    if (!onHashtagClick) return;
    onClose();
    onHashtagClick(tag);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ((!text.trim() && !pendingGif) || !canComment) return;
    if (containsRestrictedEmoji(text)) {
      notifyRestrictedEmoji();
      return;
    }
    const parentId = replyTarget?.parentId || null;
    const sendAsWhisper = Boolean(whisperMode || replyTarget?.isWhisper);
    await addSparkComment(spark.id, text, parentId, sendAsWhisper, pendingGif?.url || null);
    if (parentId) {
      setExpandedThreads((prev) => ({ ...prev, [parentId]: true }));
    }
    setText('');
    setCursorPos(0);
    setReplyTarget(null);
    setPendingGif(null);
    setShowGifPicker(false);
  };

  const renderCommentRow = (
    c: SparkComment,
    parsed: ReturnType<typeof parseSparkCommentBody>,
    rootCommentId: string,
    isReply = false
  ) => {
    const author = usersById[c.author_id];
    const liked = Boolean(currentUser && parsed.likes.includes(currentUser.id));
    const isCommentByCreatorOrCollab =
      c.author_id === spark.author_id || (Boolean(acceptedCollabId) && c.author_id === acceptedCollabId);
    const creatorLikerId = parsed.likes.includes(spark.author_id)
      ? spark.author_id
      : acceptedCollabId && parsed.likes.includes(acceptedCollabId)
      ? acceptedCollabId
      : null;
    const showLikedByCreator = Boolean(creatorLikerId && !isCommentByCreatorOrCollab);
    const creatorLiker = creatorLikerId ? usersById[creatorLikerId] : null;
    const isRestrictedComment = parsed.restricted;
    const canDeleteThis = Boolean(
      currentUser && (c.author_id === currentUser.id || isCreatorOrCollab)
    );

    return (
      <div
        key={c.id}
        className={`flex items-start gap-2.5 ${isReply ? 'pt-2' : ''} ${
          isRestrictedComment
            ? 'rounded-2xl bg-amber-950/25 border border-amber-500/30 px-3 py-2.5'
            : parsed.whisper
            ? 'rounded-2xl bg-fuchsia-950/25 border border-fuchsia-500/25 px-3 py-2.5'
            : parsed.pinned && !isReply
            ? 'rounded-2xl bg-violet-950/25 border border-violet-500/25 px-3 py-2.5'
            : ''
        }`}
      >
        <button
          type="button"
          onClick={() => author && handleOpenProfile(author.id)}
          className="shrink-0 rounded-full focus:outline-none"
        >
          <img
            src={author?.avatar_url || getUserAvatarFallback(author?.handle || 'u')}
            alt={author?.display_name || 'User'}
            referrerPolicy="no-referrer"
            className={`${isReply ? 'w-6 h-6' : 'w-8 h-8'} rounded-full object-cover`}
          />
        </button>

        <div className="flex-1 min-w-0">
          <div className="text-xs font-bold text-white flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => author && handleOpenProfile(author.id)}
              className="hover:underline text-left"
            >
              {author?.display_name || 'User'}
            </button>
            <VerificationBadge tier={getUserVerificationTier(author)} size="xs" />
            <span className="text-zinc-500 font-normal">@{author?.handle}</span>
            {parsed.pinned && !isReply && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold text-violet-300 ml-1">
                <Pin className="w-2.5 h-2.5" />
                <span>Pinned</span>
              </span>
            )}
            {parsed.whisper && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-fuchsia-300 ml-1">
                <EyeOff className="w-3 h-3" />
                <span>Whisper · Private</span>
              </span>
            )}
            {isRestrictedComment && isCreatorOrCollab && (
              <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 ml-1">
                <ShieldAlert className="w-3 h-3" />
                <span>Restricted · Hidden from public</span>
              </span>
            )}
          </div>
          {parsed.text && (
            <p className="text-xs text-zinc-200 mt-0.5 break-words leading-relaxed">
              <MentionText
                text={parsed.text}
                onMentionClick={onViewProfile ? handleOpenProfile : undefined}
                onHashtagClick={onHashtagClick ? handleOpenHashtag : undefined}
              />
            </p>
          )}
          {parsed.gifUrl && (
            <div className="mt-1.5 w-44 max-w-full rounded-2xl overflow-hidden border border-white/10 bg-[#0c0e14]">
              <img
                src={parsed.gifUrl}
                alt="GIF comment"
                loading="lazy"
                referrerPolicy="no-referrer"
                className="w-full max-h-40 object-cover"
              />
            </div>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-3 text-[11px] text-zinc-500">
            {author?.handle && canComment && (
              <button
                type="button"
                onClick={() => handleReplyTo(rootCommentId, author.handle, parsed.whisper)}
                className="font-semibold hover:text-zinc-300 transition-colors"
              >
                {parsed.whisper ? 'Reply privately' : 'Reply'}
              </button>
            )}
            {parsed.likes.length > 0 && (
              <span className="font-mono-num">
                {parsed.likes.length} {parsed.likes.length === 1 ? 'like' : 'likes'}
              </span>
            )}
            {showLikedByCreator && (
              <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-rose-300">
                <span className="relative inline-flex shrink-0">
                  <img
                    src={
                      creatorLiker?.avatar_url ||
                      getUserAvatarFallback(creatorLiker?.handle || 'creator')
                    }
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-4 h-4 rounded-full object-cover border border-white/15"
                  />
                  <Heart className="w-2.5 h-2.5 fill-rose-500 text-rose-500 absolute -bottom-0.5 -right-0.5" />
                </span>
                <span>Liked by creator</span>
              </span>
            )}
            {isCreatorOrCollab && !isReply && !parsed.whisper && !isRestrictedComment && (
              <button
                type="button"
                onClick={async () => {
                  const res = await togglePinSparkComment(spark.id, c);
                  if (res === 'limit') {
                    setPinNotice('You can pin up to 3 comments per Spark');
                  } else if (res === 'pinned') {
                    setPinNotice('Comment pinned to top');
                  }
                }}
                className={`inline-flex items-center gap-1 font-semibold transition-colors ${
                  parsed.pinned ? 'text-violet-300 hover:text-zinc-300' : 'text-zinc-400 hover:text-violet-300'
                }`}
              >
                <Pin className="w-3 h-3" />
                <span>{parsed.pinned ? 'Unpin' : 'Pin'}</span>
              </button>
            )}
            {isRestrictedComment && isCreatorOrCollab && (
              <button
                type="button"
                onClick={() => void approveRestrictedComment(spark.id, c)}
                className="inline-flex items-center gap-1 text-emerald-400 hover:text-emerald-300 font-bold"
              >
                <Check className="w-3 h-3" />
                <span>Approve</span>
              </button>
            )}
            {canDeleteThis && (
              <button
                type="button"
                onClick={() => void deleteSparkComment(spark.id, c)}
                className="inline-flex items-center gap-1 text-zinc-500 hover:text-rose-400 font-semibold"
              >
                <Trash2 className="w-3 h-3" />
                <span>Delete</span>
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => void toggleSparkCommentLike(spark.id, c)}
          aria-label={liked ? 'Unlike comment' : 'Like comment'}
          className="min-w-[32px] min-h-[32px] flex flex-col items-center justify-center rounded-xl text-zinc-400 hover:text-rose-400 active:scale-90 transition-all shrink-0"
        >
          <Heart className={`w-3.5 h-3.5 ${liked ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-end sm:items-center justify-center sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[82dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10 gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-sm font-bold text-white">
              Comments{' '}
              <span className="font-mono-num text-zinc-400">({visibleComments.length})</span>
            </span>
            {whisperCount > 0 && (
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-white/[0.05] border border-white/10">
                <button
                  type="button"
                  onClick={() => setViewFilter('all')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold transition-colors ${
                    viewFilter === 'all' ? 'bg-white/15 text-white' : 'text-zinc-400'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setViewFilter('whispers')}
                  className={`px-2 py-0.5 rounded-md text-[10px] font-bold inline-flex items-center gap-1 transition-colors ${
                    viewFilter === 'whispers'
                      ? 'bg-fuchsia-600/40 text-fuchsia-200'
                      : 'text-zinc-400'
                  }`}
                >
                  <EyeOff className="w-2.5 h-2.5" />
                  <span className="font-mono-num">{whisperCount}</span>
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {pinNotice && (
          <div className="mt-2 px-3 py-1.5 rounded-xl bg-violet-500/15 border border-violet-500/35 text-[11px] font-semibold text-violet-200 text-center">
            {pinNotice}
          </div>
        )}

        <div className="flex-1 overflow-y-auto py-3 space-y-3.5">
          {topLevelComments.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              {commentPolicy === 'off'
                ? 'Comments are turned off for this Spark.'
                : 'No comments yet — be the first!'}
            </div>
          ) : (
            topLevelComments.map(({ comment, parsed }) => {
              const replies = repliesByParent[comment.id] || [];
              const expanded = Boolean(expandedThreads[comment.id]);
              return (
                <div key={comment.id} className="space-y-1">
                  {renderCommentRow(comment, parsed, comment.id, false)}

                  {replies.length > 0 && (
                    <div className="pl-10 space-y-1">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedThreads((prev) => ({
                            ...prev,
                            [comment.id]: !prev[comment.id],
                          }))
                        }
                        className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 py-1 transition-colors"
                      >
                        <span className="w-5 h-px bg-white/20" />
                        {expanded ? (
                          <>
                            <ChevronUp className="w-3 h-3" />
                            <span>Hide replies</span>
                          </>
                        ) : (
                          <>
                            <ChevronDown className="w-3 h-3" />
                            <span>
                              View {replies.length} {replies.length === 1 ? 'reply' : 'replies'}
                            </span>
                          </>
                        )}
                      </button>

                      {expanded && (
                        <div className="space-y-1.5 border-l border-white/10 pl-3">
                          {replies.map((r) =>
                            renderCommentRow(r.comment, r.parsed, comment.id, true)
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              );
            })
          )}

          {hiddenWordFiltered.length > 0 && (
            <div className="pt-2 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={() => setShowHiddenDrawer((v) => !v)}
                className="w-full py-2 px-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 text-[11px] font-semibold text-zinc-400 flex items-center justify-between"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  <span>Hidden by word filter ({hiddenWordFiltered.length})</span>
                </span>
                {showHiddenDrawer ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {showHiddenDrawer && (
                <div className="mt-2 space-y-2.5 opacity-80">
                  {hiddenWordFiltered.map(({ comment, parsed }) =>
                    renderCommentRow(comment, parsed, parsed.parentId || comment.id, false)
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {activeMention && canComment && (
          <MentionSuggestionList
            query={activeMention.query}
            onSelect={handleSelectMention}
            excludeUserId={currentUser?.id}
            placement="above"
          />
        )}

        {replyTarget && (
          <div className="mb-1.5 px-3 py-1.5 rounded-xl bg-white/[0.05] border border-white/10 flex items-center justify-between text-[11px] text-zinc-300">
            <span>
              Replying to <strong className="text-sky-400">@{replyTarget.handle}</strong>
            </span>
            <button
              type="button"
              onClick={() => setReplyTarget(null)}
              aria-label="Cancel reply"
              className="text-zinc-400 hover:text-white p-0.5"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {whisperMode && canComment && (
          <div className="mb-1.5 px-3 py-1.5 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/35 flex items-center justify-between text-[11px] text-fuchsia-200">
            <span className="inline-flex items-center gap-1.5 font-medium">
              <Lock className="w-3 h-3 text-fuchsia-300 shrink-0" />
              <span>Whisper on — only creator &amp; co-author can see this</span>
            </span>
            {!replyTarget?.isWhisper && (
              <button
                type="button"
                onClick={() => setWhisperMode(false)}
                className="text-fuchsia-300 hover:text-white font-bold ml-2 shrink-0"
              >
                Off
              </button>
            )}
          </div>
        )}

        {showGifPicker && canComment && (
          <div className="mb-2 h-60 rounded-2xl bg-[#0c0e14] border border-white/15 p-2.5 flex flex-col">
            <div className="flex items-center justify-between pb-1.5 shrink-0">
              <span className="text-[11px] font-bold text-zinc-300">Choose a GIF</span>
              <button
                type="button"
                onClick={() => setShowGifPicker(false)}
                aria-label="Close GIF picker"
                className="text-zinc-400 hover:text-white p-1 rounded-lg"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <GifPicker
                mode="gifs"
                onSelect={(item) => {
                  setPendingGif({
                    url: item.gifUrl,
                    previewUrl: item.previewUrl,
                    title: item.title,
                  });
                  setShowGifPicker(false);
                  inputRef.current?.focus();
                }}
              />
            </div>
          </div>
        )}

        {pendingGif && canComment && (
          <div className="mb-1.5 px-2.5 py-2 rounded-2xl bg-[#0c0e14] border border-fuchsia-500/35 flex items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={pendingGif.previewUrl}
                alt={pendingGif.title}
                referrerPolicy="no-referrer"
                className="w-12 h-9 rounded-lg object-cover border border-white/10 shrink-0"
              />
              <span className="text-[11px] font-semibold text-fuchsia-200 truncate">
                GIF attached · add caption or send
              </span>
            </div>
            <button
              type="button"
              onClick={() => setPendingGif(null)}
              aria-label="Remove GIF"
              className="text-zinc-400 hover:text-rose-300 p-1 rounded-lg shrink-0"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {!canComment ? (
          <div className="pt-3 border-t border-white/10 flex items-center justify-center gap-2 text-xs text-zinc-400 py-2">
            <MessageSquareOff className="w-4 h-4 text-zinc-500 shrink-0" />
            <span>
              {commentPolicy === 'off'
                ? 'Comments on this Spark have been disabled.'
                : `Only followers of @${sparkAuthor?.handle || 'creator'} can comment.`}
            </span>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="pt-2 border-t border-white/10 flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                if (!replyTarget?.isWhisper) setWhisperMode((v) => !v);
              }}
              title={
                whisperMode
                  ? 'Whisper mode active (private to creator)'
                  : 'Send as private Whisper (only creator sees)'
              }
              aria-label="Toggle Whisper private comment"
              className={`min-w-[40px] min-h-[44px] flex items-center justify-center rounded-2xl border active:scale-95 transition-all shrink-0 ${
                whisperMode
                  ? 'bg-fuchsia-600/30 border-fuchsia-400/60 text-fuchsia-200'
                  : 'bg-[#0c0e14] border-white/10 hover:border-fuchsia-500/40 text-zinc-400 hover:text-fuchsia-300'
              }`}
            >
              <EyeOff className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setShowGifPicker((v) => !v)}
              title="Attach GIF comment"
              aria-label="Attach GIF comment"
              className={`min-w-[40px] min-h-[44px] flex items-center justify-center rounded-2xl border text-[11px] font-extrabold active:scale-95 transition-all shrink-0 ${
                showGifPicker || pendingGif
                  ? 'bg-violet-600/30 border-violet-400/60 text-violet-200'
                  : 'bg-[#0c0e14] border-white/10 hover:border-violet-500/40 text-zinc-300 hover:text-violet-200'
              }`}
            >
              GIF
            </button>
            <button
              type="button"
              onClick={handleInsertAt}
              title="Mention someone"
              aria-label="Mention someone"
              className="min-w-[40px] min-h-[44px] flex items-center justify-center rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-sky-500/40 text-sky-400 active:scale-95 transition-all shrink-0"
            >
              <AtSign className="w-4 h-4" />
            </button>
            <input
              ref={inputRef}
              type="text"
              value={text}
              onChange={(e) => {
                const { value: sanitized } = sanitizeRestrictedInput(e.target.value);
                setText(sanitized);
                setCursorPos(e.target.selectionStart ?? sanitized.length);
              }}
              onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
              onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
              placeholder={
                whisperMode
                  ? 'Whisper privately to the creator...'
                  : replyTarget
                  ? `Reply to @${replyTarget.handle}...`
                  : pendingGif
                  ? 'Optional caption for GIF...'
                  : 'Add a comment... (@ to mention)'
              }
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
            <button
              type="submit"
              disabled={!text.trim() && !pendingGif}
              aria-label="Post comment"
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white active:scale-95 transition-transform shrink-0"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
