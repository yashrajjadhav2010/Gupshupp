import React, { useState } from 'react';
import { BarChart3, Check, ListTree, MapPin, MessageSquareText, Repeat2 } from 'lucide-react';
import {
  formatSparkRelativeShort,
  formatSparkTweetTime,
  getSparkTheme,
  parseSparkContent,
} from '../../lib/sparkContent';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { SparkPost, UserProfile } from '../../types';
import { MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface SparkVisualCardProps {
  spark: SparkPost;
  author?: UserProfile | null;
  onViewAuthor?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
  currentUserId?: string;
  onVotePoll?: (spark: SparkPost, optionId: string) => void;
  variant?: 'feed' | 'lightbox' | 'tile';
  priority?: boolean;
}

export function SparkVisualCard({
  spark,
  author,
  onViewAuthor,
  onHashtagClick,
  currentUserId,
  onVotePoll,
  variant = 'feed',
  priority = false,
}: SparkVisualCardProps) {
  const [threadExpanded, setThreadExpanded] = useState(false);
  const parsed = parseSparkContent(spark.image_url);

  if (parsed.kind === 'photo') {
    const width = variant === 'tile' ? 420 : variant === 'lightbox' ? 960 : 1080;
    return (
      <img
        src={optimizeCloudinaryUrl(parsed.imageUrl, { width })}
        alt={spark.caption || 'Spark photo'}
        loading={priority ? 'eager' : 'lazy'}
        referrerPolicy="no-referrer"
        className={
          variant === 'tile'
            ? 'w-full h-full object-cover group-hover:scale-105 transition-transform duration-300'
            : variant === 'lightbox'
            ? 'w-full max-h-[54dvh] object-cover bg-black'
            : 'w-full h-full object-cover'
        }
      />
    );
  }

  if (parsed.kind === 'repost') {
    const { repost, quoteText } = parsed;
    const nested = parseSparkContent(repost.originalImageUrl);
    const relativeTime = formatSparkRelativeShort(spark.created_at);
    const exactTime = formatSparkTweetTime(spark.created_at);

    if (variant === 'tile') {
      return (
        <div className="w-full h-full bg-[#0e1018] p-2.5 sm:p-3 flex flex-col justify-between text-left relative overflow-hidden">
          <div className="flex items-center gap-1 text-[10px] font-semibold text-emerald-400 truncate">
            <Repeat2 className="w-3 h-3 shrink-0" />
            <span className="truncate">{quoteText ? 'Quote' : 'Repost'}</span>
          </div>
          <p className="text-[11px] sm:text-xs text-zinc-100 leading-snug line-clamp-3 break-words my-auto pb-2">
            {quoteText ? (
              <MentionText text={quoteText} />
            ) : nested.kind === 'text' ? (
              <MentionText text={nested.text} />
            ) : nested.kind === 'poll' ? (
              nested.poll.question
            ) : nested.kind === 'thread' ? (
              nested.items[0]?.text || `Thread (${nested.items.length} posts)`
            ) : (
              repost.originalCaption || `@${repost.originalAuthorHandle}`
            )}
          </p>
        </div>
      );
    }

    const innerCard = (
      <div className="rounded-xl bg-[#090b12] border border-white/[0.1] p-3.5 space-y-2.5">
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            if (repost.originalAuthorId) onViewAuthor?.(repost.originalAuthorId);
          }}
          className="flex items-center gap-2 text-left min-w-0 group"
        >
          <img
            src={repost.originalAuthorAvatar || getUserAvatarFallback(repost.originalAuthorHandle)}
            alt={repost.originalAuthorName}
            referrerPolicy="no-referrer"
            className="w-6 h-6 rounded-full object-cover border border-white/15 shrink-0"
          />
          <span className="text-xs font-bold text-white group-hover:underline truncate">
            {repost.originalAuthorName}
          </span>
          <span className="text-[11px] text-zinc-400 truncate">
            @{repost.originalAuthorHandle}
          </span>
        </button>

        {nested.kind === 'photo' && (
          <div className="space-y-2">
            <img
              src={optimizeCloudinaryUrl(nested.imageUrl, { width: 720 })}
              alt={repost.originalCaption || 'Quoted photo'}
              referrerPolicy="no-referrer"
              className="w-full max-h-56 object-cover rounded-lg border border-white/10"
            />
            {repost.originalCaption && (
              <p className="text-xs text-zinc-300 leading-relaxed break-words">
                <MentionText
                  text={repost.originalCaption}
                  onMentionClick={onViewAuthor}
                  onHashtagClick={onHashtagClick}
                />
              </p>
            )}
          </div>
        )}

        {nested.kind === 'text' && (
          <p className="text-sm text-zinc-100 leading-relaxed whitespace-pre-wrap break-words">
            <MentionText
              text={nested.text}
              onMentionClick={onViewAuthor}
              onHashtagClick={onHashtagClick}
            />
          </p>
        )}

        {nested.kind === 'poll' && (
          <div className="space-y-2">
            <div className="text-xs font-bold text-white flex items-center gap-1.5">
              <BarChart3 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
              <span>
                <MentionText
                  text={nested.poll.question}
                  onMentionClick={onViewAuthor}
                  onHashtagClick={onHashtagClick}
                />
              </span>
            </div>
            <div className="space-y-1">
              {nested.poll.options.slice(0, 4).map((opt) => (
                <div
                  key={opt.id}
                  className="px-2.5 py-1.5 rounded-lg bg-white/[0.04] border border-white/[0.08] text-xs text-zinc-200 flex items-center justify-between gap-2"
                >
                  <span className="truncate">{opt.text}</span>
                  <span className="text-[11px] font-mono-num text-zinc-400 shrink-0">
                    {opt.votes.length}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
        {nested.kind === 'thread' && (
          <div className="space-y-2">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-fuchsia-300">
              <ListTree className="w-3.5 h-3.5" />
              <span>Thread · {nested.items.length} posts</span>
            </div>
            <p className="text-sm text-zinc-100 leading-relaxed whitespace-pre-wrap break-words">
              <MentionText
                text={nested.items[0]?.text || ''}
                onMentionClick={onViewAuthor}
                onHashtagClick={onHashtagClick}
              />
            </p>
          </div>
        )}
      </div>
    );

    if (variant === 'lightbox') {
      return (
        <div className="w-full bg-[#0b0d14] border-b border-white/[0.08] px-5 py-5 text-left space-y-3.5">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <Repeat2 className="w-3.5 h-3.5" />
            <span>{quoteText ? 'Quoted Spark' : 'Reposted Spark'}</span>
          </div>
          {quoteText && (
            <p className="text-base text-zinc-100 leading-relaxed whitespace-pre-wrap break-words">
              <MentionText
                text={quoteText}
                onMentionClick={onViewAuthor}
                onHashtagClick={onHashtagClick}
              />
            </p>
          )}
          {innerCard}
          {exactTime && <div className="text-xs text-zinc-500 font-mono-num">{exactTime}</div>}
        </div>
      );
    }

    return (
      <div className="relative w-full h-full bg-[#08090f] flex items-center justify-center px-4 pr-16 sm:px-6 sm:pr-20 pt-20 pb-28 md:py-16 overflow-y-auto no-scrollbar">
        <div className="w-full rounded-2xl bg-[#0e1018] border border-white/[0.1] p-5 space-y-3.5 text-left shadow-xl">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-400">
            <Repeat2 className="w-3.5 h-3.5 shrink-0" />
            <span>
              {author?.display_name || 'Someone'} {quoteText ? 'quoted' : 'reposted'}
            </span>
          </div>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (author) onViewAuthor?.(author.id);
            }}
            className="flex items-center gap-3 text-left min-w-0 w-full group"
          >
            <img
              src={author?.avatar_url || getUserAvatarFallback(author?.handle || 'u')}
              alt={author?.display_name || 'Author'}
              referrerPolicy="no-referrer"
              className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-sm font-bold text-white group-hover:underline truncate">
                  {author?.display_name || 'GupShup User'}
                </span>
                <VerificationBadge tier={getUserVerificationTier(author)} size="sm" />
              </div>
              <div className="text-xs text-zinc-400 truncate flex items-center gap-1.5">
                <span className="truncate">@{author?.handle || 'user'}</span>
                {relativeTime && (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span className="font-mono-num shrink-0">{relativeTime}</span>
                  </>
                )}
              </div>
            </div>
          </button>

          {quoteText && (
            <p className="text-[16px] leading-relaxed text-zinc-100 whitespace-pre-wrap break-words">
              <MentionText
                text={quoteText}
                onMentionClick={onViewAuthor}
                onHashtagClick={onHashtagClick}
              />
            </p>
          )}

          {innerCard}

          <div className="pt-2 border-t border-white/[0.08] flex items-center gap-5 text-xs text-zinc-400">
            <span>
              <strong className="text-white font-bold font-mono-num">{spark.likes.length}</strong>{' '}
              {spark.likes.length === 1 ? 'Like' : 'Likes'}
            </span>
            <span>
              <strong className="text-white font-bold font-mono-num">
                {spark.comments_count}
              </strong>{' '}
              {spark.comments_count === 1 ? 'Reply' : 'Replies'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (parsed.kind === 'text') {
    const len = parsed.text.length;
    const relativeTime = formatSparkRelativeShort(spark.created_at);
    const exactTime = formatSparkTweetTime(spark.created_at);

    if (variant === 'tile') {
      return (
        <div className="w-full h-full bg-[#0e1018] p-2.5 sm:p-3 flex flex-col justify-between text-left relative overflow-hidden">
          <div className="flex items-center justify-between gap-1.5">
            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-zinc-400 truncate">
              <MessageSquareText className="w-3 h-3 text-sky-400 shrink-0" />
              <span className="truncate">{author ? `@${author.handle}` : 'Post'}</span>
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-zinc-100 leading-snug line-clamp-4 break-words my-auto pb-3">
            <MentionText text={parsed.text} />
          </p>
        </div>
      );
    }

    if (variant === 'lightbox') {
      return (
        <div className="w-full bg-[#0b0d14] border-b border-white/[0.08] px-5 py-6 text-left space-y-4">
          <p
            className={`${
              len > 220 ? 'text-[15px] leading-relaxed' : 'text-lg leading-snug'
            } text-zinc-100 font-normal whitespace-pre-wrap break-words`}
          >
            <MentionText
              text={parsed.text}
              onMentionClick={onViewAuthor}
              onHashtagClick={onHashtagClick}
            />
          </p>
          {exactTime && (
            <div className="text-xs text-zinc-500 font-mono-num">{exactTime}</div>
          )}
        </div>
      );
    }

    // Feed variant: clean, authentic Twitter/X-style post layout
    const bodySizeClass =
      len > 260
        ? 'text-[15px] sm:text-base leading-relaxed'
        : len > 130
        ? 'text-[17px] sm:text-[18px] leading-relaxed'
        : 'text-[20px] sm:text-[22px] leading-snug';

    return (
      <div className="relative w-full h-full bg-[#08090f] flex items-center justify-center px-4 pr-16 sm:px-6 sm:pr-20 pt-20 pb-28 md:py-16 overflow-y-auto no-scrollbar">
        <div className="w-full rounded-2xl bg-[#0e1018] border border-white/[0.1] p-5 space-y-4 text-left shadow-xl">
          {/* Tweet Author Header */}
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (author) onViewAuthor?.(author.id);
            }}
            className="flex items-center gap-3 text-left min-w-0 w-full group"
          >
            <img
              src={author?.avatar_url || getUserAvatarFallback(author?.handle || 'u')}
              alt={author?.display_name || 'Author'}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1 min-w-0">
                <span className="text-sm font-bold text-white group-hover:underline truncate">
                  {author?.display_name || 'GupShup User'}
                </span>
                <VerificationBadge tier={getUserVerificationTier(author)} size="sm" />
              </div>
              <div className="text-xs text-zinc-400 truncate flex items-center gap-1.5">
                <span className="truncate">@{author?.handle || 'user'}</span>
                {relativeTime && (
                  <>
                    <span className="text-zinc-600">·</span>
                    <span className="font-mono-num shrink-0">{relativeTime}</span>
                  </>
                )}
              </div>
            </div>
          </button>

          {/* Main Tweet Body */}
          <p
            className={`${bodySizeClass} text-zinc-100 font-normal whitespace-pre-wrap break-words`}
          >
            <MentionText
              text={parsed.text}
              onMentionClick={onViewAuthor}
              onHashtagClick={onHashtagClick}
            />
          </p>

          {/* Optional Location & Timestamp Meta */}
          <div className="pt-2 border-t border-white/[0.08] flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-zinc-500">
            {exactTime && <span className="font-mono-num">{exactTime}</span>}
            {spark.location && (
              <>
                <span>·</span>
                <span className="inline-flex items-center gap-1 text-zinc-400">
                  <MapPin className="w-3 h-3 text-sky-400 shrink-0" />
                  <span>{spark.location}</span>
                </span>
              </>
            )}
          </div>

          {/* Twitter-style Engagement Summary */}
          <div className="pt-2.5 border-t border-white/[0.08] flex items-center gap-5 text-xs text-zinc-400">
            <span>
              <strong className="text-white font-bold font-mono-num">
                {spark.likes.length}
              </strong>{' '}
              {spark.likes.length === 1 ? 'Like' : 'Likes'}
            </span>
            <span>
              <strong className="text-white font-bold font-mono-num">
                {spark.comments_count}
              </strong>{' '}
              {spark.comments_count === 1 ? 'Reply' : 'Replies'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  if (parsed.kind === 'thread') {
    const { items } = parsed;
    const relativeTime = formatSparkRelativeShort(spark.created_at);
    const exactTime = formatSparkTweetTime(spark.created_at);
    const visibleItems =
      variant === 'lightbox' || threadExpanded || items.length <= 3
        ? items
        : items.slice(0, 3);

    if (variant === 'tile') {
      return (
        <div className="w-full h-full bg-[#0e1018] p-2.5 sm:p-3 flex flex-col justify-between text-left relative overflow-hidden">
          <div className="flex items-center gap-1 text-[10px] font-bold text-fuchsia-300 truncate">
            <ListTree className="w-3 h-3 shrink-0" />
            <span className="truncate">Thread · {items.length}</span>
          </div>
          <p className="text-[11px] sm:text-xs text-zinc-100 leading-snug line-clamp-4 break-words my-auto pb-3">
            <MentionText text={items[0]?.text || 'Spark Thread'} />
          </p>
        </div>
      );
    }

    const threadBody = (
      <div className="space-y-0">
        {visibleItems.map((item, idx) => {
          const isLastVisible = idx === visibleItems.length - 1;
          return (
            <div key={item.id} className="flex items-stretch gap-3">
              <div className="flex flex-col items-center shrink-0">
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-violet-600 to-fuchsia-600 text-[10px] font-extrabold font-mono-num text-white flex items-center justify-center shrink-0 shadow">
                  {idx + 1}
                </div>
                {(!isLastVisible || (!threadExpanded && items.length > 3)) && (
                  <div className="w-0.5 flex-1 my-1 rounded-full bg-gradient-to-b from-fuchsia-500/75 via-violet-500/50 to-white/15 min-h-[18px]" />
                )}
              </div>
              <div className={`flex-1 min-w-0 ${isLastVisible ? 'pb-1' : 'pb-4'} space-y-2`}>
                {item.text && (
                  <p className="text-sm sm:text-[15px] leading-relaxed text-zinc-100 whitespace-pre-wrap break-words">
                    <MentionText
                      text={item.text}
                      onMentionClick={onViewAuthor}
                      onHashtagClick={onHashtagClick}
                    />
                  </p>
                )}
                {item.imageUrl && (
                  <img
                    src={optimizeCloudinaryUrl(item.imageUrl, { width: 720 })}
                    alt={`Thread post ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="w-full max-h-52 object-cover rounded-xl border border-white/10"
                  />
                )}
              </div>
            </div>
          );
        })}

        {variant === 'feed' && items.length > 3 && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              setThreadExpanded((s) => !s);
            }}
            className="mt-1 ml-9 text-xs font-bold text-fuchsia-400 hover:text-fuchsia-300"
          >
            {threadExpanded
              ? 'Show less'
              : `Show ${items.length - 3} more ${items.length - 3 === 1 ? 'post' : 'posts'} in thread`}
          </button>
        )}
      </div>
    );

    if (variant === 'lightbox') {
      return (
        <div className="w-full bg-[#0b0d14] border-b border-white/[0.08] px-5 py-5 text-left space-y-4">
          <div className="inline-flex items-center gap-1.5 text-xs font-bold text-fuchsia-300">
            <ListTree className="w-3.5 h-3.5" />
            <span>Spark Thread · {items.length} posts</span>
          </div>
          {threadBody}
          {exactTime && <div className="text-xs text-zinc-500 font-mono-num">{exactTime}</div>}
        </div>
      );
    }

    return (
      <div className="relative w-full h-full bg-[#08090f] flex items-center justify-center px-4 pr-16 sm:px-6 sm:pr-20 pt-20 pb-28 md:py-16 overflow-y-auto no-scrollbar">
        <div className="w-full max-h-full overflow-y-auto no-scrollbar rounded-2xl bg-[#0e1018] border border-white/[0.1] p-5 space-y-4 text-left shadow-xl">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                if (author) onViewAuthor?.(author.id);
              }}
              className="flex items-center gap-3 text-left min-w-0 flex-1 group"
            >
              <img
                src={author?.avatar_url || getUserAvatarFallback(author?.handle || 'u')}
                alt={author?.display_name || 'Author'}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0"
              />
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1 min-w-0">
                  <span className="text-sm font-bold text-white group-hover:underline truncate">
                    {author?.display_name || 'GupShup User'}
                  </span>
                  <VerificationBadge tier={getUserVerificationTier(author)} size="sm" />
                </div>
                <div className="text-xs text-zinc-400 truncate flex items-center gap-1.5">
                  <span className="truncate">@{author?.handle || 'user'}</span>
                  {relativeTime && (
                    <>
                      <span className="text-zinc-600">·</span>
                      <span className="font-mono-num shrink-0">{relativeTime}</span>
                    </>
                  )}
                </div>
              </div>
            </button>
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/30 text-[11px] font-bold text-fuchsia-300 shrink-0">
              <ListTree className="w-3 h-3" />
              <span>{items.length}</span>
            </span>
          </div>

          {threadBody}

          <div className="pt-2.5 border-t border-white/[0.08] flex items-center gap-5 text-xs text-zinc-400">
            <span>
              <strong className="text-white font-bold font-mono-num">{spark.likes.length}</strong>{' '}
              {spark.likes.length === 1 ? 'Like' : 'Likes'}
            </span>
            <span>
              <strong className="text-white font-bold font-mono-num">
                {spark.comments_count}
              </strong>{' '}
              {spark.comments_count === 1 ? 'Reply' : 'Replies'}
            </span>
          </div>
        </div>
      </div>
    );
  }

  // Poll Spark
  const theme = getSparkTheme(parsed.themeId);
  const { poll } = parsed;
  const totalVotes = poll.options.reduce((sum, opt) => sum + opt.votes.length, 0);
  const userVoted = Boolean(
    currentUserId && poll.options.some((opt) => opt.votes.includes(currentUserId))
  );

  if (variant === 'tile') {
    return (
      <div
        className={`w-full h-full ${theme.bgClass} p-2.5 flex flex-col justify-center gap-1.5 relative overflow-hidden`}
      >
        <span className="absolute top-1.5 left-1.5 w-5 h-5 rounded-full bg-black/45 backdrop-blur-md flex items-center justify-center text-white/90">
          <BarChart3 className="w-2.5 h-2.5" />
        </span>
        <div className="pt-3 text-[11px] font-bold text-white leading-tight line-clamp-2">
          {poll.question}
        </div>
        <div className="space-y-1">
          {poll.options.slice(0, 2).map((opt) => (
            <div
              key={opt.id}
              className="px-2 py-0.5 rounded-md bg-black/35 border border-white/10 text-[9px] text-white/85 truncate"
            >
              {opt.text}
            </div>
          ))}
          {poll.options.length > 2 && (
            <div className="text-[9px] text-white/65 font-medium">
              +{poll.options.length - 2} more
            </div>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative w-full ${
        variant === 'lightbox'
          ? 'min-h-[340px] px-5 py-7'
          : 'h-full px-5 pt-20 pb-44 md:pb-36'
      } ${theme.bgClass} flex flex-col items-center justify-center overflow-hidden`}
    >
      <div className="pointer-events-none absolute -top-24 -right-24 w-64 h-64 rounded-full bg-white/[0.06] blur-3xl" />
      <div className="pointer-events-none absolute -bottom-24 -left-24 w-64 h-64 rounded-full bg-black/30 blur-3xl" />

      <div
        onClick={(e) => e.stopPropagation()}
        onDoubleClick={(e) => e.stopPropagation()}
        className="relative z-20 w-full max-w-[340px] rounded-3xl bg-black/40 backdrop-blur-xl border border-white/15 p-5 space-y-4 shadow-2xl"
      >
        <div className="space-y-2">
          <div className="text-[11px] font-bold text-white/75 flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5" />
            <span>Creator Poll</span>
          </div>
          <h3 className="text-base sm:text-lg font-extrabold text-white leading-snug break-words">
            <MentionText
              text={poll.question}
              onMentionClick={onViewAuthor}
              onHashtagClick={onHashtagClick}
              mentionClassName="text-fuchsia-200 hover:underline font-extrabold"
              hashtagClassName="text-sky-300 hover:underline font-bold"
            />
          </h3>
        </div>

        <div className="space-y-2">
          {poll.options.map((opt) => {
            const count = opt.votes.length;
            const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
            const picked = Boolean(currentUserId && opt.votes.includes(currentUserId));

            return (
              <button
                key={opt.id}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onVotePoll?.(spark, opt.id);
                }}
                className={`relative w-full min-h-[44px] px-3.5 py-2.5 rounded-2xl border text-left overflow-hidden transition-all active:scale-[0.99] ${
                  picked
                    ? 'border-white/55 bg-white/15 shadow-sm'
                    : 'border-white/15 bg-black/30 hover:bg-white/10'
                }`}
              >
                {userVoted && (
                  <div
                    className={`pointer-events-none absolute inset-y-0 left-0 ${theme.accentBarClass} transition-all duration-300`}
                    style={{ width: `${pct}%` }}
                  />
                )}
                <div className="relative z-10 flex items-center justify-between gap-2.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`w-4 h-4 rounded-full border flex items-center justify-center shrink-0 transition-colors ${
                        picked
                          ? 'bg-white border-white text-black'
                          : 'border-white/40 text-transparent'
                      }`}
                    >
                      <Check className="w-2.5 h-2.5 stroke-[3]" />
                    </span>
                    <span className="text-xs sm:text-sm font-semibold text-white break-words">
                      {opt.text}
                    </span>
                  </div>
                  {userVoted && (
                    <span className="text-xs font-extrabold font-mono-num text-white shrink-0">
                      {pct}%
                    </span>
                  )}
                </div>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] text-white/75 pt-0.5 font-mono-num">
          <span>
            {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
          </span>
          <span className="font-sans">
            {poll.allowMultiple ? 'Multiple choices allowed' : 'Tap an option to vote'}
          </span>
        </div>
      </div>
    </div>
  );
}
