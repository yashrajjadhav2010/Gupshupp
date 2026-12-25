import React, { useRef, useState } from 'react';
import { AtSign, BarChart3, Loader2, Lock, Repeat2, Sparkles, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import { parseSparkContent } from '../../lib/sparkContent';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { SparkPost, UserProfile } from '../../types';
import { ReshareToBlinkModal } from '../blinks/ReshareToBlinkModal';
import { MentionSuggestionList } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface RepostModalProps {
  spark: SparkPost | null;
  onClose: () => void;
}

const MAX_QUOTE_CHARS = 320;

export function RepostModal({ spark, onClose }: RepostModalProps) {
  const { currentUser, usersById, repostSpark } = useApp();
  const [quoteText, setQuoteText] = useState('');
  const [cursorPos, setCursorPos] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [showShareToBlink, setShowShareToBlink] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  if (!spark || !currentUser) return null;

  const parsed = parseSparkContent(spark.image_url);
  const author = usersById[spark.author_id];
  const displaySource =
    parsed.kind === 'repost' && !parsed.quoteText
      ? {
          authorName: parsed.repost.originalAuthorName,
          authorHandle: parsed.repost.originalAuthorHandle,
          authorAvatar: parsed.repost.originalAuthorAvatar,
          authorObj: usersById[parsed.repost.originalAuthorId] || null,
          media: parseSparkContent(parsed.repost.originalImageUrl),
          caption: parsed.repost.originalCaption,
        }
      : {
          authorName: author?.display_name || 'Tashaan User',
          authorHandle: author?.handle || 'user',
          authorAvatar: author?.avatar_url || '',
          authorObj: author || null,
          media: parsed,
          caption: spark.caption,
        };
  const isPrivateSource = Boolean(
    displaySource.authorObj?.is_private && displaySource.authorObj.id !== currentUser.id
  );

  const activeMention = getActiveMentionQuery(quoteText, cursorPos);

  const handleSelectMention = (user: UserProfile) => {
    if (!activeMention) return;
    const { nextText, nextCursor } = applyMentionSuggestion(
      quoteText,
      activeMention.startIndex,
      activeMention.endIndex,
      user.handle,
      MAX_QUOTE_CHARS
    );
    setQuoteText(nextText);
    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handleInsertAt = () => {
    const pos =
      typeof textareaRef.current?.selectionStart === 'number'
        ? textareaRef.current.selectionStart
        : quoteText.length;
    const before = quoteText.slice(0, pos);
    const after = quoteText.slice(pos);
    const addition = before.length > 0 && !/[\s([{"']$/.test(before) ? ' @' : '@';
    const nextText = `${before}${addition}${after}`.slice(0, MAX_QUOTE_CHARS);
    const nextCursor = Math.min(nextText.length, before.length + addition.length);
    setQuoteText(nextText);
    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      textareaRef.current?.focus();
      textareaRef.current?.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handlePublish = async (asQuote: boolean) => {
    if (submitting || isPrivateSource) return;
    if (asQuote && containsRestrictedEmoji(quoteText)) {
      notifyRestrictedEmoji();
      return;
    }
    setSubmitting(true);
    try {
      await repostSpark(spark, asQuote ? quoteText : '');
      setQuoteText('');
      setCursorPos(0);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[90dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Repeat2 className="w-4 h-4 text-emerald-400" />
            <span>Repost or Quote Spark</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {isPrivateSource ? (
          <div className="rounded-2xl bg-amber-500/10 border border-amber-500/30 px-3.5 py-2.5 flex items-center gap-2 text-xs text-amber-200">
            <Lock className="w-4 h-4 shrink-0 text-amber-300" />
            <span>
              @{displaySource.authorHandle} has a private account — their Sparks cannot be reposted or shared to Blinks.
            </span>
          </div>
        ) : (
          /* Quick 1-Tap Actions: Instant Repost & Reshare to Blink */
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              disabled={submitting}
              onClick={() => void handlePublish(false)}
              className="min-h-[46px] px-3 py-2.5 rounded-2xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/35 text-emerald-300 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
            >
              {submitting && !quoteText.trim() ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Repeat2 className="w-4 h-4 shrink-0" />
              )}
              <span className="truncate">Repost to Feed</span>
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => setShowShareToBlink(true)}
              className="min-h-[46px] px-3 py-2.5 rounded-2xl bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/35 text-fuchsia-200 text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.99] transition-all"
            >
              <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0" />
              <span className="truncate">Add to Blink</span>
            </button>
          </div>
        )}

        {/* Quote Commentary Composer */}
        <div className="space-y-1.5">
          <div className="rounded-2xl bg-[#0a0c12] border border-white/10 p-3.5 space-y-3">
            <div className="flex items-start gap-2.5">
              <img
                src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                alt={currentUser.display_name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-white/15 shrink-0"
              />
              <div className="flex-1 min-w-0 space-y-1.5">
                <div className="text-xs font-bold text-white truncate">
                  {currentUser.display_name}{' '}
                  <span className="text-zinc-500 font-normal">@{currentUser.handle}</span>
                </div>
                <textarea
                  ref={textareaRef}
                  rows={3}
                  value={quoteText}
                  onChange={(e) => {
                    const { value: val } = sanitizeRestrictedInput(e.target.value.slice(0, MAX_QUOTE_CHARS));
                    setQuoteText(val);
                    setCursorPos(e.target.selectionStart ?? val.length);
                  }}
                  onClick={(e) => setCursorPos(e.currentTarget.selectionStart ?? quoteText.length)}
                  onKeyUp={(e) => setCursorPos(e.currentTarget.selectionStart ?? quoteText.length)}
                  placeholder="Add your thoughts to Quote this Spark... (@mention or #hashtag)"
                  className="w-full bg-transparent text-base sm:text-sm text-zinc-100 placeholder:text-zinc-500 focus:outline-none resize-none leading-relaxed"
                />
              </div>
            </div>

            {/* Embedded Original Spark Preview */}
            <div className="rounded-xl bg-[#11131d] border border-white/10 p-3 space-y-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={
                    displaySource.authorAvatar ||
                    getUserAvatarFallback(displaySource.authorHandle)
                  }
                  alt={displaySource.authorName}
                  referrerPolicy="no-referrer"
                  className="w-5 h-5 rounded-full object-cover shrink-0"
                />
                <span className="text-xs font-bold text-white truncate">
                  {displaySource.authorName}
                </span>
                <VerificationBadge
                  tier={getUserVerificationTier(displaySource.authorObj)}
                  size="xs"
                />
                <span className="text-[11px] text-zinc-500 truncate">
                  @{displaySource.authorHandle}
                </span>
              </div>

              {displaySource.media.kind === 'photo' && (
                <div className="space-y-1.5">
                  <img
                    src={optimizeCloudinaryUrl(displaySource.media.imageUrl, { width: 480 })}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="w-full max-h-36 object-cover rounded-lg border border-white/10"
                  />
                  {displaySource.caption && (
                    <p className="text-xs text-zinc-300 line-clamp-2">{displaySource.caption}</p>
                  )}
                </div>
              )}

              {displaySource.media.kind === 'text' && (
                <p className="text-xs text-zinc-200 line-clamp-3 leading-relaxed">
                  {displaySource.media.text}
                </p>
              )}

              {displaySource.media.kind === 'poll' && (
                <div className="space-y-1">
                  <div className="text-xs font-bold text-white flex items-center gap-1.5">
                    <BarChart3 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                    <span className="line-clamp-2">{displaySource.media.poll.question}</span>
                  </div>
                  <div className="text-[11px] text-zinc-400">
                    {displaySource.media.poll.options.length} poll options
                  </div>
                </div>
              )}

              {displaySource.media.kind === 'repost' && (
                <p className="text-xs text-zinc-300 line-clamp-3">
                  {displaySource.media.quoteText || `Repost of @${displaySource.media.repost.originalAuthorHandle}`}
                </p>
              )}
            </div>

            <div className="flex items-center justify-between pt-1">
              <button
                type="button"
                onClick={handleInsertAt}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-[11px] font-semibold text-sky-300"
              >
                <AtSign className="w-3 h-3" />
                <span>Mention</span>
              </button>
              <span className="text-[11px] font-mono-num text-zinc-500">
                {quoteText.length}/{MAX_QUOTE_CHARS}
              </span>
            </div>
          </div>

          {activeMention && (
            <MentionSuggestionList
              query={activeMention.query}
              onSelect={handleSelectMention}
              excludeUserId={currentUser.id}
              placement="below"
            />
          )}
        </div>

        <button
          type="button"
          disabled={submitting || !quoteText.trim() || isPrivateSource}
          onClick={() => void handlePublish(true)}
          className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
        >
          {submitting && quoteText.trim() && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Publish Quote Spark</span>
        </button>
      </div>

      <ReshareToBlinkModal
        source={showShareToBlink ? { kind: 'spark', spark } : null}
        onClose={() => setShowShareToBlink(false)}
        onPublished={() => {
          setShowShareToBlink(false);
          onClose();
        }}
      />
    </div>
  );
}
