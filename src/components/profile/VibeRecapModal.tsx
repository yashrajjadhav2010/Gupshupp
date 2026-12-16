import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  Flame,
  Gamepad2,
  Heart,
  Loader2,
  MessageCircle,
  Music2,
  Pause,
  Play,
  Sparkles,
  Trophy,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { encodeBlinkResharePayload, VibeRecapBlinkPayload } from '../../lib/blinkExtras';
import { GAME_CATALOG } from '../../lib/gameEngine';
import { parseSparkContent } from '../../lib/sparkContent';
import { getUserAvatarFallback } from '../../services/avatarService';
import { isAvatarReactionKey, isTagReactionKey } from '../../services/avatarStickerService';
import { getChatStreakStatus } from '../../services/streakService';
import { MusicTrack } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface VibeRecapModalProps {
  isOpen: boolean;
  onClose: () => void;
}

type RecapThemeId = VibeRecapBlinkPayload['themeId'];

const TOTAL_SLIDES = 5;
const AUTO_ADVANCE_MS = 6500;

const RECAP_THEMES: {
  id: RecapThemeId;
  label: string;
  bgClass: string;
  swatch: string;
  canvasStops: [string, string, string];
  accentHex: string;
  secondaryHex: string;
}[] = [
  {
    id: 'obsidian',
    label: 'Obsidian',
    bgClass: 'from-[#0c0618] via-[#261147] to-[#080a14]',
    swatch: 'from-violet-600 to-fuchsia-600',
    canvasStops: ['#0c0618', '#2b1252', '#080a14'],
    accentHex: '#e879f9',
    secondaryHex: '#8b5cf6',
  },
  {
    id: 'sunset',
    label: 'Sunset',
    bgClass: 'from-[#220a13] via-[#6b1d35] to-[#170b14]',
    swatch: 'from-amber-500 to-rose-600',
    canvasStops: ['#220a13', '#7c2139', '#170b14'],
    accentHex: '#fbbf24',
    secondaryHex: '#f43f5e',
  },
  {
    id: 'aurora',
    label: 'Aurora',
    bgClass: 'from-[#05181a] via-[#0d3b3e] to-[#08101e]',
    swatch: 'from-emerald-400 to-cyan-500',
    canvasStops: ['#05181a', '#0f4745', '#08101e'],
    accentHex: '#34d399',
    secondaryHex: '#38bdf8',
  },
  {
    id: 'rose',
    label: 'Noir Rose',
    bgClass: 'from-[#19081d] via-[#4c154d] to-[#110817]',
    swatch: 'from-pink-500 to-purple-600',
    canvasStops: ['#19081d', '#581959', '#110817'],
    accentHex: '#f472b6',
    secondaryHex: '#a855f7',
  },
];

const CHAPTER_LABELS = ['Persona', 'Circle', 'Creative', 'Sound & Play', 'Poster'];

function AnimatedNumber({ value, suffix = '' }: { value: number; suffix?: string }) {
  const prefersReduced = useReducedMotion();
  const [display, setDisplay] = useState(() => (prefersReduced ? value : 0));

  useEffect(() => {
    if (prefersReduced) {
      setDisplay(value);
      return;
    }
    let rafId = 0;
    const start = performance.now();
    const duration = 680;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(Math.round(value * eased));
      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      }
    };
    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [prefersReduced, value]);

  return (
    <span className="font-mono-num">
      {display.toLocaleString()}
      {suffix}
    </span>
  );
}

