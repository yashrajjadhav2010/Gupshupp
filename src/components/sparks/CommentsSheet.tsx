import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AtSign, ChevronDown, ChevronUp, Heart, Send, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { parseSparkCommentBody } from '../../lib/commentMeta';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import { getUserAvatarFallback } from '../../services/avatarService';
import { SparkComment, SparkPost, UserProfile } from '../../types';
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
    sparkCommentsBySpark,
    loadSparkComments,
    addSparkComment,
    toggleSparkCommentLike,
  } = useApp();
  const [text, setText] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [replyTarget, setReplyTarget] = useState<{
    parentId: string;
    handle: string;
  } | null>(null);
  const [expandedThreads, setExpandedThreads] = useState<Record<string, boolean>>({});
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (spark) {
      loadSparkComments(spark.id);
      setReplyTarget(null);
    }
  }, [spark?.id]);

  const rawComments = spark ? sparkCommentsBySpark[spark.id] || [] : [];

  const { topLevelComments, repliesByParent } = useMemo(() => {
    const parsedList = rawComments.map((c) => ({
      comment: c,
      parsed: parseSparkCommentBody(c.text),
    }));
    const idSet = new Set(rawComments.map((c) => c.id));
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
    return { topLevelComments: roots, repliesByParent: byParent };
  }, [rawComments]);

  if (!spark) return null;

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

  const handleReplyTo = (rootCommentId: string, handle: string) => {
    setReplyTarget({ parentId: rootCommentId, handle });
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
    if (!text.trim()) return;
    const parentId = replyTarget?.parentId || null;
    await addSparkComment(spark.id, text, parentId);
    if (parentId) {
      setExpandedThreads((prev) => ({ ...prev, [parentId]: true }));
    }
    setText('');
    setCursorPos(0);
    setReplyTarget(null);
  };

  const renderCommentRow = (
    c: SparkComment,
    parsed: ReturnType<typeof parseSparkCommentBody>,
    rootCommentId: string,
    isReply = false
  ) => {
    const author = usersById[c.author_id];
    const liked = Boolean(currentUser && parsed.likes.includes(currentUser.id));

    return (
      <div key={c.id} className={`flex items-start gap-2.5 ${isReply ? 'pt-2' : ''}`}>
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
          </div>
          <p className="text-xs text-zinc-200 mt-0.5 break-words leading-relaxed">
            <MentionText
              text={parsed.text}
              onMentionClick={onViewProfile ? handleOpenProfile : undefined}
              onHashtagClick={onHashtagClick ? handleOpenHashtag : undefined}
            />
          </p>
          <div className="mt-1 flex items-center gap-3 text-[11px] text-zinc-500">
            {author?.handle && (
              <button
                type="button"
                onClick={() => handleReplyTo(rootCommentId, author.handle)}
                className="font-semibold hover:text-zinc-300 transition-colors"
              >
                Reply
              </button>
            )}
            {parsed.likes.length > 0 && (
              <span className="font-mono-num">
                {parsed.likes.length} {parsed.likes.length === 1 ? 'like' : 'likes'}
              </span>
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
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <span className="text-sm font-bold text-white">
            Comments <span className="font-mono-num text-zinc-400">({rawComments.length})</span>
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close comments"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-3.5">
          {topLevelComments.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No comments yet — be the first!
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
        </div>

        {activeMention && (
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

        <form onSubmit={handleSubmit} className="pt-2 border-t border-white/10 flex items-center gap-2">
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
              setText(e.target.value);
              setCursorPos(e.target.selectionStart ?? e.target.value.length);
            }}
            onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
            onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? text.length)}
            placeholder={
              replyTarget
                ? `Reply to @${replyTarget.handle}...`
                : 'Add a comment... (@ to mention)'
            }
            className="flex-1 min-w-0 px-4 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
          />
          <button
            type="submit"
            aria-label="Post comment"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white active:scale-95 transition-transform shrink-0"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>
    </div>
  );
}
