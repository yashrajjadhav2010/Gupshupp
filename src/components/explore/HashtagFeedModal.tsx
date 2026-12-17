import React, { useMemo, useState } from 'react';
import {
  Flame,
  Hash,
  Heart,
  MapPin,
  MessageCircle,
  Plus,
  Repeat2,
  Sparkles,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  extractHashtags,
  filterSparksByHashtag,
  getSparkSearchableText,
  normalizeHashtag,
} from '../../lib/hashtags';
import {
  canViewerSeeSpark,
  formatSparkRelativeShort,
  isSparkLikeCountHidden,
  parseSparkContent,
} from '../../lib/sparkContent';
import { canViewerSeeNote } from '../../lib/notes';
import { getFollowingIdSet } from '../../lib/privacy';
import { getUserAvatarFallback } from '../../services/avatarService';
import { SparkPost } from '../../types';
import { MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { CommentsSheet } from '../sparks/CommentsSheet';
import { RepostModal } from '../sparks/RepostModal';
import { SparkVisualCard } from '../sparks/SparkVisualCard';

interface HashtagFeedModalProps {
  tag: string | null;
  onClose: () => void;
  onViewProfile: (userId: string) => void;
  onSelectTag: (tag: string) => void;
  onPostWithTag: (tag: string) => void;
}

export function HashtagFeedModal({
  tag,
  onClose,
  onViewProfile,
  onSelectTag,
  onPostWithTag,
}: HashtagFeedModalProps) {
  const {
    currentUser,
    users,
    usersById,
    follows,
    blockedUsers,
    sparks,
    toggleSparkLike,
    voteSparkPoll,
  } = useApp();

  const [sortMode, setSortMode] = useState<'top' | 'recent'>('top');
  const [commentSpark, setCommentSpark] = useState<SparkPost | null>(null);
  const [repostTarget, setRepostTarget] = useState<SparkPost | null>(null);

  const normalizedTag = tag ? normalizeHashtag(tag) : '';

  const followingIds = useMemo(
    () => getFollowingIdSet(follows, currentUser?.id),
    [follows, currentUser?.id]
  );

  const matchingSparks = useMemo(() => {
    if (!normalizedTag) return [];
    const myArchived = new Set(currentUser?.vault_settings?.archivedSparkIds || []);
    const mutedSet = new Set(currentUser?.vault_settings?.mutedUserIds || []);
    const blockedSet = new Set(
      blockedUsers
        .filter((b) => b.blocker_id === currentUser?.id)
        .map((b) => b.blocked_id)
    );
    const viewerId = currentUser?.id || '';
    const list = filterSparksByHashtag(sparks, normalizedTag).filter((s) => {
      if (myArchived.has(s.id) || mutedSet.has(s.author_id) || blockedSet.has(s.author_id)) {
        return false;
      }
      const author = usersById[s.author_id];
      const authorArchived = author?.vault_settings?.archivedSparkIds || [];
      if (authorArchived.includes(s.id)) return false;
      return canViewerSeeSpark(s, viewerId, author, followingIds, usersById);
    });
    if (sortMode === 'recent') {
      return [...list].sort(
        (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );
    }
    return [...list].sort((a, b) => {
      const scoreA = a.likes.length * 2 + a.comments_count * 3;
      const scoreB = b.likes.length * 2 + b.comments_count * 3;
      if (scoreA !== scoreB) return scoreB - scoreA;
      return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
    });
  }, [blockedUsers, currentUser?.id, currentUser?.vault_settings?.archivedSparkIds, currentUser?.vault_settings?.mutedUserIds, followingIds, normalizedTag, sortMode, sparks, usersById]);

  const matchingNotes = useMemo(() => {
    if (!normalizedTag) return [];
    const mutedSet = new Set(currentUser?.vault_settings?.mutedUserIds || []);
    const blockedSet = new Set(
      blockedUsers
        .filter((b) => b.blocker_id === currentUser?.id)
        .map((b) => b.blocked_id)
    );
    return users.filter((u) => {
      if (mutedSet.has(u.id) || blockedSet.has(u.id)) return false;
      if (!canViewerSeeNote(u, currentUser?.id, followingIds)) return false;
      return extractHashtags(u.active_note?.text).some((t) => t.normalized === normalizedTag);
    });
  }, [blockedUsers, currentUser?.id, currentUser?.vault_settings?.mutedUserIds, followingIds, normalizedTag, users]);

  const repostCountById = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of sparks) {
      const parsed = parseSparkContent(s.image_url);
      if (parsed.kind === 'repost') {
        const origId = parsed.repost.originalSparkId;
        counts.set(origId, (counts.get(origId) || 0) + 1);
      }
    }
    return counts;
  }, [sparks]);

  const relatedTags = useMemo(() => {
    const counts = new Map<string, { display: string; count: number }>();
    for (const s of matchingSparks) {
      const tags = extractHashtags(getSparkSearchableText(s));
      for (const t of tags) {
        if (t.normalized === normalizedTag) continue;
        const prev = counts.get(t.normalized);
        if (prev) prev.count += 1;
        else counts.set(t.normalized, { display: t.raw, count: 1 });
      }
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 6)
      .map(([norm, val]) => ({ normalized: norm, display: val.display }));
  }, [matchingSparks, normalizedTag]);

  const totalLikes = useMemo(
    () => matchingSparks.reduce((sum, s) => sum + s.likes.length, 0),
    [matchingSparks]
  );

  if (!tag || !normalizedTag || !currentUser) return null;

  const displayTag = tag.replace(/^#/, '').trim() || normalizedTag;
  const liveCommentSpark = commentSpark
    ? sparks.find((s) => s.id === commentSpark.id) || commentSpark
    : null;

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[65] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-2xl h-[94dvh] sm:h-[88dvh] bg-[#0b0d14] border-t sm:border border-white/15 rounded-t-3xl sm:rounded-3xl flex flex-col overflow-hidden shadow-2xl"
        >
          <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

          {/* Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-white/10 bg-[#11121A] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-violet-600/25 to-fuchsia-600/25 border border-fuchsia-500/30 flex items-center justify-center shrink-0">
                <Hash className="w-5 h-5 text-fuchsia-400" />
              </div>
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-extrabold text-white truncate">
                  #{displayTag}
                </h2>
                <div className="text-xs text-zinc-400 font-mono-num">
                  {matchingSparks.length} {matchingSparks.length === 1 ? 'post' : 'posts'}
                  {matchingNotes.length > 0
                    ? ` · ${matchingNotes.length} ${matchingNotes.length === 1 ? 'note' : 'notes'}`
                    : ''}
                  {totalLikes > 0 ? ` · ${totalLikes} likes` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onPostWithTag(displayTag)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center gap-1.5 shadow-md active:scale-95 transition-transform"
              >
                <Plus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Post with #{displayTag}</span>
                <span className="sm:hidden">Post</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close hashtag feed"
                className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Sort & Related Topics Bar */}
          <div className="px-4 sm:px-6 py-2.5 border-b border-white/[0.08] bg-[#0e1018] flex flex-wrap items-center justify-between gap-2 shrink-0">
            <div className="inline-flex items-center gap-1 p-0.5 rounded-xl bg-[#08090f] border border-white/10">
              <button
                type="button"
                onClick={() => setSortMode('top')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  sortMode === 'top'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Top
              </button>
              <button
                type="button"
                onClick={() => setSortMode('recent')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors ${
                  sortMode === 'recent'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                Recent
              </button>
            </div>

            {relatedTags.length > 0 && (
              <div className="flex items-center gap-3 overflow-x-auto no-scrollbar text-xs">
                <span className="text-[11px] text-zinc-500 shrink-0">Related:</span>
                {relatedTags.map((rt) => (
                  <button
                    key={rt.normalized}
                    type="button"
                    onClick={() => onSelectTag(rt.display)}
                    className="text-fuchsia-400 hover:text-fuchsia-300 font-semibold whitespace-nowrap shrink-0 transition-colors"
                  >
                    #{rt.display}
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Scrollable Feed */}
          <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] space-y-4">
            {/* Matching Active 24h Notes */}
            {matchingNotes.length > 0 && (
              <div className="space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                  <span>Live 24h Notes</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {matchingNotes.map((u) => (
                    <div
                      key={u.id}
                      className="rounded-2xl bg-[#11121A] border border-white/10 p-3 space-y-2"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onViewProfile(u.id);
                        }}
                        className="flex items-center gap-2 min-w-0 text-left"
                      >
                        <img
                          src={u.avatar_url || getUserAvatarFallback(u.handle)}
                          alt={u.display_name}
                          referrerPolicy="no-referrer"
                          className="w-7 h-7 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                            <span className="truncate">{u.display_name}</span>
                            <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">@{u.handle}</div>
                        </div>
                      </button>
                      <p className="text-xs text-zinc-200 leading-relaxed break-words">
                        <MentionText
                          text={u.active_note?.text || ''}
                          onMentionClick={(uid) => {
                            onClose();
                            onViewProfile(uid);
                          }}
                          onHashtagClick={(nextTag) => onSelectTag(nextTag)}
                        />
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Matching Sparks */}
            {matchingSparks.length === 0 ? (
              <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center space-y-3">
                <Flame className="w-7 h-7 text-fuchsia-400 mx-auto" />
                <div className="space-y-1">
                  <div className="text-sm font-bold text-white">No Sparks for #{displayTag} yet</div>
                  <p className="text-xs text-zinc-400 max-w-xs mx-auto">
                    Start the conversation by publishing the first Spark tagged #{displayTag}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onPostWithTag(displayTag)}
                  className="min-h-[42px] px-4 py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold inline-flex items-center gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Post with #{displayTag}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                {matchingSparks.map((spark) => {
                  const author = usersById[spark.author_id];
                  const parsed = parseSparkContent(spark.image_url);
                  const isLiked = spark.likes.includes(currentUser.id);
                  const repostCount = repostCountById.get(spark.id) || 0;

                  return (
                    <article
                      key={spark.id}
                      className="rounded-2xl bg-[#11121A] border border-white/10 overflow-hidden"
                    >
                      {/* Author Header */}
                      <div className="px-4 py-3 border-b border-white/[0.06] flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onViewProfile(spark.author_id);
                          }}
                          className="flex items-center gap-2.5 min-w-0 text-left"
                        >
                          <img
                            src={
                              author?.avatar_url ||
                              getUserAvatarFallback(author?.handle || 'user')
                            }
                            alt={author?.display_name || 'User'}
                            referrerPolicy="no-referrer"
                            className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                              <span className="truncate">
                                {author?.display_name || 'GupShup User'}
                              </span>
                              <VerificationBadge tier={getUserVerificationTier(author)} size="xs" />
                            </div>
                            <div className="text-[11px] text-zinc-400 truncate flex items-center gap-1">
                              <span>@{author?.handle || 'user'}</span>
                              <span>·</span>
                              <span className="font-mono-num">
                                {formatSparkRelativeShort(spark.created_at)}
                              </span>
                              {spark.location && (
                                <>
                                  <span>·</span>
                                  <MapPin className="w-2.5 h-2.5 text-fuchsia-400 shrink-0" />
                                  <span className="truncate">{spark.location}</span>
                                </>
                              )}
                            </div>
                          </div>
                        </button>
                      </div>

                      {/* Visual Content */}
                      <SparkVisualCard
                        spark={spark}
                        author={author}
                        currentUserId={currentUser.id}
                        onVotePoll={(target, optId) => void voteSparkPoll(target, optId)}
                        onViewAuthor={(uid) => {
                          onClose();
                          onViewProfile(uid);
                        }}
                        onHashtagClick={(nextTag) => onSelectTag(nextTag)}
                        variant="lightbox"
                      />

                      {/* Caption + Actions */}
                      <div className="px-4 py-3 space-y-2.5">
                        {spark.caption && parsed.kind !== 'text' && (
                          <p className="text-sm text-zinc-200 leading-relaxed break-words">
                            <MentionText
                              text={spark.caption}
                              onMentionClick={(uid) => {
                                onClose();
                                onViewProfile(uid);
                              }}
                              onHashtagClick={(nextTag) => onSelectTag(nextTag)}
                            />
                          </p>
                        )}

                        <div className="flex items-center gap-5 pt-0.5">
                          <button
                            type="button"
                            onClick={() => void toggleSparkLike(spark)}
                            className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-bold text-zinc-200 hover:text-white transition-colors"
                          >
                            <Heart
                              className={`w-4 h-4 ${
                                isLiked ? 'fill-rose-500 text-rose-500' : 'text-zinc-400'
                              }`}
                            />
                            <span className="font-mono-num">
                              {isSparkLikeCountHidden(
                                spark,
                                currentUser.vault_settings?.hideFeedLikeCounts
                              )
                                ? 'Hidden'
                                : spark.likes.length}
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() => setCommentSpark(spark)}
                            className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-white transition-colors"
                          >
                            <MessageCircle className="w-4 h-4 text-zinc-400" />
                            <span className="font-mono-num">{spark.comments_count}</span>
                          </button>

                          {(!author?.is_private || author.id === currentUser.id) && (
                            <button
                              type="button"
                              onClick={() => setRepostTarget(spark)}
                              className="min-h-[36px] inline-flex items-center gap-1.5 text-xs font-bold text-zinc-300 hover:text-emerald-300 transition-colors"
                            >
                              <Repeat2 className="w-4 h-4 text-zinc-400" />
                              <span className="font-mono-num">{repostCount}</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      <CommentsSheet
        spark={liveCommentSpark}
        onClose={() => setCommentSpark(null)}
        onViewProfile={(uid) => {
          setCommentSpark(null);
          onClose();
          onViewProfile(uid);
        }}
        onHashtagClick={(nextTag) => {
          setCommentSpark(null);
          onSelectTag(nextTag);
        }}
      />

      <RepostModal
        spark={repostTarget}
        onClose={() => setRepostTarget(null)}
      />
    </>
  );
}