function ArchetypeCrest({ title, accentHex }: { title: string; accentHex: string }) {
  const variant = useMemo(() => {
    if (title.includes('Streak')) return 'flame';
    if (title.includes('Arcade')) return 'arcade';
    if (title.includes('Curator')) return 'vinyl';
    if (title.includes('Storyteller')) return 'spark';
    return 'orbit';
  }, [title]);

  return (
    <svg
      viewBox="0 0 64 64"
      className="w-12 h-12 shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="recapCrestGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={accentHex} stopOpacity="0.95" />
          <stop offset="100%" stopColor="#ffffff" stopOpacity="0.7" />
        </linearGradient>
      </defs>
      <circle
        cx="32"
        cy="32"
        r="29"
        fill="none"
        stroke={accentHex}
        strokeOpacity="0.35"
        strokeWidth="1.5"
        strokeDasharray="4 4"
      />
      <circle
        cx="32"
        cy="32"
        r="22"
        fill={accentHex}
        fillOpacity="0.12"
        stroke="url(#recapCrestGrad)"
        strokeWidth="1.5"
      />
      {variant === 'flame' && (
        <path
          d="M34 17c1 6-5 9-5 14 0 2.5 1.8 4.5 4.2 4.5 2.7 0 4.8-2.3 4.8-5.5 0-3-1.4-5.7-4-13zm-2 29c-6.2 0-11-4.8-11-11 0-5.4 3.5-10.3 8.5-14.5-.2 3.3 1.2 5.4 3.4 6.2 0-4.2 2.4-7.6 5.6-10.2 3 4.6 4.5 9.2 4.5 13.7 0 8.6-4.8 15.8-11 15.8z"
          fill="url(#recapCrestGrad)"
        />
      )}
      {variant === 'arcade' && (
        <path
          d="M22 25h20a6 6 0 0 1 6 6v4a5 5 0 0 1-9.2 2.7L36 34h-8l-2.8 3.7A5 5 0 0 1 16 35v-4a6 6 0 0 1 6-6zm2 4v6m-3-3h6m12-1h2m4 2h-2"
          fill="none"
          stroke="url(#recapCrestGrad)"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}
      {variant === 'vinyl' && (
        <>
          <circle cx="32" cy="32" r="12" fill="none" stroke="url(#recapCrestGrad)" strokeWidth="2.2" />
          <circle cx="32" cy="32" r="7" fill="none" stroke={accentHex} strokeOpacity="0.5" strokeWidth="1.2" />
          <circle cx="32" cy="32" r="3" fill="#ffffff" />
        </>
      )}
      {variant === 'spark' && (
        <path
          d="M32 16l3.8 11.2L47 31l-11.2 3.8L32 46l-3.8-11.2L17 31l11.2-3.8L32 16z"
          fill="url(#recapCrestGrad)"
        />
      )}
      {variant === 'orbit' && (
        <>
          <ellipse
            cx="32"
            cy="32"
            rx="15"
            ry="6.5"
            transform="rotate(-28 32 32)"
            fill="none"
            stroke="url(#recapCrestGrad)"
            strokeWidth="2"
          />
          <ellipse
            cx="32"
            cy="32"
            rx="15"
            ry="6.5"
            transform="rotate(28 32 32)"
            fill="none"
            stroke={accentHex}
            strokeOpacity="0.55"
            strokeWidth="1.6"
          />
          <circle cx="32" cy="32" r="3.5" fill="#ffffff" />
        </>
      )}
    </svg>
  );
}

function computeArchetype(stats: {
  bestStreak: number;
  sparksCount: number;
  totalLikes: number;
  hasAnthem: boolean;
  followersCount: number;
  messagesSent: number;
  gamesPlayed: number;
  peakBucket: 'morning' | 'afternoon' | 'evening' | 'night';
}): { title: string; tagline: string } {
  if (stats.bestStreak >= 7) {
    return {
      title: 'Streak Legend',
      tagline: 'Keeping the group energy alive every single day.',
    };
  }
  if (stats.gamesPlayed >= 3) {
    return {
      title: 'Arcade Tactician',
      tagline: 'Turning every chat thread into a competitive showdown.',
    };
  }
  if (stats.sparksCount >= 4 || stats.totalLikes >= 12) {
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
  if (stats.messagesSent >= 20 && stats.peakBucket === 'night') {
    return {
      title: 'Night Owl Voice',
      tagline: 'When the city sleeps, your chats come alive.',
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

function formatHourBucketLabel(bucket: 'morning' | 'afternoon' | 'evening' | 'night'): string {
  switch (bucket) {
    case 'morning':
      return 'Early Spark · Morning';
    case 'afternoon':
      return 'Daytime Flow · Afternoon';
    case 'evening':
      return 'Golden Hour · Evening';
    case 'night':
      return 'Late-Night Crew · After Dark';
  }
}

export function VibeRecapModal({ isOpen, onClose }: VibeRecapModalProps) {
  const { currentUser, usersById, chats, messagesByChat, sparks, blinks, follows, createBlink } =
    useApp();
  const { currentTrack, isPlaying, playTrack, pause, activeContextId } = useMusicPlayer();
  const prefersReduced = useReducedMotion();

  const [themeId, setThemeId] = useState<RecapThemeId>('obsidian');
  const [slideIndex, setSlideIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [isHolding, setIsHolding] = useState(false);
  const [slideElapsedPct, setSlideElapsedPct] = useState(0);
  const [sharing, setSharing] = useState(false);
  const [sharedSuccess, setSharedSuccess] = useState(false);
  const [exportingPng, setExportingPng] = useState(false);
  const pointerDownXRef = useRef<number | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSlideIndex(0);
    setSlideDirection(1);
    setIsAutoPlay(true);
    setIsHolding(false);
    setSlideElapsedPct(0);
    setSharedSuccess(false);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'ArrowRight') {
        setSlideDirection(1);
        setSlideIndex((i) => Math.min(TOTAL_SLIDES - 1, i + 1));
      } else if (e.key === 'ArrowLeft') {
        setSlideDirection(-1);
        setSlideIndex((i) => Math.max(0, i - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose]);

  const recap = useMemo(() => {
    if (!currentUser) return null;

    const mySparks = sparks.filter((s) => s.author_id === currentUser.id);
    const myBlinks = blinks.filter((b) => b.author_id === currentUser.id);
    const totalLikes = mySparks.reduce((sum, s) => sum + (s.likes?.length || 0), 0);
    const totalComments = mySparks.reduce((sum, s) => sum + (s.comments_count || 0), 0);

    let topSparkPreview = '';
    let topSparkLikes = -1;
    for (const s of mySparks) {
      const likesCount = s.likes?.length || 0;
      if (likesCount >= topSparkLikes) {
        topSparkLikes = likesCount;
        const parsed = parseSparkContent(s.image_url);
        topSparkPreview =
          s.caption?.trim() ||
          (parsed.kind === 'text'
            ? parsed.text
            : parsed.kind === 'poll'
            ? parsed.poll.question
            : 'Shared a visual moment');
      }
    }

    const followersCount = follows.filter((f) => f.following_id === currentUser.id).length;
    const followingIds = new Set(
      follows.filter((f) => f.follower_id === currentUser.id).map((f) => f.following_id)
    );
    const mutualCount = follows.filter(
      (f) => f.following_id === currentUser.id && followingIds.has(f.follower_id)
    ).length;

    let bestStreak = 0;
    let topBuddyId: string | null = null;
    let topBuddyMsgCount = 0;
    let topBuddyStreak = 0;
    let topScore = -1;
    let messagesSent = 0;
    let activeChatsCount = 0;
    let gamesPlayed = 0;
    let gamesWon = 0;
    const gameTypeCounts: Record<string, number> = {};
    const reactionCounts: Record<string, number> = {};
    const bucketCounts: Record<'morning' | 'afternoon' | 'evening' | 'night', number> = {
      morning: 0,
      afternoon: 0,
      evening: 0,
      night: 0,
    };

    const tallyHour = (iso: string) => {
      const hr = new Date(iso).getHours();
      if (Number.isNaN(hr)) return;
      if (hr >= 5 && hr < 12) bucketCounts.morning += 1;
      else if (hr >= 12 && hr < 17) bucketCounts.afternoon += 1;
      else if (hr >= 17 && hr < 22) bucketCounts.evening += 1;
      else bucketCounts.night += 1;
    };

    for (const s of mySparks) tallyHour(s.created_at);
    for (const b of myBlinks) tallyHour(b.created_at);

    for (const chat of chats) {
      if (chat.deleted_by?.includes(currentUser.id)) continue;
      const msgs = messagesByChat[chat.id] || [];
      if (msgs.length > 0) activeChatsCount += 1;

      const streakStatus = getChatStreakStatus(chat, currentUser.id);
      const peak = Math.max(streakStatus.count, streakStatus.bestCount);
      if (peak > bestStreak) bestStreak = peak;

      for (const m of msgs) {
        if (m.sender_id === currentUser.id && !m.is_deleted) {
          messagesSent += 1;
          tallyHour(m.created_at);
        }
        if (m.reactions) {
          for (const [emojiKey, userIds] of Object.entries(m.reactions)) {
            if (isAvatarReactionKey(emojiKey) || isTagReactionKey(emojiKey)) continue;
            if (Array.isArray(userIds) && userIds.includes(currentUser.id)) {
              reactionCounts[emojiKey] = (reactionCounts[emojiKey] || 0) + 1;
            } else if (m.sender_id === currentUser.id && Array.isArray(userIds)) {
              reactionCounts[emojiKey] = (reactionCounts[emojiKey] || 0) + userIds.length;
            }
          }
        }
        if (m.type === 'game' && m.game_data) {
          const g = m.game_data;
          if (g.players.includes(currentUser.id)) {
            gamesPlayed += 1;
            gameTypeCounts[g.gameType] = (gameTypeCounts[g.gameType] || 0) + 1;
            if (g.winnerId === currentUser.id) {
              gamesWon += 1;
            }
          }
        }
      }

      if (!chat.is_group) {
        const peerId = chat.participants.find((id) => id !== currentUser.id);
        if (peerId && usersById[peerId]) {
          const score = peak * 100 + msgs.length;
          if (score > topScore) {
            topScore = score;
            topBuddyId = peerId;
            topBuddyMsgCount = msgs.length;
            topBuddyStreak = peak;
          }
        }
      }
    }

    const topBuddy = topBuddyId ? usersById[topBuddyId] : null;
    const topReactions = Object.entries(reactionCounts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([emoji, count]) => ({ emoji, count }));
    const topEmoji = topReactions[0]?.emoji || '❤️';

    let favoriteGameTitle = 'Tic-Tac-Toe Pro';
    const topGameEntry = Object.entries(gameTypeCounts).sort((a, b) => b[1] - a[1])[0];
    if (topGameEntry) {
      const found = GAME_CATALOG.find((g) => g.id === topGameEntry[0]);
      if (found) favoriteGameTitle = found.shortTitle;
    }

    let peakBucket: 'morning' | 'afternoon' | 'evening' | 'night' = 'evening';
    let maxBucketVal = -1;
    for (const [k, v] of Object.entries(bucketCounts) as Array<
      ['morning' | 'afternoon' | 'evening' | 'night', number]
    >) {
      if (v > maxBucketVal) {
        maxBucketVal = v;
        peakBucket = k;
      }
    }
    const peakTimeLabel = formatHourBucketLabel(peakBucket);

    let signatureTrack: MusicTrack | null = currentUser.profile_song || null;
    if (!signatureTrack) {
      const sparkWithMusic = mySparks.find((s) => s.music_track);
      if (sparkWithMusic?.music_track) {
        signatureTrack = sparkWithMusic.music_track;
      } else {
        const blinkWithMusic = myBlinks.find((b) => b.music_track);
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
      messagesSent,
      gamesPlayed,
      peakBucket,
    });

    const periodLabel = new Date().toLocaleDateString([], { month: 'long', year: 'numeric' });

    return {
      sparksCount: mySparks.length,
      blinksCount: myBlinks.length,
      totalLikes,
      totalComments,
      topSparkPreview,
      topSparkLikes: Math.max(0, topSparkLikes),
      followersCount,
      mutualCount,
      bestStreak,
      topBuddy,
      topBuddyMsgCount,
      topBuddyStreak,
      messagesSent,
      activeChatsCount,
      topReactions,
      topEmoji,
      gamesPlayed,
      gamesWon,
      favoriteGameTitle,
      peakTimeLabel,
      signatureTrack,
      archetype,
      periodLabel,
    };
  }, [blinks, chats, currentUser, follows, messagesByChat, sparks, usersById]);

  // Auto-advance timer for story slides 0..3 (pauses on finale slide 4 or when paused/holding)
  useEffect(() => {
    setSlideElapsedPct(0);
    if (!isOpen || !isAutoPlay || isHolding || slideIndex >= TOTAL_SLIDES - 1 || prefersReduced) {
      return;
    }

    const start = performance.now();
    const timer = window.setInterval(() => {
      const elapsed = performance.now() - start;
      const pct = Math.min(100, (elapsed / AUTO_ADVANCE_MS) * 100);
      setSlideElapsedPct(pct);
      if (elapsed >= AUTO_ADVANCE_MS) {
        window.clearInterval(timer);
        setSlideDirection(1);
        setSlideIndex((prev) => Math.min(TOTAL_SLIDES - 1, prev + 1));
      }
    }, 50);

    return () => window.clearInterval(timer);
  }, [isAutoPlay, isHolding, isOpen, prefersReduced, slideIndex]);

  if (!isOpen || !currentUser || !recap) return null;

  const activeTheme = RECAP_THEMES.find((t) => t.id === themeId) || RECAP_THEMES[0];
  const isAnthemPlaying = Boolean(
    recap.signatureTrack?.previewUrl &&
      activeContextId === 'vibe_recap_anthem' &&
      currentTrack?.id === recap.signatureTrack.id &&
      isPlaying
  );

  const goToSlide = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_SLIDES - 1, nextIdx));
    if (clamped === slideIndex) return;
    setSlideDirection(clamped > slideIndex ? 1 : -1);
    setSlideIndex(clamped);
  };

  const handleToggleAnthemPreview = () => {
    if (!recap.signatureTrack?.previewUrl) return;
    if (isAnthemPlaying) {
      pause();
    } else {
      playTrack(recap.signatureTrack, 'vibe_recap_anthem');
    }
  };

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
        messagesSent: recap.messagesSent,
        blinksCount: recap.blinksCount,
        topEmoji: recap.topEmoji,
        peakTimeLabel: recap.peakTimeLabel,
        gamesPlayed: recap.gamesPlayed,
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

  const handleDownloadPng = async () => {
    if (exportingPng) return;
    setExportingPng(true);
    try {
      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      // Multi-stop rich gradient backdrop
      const grad = ctx.createLinearGradient(0, 0, 1080, 1920);
      grad.addColorStop(0, activeTheme.canvasStops[0]);
      grad.addColorStop(0.5, activeTheme.canvasStops[1]);
      grad.addColorStop(1, activeTheme.canvasStops[2]);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 1080, 1920);

      // Ambient radial aura orbs
      const orb1 = ctx.createRadialGradient(880, 260, 20, 880, 260, 480);
      orb1.addColorStop(0, `${activeTheme.accentHex}44`);
      orb1.addColorStop(1, 'transparent');
      ctx.fillStyle = orb1;
      ctx.fillRect(0, 0, 1080, 1920);

      const orb2 = ctx.createRadialGradient(180, 1520, 20, 180, 1520, 460);
      orb2.addColorStop(0, `${activeTheme.secondaryHex}3a`);
      orb2.addColorStop(1, 'transparent');
      ctx.fillStyle = orb2;
      ctx.fillRect(0, 0, 1080, 1920);

      // Subtle architectural dot grid
      ctx.fillStyle = 'rgba(255,255,255,0.06)';
      for (let gx = 60; gx < 1040; gx += 42) {
        for (let gy = 60; gy < 1880; gy += 42) {
          ctx.fillRect(gx, gy, 2, 2);
        }
      }

      // Outer collector frame border
      ctx.strokeStyle = 'rgba(255,255,255,0.16)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(42, 42, 996, 1836, 48);
      ctx.stroke();

      // Header kicker
      ctx.fillStyle = activeTheme.accentHex;
      ctx.font = '700 28px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`GUPSHUP VIBE RECAP · ${recap.periodLabel.toUpperCase()}`, 88, 134);

      // Attempt safe avatar draw
      const loadAvatar = (): Promise<HTMLImageElement | null> =>
        new Promise((resolve) => {
          const url = currentUser.avatar_url || getUserAvatarFallback(currentUser.handle);
          const img = new Image();
          img.crossOrigin = 'anonymous';
          const timeout = window.setTimeout(() => resolve(null), 1600);
          img.onload = () => {
            window.clearTimeout(timeout);
            resolve(img);
          };
          img.onerror = () => {
            window.clearTimeout(timeout);
            resolve(null);
          };
          img.src = url;
        });

      const avatarImg = await loadAvatar();
      const avX = 88;
      const avY = 184;
      const avSize = 112;
      ctx.save();
      ctx.beginPath();
      ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
      ctx.closePath();
      ctx.clip();
      if (avatarImg) {
        ctx.drawImage(avatarImg, avX, avY, avSize, avSize);
      } else {
        ctx.fillStyle = `${activeTheme.accentHex}33`;
        ctx.fillRect(avX, avY, avSize, avSize);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 44px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(
          (currentUser.display_name || currentUser.handle || 'G')[0].toUpperCase(),
          avX + 38,
          avY + 72
        );
      }
      ctx.restore();

      ctx.strokeStyle = activeTheme.accentHex;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(avX + avSize / 2, avY + avSize / 2, avSize / 2 + 4, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(currentUser.display_name, 226, 232);

      ctx.fillStyle = 'rgba(255,255,255,0.72)';
      ctx.font = '500 30px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(`@${currentUser.handle} · ${recap.peakTimeLabel}`, 226, 278);

      // Archetype Headline
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 88px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText(recap.archetype.title, 88, 430);

      ctx.fillStyle = 'rgba(255,255,255,0.82)';
      ctx.font = 'italic 36px "Playfair Display", Georgia, serif';
      ctx.fillText(recap.archetype.tagline, 88, 498);

      // 2x2 Primary Stats Grid
      const cards = [
        { label: 'BEST STREAK', value: `${recap.bestStreak}d`, sub: `${recap.activeChatsCount} active chats` },
        { label: 'MESSAGES SENT', value: String(recap.messagesSent), sub: `Top reaction ${recap.topEmoji}` },
        { label: 'SPARKS & BLINKS', value: String(recap.sparksCount + recap.blinksCount), sub: `${recap.totalLikes} likes earned` },
        { label: 'INNER CIRCLE', value: String(recap.followersCount), sub: `${recap.mutualCount} mutual friends` },
      ];
      cards.forEach((c, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const x = 88 + col * 464;
        const y = 580 + row * 270;
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.roundRect(x, y, 440, 236, 36);
        ctx.fill();

        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = activeTheme.accentHex;
        ctx.font = '700 24px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(c.label, x + 36, y + 64);

        ctx.fillStyle = '#ffffff';
        ctx.font = '800 84px "JetBrains Mono", monospace';
        ctx.fillText(c.value, x + 36, y + 160);

        ctx.fillStyle = 'rgba(255,255,255,0.62)';
        ctx.font = '500 24px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(c.sub, x + 36, y + 206);
      });

      // Highlight Strips
      let footerY = 1160;
      if (recap.topBuddy) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.roundRect(88, footerY, 904, 156, 32);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.stroke();
        ctx.fillStyle = activeTheme.accentHex;
        ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('TOP CHAT BUDDY', 124, footerY + 54);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 40px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(
          `${recap.topBuddy.display_name} (@${recap.topBuddy.handle})`,
          124,
          footerY + 114
        );
        footerY += 184;
      }

      if (recap.signatureTrack) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.roundRect(88, footerY, 904, 156, 32);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.stroke();
        ctx.fillStyle = activeTheme.accentHex;
        ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('SIGNATURE ANTHEM', 124, footerY + 54);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 36px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(
          `${recap.signatureTrack.title} — ${recap.signatureTrack.artist}`.slice(0, 42),
          124,
          footerY + 114
        );
        footerY += 184;
      }

      if (recap.gamesPlayed > 0) {
        ctx.fillStyle = 'rgba(0,0,0,0.34)';
        ctx.beginPath();
        ctx.roundRect(88, footerY, 904, 130, 32);
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.stroke();
        ctx.fillStyle = activeTheme.accentHex;
        ctx.font = '700 22px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('GAME LOUNGE HIGHLIGHT', 124, footerY + 48);
        ctx.fillStyle = '#ffffff';
        ctx.font = '700 32px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText(
          `${recap.gamesPlayed} games played · ${recap.gamesWon} wins · Favorite: ${recap.favoriteGameTitle}`,
          124,
          footerY + 98
        );
      }

      // Wordmark footer
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 54px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('GupShup.', 88, 1812);

      ctx.fillStyle = 'rgba(255,255,255,0.6)';
      ctx.font = '600 26px "Plus Jakarta Sans", system-ui, sans-serif';
      ctx.fillText('Real moments · Zero noise', 690, 1808);

      const link = document.createElement('a');
      link.download = `gupshup-vibe-recap-${currentUser.handle}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
    } finally {
      setExportingPng(false);
    }
  };

  const slideMotionVariants = {
    enter: (dir: 1 | -1) =>
      prefersReduced ? { opacity: 0 } : { opacity: 0, x: dir * 32, scale: 0.985 },
    center: { opacity: 1, x: 0, scale: 1 },
    exit: (dir: 1 | -1) =>
      prefersReduced ? { opacity: 0 } : { opacity: 0, x: dir * -32, scale: 0.985 },
  };

  const maxCreativeMetric = Math.max(1, recap.sparksCount, recap.blinksCount, recap.totalLikes);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Your GupShup Vibe Recap"
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-lg bg-[#0d0f17] border border-white/15 rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3.5 max-h-[95dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        {/* Modal Top Header */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-fuchsia-400 shrink-0" />
            <h2 className="text-sm font-extrabold text-white truncate">GupShup Vibe Recap</h2>
            <span className="text-xs text-zinc-400 hidden sm:inline">· {recap.periodLabel}</span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            {slideIndex < TOTAL_SLIDES - 1 && (
              <button
                type="button"
                onClick={() => goToSlide(TOTAL_SLIDES - 1)}
                className="min-h-[36px] px-2.5 rounded-xl text-xs font-semibold text-fuchsia-300 hover:text-white hover:bg-white/10 whitespace-nowrap transition-colors"
              >
                Skip to Poster
              </button>
            )}
            <button
              type="button"
              onClick={() => setIsAutoPlay((p) => !p)}
              aria-label={isAutoPlay ? 'Pause recap playback' : 'Resume recap playback'}
              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
            >
              {isAutoPlay ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close recap"
              className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Interactive Story Progress Segments */}
        <div className="space-y-2">
          <div className="grid grid-cols-5 gap-1.5" role="tablist" aria-label="Recap chapters">
            {CHAPTER_LABELS.map((label, idx) => {
              const fillPct =
                idx < slideIndex
                  ? 100
                  : idx === slideIndex
                  ? slideIndex === TOTAL_SLIDES - 1
                    ? 100
                    : isAutoPlay
                    ? slideElapsedPct
                    : 100
                  : 0;
              return (
                <button
                  key={label}
                  type="button"
                  role="tab"
                  aria-selected={slideIndex === idx}
                  aria-label={`Chapter ${idx + 1}: ${label}`}
                  onClick={() => goToSlide(idx)}
                  className="group py-1.5 text-left focus:outline-none"
                >
                  <div className="h-1.5 rounded-full bg-white/15 overflow-hidden">
                    <div
                      style={{ width: `${fillPct}%` }}
                      className="h-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-[width] duration-75"
                    />
                  </div>
                  <div
                    className={`mt-1 text-[10px] font-semibold truncate transition-colors ${
                      slideIndex === idx
                        ? 'text-white'
                        : 'text-zinc-500 group-hover:text-zinc-300'
                    }`}
                  >
                    {label}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Interactive Stage */}
        <div
          onPointerDown={(e) => {
            setIsHolding(true);
            pointerDownXRef.current = e.clientX;
          }}
          onPointerUp={(e) => {
            setIsHolding(false);
            if (pointerDownXRef.current !== null) {
              const dx = e.clientX - pointerDownXRef.current;
              if (Math.abs(dx) > 48) {
                if (dx < 0) goToSlide(slideIndex + 1);
                else goToSlide(slideIndex - 1);
              }
              pointerDownXRef.current = null;
            }
          }}
          onPointerCancel={() => {
            setIsHolding(false);
            pointerDownXRef.current = null;
          }}
          className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${activeTheme.bgClass} border border-white/15 shadow-2xl min-h-[430px] flex flex-col justify-between p-5 sm:p-6 select-none`}
        >
          {/* Ambient Kinetic Aura Orbs */}
          <div
            className="pointer-events-none absolute -top-20 -right-16 w-60 h-60 rounded-full blur-3xl opacity-35"
            style={{ backgroundColor: activeTheme.accentHex }}
          />
          <div
            className="pointer-events-none absolute -bottom-20 -left-16 w-60 h-60 rounded-full blur-3xl opacity-30"
            style={{ backgroundColor: activeTheme.secondaryHex }}
          />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.08)_1px,transparent_1px)] [background-size:20px_20px] opacity-35" />

          <AnimatePresence mode="wait" custom={slideDirection}>
            <motion.div
              key={slideIndex}
              custom={slideDirection}
              variants={slideMotionVariants}
              initial="enter"
              animate="center"
              exit="exit"
              transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex-1 flex flex-col justify-between gap-5"
            >
              {/* SLIDE 0: THE PERSONA REVEAL */}
              {slideIndex === 0 && (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs text-white/75">
                    <span>Chapter 1 · Identity</span>
                    <span>{recap.periodLabel}</span>
                  </div>

                  <div className="flex flex-col items-center text-center space-y-4 my-auto py-2">
                    <div className="relative">
                      <div
                        className="absolute -inset-2 rounded-full blur-md opacity-55"
                        style={{
                          background: `linear-gradient(135deg, ${activeTheme.accentHex}, ${activeTheme.secondaryHex})`,
                        }}
                      />
                      <img
                        src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                        alt={currentUser.display_name}
                        referrerPolicy="no-referrer"
                        className="relative w-24 h-24 rounded-full object-cover border-2 border-white/40 shadow-xl"
                      />
                      <div className="absolute -bottom-2 -right-2 bg-[#0d0f17] rounded-full p-0.5 border border-white/20">
                        <ArchetypeCrest
                          title={recap.archetype.title}
                          accentHex={activeTheme.accentHex}
                        />
                      </div>
                    </div>

                    <div className="space-y-1.5 max-w-sm">
                      <div className="text-xs font-semibold text-white/70">
                        @{currentUser.handle} · {recap.peakTimeLabel}
                      </div>
                      <h3 className="text-3xl sm:text-4xl font-black text-white tracking-tight leading-none text-balance">
                        {recap.archetype.title}
                      </h3>
                      <p className="font-editorial italic text-sm sm:text-base text-white/85 pt-1">
                        “{recap.archetype.tagline}”
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-white/70">
                    <span>{currentUser.vibe || '✨ Good Vibes'}</span>
                    <span className="font-mono-num">{recap.followersCount} followers</span>
                  </div>
                </>
              )}

              {/* SLIDE 1: CHAT ENERGY & INNER CIRCLE */}
              {slideIndex === 1 && (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs text-white/75">
                    <span>Chapter 2 · Chat Energy</span>
                    <span>{recap.activeChatsCount} active chats</span>
                  </div>

                  <div className="space-y-5 my-auto">
                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-white/70 flex items-center gap-1.5">
                          <MessageCircle className="w-3.5 h-3.5 text-fuchsia-300" />
                          <span>Messages Sent</span>
                        </div>
                        <div className="text-5xl font-black text-white tracking-tight leading-none mt-1">
                          <AnimatedNumber value={recap.messagesSent} />
                        </div>
                      </div>

                      <div className="text-right">
                        <div className="text-xs font-semibold text-amber-300 flex items-center justify-end gap-1">
                          <Flame className="w-3.5 h-3.5" />
                          <span>Best Streak</span>
                        </div>
                        <div className="text-3xl font-black text-white leading-none mt-1">
                          <AnimatedNumber value={recap.bestStreak} suffix="d" />
                        </div>
                      </div>
                    </div>

                    <div className="h-px bg-white/10" />

                    {/* Top Reactions Bar */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-white/70">
                        Signature Reactions
                      </div>
                      {recap.topReactions.length > 0 ? (
                        <div className="grid grid-cols-3 gap-2">
                          {recap.topReactions.map((r, idx) => (
                            <div
                              key={r.emoji}
                              className="rounded-2xl bg-black/30 border border-white/10 p-3 text-center"
                            >
                              <div className="text-2xl leading-none">{r.emoji}</div>
                              <div className="text-xs font-bold text-white mt-1.5 font-mono-num">
                                ×{r.count}
                              </div>
                              <div className="text-[10px] text-white/55">
                                #{idx + 1} vibe
                              </div>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <div className="rounded-2xl bg-black/25 border border-white/10 p-3.5 text-xs text-white/75">
                          Long-press any message in chat to launch full-screen reaction bursts.
                        </div>
                      )}
                    </div>

                    {/* Top Buddy */}
                    {recap.topBuddy && (
                      <div className="rounded-2xl bg-black/35 border border-white/12 p-3.5 flex items-center gap-3">
                        <img
                          src={
                            recap.topBuddy.avatar_url ||
                            getUserAvatarFallback(recap.topBuddy.handle)
                          }
                          alt={recap.topBuddy.display_name}
                          referrerPolicy="no-referrer"
                          className="w-11 h-11 rounded-full object-cover border border-white/25 shrink-0"
                        />
                        <div className="min-w-0 flex-1">
                          <div className="text-[11px] font-semibold text-fuchsia-300">
                            #1 Chat Buddy
                          </div>
                          <div className="text-sm font-extrabold text-white truncate">
                            {recap.topBuddy.display_name}
                          </div>
                          <div className="text-[11px] text-white/65 truncate">
                            @{recap.topBuddy.handle} · {recap.topBuddyMsgCount} messages
                            {recap.topBuddyStreak > 0 ? ` · ${recap.topBuddyStreak}d streak` : ''}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-white/70">
                    <span>Peak window: {recap.peakTimeLabel}</span>
                    <span className="font-mono-num">{recap.mutualCount} mutuals</span>
                  </div>
                </>
              )}

              {/* SLIDE 2: SPARKS & BLINKS CREATIVE IMPACT */}
              {slideIndex === 2 && (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs text-white/75">
                    <span>Chapter 3 · Creative Impact</span>
                    <span>Sparks &amp; Blinks</span>
                  </div>

                  <div className="space-y-5 my-auto">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <div className="text-xs font-semibold text-fuchsia-300">Sparks Posted</div>
                        <div className="text-4xl font-black text-white mt-1">
                          <AnimatedNumber value={recap.sparksCount} />
                        </div>
                      </div>
                      <div>
                        <div className="text-xs font-semibold text-rose-300">Hearts Earned</div>
                        <div className="text-4xl font-black text-white mt-1">
                          <AnimatedNumber value={recap.totalLikes} />
                        </div>
                      </div>
                    </div>

                    {/* Visual Activity Bars */}
                    <div className="space-y-2.5">
                      {[
                        {
                          label: 'Sparks',
                          val: recap.sparksCount,
                          color: 'from-violet-400 to-fuchsia-400',
                        },
                        {
                          label: 'Blinks',
                          val: recap.blinksCount,
                          color: 'from-sky-400 to-cyan-400',
                        },
                        {
                          label: 'Likes',
                          val: recap.totalLikes,
                          color: 'from-rose-400 to-pink-400',
                        },
                      ].map((bar) => (
                        <div key={bar.label} className="space-y-1">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-white/80 font-medium">{bar.label}</span>
                            <span className="font-mono-num text-white font-bold">{bar.val}</span>
                          </div>
                          <div className="h-2 rounded-full bg-black/35 overflow-hidden">
                            <div
                              style={{
                                width: `${Math.max(8, Math.round((bar.val / maxCreativeMetric) * 100))}%`,
                              }}
                              className={`h-full rounded-full bg-gradient-to-r ${bar.color}`}
                            />
                          </div>
                        </div>
                      ))}
                    </div>

                    {recap.topSparkPreview && (
                      <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 space-y-1">
                        <div className="text-[11px] font-semibold text-fuchsia-300">
                          Standout Spark · {recap.topSparkLikes} likes
                        </div>
                        <p className="font-editorial italic text-sm text-white/90 line-clamp-2">
                          “{recap.topSparkPreview}”
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-white/70">
                    <span>{recap.totalComments} replies sparked</span>
                    <span>{recap.blinksCount} stories dropped</span>
                  </div>
                </>
              )}

              {/* SLIDE 3: SOUNDTRACK & GAME LOUNGE */}
              {slideIndex === 3 && (
                <>
                  <div className="flex items-center justify-between gap-2 text-xs text-white/75">
                    <span>Chapter 4 · Sound &amp; Play</span>
                    <span>Music &amp; Games</span>
                  </div>

                  <div className="space-y-4 my-auto">
                    {/* Vinyl Anthem Card */}
                    <div className="rounded-2xl bg-black/35 border border-white/12 p-4 flex items-center gap-3.5">
                      <div className="relative w-14 h-14 rounded-full bg-[#090a10] border border-white/20 flex items-center justify-center shrink-0">
                        <div
                          className={`w-12 h-12 rounded-full bg-gradient-to-tr from-zinc-900 via-zinc-700 to-zinc-900 flex items-center justify-center ${
                            isAnthemPlaying && !prefersReduced ? 'animate-spin-slow' : ''
                          }`}
                        >
                          <div
                            className="w-5 h-5 rounded-full flex items-center justify-center"
                            style={{ backgroundColor: activeTheme.accentHex }}
                          >
                            <div className="w-1.5 h-1.5 rounded-full bg-[#090a10]" />
                          </div>
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-semibold text-fuchsia-300">
                          Signature Anthem
                        </div>
                        {recap.signatureTrack ? (
                          <>
                            <div className="text-sm font-extrabold text-white truncate">
                              {recap.signatureTrack.title}
                            </div>
                            <div className="text-xs text-white/65 truncate">
                              {recap.signatureTrack.artist}
                            </div>
                          </>
                        ) : (
                          <div className="text-xs text-white/75 mt-0.5">
                            Set a Profile Song or share a Music Jam track to feature your anthem here.
                          </div>
                        )}
                      </div>

                      {recap.signatureTrack?.previewUrl && (
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={handleToggleAnthemPreview}
                          aria-label={isAnthemPlaying ? 'Pause anthem preview' : 'Play anthem preview'}
                          className="min-w-[44px] min-h-[44px] rounded-full bg-white text-black flex items-center justify-center hover:scale-105 active:scale-95 transition-transform shrink-0"
                        >
                          {isAnthemPlaying ? (
                            <Pause className="w-4 h-4 fill-current" />
                          ) : (
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          )}
                        </button>
                      )}
                    </div>

                    {/* Game Lounge Stats */}
                    <div className="rounded-2xl bg-black/30 border border-white/10 p-4 space-y-3">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                          <Gamepad2 className="w-4 h-4" />
                          <span>Game Lounge</span>
                        </div>
                        {recap.gamesWon > 0 && (
                          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-300">
                            <Trophy className="w-3.5 h-3.5" />
                            <span>{recap.gamesWon} wins</span>
                          </span>
                        )}
                      </div>

                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <div className="text-[11px] text-white/60">Matches Played</div>
                          <div className="text-3xl font-black text-white">
                            <AnimatedNumber value={recap.gamesPlayed} />
                          </div>
                        </div>
                        <div>
                          <div className="text-[11px] text-white/60">Go-To Game</div>
                          <div className="text-base font-extrabold text-white mt-1.5 truncate">
                            {recap.gamesPlayed > 0 ? recap.favoriteGameTitle : 'Ready to Play'}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs text-white/70">
                    <span>7 playable games inside chat</span>
                    <span>Live Music Jam ready</span>
                  </div>
                </>
              )}

              {/* SLIDE 4: COLLECTOR POSTER CARD FINALE */}
              {slideIndex === 4 && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <img
                        src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                        alt={currentUser.display_name}
                        referrerPolicy="no-referrer"
                        className="w-10 h-10 rounded-full object-cover border-2 border-white/30 shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1 truncate">
                          <span className="truncate">{currentUser.display_name}</span>
                          <VerificationBadge tier={getUserVerificationTier(currentUser)} size="xs" />
                        </div>
                        <div className="text-[11px] text-white/70 truncate">
                          @{currentUser.handle} · {recap.periodLabel}
                        </div>
                      </div>
                    </div>
                    <ArchetypeCrest
                      title={recap.archetype.title}
                      accentHex={activeTheme.accentHex}
                    />
                  </div>

                  <div className="space-y-0.5">
                    <div className="text-[11px] font-semibold text-fuchsia-300">
                      Vibe Archetype · {recap.peakTimeLabel}
                    </div>
                    <h3 className="text-2xl sm:text-3xl font-black text-white tracking-tight leading-none">
                      {recap.archetype.title}
                    </h3>
                    <p className="font-editorial italic text-xs text-white/80 leading-snug pt-0.5">
                      {recap.archetype.tagline}
                    </p>
                  </div>

                  {/* 2x2 Compact Collector Grid */}
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-2xl bg-black/35 border border-white/10 p-3">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                        <Flame className="w-3.5 h-3.5" />
                        <span>Best Streak</span>
                      </div>
                      <div className="text-2xl font-black text-white font-mono-num mt-0.5">
                        {recap.bestStreak}d
                      </div>
                    </div>

                    <div className="rounded-2xl bg-black/35 border border-white/10 p-3">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-fuchsia-300">
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Messages</span>
                      </div>
                      <div className="text-2xl font-black text-white font-mono-num mt-0.5">
                        {recap.messagesSent}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-black/35 border border-white/10 p-3">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-rose-300">
                        <Heart className="w-3.5 h-3.5" />
                        <span>Spark Likes</span>
                      </div>
                      <div className="text-2xl font-black text-white font-mono-num mt-0.5">
                        {recap.totalLikes}
                      </div>
                    </div>

                    <div className="rounded-2xl bg-black/35 border border-white/10 p-3">
                      <div className="flex items-center gap-1 text-[11px] font-semibold text-sky-300">
                        <Users className="w-3.5 h-3.5" />
                        <span>Circle</span>
                      </div>
                      <div className="text-2xl font-black text-white font-mono-num mt-0.5">
                        {recap.followersCount}
                      </div>
                    </div>
                  </div>

                  {(recap.topBuddy || recap.signatureTrack) && (
                    <div className="space-y-1.5">
                      {recap.topBuddy && (
                        <div className="rounded-2xl bg-black/35 border border-white/10 px-3 py-2 flex items-center gap-2.5">
                          <img
                            src={
                              recap.topBuddy.avatar_url ||
                              getUserAvatarFallback(recap.topBuddy.handle)
                            }
                            alt={recap.topBuddy.display_name}
                            referrerPolicy="no-referrer"
                            className="w-7 h-7 rounded-full object-cover border border-white/20 shrink-0"
                          />
                          <div className="min-w-0 text-xs truncate">
                            <span className="text-white/60">Top Buddy · </span>
                            <span className="font-bold text-white">
                              {recap.topBuddy.display_name}
                            </span>
                          </div>
                        </div>
                      )}
                      {recap.signatureTrack && (
                        <div className="rounded-2xl bg-black/35 border border-white/10 px-3 py-2 flex items-center gap-2.5">
                          <Music2 className="w-4 h-4 text-fuchsia-300 shrink-0" />
                          <div className="min-w-0 text-xs truncate">
                            <span className="font-bold text-white">
                              {recap.signatureTrack.title}
                            </span>
                            <span className="text-white/65">
                              {' '}
                              · {recap.signatureTrack.artist}
                            </span>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-white/65">
                    <span className="font-extrabold text-white tracking-tight">GupShup.</span>
                    <span>
                      Top emoji {recap.topEmoji} · {recap.sparksCount} Sparks
                    </span>
                  </div>
                </div>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        {/* Navigation Controls + Theme Picker */}
        <div className="flex items-center justify-between gap-2">
          <button
            type="button"
            disabled={slideIndex === 0}
            onClick={() => goToSlide(slideIndex - 1)}
            aria-label="Previous chapter"
            className="min-h-[44px] px-3.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white flex items-center gap-1 disabled:opacity-35 whitespace-nowrap shrink-0 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Back</span>
          </button>

          <div className="flex items-center gap-1.5">
            {RECAP_THEMES.map((t) => (
              <button
                key={t.id}
                type="button"
                title={`${t.label} palette`}
                aria-label={`Use ${t.label} palette`}
                onClick={() => setThemeId(t.id)}
                className={`w-8 h-8 rounded-full bg-gradient-to-br ${t.swatch} transition-transform ${
                  themeId === t.id
                    ? 'ring-2 ring-white ring-offset-2 ring-offset-[#0d0f17] scale-110'
                    : 'opacity-70 hover:opacity-100'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              slideIndex < TOTAL_SLIDES - 1 ? goToSlide(slideIndex + 1) : goToSlide(0)
            }
            className="min-h-[44px] px-3.5 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-white flex items-center gap-1 whitespace-nowrap shrink-0 transition-colors"
          >
            <span>{slideIndex < TOTAL_SLIDES - 1 ? 'Next' : 'Replay'}</span>
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Share & Download Actions */}
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={exportingPng}
            onClick={() => void handleDownloadPng()}
            className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/10 text-white text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all disabled:opacity-50"
          >
            {exportingPng ? (
              <Loader2 className="w-4 h-4 animate-spin text-zinc-300" />
            ) : (
              <Download className="w-4 h-4 text-zinc-300" />
            )}
            <span>Save Poster</span>
          </button>

          <button
            type="button"
            disabled={sharing}
            onClick={() => void handleShareToBlink()}
            className="min-h-[44px] px-4 py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-1.5 shadow-lg shadow-fuchsia-950/30 active:scale-[0.98] transition-all disabled:opacity-50"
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
