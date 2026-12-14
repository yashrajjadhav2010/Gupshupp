import React, { useMemo, useState } from 'react';
import {
  Check,
  Download,
  Flame,
  Heart,
  Loader2,
  Music2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { encodeBlinkResharePayload, VibeRecapBlinkPayload } from '../../lib/blinkExtras';
import { getUserAvatarFallback } from '../../services/avatarService';
import { getChatStreakStatus } from '../../services/streakService';
import { MusicTrack } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface VibeRecapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type RecapThemeId = VibeRecapBlinkPayload['themeId'];

const RECAP_THEMES: {
  id: RecapThemeId;
  label: string;
  bgClass: string;
  swatch: string;
  canvasStops: [string, string, string];
  accentHex: string;
}[] = [
  {
    id: 'obsidian',
    label: 'Obsidian',
    bgClass: 'from-[#0d081c] via-[#261147] to-[#0b0d17]',
    swatch: 'from-violet-600 to-fuchsia-600',
    canvasStops: ['#0d081c', '#2b1252', '#0b0d17'],
    accentHex: '#e879f9',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    bgClass: 'from-[#220b15] via-[#6b1d35] to-[#1a0d16]',
    swatch: 'from-amber-500 to-rose-600',
    canvasStops: ['#220b15', '#7c2139', '#1a0d16'],
    accentHex: '#fbbf24',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    bgClass: 'from-[#06181a] via-[#0e3c3c] to-[#0a1020]',
    swatch: 'from-emerald-400 to-cyan-500',
    canvasStops: ['#06181a', '#0f4745', '#0a1020'],
    accentHex: '#34d399',
  },
  {
    id: 'rose',
    label: 'Noir Rose',
    bgClass: 'from-[#19091e] via-[#4a154b] to-[#120a18]',
    swatch: 'from-pink-500 to-purple-600',
    canvasStops: ['#19091e', '#581959', '#120a18'],
    accentHex: '#f472b6',
  },
];

function computeArchetype(stats: {
  bestStreak: number;
  sparksCount: number;
  totalLikes: number;
  hasAnthem: boolean;
  followersCount: number;
}): { title: string; tagline: string } {
  if (stats.bestStreak >= 7) {
    return {
      title: 'Streak Legend',
      tagline: 'Keeping the group energy alive every single day.',
    };
  }
  if (stats.sparksCount >= 5 || stats.totalLikes >= 15) {
    return {
      title: 'Spark Storyteller',
      tagline: 'Turning everyday moments into unforgettable Sparks.',
    };
  }
  if (stats.hasAnthem) {
    return {
      title: 'Midnight Curator',
      tagline: 'Always setting the soundtrack for the circle.',
    };
  }
  if (stats.followersCount >= 5) {
    return {
      title: 'Social Catalyst',
      tagline: 'The heartbeat bringing everyone together.',
    };
  }
  return {
    title: 'Rising Vibe',
    tagline: 'Fresh voice, bold energy, just getting started.',
  };
}

export function VibeRecapModal({ isOpen, onClose }: VibeRecapModalProps) {
  const { currentUser, usersById, chats, messagesByChat, sparks, blinks, follows, createBlink } =
    useApp();
  const [themeId, setThemeId] = useState<RecapThemeId>('obsidian');
  const [sharing, setSharing] = useState(false);
  const [sharedSuccess, setSharedSuccess] = useState(false);

  const recap = useMemo(() => {
    if (!currentUser) return null;

    const mySparks = sparks.filter((s) => s.author_id === currentUser.id);
    const totalLikes = mySparks.reduce((sum, s) => sum + (s.likes?.length || 0), 0);
    const totalComments = mySparks.reduce((sum, s) => sum + (s.comments_count || 0), 0);

    const followersCount = follows.filter((f) => f.following_id === currentUser.id).length;
    const followingIds = new Set(
      follows.filter((f) => f.follower_id === currentUser.id).map((f) => f.following_id)
    );
    const mutualCount = follows.filter(
      (f) => f.following_id === currentUser.id && followingIds.has(f.follower_id)
    ).length;

    // Best chat streak & top chat buddy
    let bestStreak = 0;
    let topBuddyId: string | null = null;
    let topScore = -1;

    for (const chat of chats) {
      if (chat.deleted_by?.includes(currentUser.id)) continue;
      const streakStatus = getChatStreakStatus(chat, currentUser.id);
      const peak = Math.max(streakStatus.count, streakStatus.bestCount);
      if (peak > bestStreak) bestStreak = peak;

      if (!chat.is_group) {
        const peerId = chat.participants.find((id) => id !== currentUser.id);
        if (peerId && usersById[peerId]) {
          const msgCount = (messagesByChat[chat.id] || []).length;
          const score = peak * 100 + msgCount;
          if (score > topScore) {
            topScore = score;
            topBuddyId = peerId;
          }
        }
      }
    }

    const topBuddy = topBuddyId ? usersById[topBuddyId] : null;

    // Signature anthem (profile song or most-recent Spark/Blink song)
    let signatureTrack: MusicTrack | null = currentUser.profile_song || null;
    if (!signatureTrack) {
      const sparkWithMusic = mySparks.find((s) => s.music_track);
      if (sparkWithMusic?.music_track) {
        signatureTrack = sparkWithMusic.music_track;
      } else {
        const blinkWithMusic = blinks.find(
          (b) => b.author_id === currentUser.id && b.music_track
        );
        if (blinkWithMusic?.music_track) {
          signatureTrack = blinkWithMusic.music_track;
        }
      }
    }

    const archetype = computeArchetype({
      bestStreak,
      sparksCount: mySparks.length,
      totalLikes,
      hasAnthem: Boolean(signatureTrack),
      followersCount,
    });

    const periodLabel = new Date().toLocaleDateString([], { month: 'long', year: 'numeric' });

    return {
      sparksCount: mySparks.length,
      totalLikes,
      totalComments,
      followersCount,
      mutualCount,
      bestStreak,
      topBuddy,
      signatureTrack,
      archetype,
      periodLabel,
    };
  }, [blinks, chats, currentUser, follows, messagesByChat, sparks, usersById]);

  if (!isOpen || !currentUser || !recap) return null;

  const activeTheme = RECAP_THEMES.find((t) => t.id === themeId) || RECAP_THEMES[0];

  const handleShareToBlink = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const payload: VibeRecapBlinkPayload = {
        kind: 'vibe_recap',
        userId: currentUser.id,
        handle: currentUser.handle,
        displayName: currentUser.display_name,
        avatarUrl: currentUser.avatar_url || '',
        archetype: recap.archetype.title,
        archetypeTagline: recap.archetype.tagline,
        themeId,
        sparksCount: recap.sparksCount,
        totalLikes: recap.totalLikes,
        bestStreak: recap.bestStreak,
        followersCount: recap.followersCount,
        topBuddyName: recap.topBuddy?.display_name,
        topBuddyHandle: recap.topBuddy?.handle,
        anthemTitle: recap.signatureTrack?.title,
        anthemArtist: recap.signatureTrack?.artist,
        periodLabel: recap.periodLabel,
      };

      const gradientForTheme =
        themeId === 'sunset'
          ? 'from-amber-600 via-rose-600 to-purple-900'
          : themeId === 'aurora'
          ? 'from-emerald-700 via-teal-700 to-slate-900'
          : themeId === 'rose'
          ? 'from-pink-600 via-fuchsia-700 to-indigo-950'
          : 'from-violet-700 via-fuchsia-700 to-slate-950';

      await createBlink({
        mediaType: 'image',
        imageUrl: encodeBlinkResharePayload(payload),
        textContent: `My ${recap.periodLabel} GupShup Vibe Recap ✨`,
        gradientStyle: gradientForTheme,
        fontStyle: 'bold',
        moodTag: '✨ Vibe Recap',
        musicTrack: recap.signatureTrack,
      });

      setSharedSuccess(true);
      window.setTimeout(() => {
        setSharedSuccess(false);
        onClose();
      }, 1100);
    } finally {
      setSharing(false);
    }
  };

  const handleDownloadPng = () => {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
    grad.addColorStop(0, activeTheme.canvasStops[0]);
    grad.addColorStop(0.5, activeTheme.canvasStops[1]);
    grad.addColorStop(1, activeTheme.canvasStops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 1080, 1920);

    // Subtle glowing orb accents
    const orb1 = ctx.createRadialGradient(840, 320, 40, 840, 320, 420);
    orb1.addColorStop(0, `${activeTheme.accentHex}44`);
    orb1.addColorStop(1, 'transparent');
    ctx.fillStyle = orb1;
    ctx.fillRect(0, 0, 1080, 1920);

    // Header
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.font = '700 32px Inter, system-ui, sans-serif';
    ctx.fillText(`GUPSHUP VIBE RECAP · ${recap.periodLabel.toUpperCase()}`, 84, 150);

    // User handle & archetype
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 84px Inter, system-ui, sans-serif';
    ctx.fillText(recap.archetype.title, 84, 300);

    ctx.fillStyle = 'rgba(255,255,255,0.78)';
    ctx.font = '500 38px Inter, system-ui, sans-serif';
    ctx.fillText(`@${currentUser.handle} · ${currentUser.display_name}`, 84, 375);

    ctx.fillStyle = 'rgba(255,255,255,0.68)';
    ctx.font = '400 34px Inter, system-ui, sans-serif';
    ctx.fillText(recap.archetype.tagline, 84, 445);

    // 2x2 Stat Grid
    const cards = [
      { label: 'BEST STREAK', value: `${recap.bestStreak}d` },
      { label: 'SPARKS SHARED', value: String(recap.sparksCount) },
      { label: 'SPARK LIKES', value: String(recap.totalLikes) },
      { label: 'FOLLOWERS', value: String(recap.followersCount) },
    ];
    cards.forEach((c, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 84 + col * 468;
      const y = 580 + row * 280;
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(x, y, 444, 244, 36);
      ctx.fill();

      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = activeTheme.accentHex;
      ctx.font = '700 26px Inter, system-ui, sans-serif';
      ctx.fillText(c.label, x + 38, y + 72);

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 92px Inter, system-ui, sans-serif';
      ctx.fillText(c.value, x + 38, y + 185);
    });

    // Top Chat Buddy & Anthem
    let footerY = 1220;
    if (recap.topBuddy) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(84, footerY, 912, 165, 34);
      ctx.fill();
      ctx.fillStyle = activeTheme.accentHex;
      ctx.font = '700 24px Inter, system-ui, sans-serif';
      ctx.fillText('TOP CHAT BUDDY', 124, footerY + 58);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 44px Inter, system-ui, sans-serif';
      ctx.fillText(
        `${recap.topBuddy.display_name} (@${recap.topBuddy.handle})`,
        124,
        footerY + 122
      );
      footerY += 200;
    }

    if (recap.signatureTrack) {
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.beginPath();
      ctx.roundRect(84, footerY, 912, 165, 34);
      ctx.fill();
      ctx.fillStyle = activeTheme.accentHex;
      ctx.font = '700 24px Inter, system-ui, sans-serif';
      ctx.fillText('SIGNATURE ANTHEM', 124, footerY + 58);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 40px Inter, system-ui, sans-serif';
      ctx.fillText(
        `${recap.signatureTrack.title} — ${recap.signatureTrack.artist}`.slice(0, 42),
        124,
        footerY + 122
      );
    }

    // Wordmark footer
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 54px Inter, system-ui, sans-serif';
    ctx.fillText('GupShup.', 84, 1810);

    const link = document.createElement('a');
    link.download = `gupshup-vibe-recap-${currentUser.handle}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[94dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Sparkles className="w-5 h-5 text-fuchsia-400" />
            <h2 className="text-sm font-extrabold text-white">Your GupShup Vibe Recap</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close recap"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Shareable Poster Card */}
        <div
          className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${activeTheme.bgClass} border border-white/15 p-5 space-y-4 shadow-2xl`}
        >
          <div className="pointer-events-none absolute -top-16 -right-12 w-48 h-48 rounded-full bg-fuchsia-500/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-16 -left-12 w-48 h-48 rounded-full bg-violet-500/20 blur-3xl" />

          {/* Header row */}
          <div className="relative z-10 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                alt={currentUser.display_name}
                referrerPolicy="no-referrer"
                className="w-10 h-10 rounded-full object-cover border-2 border-white/25 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white flex items-center gap-1 truncate">
                  <span className="truncate">{currentUser.display_name}</span>
                  <VerificationBadge tier={getUserVerificationTier(currentUser)} size="xs" />
                </div>
                <div className="text-[11px] text-white/65 truncate">@{currentUser.handle}</div>
              </div>
            </div>
            <span className="text-[10px] font-bold uppercase tracking-wider text-white/75 px-2.5 py-1 rounded-lg bg-white/10 border border-white/15 shrink-0">
              {recap.periodLabel}
            </span>
          </div>

          {/* Archetype Title */}
          <div className="relative z-10 space-y-1 pt-1">
            <div className="text-[10px] font-bold uppercase tracking-[0.2em] text-fuchsia-300">
              Your Vibe Archetype
            </div>
            <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-none">
              {recap.archetype.title}
            </h3>
            <p className="text-xs text-white/75 leading-snug">{recap.archetype.tagline}</p>
          </div>

          {/* 2x2 Stats Grid */}
          <div className="relative z-10 grid grid-cols-2 gap-2.5">
            <div className="rounded-2xl bg-black/30 backdrop-blur-md border border-white/10 p-3 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-amber-300">
                <Flame className="w-3 h-3" />
                <span>Best Streak</span>
              </div>
              <div className="text-2xl font-black text-white font-mono-num">
                {recap.bestStreak}d
              </div>
            </div>

            <div className="rounded-2xl bg-black/30 backdrop-blur-md border border-white/10 p-3 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-fuchsia-300">
                <Sparkles className="w-3 h-3" />
                <span>Sparks</span>
              </div>
              <div className="text-2xl font-black text-white font-mono-num">
                {recap.sparksCount}
              </div>
            </div>

            <div className="rounded-2xl bg-black/30 backdrop-blur-md border border-white/10 p-3 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-rose-300">
                <Heart className="w-3 h-3" />
                <span>Spark Likes</span>
              </div>
              <div className="text-2xl font-black text-white font-mono-num">
                {recap.totalLikes}
              </div>
            </div>

            <div className="rounded-2xl bg-black/30 backdrop-blur-md border border-white/10 p-3 space-y-0.5">
              <div className="flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-sky-300">
                <Users className="w-3 h-3" />
                <span>Circle</span>
              </div>
              <div className="text-2xl font-black text-white font-mono-num">
                {recap.followersCount}
                {recap.mutualCount > 0 && (
                  <span className="text-[11px] font-semibold text-white/60 ml-1">
                    ({recap.mutualCount} mutual)
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Top Buddy & Signature Anthem */}
          {(recap.topBuddy || recap.signatureTrack) && (
            <div className="relative z-10 space-y-2">
              {recap.topBuddy && (
                <div className="rounded-2xl bg-black/30 border border-white/10 px-3 py-2.5 flex items-center gap-2.5">
                  <img
                    src={
                      recap.topBuddy.avatar_url || getUserAvatarFallback(recap.topBuddy.handle)
                    }
                    alt={recap.topBuddy.display_name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-white/20 shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Top Chat Buddy
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      {recap.topBuddy.display_name}{' '}
                      <span className="text-white/60 font-medium">@{recap.topBuddy.handle}</span>
                    </div>
                  </div>
                </div>
              )}

              {recap.signatureTrack && (
                <div className="rounded-2xl bg-black/30 border border-white/10 px-3 py-2.5 flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-fuchsia-500/20 border border-fuchsia-400/30 flex items-center justify-center shrink-0">
                    <Music2 className="w-4 h-4 text-fuchsia-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Signature Anthem
                    </div>
                    <div className="text-xs font-bold text-white truncate">
                      {recap.signatureTrack.title}{' '}
                      <span className="text-white/60 font-medium">
                        · {recap.signatureTrack.artist}
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Brand Footer */}
          <div className="relative z-10 pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-white/60">
            <span className="font-extrabold text-white tracking-tight">GupShup.</span>
            <span>Real moments · Zero noise</span>
          </div>
        </div>

        {/* Theme Switcher */}
        <div className="grid grid-cols-4 gap-1.5">
          {RECAP_THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setThemeId(t.id)}
              className={`py-2 px-2 rounded-xl border text-[11px] font-bold flex items-center justify-center gap-1.5 transition-all ${
                themeId === t.id
                  ? 'border-white bg-white/10 text-white'
                  : 'border-white/10 bg-[#0c0e14] text-zinc-400 hover:text-white'
              }`}
            >
              <span className={`w-3 h-3 rounded-full bg-gradient-to-br ${t.swatch} shrink-0`} />
              <span className="truncate">{t.label}</span>
            </button>
          ))}
        </div>

        {/* Share Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={handleDownloadPng}
            className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all"
          >
            <Download className="w-4 h-4 text-zinc-300" />
            <span>Save Card</span>
          </button>

          <button
            type="button"
            disabled={sharing}
            onClick={() => void handleShareToBlink()}
            className="min-h-[44px] px-3.5 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-fuchsia-950/30 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {sharing ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : sharedSuccess ? (
              <Check className="w-4 h-4" />
            ) : (
              <Sparkles className="w-4 h-4" />
            )}
            <span>{sharedSuccess ? 'Posted!' : 'Share to Blink'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
