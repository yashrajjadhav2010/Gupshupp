import React, { useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Eye,
  Flame,
  Heart,
  Image as ImageIcon,
  Layers,
  MessageCircle,
  MessageSquareText,
  Plus,
  Repeat2,
  Sparkles,
  TrendingUp,
  Users,
  Vote,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getSparkSummaryText, parseSparkContent, ParsedSparkContent } from '../../lib/sparkContent';
import { SparkPost } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface CreatorInsightsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenCreateSpark: () => void;
  onSelectSpark?: (spark: SparkPost) => void;
}

type TimeframeKey = '7d' | '30d' | 'all';

interface SparkMetricsRow {
  spark: SparkPost;
  kind: ParsedSparkContent['kind'];
  label: string;
  likes: number;
  comments: number;
  reposts: number;
  pollVotes: number;
  totalEngagement: number;
}

export function CreatorInsightsModal({
  isOpen,
  onClose,
  onOpenCreateSpark,
  onSelectSpark,
}: CreatorInsightsModalProps) {
  const { currentUser, sparks, blinks, follows } = useApp();
  const [timeframe, setTimeframe] = useState<TimeframeKey>('30d');

  const nowMs = Date.now();
  const windowMs =
    timeframe === '7d'
      ? 7 * 24 * 60 * 60 * 1000
      : timeframe === '30d'
      ? 30 * 24 * 60 * 60 * 1000
      : null;
  const cutoffMs = windowMs ? nowMs - windowMs : 0;

  // Count reposts received per original Spark ID across the platform
  const repostsReceivedBySparkId = useMemo(() => {
    const map = new Map<string, number>();
    for (const s of sparks) {
      const parsed = parseSparkContent(s.image_url);
      if (parsed.kind === 'repost') {
        const origId = parsed.repost.originalSparkId;
        map.set(origId, (map.get(origId) || 0) + 1);
      }
    }
    return map;
  }, [sparks]);

  const analytics = useMemo(() => {
    if (!currentUser) {
      return {
        followersTotal: 0,
        newFollowersInRange: 0,
        myAllSparks: [] as SparkPost[],
        rows: [] as SparkMetricsRow[],
        totalLikes: 0,
        totalComments: 0,
        totalReposts: 0,
        totalPollVotes: 0,
        totalEngagement: 0,
        avgPerPost: 0,
        engagementRatePct: 0,
        activeBlinkCount: 0,
        blinkViewsTotal: 0,
        blinkLikesTotal: 0,
        highlightSlidesTotal: 0,
        formatStats: [] as {
          kind: ParsedSparkContent['kind'];
          label: string;
          count: number;
          avgEngagement: number;
          sharePct: number;
        }[],
        timelineBuckets: [] as { label: string; value: number; posts: number }[],
        pollSparks: [] as {
          spark: SparkPost;
          question: string;
          totalVotes: number;
          options: { id: string; text: string; votes: number; pct: number }[];
        }[],
        topSparks: [] as SparkMetricsRow[],
      };
    }

    const myFollowers = follows.filter((f) => f.following_id === currentUser.id);
    const newFollowersInRange = windowMs
      ? myFollowers.filter((f) => new Date(f.created_at).getTime() >= cutoffMs).length
      : myFollowers.length;

    const myAllSparks = sparks.filter((s) => s.author_id === currentUser.id);
    const scopedSparks = windowMs
      ? myAllSparks.filter((s) => new Date(s.created_at).getTime() >= cutoffMs)
      : myAllSparks;

    const rows: SparkMetricsRow[] = scopedSparks.map((spark) => {
      const parsed = parseSparkContent(spark.image_url);
      const likes = spark.likes?.length || 0;
      const comments = spark.comments_count || 0;
      const reposts = repostsReceivedBySparkId.get(spark.id) || 0;
      const pollVotes =
        parsed.kind === 'poll'
          ? parsed.poll.options.reduce((sum, opt) => sum + opt.votes.length, 0)
          : 0;
      return {
        spark,
        kind: parsed.kind,
        label: getSparkSummaryText(spark),
        likes,
        comments,
        reposts,
        pollVotes,
        totalEngagement: likes + comments + reposts + pollVotes,
      };
    });

    const totalLikes = rows.reduce((s, r) => s + r.likes, 0);
    const totalComments = rows.reduce((s, r) => s + r.comments, 0);
    const totalReposts = rows.reduce((s, r) => s + r.reposts, 0);
    const totalPollVotes = rows.reduce((s, r) => s + r.pollVotes, 0);
    const totalEngagement = totalLikes + totalComments + totalReposts + totalPollVotes;
    const avgPerPost = rows.length > 0 ? totalEngagement / rows.length : 0;
    const followerBase = Math.max(1, myFollowers.length);
    const engagementRatePct = rows.length > 0 ? (avgPerPost / followerBase) * 100 : 0;

    // Active Blinks & Highlights
    const nowIso = new Date(nowMs).toISOString();
    const myActiveBlinks = blinks.filter(
      (b) => b.author_id === currentUser.id && b.expires_at > nowIso
    );
    const blinkViewsTotal = myActiveBlinks.reduce(
      (s, b) =>
        s + (b.viewers_data || []).filter((v) => v.userId !== currentUser.id).length,
      0
    );
    const blinkLikesTotal = myActiveBlinks.reduce((s, b) => s + (b.likes?.length || 0), 0);
    const highlightSlidesTotal = (currentUser.vault_settings?.blinkHighlights || []).reduce(
      (s, h) => s + (h.items?.length || 0),
      0
    );

    // Content format mix
    const formatMeta: { kind: ParsedSparkContent['kind']; label: string }[] = [
      { kind: 'photo', label: 'Photo Sparks' },
      { kind: 'text', label: 'Text Posts' },
      { kind: 'thread', label: 'Spark Threads' },
      { kind: 'poll', label: 'Creator Polls' },
      { kind: 'repost', label: 'Reposts & Quotes' },
    ];
    const formatStats = formatMeta.map((fm) => {
      const matching = rows.filter((r) => r.kind === fm.kind);
      const count = matching.length;
      const sumEng = matching.reduce((s, r) => s + r.totalEngagement, 0);
      return {
        kind: fm.kind,
        label: fm.label,
        count,
        avgEngagement: count > 0 ? sumEng / count : 0,
        sharePct: rows.length > 0 ? Math.round((count / rows.length) * 100) : 0,
      };
    });

    // Engagement timeline buckets
    let timelineBuckets: { label: string; value: number; posts: number }[] = [];
    if (timeframe === '7d') {
      const dayMs = 24 * 60 * 60 * 1000;
      const startDay = new Date(nowMs);
      startDay.setHours(0, 0, 0, 0);
      timelineBuckets = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(startDay.getTime() - (6 - i) * dayMs);
        const nextD = d.getTime() + dayMs;
        const inDay = rows.filter((r) => {
          const t = new Date(r.spark.created_at).getTime();
          return t >= d.getTime() && t < nextD;
        });
        return {
          label: d.toLocaleDateString([], { weekday: 'short' }),
          value: inDay.reduce((s, r) => s + r.totalEngagement, 0),
          posts: inDay.length,
        };
      });
    } else if (timeframe === '30d') {
      const bucketDays = 3;
      const bucketMs = bucketDays * 24 * 60 * 60 * 1000;
      const endOfToday = new Date(nowMs);
      endOfToday.setHours(23, 59, 59, 999);
      const endTs = endOfToday.getTime();
      timelineBuckets = Array.from({ length: 10 }, (_, i) => {
        const bucketEnd = endTs - (9 - i) * bucketMs;
        const bucketStart = bucketEnd - bucketMs;
        const inBucket = rows.filter((r) => {
          const t = new Date(r.spark.created_at).getTime();
          return t > bucketStart && t <= bucketEnd;
        });
        const labelDate = new Date(bucketEnd);
        return {
          label: labelDate.toLocaleDateString([], { month: 'short', day: 'numeric' }),
          value: inBucket.reduce((s, r) => s + r.totalEngagement, 0),
          posts: inBucket.length,
        };
      });
    } else {
      const chronological = [...rows]
        .sort(
          (a, b) =>
            new Date(a.spark.created_at).getTime() - new Date(b.spark.created_at).getTime()
        )
        .slice(-10);
      timelineBuckets = chronological.map((r, idx) => ({
        label: new Date(r.spark.created_at).toLocaleDateString([], {
          month: 'short',
          day: 'numeric',
        }) || `#${idx + 1}`,
        value: r.totalEngagement,
        posts: 1,
      }));
    }

    // Poll vote breakdowns
    const pollSparks = rows
      .filter((r) => r.kind === 'poll')
      .map((r) => {
        const parsed = parseSparkContent(r.spark.image_url);
        if (parsed.kind !== 'poll') return null;
        const totalVotes = parsed.poll.options.reduce((s, o) => s + o.votes.length, 0);
        return {
          spark: r.spark,
          question: parsed.poll.question,
          totalVotes,
          options: parsed.poll.options.map((o) => ({
            id: o.id,
            text: o.text,
            votes: o.votes.length,
            pct: totalVotes > 0 ? Math.round((o.votes.length / totalVotes) * 100) : 0,
          })),
        };
      })
      .filter((x): x is NonNullable<typeof x> => x !== null);

    const topSparks = [...rows]
      .sort((a, b) => {
        if (b.totalEngagement !== a.totalEngagement) return b.totalEngagement - a.totalEngagement;
        return new Date(b.spark.created_at).getTime() - new Date(a.spark.created_at).getTime();
      })
      .slice(0, 8);

    return {
      followersTotal: myFollowers.length,
      newFollowersInRange,
      myAllSparks,
      rows,
      totalLikes,
      totalComments,
      totalReposts,
      totalPollVotes,
      totalEngagement,
      avgPerPost,
      engagementRatePct,
      activeBlinkCount: myActiveBlinks.length,
      blinkViewsTotal,
      blinkLikesTotal,
      highlightSlidesTotal,
      formatStats,
      timelineBuckets,
      pollSparks,
      topSparks,
    };
  }, [blinks, currentUser, cutoffMs, follows, nowMs, repostsReceivedBySparkId, sparks, timeframe, windowMs]);

  if (!isOpen || !currentUser) return null;

  const maxBucketVal = Math.max(1, ...analytics.timelineBuckets.map((b) => b.value));

  return (
    <div className="fixed inset-0 z-[75] bg-[#08090f] flex flex-col overflow-hidden">
      {/* Top Bar */}
      <header className="shrink-0 px-4 sm:px-8 pt-[max(0.85rem,env(safe-area-inset-top))] pb-3.5 border-b border-white/10 bg-[#0d0f17] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-violet-600/25 to-fuchsia-600/25 border border-fuchsia-500/30 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5 text-fuchsia-400" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <h1 className="text-base sm:text-lg font-extrabold text-white tracking-tight truncate">
                Creator Insights
              </h1>
              <VerificationBadge tier={getUserVerificationTier(currentUser)} size="xs" />
            </div>
            <p className="text-xs text-zinc-400 truncate">
              @{currentUser.handle} · Live audience &amp; Spark performance
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {/* Timeframe Selector */}
          <div className="inline-flex items-center p-0.5 rounded-xl bg-[#08090f] border border-white/10">
            {(
              [
                { id: '7d' as TimeframeKey, label: '7D' },
                { id: '30d' as TimeframeKey, label: '30D' },
                { id: 'all' as TimeframeKey, label: 'All' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setTimeframe(opt.id)}
                className={`min-h-[34px] px-3 rounded-lg text-xs font-bold transition-colors ${
                  timeframe === opt.id
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              onClose();
              onOpenCreateSpark();
            }}
            className="hidden sm:inline-flex min-h-[38px] px-3.5 py-2 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-xs font-bold text-white items-center gap-1.5 transition-colors"
          >
            <Plus className="w-3.5 h-3.5 text-fuchsia-400" />
            <span>New Spark</span>
          </button>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Creator Insights"
            className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl bg-white/[0.06] hover:bg-white/10 text-zinc-300 hover:text-white transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </header>

      {/* Main Scrollable Dashboard */}
      <div className="flex-1 overflow-y-auto pb-[max(2rem,env(safe-area-inset-bottom))]">
        <div className="max-w-6xl mx-auto px-4 sm:px-8 py-5 sm:py-6 space-y-6">
          {/* 4 KPI Summary Cards */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="rounded-2xl bg-[#11121A] border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] font-semibold uppercase tracking-wider">Followers</span>
                <Users className="w-4 h-4 text-violet-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono-num">
                {analytics.followersTotal.toLocaleString()}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num">
                {timeframe === 'all'
                  ? 'Total audience'
                  : `+${analytics.newFollowersInRange} in last ${timeframe === '7d' ? '7 days' : '30 days'}`}
              </div>
            </div>

            <div className="rounded-2xl bg-[#11121A] border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] font-semibold uppercase tracking-wider">
                  Engagements
                </span>
                <Heart className="w-4 h-4 text-rose-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono-num">
                {analytics.totalEngagement.toLocaleString()}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num truncate">
                {analytics.totalLikes} likes · {analytics.totalComments} replies · {analytics.totalReposts} reposts
              </div>
            </div>

            <div className="rounded-2xl bg-[#11121A] border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] font-semibold uppercase tracking-wider">
                  Engagement Rate
                </span>
                <TrendingUp className="w-4 h-4 text-emerald-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono-num">
                {analytics.engagementRatePct.toFixed(1)}%
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num">
                {analytics.avgPerPost.toFixed(1)} avg interactions / Spark ({analytics.rows.length} posts)
              </div>
            </div>

            <div className="rounded-2xl bg-[#11121A] border border-white/10 p-4 space-y-2">
              <div className="flex items-center justify-between text-zinc-400">
                <span className="text-[11px] font-semibold uppercase tracking-wider">
                  Blinks &amp; Highlights
                </span>
                <Eye className="w-4 h-4 text-fuchsia-400" />
              </div>
              <div className="text-2xl sm:text-3xl font-extrabold text-white font-mono-num">
                {analytics.blinkViewsTotal.toLocaleString()}
              </div>
              <div className="text-[11px] text-zinc-400 font-mono-num truncate">
                {analytics.activeBlinkCount} live · {analytics.blinkLikesTotal} likes ·{' '}
                {analytics.highlightSlidesTotal} highlight slides
              </div>
            </div>
          </div>

          {analytics.myAllSparks.length === 0 ? (
            <div className="rounded-3xl bg-[#11121A] border border-white/10 p-10 text-center space-y-3">
              <Sparkles className="w-8 h-8 text-fuchsia-400 mx-auto" />
              <div className="space-y-1">
                <h2 className="text-base font-extrabold text-white">No Spark analytics yet</h2>
                <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                  Publish your first Photo, Text Post, or Creator Poll to track real engagement,
                  poll votes, reposts, and format performance here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenCreateSpark();
                }}
                className="min-h-[44px] px-5 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold inline-flex items-center gap-2"
              >
                <Flame className="w-4 h-4" />
                <span>Create First Spark</span>
              </button>
            </div>
          ) : (
            <>
              {/* Charts Row */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                {/* Engagement Timeline Bar Chart */}
                <div className="lg:col-span-2 rounded-2xl bg-[#11121A] border border-white/10 p-5 flex flex-col justify-between gap-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-extrabold text-white">Engagement Timeline</h2>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        {timeframe === '7d'
                          ? 'Daily interactions across Sparks published in the last 7 days'
                          : timeframe === '30d'
                          ? '3-day interaction totals over the last 30 days'
                          : 'Interaction totals across your most recent Sparks'}
                      </p>
                    </div>
                    <span className="text-xs font-mono-num font-bold text-fuchsia-300">
                      {analytics.totalEngagement} total
                    </span>
                  </div>

                  {analytics.timelineBuckets.length === 0 ? (
                    <div className="h-44 flex items-center justify-center text-xs text-zinc-500">
                      No Sparks published in this timeframe.
                    </div>
                  ) : (
                    <div className="h-48 pt-4 flex items-end gap-2 sm:gap-3">
                      {analytics.timelineBuckets.map((bucket, idx) => {
                        const heightPct =
                          bucket.value > 0
                            ? Math.max(10, Math.round((bucket.value / maxBucketVal) * 100))
                            : 4;
                        return (
                          <div
                            key={`${bucket.label}_${idx}`}
                            className="flex-1 h-full flex flex-col items-center justify-end gap-1.5 min-w-0 group"
                          >
                            <div className="text-[10px] font-mono-num font-semibold text-zinc-400 group-hover:text-white transition-colors">
                              {bucket.value > 0 ? bucket.value : ''}
                            </div>
                            <div className="w-full flex-1 flex items-end justify-center">
                              <div
                                title={`${bucket.label}: ${bucket.value} engagements (${bucket.posts} posts)`}
                                style={{ height: `${heightPct}%` }}
                                className={`w-full max-w-[34px] rounded-t-lg transition-all ${
                                  bucket.value > 0
                                    ? 'bg-gradient-to-t from-violet-600 to-fuchsia-500 group-hover:from-violet-500 group-hover:to-fuchsia-400'
                                    : 'bg-white/[0.06]'
                                }`}
                              />
                            </div>
                            <div className="text-[10px] text-zinc-500 truncate max-w-full">
                              {bucket.label}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Format Breakdown */}
                <div className="rounded-2xl bg-[#11121A] border border-white/10 p-5 space-y-4">
                  <div>
                    <h2 className="text-sm font-extrabold text-white">Content Format Mix</h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Which post formats drive the highest response
                    </p>
                  </div>

                  <div className="space-y-3.5">
                    {analytics.formatStats.map((item) => {
                      const Icon =
                        item.kind === 'photo'
                          ? ImageIcon
                          : item.kind === 'text'
                          ? MessageSquareText
                          : item.kind === 'thread'
                          ? Layers
                          : item.kind === 'poll'
                          ? Vote
                          : Repeat2;
                      return (
                        <div key={item.kind} className="space-y-1.5">
                          <div className="flex items-center justify-between text-xs gap-2">
                            <span className="inline-flex items-center gap-1.5 font-semibold text-zinc-200 truncate">
                              <Icon className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
                              <span className="truncate">{item.label}</span>
                            </span>
                            <span className="font-mono-num text-[11px] text-zinc-400 shrink-0">
                              {item.count} · {item.avgEngagement.toFixed(1)} avg
                            </span>
                          </div>
                          <div className="h-1.5 w-full rounded-full bg-white/[0.07] overflow-hidden">
                            <div
                              style={{ width: `${item.sharePct}%` }}
                              className="h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Poll Breakdowns (only shown if creator posted Polls in range) */}
              {analytics.pollSparks.length > 0 && (
                <section className="rounded-2xl bg-[#11121A] border border-white/10 p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-sm font-extrabold text-white">Poll Results Breakdown</h2>
                      <p className="text-[11px] text-zinc-400 mt-0.5">
                        Live voter distribution across your Creator Polls
                      </p>
                    </div>
                    <span className="text-xs font-mono-num text-zinc-400">
                      {analytics.totalPollVotes} total votes
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                    {analytics.pollSparks.map((p) => (
                      <div
                        key={p.spark.id}
                        className="rounded-2xl bg-[#0b0d14] border border-white/[0.08] p-4 space-y-3"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="text-xs font-bold text-white leading-snug">
                            {p.question}
                          </div>
                          <span className="text-[11px] font-mono-num text-zinc-400 shrink-0">
                            {p.totalVotes} {p.totalVotes === 1 ? 'vote' : 'votes'}
                          </span>
                        </div>
                        <div className="space-y-2">
                          {p.options.map((opt) => (
                            <div key={opt.id} className="space-y-1">
                              <div className="flex items-center justify-between text-[11px] gap-2">
                                <span className="text-zinc-300 truncate">{opt.text}</span>
                                <span className="font-mono-num text-zinc-400 shrink-0">
                                  {opt.pct}% ({opt.votes})
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                                <div
                                  style={{ width: `${opt.pct}%` }}
                                  className="h-full rounded-full bg-gradient-to-r from-sky-400 to-violet-500"
                                />
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                </section>
              )}

              {/* Top Performing Sparks Table */}
              <section className="rounded-2xl bg-[#11121A] border border-white/10 overflow-hidden">
                <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-extrabold text-white">Top Performing Sparks</h2>
                    <p className="text-[11px] text-zinc-400 mt-0.5">
                      Ranked by combined likes, replies, reposts, and poll votes
                    </p>
                  </div>
                  <span className="text-xs font-mono-num text-zinc-400">
                    Top {analytics.topSparks.length}
                  </span>
                </div>

                {analytics.topSparks.length === 0 ? (
                  <div className="p-8 text-center text-xs text-zinc-500">
                    No Sparks in this period. Switch to “All” to view your full history.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/[0.07] text-[11px] font-semibold uppercase tracking-wider text-zinc-500">
                          <th className="py-3 pl-5 pr-3">Spark</th>
                          <th className="py-3 px-3">Type</th>
                          <th className="py-3 px-3 text-right">Likes</th>
                          <th className="py-3 px-3 text-right">Replies</th>
                          <th className="py-3 px-3 text-right">Reposts</th>
                          <th className="py-3 pl-3 pr-5 text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.06] text-xs">
                        {analytics.topSparks.map((row) => (
                          <tr
                            key={row.spark.id}
                            onClick={() => {
                              if (onSelectSpark) {
                                onClose();
                                onSelectSpark(row.spark);
                              }
                            }}
                            className={`transition-colors ${
                              onSelectSpark ? 'cursor-pointer hover:bg-white/[0.04]' : ''
                            }`}
                          >
                            <td className="py-3 pl-5 pr-3 max-w-[260px]">
                              <div className="flex items-center gap-2 min-w-0">
                                <span className="font-semibold text-zinc-100 truncate">
                                  {row.label}
                                </span>
                                {onSelectSpark && (
                                  <ArrowUpRight className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
                                )}
                              </div>
                              <div className="text-[11px] text-zinc-500 mt-0.5">
                                {new Date(row.spark.created_at).toLocaleDateString([], {
                                  month: 'short',
                                  day: 'numeric',
                                  year: 'numeric',
                                })}
                              </div>
                            </td>
                            <td className="py-3 px-3 capitalize text-zinc-300">{row.kind}</td>
                            <td className="py-3 px-3 text-right font-mono-num text-zinc-200">
                              <span className="inline-flex items-center justify-end gap-1">
                                <Heart className="w-3 h-3 text-rose-400" />
                                {row.likes}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num text-zinc-200">
                              <span className="inline-flex items-center justify-end gap-1">
                                <MessageCircle className="w-3 h-3 text-zinc-400" />
                                {row.comments}
                              </span>
                            </td>
                            <td className="py-3 px-3 text-right font-mono-num text-zinc-200">
                              <span className="inline-flex items-center justify-end gap-1">
                                <Repeat2 className="w-3 h-3 text-emerald-400" />
                                {row.reposts}
                              </span>
                            </td>
                            <td className="py-3 pl-3 pr-5 text-right font-mono-num font-extrabold text-fuchsia-300">
                              {row.totalEngagement}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
