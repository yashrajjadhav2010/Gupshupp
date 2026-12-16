import React from 'react';
import {
  BarChart3,
  ExternalLink,
  EyeOff,
  Flame,
  Heart,
  Layers,
  MapPin,
  Music2,
  Repeat2,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { BlinkResharePayload } from '../../lib/blinkExtras';
import { getSparkFontClass, getSparkTheme } from '../../lib/sparkContent';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface BlinkReshareCardProps {
  payload: BlinkResharePayload;
  interactive?: boolean;
  onOpenAuthor?: (authorId: string) => void;
  onOpenSpark?: (sparkId: string, authorId: string) => void;
}

export function BlinkReshareCard({
  payload,
  interactive = true,
  onOpenAuthor,
  onOpenSpark,
}: BlinkReshareCardProps) {
  const { usersById } = useApp();

  if (payload.kind === 'blink_repost') {
    const origAuthor = usersById[payload.originalAuthorId] || null;
    const displayName = origAuthor?.display_name || payload.originalAuthorName;
    const handle = origAuthor?.handle || payload.originalAuthorHandle;
    const avatar =
      origAuthor?.avatar_url || payload.originalAuthorAvatar || getUserAvatarFallback(handle);

    const fontClass =
      payload.originalFontStyle === 'serif'
        ? 'font-editorial italic'
        : payload.originalFontStyle === 'mono'
        ? 'font-mono-num'
        : payload.originalFontStyle === 'bold'
        ? 'font-extrabold tracking-tight'
        : 'font-medium';

    const handleCardClick = (e: React.MouseEvent) => {
      if (!interactive) return;
      e.stopPropagation();
      if (payload.originalAuthorId && onOpenAuthor) {
        onOpenAuthor(payload.originalAuthorId);
      }
    };

    return (
      <div className="w-full max-w-[270px] mx-auto space-y-2 pointer-events-auto">
        <div className="flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white shadow">
            <Repeat2 className="w-3.5 h-3.5 text-fuchsia-300" />
            <span>Reposted from @{handle}</span>
          </span>
        </div>

        <div
          onPointerDown={interactive ? (e) => e.stopPropagation() : undefined}
          onClick={handleCardClick}
          className={`relative rounded-3xl overflow-hidden border border-white/25 shadow-[0_20px_50px_rgba(0,0,0,0.55)] bg-black/80 ${
            interactive ? 'cursor-pointer hover:scale-[1.015] active:scale-[0.99] transition-transform' : ''
          }`}
        >
          <div
            className={`relative w-full aspect-[4/5] flex items-center justify-center p-5 ${
              payload.originalMediaType === 'image' && payload.originalImageUrl
                ? 'bg-black'
                : `bg-gradient-to-br ${
                    payload.originalGradientStyle || 'from-violet-600 via-fuchsia-600 to-pink-500'
                  }`
            }`}
          >
            {payload.originalMediaType === 'image' && payload.originalImageUrl && (
              <>
                <img
                  src={optimizeCloudinaryUrl(payload.originalImageUrl, { width: 720 })}
                  alt={`Blink by ${displayName}`}
                  referrerPolicy="no-referrer"
                  className="absolute inset-0 w-full h-full object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/45 via-transparent to-black/70" />
              </>
            )}

            {/* Original Author Header */}
            <div className="absolute top-3 left-3 right-3 z-10 flex items-center gap-2 min-w-0">
              <img
                src={avatar}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-full object-cover border border-white/40 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white flex items-center gap-1 truncate drop-shadow">
                  <span className="truncate">{displayName}</span>
                  <VerificationBadge tier={getUserVerificationTier(origAuthor)} size="xs" />
                </div>
                <div className="text-[10px] text-white/80 truncate drop-shadow">@{handle}</div>
              </div>
            </div>

            {payload.originalTextContent && (
              <p
                className={`relative z-10 text-base sm:text-lg text-white text-center drop-shadow-lg line-clamp-5 ${fontClass}`}
              >
                {payload.originalTextContent}
              </p>
            )}

            {interactive && (
              <div className="absolute bottom-2.5 inset-x-3 z-10 flex items-center justify-center">
                <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-black/55 backdrop-blur-md border border-white/15 text-[10px] font-semibold text-white/90">
                  <span>Tap to view @{handle}</span>
                  <ExternalLink className="w-2.5 h-2.5" />
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (payload.kind === 'vibe_recap') {
    const origUser = usersById[payload.userId] || null;
    const displayName = origUser?.display_name || payload.displayName;
    const handle = origUser?.handle || payload.handle;
    const avatar = origUser?.avatar_url || payload.avatarUrl || getUserAvatarFallback(handle);

    const cardBg =
      payload.themeId === 'sunset'
        ? 'from-[#240c16] via-[#6b1d35] to-[#1a0d16]'
        : payload.themeId === 'aurora'
        ? 'from-[#06181a] via-[#0e3c3c] to-[#0a1020]'
        : payload.themeId === 'rose'
        ? 'from-[#19091e] via-[#4a154b] to-[#120a18]'
        : 'from-[#0d081c] via-[#261147] to-[#0b0d17]';

    return (
      <div className="w-full max-w-[300px] mx-auto space-y-2 pointer-events-auto">
        <div className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-white/85">
          <Sparkles className="w-3.5 h-3.5 text-fuchsia-300" />
          <span>{payload.periodLabel} Vibe Recap</span>
        </div>

        <div
          onPointerDown={interactive ? (e) => e.stopPropagation() : undefined}
          onClick={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            if (payload.userId && onOpenAuthor) onOpenAuthor(payload.userId);
          }}
          className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${cardBg} border border-white/20 p-4 space-y-3 shadow-[0_24px_60px_rgba(0,0,0,0.65)] text-left ${
            interactive ? 'cursor-pointer hover:scale-[1.015] active:scale-[0.99] transition-transform' : ''
          }`}
        >
          <div className="pointer-events-none absolute -top-12 -right-10 w-36 h-36 rounded-full bg-fuchsia-500/20 blur-2xl" />
          <div className="pointer-events-none absolute -bottom-12 -left-10 w-36 h-36 rounded-full bg-violet-500/20 blur-2xl" />

          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={avatar}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-full object-cover border border-white/30 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                  <span className="truncate">{displayName}</span>
                  <VerificationBadge tier={getUserVerificationTier(origUser)} size="xs" />
                </div>
                <div className="text-[10px] text-white/70 truncate">@{handle}</div>
              </div>
            </div>
            {payload.topEmoji && (
              <span className="text-lg leading-none shrink-0" title="Top reaction">
                {payload.topEmoji}
              </span>
            )}
          </div>

          <div className="relative z-10">
            <div className="text-[10px] font-semibold tracking-wide text-fuchsia-300">
              Vibe Archetype{payload.peakTimeLabel ? ` · ${payload.peakTimeLabel}` : ''}
            </div>
            <div className="text-xl font-black text-white tracking-tight leading-tight mt-0.5">
              {payload.archetype}
            </div>
            {payload.archetypeTagline && (
              <p className="font-editorial italic text-[11px] text-white/80 leading-snug mt-0.5">
                {payload.archetypeTagline}
              </p>
            )}
          </div>

          <div className="relative z-10 grid grid-cols-2 gap-1.5">
            <div className="rounded-xl bg-black/30 border border-white/10 px-2.5 py-2">
              <div className="text-[10px] font-semibold text-amber-300 flex items-center gap-1">
                <Flame className="w-2.5 h-2.5" />
                <span>Best Streak</span>
              </div>
              <div className="text-base font-black text-white font-mono-num">
                {payload.bestStreak}d
              </div>
            </div>
            <div className="rounded-xl bg-black/30 border border-white/10 px-2.5 py-2">
              <div className="text-[10px] font-semibold text-fuchsia-300 flex items-center gap-1">
                <Sparkles className="w-2.5 h-2.5" />
                <span>{typeof payload.messagesSent === 'number' && payload.messagesSent > 0 ? 'Messages' : 'Sparks'}</span>
              </div>
              <div className="text-base font-black text-white font-mono-num">
                {typeof payload.messagesSent === 'number' && payload.messagesSent > 0
                  ? payload.messagesSent
                  : payload.sparksCount}
              </div>
            </div>
            <div className="rounded-xl bg-black/30 border border-white/10 px-2.5 py-2">
              <div className="text-[10px] font-semibold text-rose-300 flex items-center gap-1">
                <Heart className="w-2.5 h-2.5" />
                <span>Spark Likes</span>
              </div>
              <div className="text-base font-black text-white font-mono-num">
                {payload.totalLikes}
              </div>
            </div>
            <div className="rounded-xl bg-black/30 border border-white/10 px-2.5 py-2">
              <div className="text-[10px] font-semibold text-sky-300 flex items-center gap-1">
                <Users className="w-2.5 h-2.5" />
                <span>Circle</span>
              </div>
              <div className="text-base font-black text-white font-mono-num">
                {payload.followersCount}
              </div>
            </div>
          </div>

          {(payload.topBuddyName || payload.anthemTitle) && (
            <div className="relative z-10 space-y-1.5">
              {payload.topBuddyName && (
                <div className="rounded-xl bg-black/30 border border-white/10 px-2.5 py-1.5 text-[11px] text-white/85 truncate">
                  <span className="text-white/55">Top Buddy: </span>
                  <span className="font-bold text-white">{payload.topBuddyName}</span>
                </div>
              )}
              {payload.anthemTitle && (
                <div className="rounded-xl bg-black/35 border border-white/10 px-2.5 py-1.5 flex items-center gap-2">
                  <Music2 className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                  <span className="text-[11px] font-semibold text-white truncate">
                    {payload.anthemTitle}
                    {payload.anthemArtist ? ` · ${payload.anthemArtist}` : ''}
                  </span>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (payload.kind === 'ama_answer') {
    const origUser = usersById[payload.recipientId] || null;
    const displayName = origUser?.display_name || payload.recipientName;
    const handle = origUser?.handle || payload.recipientHandle;
    const avatar =
      origUser?.avatar_url || payload.recipientAvatar || getUserAvatarFallback(handle);

    return (
      <div className="w-full max-w-[292px] mx-auto space-y-3 pointer-events-auto">
        {/* NGL-Style Prompt + Anonymous Question Card */}
        <div
          onPointerDown={interactive ? (e) => e.stopPropagation() : undefined}
          onClick={(e) => {
            if (!interactive) return;
            e.stopPropagation();
            if (payload.recipientId && onOpenAuthor) onOpenAuthor(payload.recipientId);
          }}
          className={`rounded-3xl overflow-hidden shadow-[0_22px_55px_rgba(0,0,0,0.55)] border border-white/25 ${
            interactive ? 'cursor-pointer hover:scale-[1.015] active:scale-[0.99] transition-transform' : ''
          }`}
        >
          <div className="px-4 py-3 bg-gradient-to-r from-rose-500 via-fuchsia-600 to-amber-500 flex items-center justify-between gap-2">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-white inline-flex items-center gap-1.5 truncate">
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">{payload.promptText || 'Anonymous Q&A'}</span>
            </span>
          </div>

          <div className="bg-white px-4 py-4 text-center">
            <p className="text-sm sm:text-base font-extrabold text-zinc-950 leading-snug break-words">
              {payload.questionText}
            </p>
          </div>
        </div>

        {/* Author's Answer Card */}
        {payload.answerText && (
          <div className="rounded-3xl bg-black/60 backdrop-blur-xl border border-white/20 px-4 py-3.5 shadow-xl space-y-2 text-left">
            <div className="flex items-center gap-2 min-w-0">
              <img
                src={avatar}
                alt={displayName}
                referrerPolicy="no-referrer"
                className="w-6 h-6 rounded-full object-cover border border-white/30 shrink-0"
              />
              <span className="text-[11px] font-bold text-white/85 truncate flex items-center gap-1">
                <span className="truncate">@{handle}</span>
                <VerificationBadge tier={getUserVerificationTier(origUser)} size="xs" />
              </span>
            </div>
            <p className="text-base sm:text-lg font-extrabold text-white leading-snug break-words drop-shadow">
              {payload.answerText}
            </p>
          </div>
        )}
      </div>
    );
  }

  // Spark Reshare Card
  const origAuthor = usersById[payload.authorId] || null;
  const displayName = origAuthor?.display_name || payload.authorName;
  const handle = origAuthor?.handle || payload.authorHandle;
  const avatar = origAuthor?.avatar_url || payload.authorAvatar || getUserAvatarFallback(handle);
  const sparkTheme = getSparkTheme(payload.themeId);

  const handleSparkCardClick = (e: React.MouseEvent) => {
    if (!interactive) return;
    e.stopPropagation();
    if (onOpenSpark) {
      onOpenSpark(payload.sparkId, payload.authorId);
    } else if (payload.authorId && onOpenAuthor) {
      onOpenAuthor(payload.authorId);
    }
  };

  return (
    <div className="w-full max-w-[290px] mx-auto space-y-2 pointer-events-auto">
      <div className="flex items-center justify-center">
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white shadow">
          <Flame className="w-3.5 h-3.5 text-fuchsia-400" />
          <span>Shared Spark</span>
        </span>
      </div>

      <div
        onPointerDown={interactive ? (e) => e.stopPropagation() : undefined}
        onClick={handleSparkCardClick}
        className={`rounded-3xl overflow-hidden bg-[#10121b]/95 backdrop-blur-xl border border-white/20 shadow-[0_20px_50px_rgba(0,0,0,0.6)] ${
          interactive ? 'cursor-pointer hover:scale-[1.015] active:scale-[0.99] transition-transform' : ''
        }`}
      >
        {/* Header */}
        <div className="px-3.5 py-2.5 flex items-center justify-between gap-2 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <img
              src={avatar}
              alt={displayName}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border border-white/25 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white flex items-center gap-1 truncate">
                <span className="truncate">{displayName}</span>
                <VerificationBadge tier={getUserVerificationTier(origAuthor)} size="xs" />
              </div>
              <div className="text-[10px] text-zinc-400 truncate">@{handle}</div>
            </div>
          </div>
          {payload.location && (
            <span className="inline-flex items-center gap-0.5 text-[10px] text-zinc-400 max-w-[90px] truncate shrink-0">
              <MapPin className="w-2.5 h-2.5 text-fuchsia-400 shrink-0" />
              <span className="truncate">{payload.location}</span>
            </span>
          )}
        </div>

        {/* Body */}
        {payload.sparkKind === 'photo' && payload.imageUrl && (
          <div className="bg-black">
            <img
              src={optimizeCloudinaryUrl(payload.imageUrl, { width: 720 })}
              alt={payload.caption || 'Spark photo'}
              referrerPolicy="no-referrer"
              className="w-full max-h-56 object-cover"
            />
            {payload.caption && (
              <p className="px-3.5 py-2.5 text-xs text-zinc-100 leading-snug line-clamp-2 text-left">
                {payload.caption}
              </p>
            )}
          </div>
        )}

        {(payload.sparkKind === 'text' || payload.sparkKind === 'repost') && (
          <div className={`px-4 py-5 ${sparkTheme.bgClass} text-left`}>
            <p
              className={`text-sm sm:text-base text-white leading-relaxed line-clamp-5 ${getSparkFontClass(
                payload.fontStyle
              )}`}
            >
              {payload.textBody || payload.caption || 'Spark post'}
            </p>
            {payload.sparkKind === 'repost' && payload.caption && (
              <p className="mt-2 pt-2 border-t border-white/15 text-[11px] text-white/75 line-clamp-2">
                {payload.caption}
              </p>
            )}
          </div>
        )}

        {payload.sparkKind === 'thread' && (
          <div className="bg-[#0e1019] text-left">
            {payload.imageUrl && (
              <img
                src={optimizeCloudinaryUrl(payload.imageUrl, { width: 720 })}
                alt={payload.textBody || 'Spark thread'}
                referrerPolicy="no-referrer"
                className="w-full max-h-44 object-cover"
              />
            )}
            <div className="px-4 py-4 space-y-2">
              <div className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
                <Layers className="w-3.5 h-3.5" />
                <span>Thread · {payload.threadCount || 2} posts</span>
              </div>
              <p className="text-sm text-white leading-relaxed line-clamp-4">
                {payload.textBody || payload.caption || 'Spark thread'}
              </p>
            </div>
          </div>
        )}

        {payload.sparkKind === 'poll' && (
          <div className={`px-4 py-4 ${sparkTheme.bgClass} space-y-2.5 text-left`}>
            <div className="flex items-start gap-1.5 text-xs font-extrabold text-white leading-snug">
              <BarChart3 className="w-4 h-4 text-fuchsia-300 shrink-0 mt-0.5" />
              <span className="line-clamp-3">{payload.pollQuestion || 'Creator Poll'}</span>
            </div>
            {(payload.pollOptions || []).length > 0 && (
              <div className="space-y-1.5">
                {(payload.pollOptions || []).slice(0, 3).map((opt, idx) => (
                  <div
                    key={`${opt}_${idx}`}
                    className="px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/15 text-[11px] font-semibold text-white/90 truncate"
                  >
                    {opt}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Footer CTA */}
        {interactive && (
          <div className="px-3.5 py-2 bg-black/40 border-t border-white/10 flex items-center justify-between text-[11px] font-semibold text-fuchsia-300">
            <span>View Spark</span>
            <ExternalLink className="w-3 h-3" />
          </div>
        )}
      </div>
    </div>
  );
}
