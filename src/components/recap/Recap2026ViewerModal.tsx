import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';
import {
  ArrowLeftRight,
  BookOpen,
  Check,
  ChevronLeft,
  ChevronRight,
  Compass,
  Download,
  ExternalLink,
  Film,
  Flame,
  Gamepad2,
  Heart,
  Layers,
  Loader2,
  MapPin,
  MessageCircle,
  Music2,
  Pause,
  Pencil,
  Play,
  Send,
  ShieldCheck,
  Sparkles,
  Trophy,
  Users,
  Video,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  RECAP_2026_CHAPTERS,
  RECAP_2026_PERSONALITIES,
  RECAP_2026_THEMES,
  getActiveRecapChapters,
  normalizeRecap2026Payload,
  openRecap2026Studio,
  resolveRecap2026Personality,
  sanitizeExternalUrl,
} from '../../lib/recap2026';
import { recapAudioEngine } from '../../lib/recap2026Audio';
import {
  exportRecapChapterPng,
  exportRecapIdentityPosterPng,
  exportRecapVerticalVideo,
} from '../../lib/recap2026Media';
import {
  generateChapterNarrative,
  generateFullYearSynopsis,
} from '../../lib/recap2026Narrator';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import {
  Recap2026ChapterId,
  Recap2026GroupCardMeta,
  Recap2026Payload,
  Recap2026PersonalityId,
  Recap2026SoundMood,
} from '../../types';

interface Recap2026ViewerModalProps {
  recap: Recap2026Payload | null;
  currentUserId?: string;
  viewerOwnRecap?: Recap2026Payload | null;
  initialChapterId?: Recap2026ChapterId;
  onClose: () => void;
  onEditOwn?: () => void;
  onSendToFriends?: (chapterId?: Recap2026ChapterId) => void;
  onOverridePersonality?: (personalityId?: Recap2026PersonalityId) => void;
  onReactToRecap?: (recap: Recap2026Payload, emoji: string) => Promise<void> | void;
  onReplyToRecap?: (recap: Recap2026Payload, text: string) => Promise<void> | void;
}

type ViewerSlideDef =
  | { id: string; kind: 'chapter'; chapterId: Recap2026ChapterId; label: string; number: string }
  | { id: 'personality'; kind: 'personality'; label: 'Persona'; number: string }
  | { id: 'poster'; kind: 'poster'; label: 'Poster'; number: string };

const AUTO_ADVANCE_MS = 7800;
const QUICK_REACTIONS = ['🔥', '💜', '✨', '👏', '🥂'];

function AnimatedCounter({ value, suffix = '' }: { value: number; suffix?: string }) {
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

export function Recap2026ViewerModal({
  recap: rawRecap,
  currentUserId,
  viewerOwnRecap,
  initialChapterId,
  onClose,
  onEditOwn,
  onSendToFriends,
  onOverridePersonality,
  onReactToRecap,
  onReplyToRecap,
}: Recap2026ViewerModalProps) {
  const prefersReduced = useReducedMotion();
  const recap = useMemo(
    () => (rawRecap ? normalizeRecap2026Payload(rawRecap) : null),
    [rawRecap]
  );

  const [showIntro, setShowIntro] = useState(true);
  const [soundEnabled, setSoundEnabled] = useState(false);
  const [soundMood, setSoundMood] = useState<Recap2026SoundMood>('midnight_violet');
  const [slideIndex, setSlideIndex] = useState(0);
  const [slideDirection, setSlideDirection] = useState<1 | -1>(1);
  const [activeMomentIdx, setActiveMomentIdx] = useState(0);
  const [lightboxPhoto, setLightboxPhoto] = useState<{ url: string; caption?: string } | null>(null);
  const [isAutoPlay, setIsAutoPlay] = useState(true);
  const [isHolding, setIsHolding] = useState(false);
  const [slideElapsedPct, setSlideElapsedPct] = useState(0);
  const [exportingPng, setExportingPng] = useState<'slide' | 'poster' | null>(null);
  const [exportingVideoPct, setExportingVideoPct] = useState<number | null>(null);
  const [exportingVideoLabel, setExportingVideoLabel] = useState('');
  const [videoNotice, setVideoNotice] = useState('');
  const [showComparePanel, setShowComparePanel] = useState(false);
  const [sentReaction, setSentReaction] = useState<string | null>(null);
  const [replyText, setReplyText] = useState('');
  const [sendingReply, setSendingReply] = useState(false);
  const [replySent, setReplySent] = useState(false);

  const pointerDownXRef = useRef<number | null>(null);
  const videoAbortRef = useRef<AbortController | null>(null);

  const slides = useMemo<ViewerSlideDef[]>(() => {
    if (!recap) return [];
    const activeChapters = getActiveRecapChapters(recap);
    const list: ViewerSlideDef[] = activeChapters.map((ch) => ({
      id: ch.id,
      kind: 'chapter',
      chapterId: ch.id,
      label: ch.shortLabel,
      number: ch.number,
    }));
    list.push({ id: 'personality', kind: 'personality', label: 'Persona', number: '★' });
    list.push({ id: 'poster', kind: 'poster', label: 'Poster', number: '26' });
    return list;
  }, [recap]);

  useEffect(() => {
    if (!recap) {
      recapAudioEngine.stop();
      return;
    }
    const startAtChapter = initialChapterId || recap.sharedChapterId;
    const targetIdx = startAtChapter
      ? Math.max(
          0,
          slides.findIndex((s) => s.kind === 'chapter' && s.chapterId === startAtChapter)
        )
      : 0;
    setSlideIndex(targetIdx);
    setSlideDirection(1);
    setActiveMomentIdx(0);
    setLightboxPhoto(null);
    setIsAutoPlay(true);
    setIsHolding(false);
    setSlideElapsedPct(0);
    setShowComparePanel(false);
    setSentReaction(null);
    setReplyText('');
    setReplySent(false);
    setVideoNotice('');
    setSoundMood(recap.soundMood || 'midnight_violet');
    setShowIntro(!prefersReduced && !startAtChapter);
    setSoundEnabled(false);

    return () => {
      recapAudioEngine.stop();
      videoAbortRef.current?.abort();
    };
  }, [recap, initialChapterId, prefersReduced]);

  useEffect(() => {
    if (!recap || slides.length === 0) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (lightboxPhoto) {
          setLightboxPhoto(null);
        } else {
          onClose();
        }
      } else if (!showIntro && !lightboxPhoto) {
        if (e.key === 'ArrowRight') {
          setSlideDirection(1);
          setSlideIndex((i) => Math.min(slides.length - 1, i + 1));
        } else if (e.key === 'ArrowLeft') {
          setSlideDirection(-1);
          setSlideIndex((i) => Math.max(0, i - 1));
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxPhoto, onClose, recap, showIntro, slides.length]);

  useEffect(() => {
    setSlideElapsedPct(0);
    if (
      !recap ||
      showIntro ||
      showComparePanel ||
      lightboxPhoto ||
      !isAutoPlay ||
      isHolding ||
      slideIndex >= slides.length - 1 ||
      prefersReduced ||
      exportingVideoPct !== null
    ) {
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
        setSlideIndex((prev) => Math.min(slides.length - 1, prev + 1));
      }
    }, 60);
    return () => window.clearInterval(timer);
  }, [
    exportingVideoPct,
    isAutoPlay,
    isHolding,
    lightboxPhoto,
    prefersReduced,
    recap,
    showComparePanel,
    showIntro,
    slideIndex,
    slides.length,
  ]);

  if (!recap || slides.length === 0) return null;

  const theme = RECAP_2026_THEMES[recap.themeId] || RECAP_2026_THEMES.violet_prism;
  const isLight = Boolean(theme.isLight);
  const currentSlide = slides[Math.min(slideIndex, slides.length - 1)];
  const isOwnRecap = Boolean(currentUserId && currentUserId === recap.authorId);
  const personality = resolveRecap2026Personality(recap);
  const synopsis = generateFullYearSynopsis(recap);

  const canMutualCompare = Boolean(
    !isOwnRecap &&
      recap.allowStatComparison &&
      viewerOwnRecap?.allowStatComparison &&
      recap.appStats &&
      viewerOwnRecap?.appStats
  );

  const primaryText = isLight ? 'text-stone-950' : 'text-white';
  const secondaryText = isLight ? 'text-stone-700' : 'text-violet-100/85';
  const mutedText = isLight ? 'text-stone-500' : 'text-violet-200/60';
  const surfaceBox = isLight
    ? 'bg-stone-900/[0.05] border-stone-900/12'
    : 'bg-white/[0.04] border-white/12';
  const hairlineBorder = isLight ? 'border-stone-900/12' : 'border-white/12';

  const toggleSound = (forceOn?: boolean) => {
    const next = forceOn !== undefined ? forceOn : !soundEnabled;
    if (next && soundMood !== 'silent') {
      recapAudioEngine.start(soundMood);
      setSoundEnabled(true);
    } else {
      recapAudioEngine.stop();
      setSoundEnabled(false);
    }
  };

  const handleStartStory = () => {
    setShowIntro(false);
    if (soundMood !== 'silent' && !prefersReduced) {
      toggleSound(true);
    }
  };

  const goToSlide = (nextIdx: number) => {
    const clamped = Math.max(0, Math.min(slides.length - 1, nextIdx));
    if (clamped === slideIndex) return;
    setSlideDirection(clamped > slideIndex ? 1 : -1);
    setSlideIndex(clamped);
    if (soundEnabled) {
      recapAudioEngine.playTransitionChime();
    }
  };

  const handleExportCurrentSlide = async () => {
    if (exportingPng) return;
    setExportingPng('slide');
    try {
      if (currentSlide.kind === 'chapter') {
        await exportRecapChapterPng(recap, currentSlide.chapterId);
      } else {
        await exportRecapIdentityPosterPng(recap);
      }
    } finally {
      setExportingPng(null);
    }
  };

  const handleExportPoster = async () => {
    if (exportingPng) return;
    setExportingPng('poster');
    try {
      await exportRecapIdentityPosterPng(recap);
    } finally {
      setExportingPng(null);
    }
  };

  const handleExportVideo = async () => {
    if (exportingVideoPct !== null) return;
    setVideoNotice('');
    setExportingVideoPct(1);
    setExportingVideoLabel('Preparing cinema frames…');
    const controller = new AbortController();
    videoAbortRef.current = controller;

    try {
      const res = await exportRecapVerticalVideo({
        recap,
        soundMood: soundEnabled ? soundMood : recap.soundMood || 'midnight_violet',
        signal: controller.signal,
        onProgress: (pct, label) => {
          setExportingVideoPct(pct);
          setExportingVideoLabel(label);
        },
      });
      if (res.ok) {
        setVideoNotice('Vertical video downloaded!');
      } else {
        setVideoNotice(res.error);
      }
    } finally {
      setExportingVideoPct(null);
      setExportingVideoLabel('');
      videoAbortRef.current = null;
    }
  };

  const handleSendQuickReaction = async (emoji: string) => {
    if (!onReactToRecap) return;
    setSentReaction(emoji);
    await onReactToRecap(recap, emoji);
  };

  const handleSubmitReply = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = replyText.trim();
    if (!clean || !onReplyToRecap || sendingReply) return;
    setSendingReply(true);
    try {
      await onReplyToRecap(recap, clean);
      setReplyText('');
      setReplySent(true);
      window.setTimeout(() => setReplySent(false), 2600);
    } finally {
      setSendingReply(false);
    }
  };

  const slideMotionVariants = {
    enter: (dir: 1 | -1) =>
      prefersReduced ? { opacity: 0 } : { opacity: 0, x: dir * 30, scale: 0.985 },
    center: { opacity: 1, x: 0, scale: 1 },
    exit: (dir: 1 | -1) =>
      prefersReduced ? { opacity: 0 } : { opacity: 0, x: dir * -30, scale: 0.985 },
  };

  const activeMoment =
    recap.moments[Math.min(activeMomentIdx, Math.max(0, recap.moments.length - 1))];

  const currentChapterMeta =
    currentSlide.kind === 'chapter'
      ? RECAP_2026_CHAPTERS.find((c) => c.id === currentSlide.chapterId)
      : undefined;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[78] bg-[#040208]/92 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Tashaan 2026 Recap — ${recap.authorName}`}
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-[#090512] border border-violet-400/20 rounded-t-3xl sm:rounded-3xl p-4 sm:p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3.5 max-h-[96dvh] overflow-y-auto shadow-[0_30px_90px_-15px_rgba(124,58,237,0.4)]"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        {/* TOP BAR */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={recap.authorAvatar || getUserAvatarFallback(recap.authorHandle)}
              alt={recap.authorName}
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-full object-cover border border-violet-400/35 shrink-0"
            />
            <div className="min-w-0">
              <div className="text-xs sm:text-sm font-extrabold text-white truncate">
                {recap.authorName}’s 2026
              </div>
              <div className="text-[11px] text-violet-200/65 truncate">
                TASHAAN 2026 RECAP · @{recap.authorHandle}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => toggleSound()}
              aria-label={soundEnabled ? 'Mute ambient sound' : 'Play ambient sound'}
              title={soundEnabled ? 'Mute ambient sound' : 'Enable ambient sound'}
              className={`min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center transition-colors ${
                soundEnabled
                  ? 'bg-violet-500/25 text-violet-200 border border-violet-400/40'
                  : 'text-zinc-400 hover:text-white hover:bg-white/10'
              }`}
            >
              {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            {!showIntro && (
              <button
                type="button"
                onClick={() => setIsAutoPlay((p) => !p)}
                aria-label={isAutoPlay ? 'Pause auto-advance' : 'Resume auto-advance'}
                className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-zinc-300 hover:text-white hover:bg-white/10 transition-colors"
              >
                {isAutoPlay ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close 2026 Recap"
              className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CINEMATIC OPENING PORTAL */}
        {showIntro ? (
          <div className="relative rounded-3xl overflow-hidden bg-[#05030A] border border-violet-400/25 min-h-[470px] flex flex-col items-center justify-between p-6 text-center select-none">
            {/* Atmospheric particles */}
            {!prefersReduced && (
              <div className="pointer-events-none absolute inset-0 overflow-hidden">
                {[12, 24, 38, 52, 68, 82].map((leftPct, i) => (
                  <motion.span
                    key={leftPct}
                    initial={{ opacity: 0, y: 120 }}
                    animate={{
                      opacity: [0.15, 0.55, 0.15],
                      y: [-20, -220],
                    }}
                    transition={{
                      duration: 5 + i * 0.9,
                      repeat: Infinity,
                      ease: 'linear',
                      delay: i * 0.4,
                    }}
                    style={{ left: `${leftPct}%`, bottom: '-10%' }}
                    className="absolute w-1.5 h-1.5 rounded-full bg-violet-300/70 blur-[0.5px]"
                  />
                ))}
              </div>
            )}

            <div className="relative z-10 w-full flex items-center justify-between text-[11px] font-mono-num text-violet-200/70">
              <span>TASHAAN 2026</span>
              <button
                type="button"
                onClick={() => setShowIntro(false)}
                className="text-violet-300 hover:text-white font-semibold transition-colors"
              >
                Skip Intro →
              </button>
            </div>

            {/* Glowing Circular Portal */}
            <div className="relative z-10 my-auto flex flex-col items-center gap-5 max-w-sm">
              <motion.div
                initial={prefersReduced ? false : { scale: 0.72, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                transition={{ duration: 0.75, ease: [0.16, 1, 0.3, 1] }}
                className="relative w-32 h-32 flex items-center justify-center"
              >
                <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-violet-600/45 via-purple-500/25 to-fuchsia-400/45 blur-2xl animate-pulse" />
                <div className="absolute inset-1 rounded-full border border-violet-300/45 shadow-[0_0_45px_rgba(139,92,246,0.55)]" />
                <div className="absolute inset-3.5 rounded-full border border-purple-200/20" />
                <img
                  src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
                  alt="Tashaan"
                  className="relative w-16 h-16 object-contain drop-shadow-[0_0_20px_rgba(216,180,254,0.65)]"
                />
              </motion.div>

              <motion.div
                initial={prefersReduced ? false : { opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.18 }}
                className="space-y-2"
              >
                <div className="text-[11px] font-mono-num tracking-[0.22em] text-violet-300 uppercase">
                  YOUR YEAR. YOUR PEOPLE. YOUR STORY.
                </div>
                <h2 className="text-4xl sm:text-5xl font-black tracking-tight text-white">
                  YOUR 2026
                </h2>
                <p className="font-editorial italic text-sm text-violet-100/80">
                  365 days. Countless moments. One story worth remembering.
                </p>
                <p className="text-xs text-zinc-400 pt-1 leading-relaxed">{synopsis}</p>
              </motion.div>
            </div>

            <div className="relative z-10 w-full flex flex-col sm:flex-row items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={handleStartStory}
                className="w-full sm:w-auto min-h-[46px] px-7 rounded-2xl bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 text-white text-xs font-extrabold tracking-wider uppercase shadow-lg shadow-violet-950/60 hover:brightness-110 active:scale-[0.98] transition-all inline-flex items-center justify-center gap-2"
              >
                <Play className="w-4 h-4 fill-white" />
                <span>Replay My Year</span>
              </button>
              <button
                type="button"
                onClick={() => toggleSound()}
                className="min-h-[46px] px-4 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-violet-100 inline-flex items-center gap-1.5"
              >
                {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
                <span>{soundEnabled ? 'Sound On' : 'Sound Off'}</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* CHAPTER PROGRESS BAR */}
            <div
              className="grid gap-1"
              style={{ gridTemplateColumns: `repeat(${slides.length}, minmax(0, 1fr))` }}
              role="tablist"
              aria-label="2026 Recap chapters"
            >
              {slides.map((s, idx) => {
                const fillPct =
                  idx < slideIndex
                    ? 100
                    : idx === slideIndex
                    ? slideIndex === slides.length - 1
                      ? 100
                      : isAutoPlay
                      ? slideElapsedPct
                      : 100
                    : 0;
                return (
                  <button
                    key={s.id}
                    type="button"
                    role="tab"
                    aria-selected={slideIndex === idx}
                    aria-label={`${s.label} (${idx + 1}/${slides.length})`}
                    onClick={() => goToSlide(idx)}
                    className="group py-1 text-left focus:outline-none"
                  >
                    <div className="h-1.5 rounded-full bg-white/12 overflow-hidden">
                      <div
                        style={{ width: `${fillPct}%` }}
                        className="h-full bg-gradient-to-r from-violet-400 via-purple-400 to-fuchsia-400 transition-[width] duration-75"
                      />
                    </div>
                    <div
                      className={`mt-1 text-[9px] sm:text-[10px] font-semibold truncate transition-colors ${
                        slideIndex === idx
                          ? 'text-violet-200'
                          : 'text-zinc-500 group-hover:text-zinc-300'
                      }`}
                    >
                      {s.label}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* MUTUAL COMPARISON SHEET OVERLAY OR INTERACTIVE CHAPTER STAGE */}
            {showComparePanel && canMutualCompare && viewerOwnRecap?.appStats && recap.appStats ? (
              <div
                className={`rounded-3xl border ${theme.borderClass} bg-gradient-to-br ${theme.stageBgClass} p-5 space-y-4 min-h-[450px]`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className={`text-[11px] font-mono-num uppercase ${theme.accentTextClass}`}>
                      Opt-In Mutual Comparison
                    </div>
                    <h3 className={`text-lg font-extrabold ${primaryText}`}>
                      You vs {recap.authorName.split(' ')[0]} · 2026
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowComparePanel(false)}
                    className="min-h-[36px] px-3 rounded-xl bg-white/10 text-xs font-bold text-white hover:bg-white/20"
                  >
                    Back to Story
                  </button>
                </div>

                <p className={`text-xs ${mutedText}`}>
                  Both you and {recap.authorName.split(' ')[0]} opted in to compare selected 2026
                  Tashaan milestones. Private chats and hidden chapters remain private.
                </p>

                <div className="space-y-2.5">
                  {[
                    {
                      label: '2026 Messages Sent',
                      me: viewerOwnRecap.appStats.messagesCount,
                      them: recap.appStats.messagesCount,
                    },
                    {
                      label: 'Sparks Created',
                      me: viewerOwnRecap.appStats.sparksCount,
                      them: recap.appStats.sparksCount,
                    },
                    {
                      label: 'Peak Streak (Days)',
                      me: viewerOwnRecap.appStats.bestStreak,
                      them: recap.appStats.bestStreak,
                    },
                    {
                      label: 'Game Lounge Wins',
                      me: viewerOwnRecap.appStats.gamesWon,
                      them: recap.appStats.gamesWon,
                    },
                    {
                      label: 'Saved Memories',
                      me: viewerOwnRecap.appStats.savedMemoriesCount ?? 0,
                      them: recap.appStats.savedMemoriesCount ?? 0,
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className={`rounded-2xl border p-3 flex items-center justify-between gap-3 ${surfaceBox}`}
                    >
                      <div className="w-16 text-left font-mono-num text-sm font-extrabold text-violet-200">
                        {row.me.toLocaleString()}
                      </div>
                      <div className={`text-[11px] font-semibold text-center flex-1 ${mutedText}`}>
                        {row.label}
                      </div>
                      <div className="w-16 text-right font-mono-num text-sm font-extrabold text-fuchsia-200">
                        {row.them.toLocaleString()}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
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
                className={`relative rounded-3xl overflow-hidden bg-gradient-to-br ${theme.stageBgClass} border ${theme.borderClass} shadow-2xl min-h-[450px] flex flex-col justify-between p-5 sm:p-6 select-none`}
              >
                <div
                  className="pointer-events-none absolute -top-24 -right-20 w-64 h-64 rounded-full blur-3xl opacity-30"
                  style={{
                    backgroundColor: currentChapterMeta?.accentHex || theme.accentHex,
                  }}
                />
                <div
                  className="pointer-events-none absolute -bottom-24 -left-20 w-64 h-64 rounded-full blur-3xl opacity-25"
                  style={{ backgroundColor: theme.secondaryHex }}
                />

                <AnimatePresence mode="wait" custom={slideDirection}>
                  <motion.div
                    key={currentSlide.id}
                    custom={slideDirection}
                    variants={slideMotionVariants}
                    initial="enter"
                    animate="center"
                    exit="exit"
                    transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
                    className="relative z-10 flex-1 flex flex-col justify-between gap-4"
                  >
                    {/* CHAPTER 01: YEAR IN ONE FRAME */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'frame' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 01 · YOUR YEAR IN ONE FRAME</span>
                          <span>@{recap.authorHandle}</span>
                        </div>

                        <div className="my-auto py-2 space-y-4 text-center">
                          <div className="relative inline-block">
                            <div
                              className="absolute -inset-2 rounded-full blur-md opacity-45"
                              style={{
                                background: `linear-gradient(135deg, ${theme.accentHex}, ${theme.secondaryHex})`,
                              }}
                            />
                            <img
                              src={recap.authorAvatar || getUserAvatarFallback(recap.authorHandle)}
                              alt={recap.authorName}
                              referrerPolicy="no-referrer"
                              className={`relative w-24 h-24 rounded-full object-cover border-2 ${theme.borderClass} shadow-xl mx-auto`}
                            />
                            {recap.moodEmoji && (
                              <span className="absolute -bottom-1 -right-1 w-9 h-9 rounded-full bg-[#090512]/90 border border-white/20 flex items-center justify-center text-lg shadow-lg">
                                {recap.moodEmoji}
                              </span>
                            )}
                          </div>

                          <div className="space-y-2 max-w-md mx-auto">
                            <div className={`text-xs font-bold tracking-wider uppercase ${theme.accentTextClass}`}>
                              Word of 2026 · {recap.wordOfYear}
                            </div>
                            <h3 className={`text-3xl sm:text-4xl font-black tracking-tight leading-tight text-balance ${primaryText}`}>
                              {recap.headline}
                            </h3>
                            {recap.eraTagline && (
                              <p className={`font-editorial italic text-sm sm:text-base ${secondaryText}`}>
                                “{recap.eraTagline}”
                              </p>
                            )}
                            <p className={`text-xs leading-relaxed pt-1 ${mutedText}`}>
                              {generateChapterNarrative('frame', recap).prose}
                            </p>
                          </div>

                          {recap.frameHighlights && recap.frameHighlights.length > 0 && (
                            <div className="flex flex-wrap items-center justify-center gap-1.5 pt-1">
                              {recap.frameHighlights.slice(0, 4).map((hl) => (
                                <span
                                  key={hl}
                                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${surfaceBox} ${secondaryText}`}
                                >
                                  {hl}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} flex items-center justify-between text-xs ${mutedText}`}>
                          <span>{recap.moments.length} saved moments</span>
                          <span>
                            {recap.places.length > 0
                              ? `${recap.places.length} places explored`
                              : 'Personal 2026 story'}
                          </span>
                        </div>
                      </>
                    )}

                    {/* CHAPTER 02: BIGGEST WINS */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'wins' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 02 · YOUR BIGGEST WINS</span>
                          <span>MILESTONES</span>
                        </div>

                        <div className="my-auto space-y-3">
                          <p className={`font-editorial italic text-sm sm:text-base ${secondaryText}`}>
                            {generateChapterNarrative('wins', recap).prose}
                          </p>

                          {recap.biggestWin.trim() && (
                            <div className={`rounded-2xl border p-4 space-y-1 ${surfaceBox}`}>
                              <div className={`text-[11px] font-bold flex items-center gap-1.5 ${theme.accentTextClass}`}>
                                <Trophy className="w-3.5 h-3.5" />
                                <span>Headline Achievement</span>
                              </div>
                              <div className={`text-base font-extrabold leading-snug ${primaryText}`}>
                                {recap.biggestWin}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {recap.wins?.projectsBuilt && recap.wins.projectsBuilt.length > 0 && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Projects Built
                                </div>
                                <div className={`text-xs font-semibold leading-relaxed ${primaryText}`}>
                                  {recap.wins.projectsBuilt.join(' · ')}
                                </div>
                              </div>
                            )}
                            {recap.wins?.certifications && recap.wins.certifications.length > 0 && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Exams &amp; Certifications
                                </div>
                                <div className={`text-xs font-semibold leading-relaxed ${primaryText}`}>
                                  {recap.wins.certifications.join(' · ')}
                                </div>
                              </div>
                            )}
                            {recap.wins?.competitionsWon && recap.wins.competitionsWon.length > 0 && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Competitions &amp; Honors
                                </div>
                                <div className={`text-xs font-semibold leading-relaxed ${primaryText}`}>
                                  {recap.wins.competitionsWon.join(' · ')}
                                </div>
                              </div>
                            )}
                            {recap.wins?.milestones && recap.wins.milestones.length > 0 && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Goals &amp; Milestones
                                </div>
                                <div className={`text-xs font-semibold leading-relaxed ${primaryText}`}>
                                  {recap.wins.milestones.join(' · ')}
                                </div>
                              </div>
                            )}
                          </div>

                          {sanitizeExternalUrl(recap.wins?.projectLink) && (
                            <a
                              href={sanitizeExternalUrl(recap.wins?.projectLink)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className={`inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-4 ${theme.accentTextClass}`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>View Featured Project / Certificate</span>
                            </a>
                          )}
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          Earned through real work in 2026
                        </div>
                      </>
                    )}

                    {/* CHAPTER 03: GROWTH ERA */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'growth' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 03 · YOUR GROWTH ERA</span>
                          <span>LEARNING &amp; CRAFT</span>
                        </div>

                        <div className="my-auto space-y-3.5">
                          <h3 className={`text-2xl font-black tracking-tight ${primaryText}`}>
                            How Your Mind Expanded
                          </h3>
                          <p className={`font-editorial italic text-sm ${secondaryText}`}>
                            {generateChapterNarrative('growth', recap).prose}
                          </p>

                          <div className="space-y-2.5">
                            {(recap.growth?.skillsDeveloped?.length ||
                              recap.wins?.skillsAcquired?.length) ? (
                              <div className={`rounded-2xl border p-3.5 space-y-1.5 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Skills Developed &amp; Acquired
                                </div>
                                <div className={`text-xs font-semibold ${primaryText}`}>
                                  {[
                                    ...(recap.growth?.skillsDeveloped || []),
                                    ...(recap.wins?.skillsAcquired || []),
                                  ].join(' · ')}
                                </div>
                              </div>
                            ) : null}

                            {recap.growth?.thingsLearned && recap.growth.thingsLearned.length > 0 && (
                              <div className={`rounded-2xl border p-3.5 space-y-1.5 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  New Discoveries &amp; Subjects
                                </div>
                                <div className={`text-xs font-semibold ${primaryText}`}>
                                  {recap.growth.thingsLearned.join(' · ')}
                                </div>
                              </div>
                            )}

                            {(recap.growth?.booksCompleted?.length ||
                              recap.favorites.bookOrHobby?.trim()) && (
                              <div className={`rounded-2xl border p-3.5 flex items-start gap-2.5 ${surfaceBox}`}>
                                <BookOpen className={`w-4 h-4 shrink-0 mt-0.5 ${theme.accentTextClass}`} />
                                <div className="space-y-0.5">
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    Books &amp; Deep Reading
                                  </div>
                                  <div className={`text-xs font-semibold ${primaryText}`}>
                                    {recap.growth?.booksCompleted?.length
                                      ? recap.growth.booksCompleted.join(' · ')
                                      : recap.favorites.bookOrHobby}
                                  </div>
                                </div>
                              </div>
                            )}

                            {recap.growth?.experimentsCompleted &&
                              recap.growth.experimentsCompleted.length > 0 && (
                                <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    Experiments Completed
                                  </div>
                                  <div className={`text-xs font-semibold ${primaryText}`}>
                                    {recap.growth.experimentsCompleted.join(' · ')}
                                  </div>
                                </div>
                              )}
                          </div>
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          Curiosity turned into capability
                        </div>
                      </>
                    )}

                    {/* CHAPTER 04: YOUR PEOPLE */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'people' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 04 · YOUR PEOPLE</span>
                          <span>{recap.shoutouts.length} SHOUTOUTS</span>
                        </div>

                        <div className="my-auto space-y-3">
                          <p className={`font-editorial italic text-sm ${secondaryText}`}>
                            {generateChapterNarrative('people', recap).prose}
                          </p>

                          <div className="space-y-2 max-h-[250px] overflow-y-auto pr-1">
                            {recap.shoutouts.map((s) => (
                              <div
                                key={s.id}
                                className={`rounded-2xl border p-3 flex items-start gap-3 ${surfaceBox}`}
                              >
                                <img
                                  src={s.avatarUrl || getUserAvatarFallback(s.handle || s.name)}
                                  alt={s.name}
                                  referrerPolicy="no-referrer"
                                  className="w-10 h-10 rounded-full object-cover border border-white/20 shrink-0"
                                />
                                <div className="min-w-0 flex-1">
                                  <div className={`text-sm font-extrabold truncate ${primaryText}`}>
                                    {s.name}
                                    {s.handle ? (
                                      <span className={`font-medium text-xs ml-1.5 ${mutedText}`}>
                                        @{s.handle}
                                      </span>
                                    ) : null}
                                  </div>
                                  {s.note && (
                                    <p className={`text-xs leading-relaxed mt-0.5 ${secondaryText}`}>
                                      {s.note}
                                    </p>
                                  )}
                                </div>
                                <Heart className={`w-4 h-4 shrink-0 mt-1 ${theme.accentTextClass}`} />
                              </div>
                            ))}
                          </div>

                          {(recap.peopleMeta?.sharedMemories || recap.peopleMeta?.celebrations) && (
                            <div className={`rounded-2xl border p-3 space-y-1 ${surfaceBox}`}>
                              <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                Shared Celebrations &amp; Notes
                              </div>
                              <p className={`text-xs leading-relaxed ${secondaryText}`}>
                                {[recap.peopleMeta?.celebrations, recap.peopleMeta?.sharedMemories]
                                  .filter(Boolean)
                                  .join(' · ')}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          Friends &amp; favorite people curated by {recap.authorName.split(' ')[0]}
                        </div>
                      </>
                    )}

                    {/* CHAPTER 05: YOUR ADVENTURES */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'adventures' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 05 · YOUR ADVENTURES</span>
                          <span>{recap.places.length} PLACES</span>
                        </div>

                        <div className="my-auto space-y-3.5">
                          <h3 className={`text-2xl font-black tracking-tight ${primaryText}`}>
                            Where 2026 Carried You
                          </h3>
                          <p className={`font-editorial italic text-sm ${secondaryText}`}>
                            {generateChapterNarrative('adventures', recap).prose}
                          </p>

                          {recap.places.length > 0 && (
                            <div className={`rounded-2xl border p-4 space-y-2 ${surfaceBox}`}>
                              <div className={`text-[11px] font-bold flex items-center gap-1.5 ${theme.accentTextClass}`}>
                                <MapPin className="w-3.5 h-3.5" />
                                <span>Destinations &amp; Cities</span>
                              </div>
                              <div className={`text-sm font-bold leading-relaxed ${primaryText}`}>
                                {recap.places.join('  ·  ')}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {recap.adventures?.trips && recap.adventures.trips.length > 0 && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Trips &amp; Escapes
                                </div>
                                <div className={`text-xs font-semibold ${primaryText}`}>
                                  {recap.adventures.trips.join(' · ')}
                                </div>
                              </div>
                            )}
                            {recap.adventures?.eventsAttended &&
                              recap.adventures.eventsAttended.length > 0 && (
                                <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    Events Attended
                                  </div>
                                  <div className={`text-xs font-semibold ${primaryText}`}>
                                    {recap.adventures.eventsAttended.join(' · ')}
                                  </div>
                                </div>
                              )}
                            {recap.adventures?.firstTimes &&
                              recap.adventures.firstTimes.length > 0 && (
                                <div className={`rounded-2xl border p-3.5 space-y-1 sm:col-span-2 ${surfaceBox}`}>
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    First-Time Experiences
                                  </div>
                                  <div className={`text-xs font-semibold ${primaryText}`}>
                                    {recap.adventures.firstTimes.join(' · ')}
                                  </div>
                                </div>
                              )}
                          </div>
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          Miles covered and new horizons unlocked
                        </div>
                      </>
                    )}

                    {/* CHAPTER 06: YOUR CREATIVE UNIVERSE */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'creative' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 06 · YOUR CREATIVE UNIVERSE</span>
                          <span>CRAFT &amp; TASTE</span>
                        </div>

                        <div className="my-auto space-y-3">
                          <p className={`font-editorial italic text-sm ${secondaryText}`}>
                            {generateChapterNarrative('creative', recap).prose}
                          </p>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {recap.creative?.codingProjects && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Coding &amp; Apps Built
                                </div>
                                <div className={`text-xs font-bold ${primaryText}`}>
                                  {recap.creative.codingProjects}
                                </div>
                              </div>
                            )}
                            {recap.creative?.websitesBuilt && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Websites &amp; Design
                                </div>
                                <div className={`text-xs font-bold ${primaryText}`}>
                                  {recap.creative.websitesBuilt}
                                </div>
                              </div>
                            )}
                            {(recap.creative?.photography || recap.creative?.art) && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Photography &amp; Art
                                </div>
                                <div className={`text-xs font-bold ${primaryText}`}>
                                  {[recap.creative.photography, recap.creative.art]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              </div>
                            )}
                            {(recap.creative?.musicAndWriting || recap.creative?.contentCreation) && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Music, Writing &amp; Content
                                </div>
                                <div className={`text-xs font-bold ${primaryText}`}>
                                  {[recap.creative.musicAndWriting, recap.creative.contentCreation]
                                    .filter(Boolean)
                                    .join(' · ')}
                                </div>
                              </div>
                            )}
                            {recap.favorites.song?.trim() && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold flex items-center gap-1.5 ${theme.accentTextClass}`}>
                                  <Music2 className="w-3.5 h-3.5" />
                                  <span>Soundtrack on Repeat</span>
                                </div>
                                <div className={`text-xs font-bold ${primaryText}`}>
                                  {recap.favorites.song}
                                </div>
                              </div>
                            )}
                            {(recap.favorites.movieOrShow?.trim() || recap.favorites.foodOrSpot?.trim()) && (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold flex items-center gap-1.5 ${theme.accentTextClass}`}>
                                  <Film className="w-3.5 h-3.5" />
                                  <span>Screen &amp; Spot</span>
                                </div>
                                <div className={`text-xs font-bold ${primaryText}`}>
                                  {[recap.favorites.movieOrShow, recap.favorites.foodOrSpot]
                                    .filter((x) => Boolean(x?.trim()))
                                    .join(' · ')}
                                </div>
                              </div>
                            )}
                          </div>

                          {sanitizeExternalUrl(recap.creative?.projectUrl) && (
                            <a
                              href={sanitizeExternalUrl(recap.creative?.projectUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className={`inline-flex items-center gap-1.5 text-xs font-bold underline underline-offset-4 ${theme.accentTextClass}`}
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                              <span>Open Creative Project</span>
                            </a>
                          )}
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          Everything made and loved in 2026
                        </div>
                      </>
                    )}

                    {/* CHAPTER 07: UNFORGETTABLE MOMENTS */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'moments' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 07 · YOUR UNFORGETTABLE MOMENTS</span>
                          <span>
                            {recap.moments.length > 0
                              ? `${activeMomentIdx + 1} / ${recap.moments.length}`
                              : 'MEMORY VAULT'}
                          </span>
                        </div>

                        <div className="my-auto space-y-3">
                          {(recap.unforgettable?.favoriteDay ||
                            recap.unforgettable?.proudestMoment ||
                            recap.unforgettable?.funniestMemory) && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                              {recap.unforgettable.favoriteDay && (
                                <div className={`rounded-xl border p-3 ${surfaceBox}`}>
                                  <div className={`text-[10px] font-bold uppercase ${theme.accentTextClass}`}>
                                    Favourite Day
                                  </div>
                                  <div className={`text-xs font-semibold mt-0.5 ${primaryText}`}>
                                    {recap.unforgettable.favoriteDay}
                                  </div>
                                </div>
                              )}
                              {(recap.unforgettable.funniestMemory ||
                                recap.unforgettable.proudestMoment) && (
                                <div className={`rounded-xl border p-3 ${surfaceBox}`}>
                                  <div className={`text-[10px] font-bold uppercase ${theme.accentTextClass}`}>
                                    {recap.unforgettable.funniestMemory
                                      ? 'Funniest Memory'
                                      : 'Proudest Moment'}
                                  </div>
                                  <div className={`text-xs font-semibold mt-0.5 ${primaryText}`}>
                                    {recap.unforgettable.funniestMemory ||
                                      recap.unforgettable.proudestMoment}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}

                          {recap.unforgettable?.favoritePhotoUrl && !activeMoment?.photoUrl && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setLightboxPhoto({
                                  url: recap.unforgettable!.favoritePhotoUrl!,
                                  caption:
                                    recap.unforgettable?.favoritePhotoCaption || 'Favourite 2026 Photo',
                                });
                              }}
                              className="w-full relative rounded-2xl overflow-hidden border border-white/15 h-44 bg-black/40 group text-left"
                            >
                              <img
                                src={optimizeCloudinaryUrl(recap.unforgettable.favoritePhotoUrl, {
                                  width: 900,
                                })}
                                alt={recap.unforgettable.favoritePhotoCaption || 'Favourite 2026 photo'}
                                referrerPolicy="no-referrer"
                                className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                              />
                              <div className="absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-black/80 to-transparent" />
                              <div className="absolute bottom-2.5 left-3 right-3 text-xs font-semibold text-white">
                                {recap.unforgettable.favoritePhotoCaption || 'Tap to expand photo'}
                              </div>
                            </button>
                          )}

                          {activeMoment && (
                            <>
                              {activeMoment.photoUrl && (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setLightboxPhoto({
                                      url: activeMoment.photoUrl!,
                                      caption: activeMoment.title,
                                    });
                                  }}
                                  className="w-full relative rounded-2xl overflow-hidden border border-white/15 h-44 bg-black/40 group text-left"
                                >
                                  <img
                                    src={optimizeCloudinaryUrl(activeMoment.photoUrl, { width: 900 })}
                                    alt={activeMoment.title}
                                    referrerPolicy="no-referrer"
                                    className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform"
                                  />
                                  <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/85 via-black/35 to-transparent" />
                                  <div className="absolute bottom-2.5 left-3 right-3 flex items-center justify-between text-xs font-semibold text-white">
                                    <span>
                                      {activeMoment.category}
                                      {activeMoment.month ? ` · ${activeMoment.month} 2026` : ''}
                                    </span>
                                    <span className="text-[10px] text-violet-200/80">Tap to zoom</span>
                                  </div>
                                </button>
                              )}

                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                {!activeMoment.photoUrl && (
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    {activeMoment.category}
                                    {activeMoment.month ? ` · ${activeMoment.month} 2026` : ''}
                                  </div>
                                )}
                                <h4 className={`text-base sm:text-lg font-extrabold leading-snug ${primaryText}`}>
                                  {activeMoment.title}
                                </h4>
                                {activeMoment.story && (
                                  <p className={`text-xs sm:text-sm leading-relaxed ${secondaryText}`}>
                                    {activeMoment.story}
                                  </p>
                                )}
                              </div>

                              {recap.moments.length > 1 && (
                                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                                  {recap.moments.map((m, idx) => (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setActiveMomentIdx(idx);
                                      }}
                                      className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors border ${
                                        idx === activeMomentIdx
                                          ? `${theme.buttonClass} border-transparent`
                                          : `${surfaceBox} ${secondaryText}`
                                      }`}
                                    >
                                      {m.month ? `${m.month} · ` : ''}
                                      {m.title.slice(0, 16)}
                                      {m.title.length > 16 ? '…' : ''}
                                    </button>
                                  ))}
                                </div>
                              )}
                            </>
                          )}
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          Real moments chosen by {recap.authorName.split(' ')[0]}
                        </div>
                      </>
                    )}

                    {/* CHAPTER 08: HIDDEN WINS (OPTIONAL) */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'hidden_wins' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 08 · YOUR HIDDEN WINS</span>
                          <span>QUIET VICTORIES</span>
                        </div>

                        <div className="my-auto space-y-3">
                          <h3 className={`text-2xl font-black tracking-tight ${primaryText}`}>
                            The Wins Behind the Scenes
                          </h3>
                          <p className={`font-editorial italic text-sm ${secondaryText}`}>
                            {generateChapterNarrative('hidden_wins', recap).prose}
                          </p>

                          <div className="space-y-2">
                            {recap.hiddenWins?.smallAchievements &&
                              recap.hiddenWins.smallAchievements.length > 0 && (
                                <div className={`rounded-2xl border p-3.5 ${surfaceBox}`}>
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    Small Everyday Wins
                                  </div>
                                  <div className={`text-xs font-semibold mt-1 ${primaryText}`}>
                                    {recap.hiddenWins.smallAchievements.join(' · ')}
                                  </div>
                                </div>
                              )}
                            {recap.hiddenWins?.difficultGoalsCompleted &&
                              recap.hiddenWins.difficultGoalsCompleted.length > 0 && (
                                <div className={`rounded-2xl border p-3.5 ${surfaceBox}`}>
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    Difficult Goals Completed
                                  </div>
                                  <div className={`text-xs font-semibold mt-1 ${primaryText}`}>
                                    {recap.hiddenWins.difficultGoalsCompleted.join(' · ')}
                                  </div>
                                </div>
                              )}
                            {recap.hiddenWins?.challengesOvercome &&
                              recap.hiddenWins.challengesOvercome.length > 0 && (
                                <div className={`rounded-2xl border p-3.5 ${surfaceBox}`}>
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    Challenges Overcome
                                  </div>
                                  <div className={`text-xs font-semibold mt-1 ${primaryText}`}>
                                    {recap.hiddenWins.challengesOvercome.join(' · ')}
                                  </div>
                                </div>
                              )}
                            {recap.lessonLearned.trim() && (
                              <div className={`rounded-2xl border p-3.5 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  Lesson Carried Forward
                                </div>
                                <div className={`font-editorial italic text-sm mt-1 ${secondaryText}`}>
                                  “{recap.lessonLearned}”
                                </div>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          User-controlled chapter · Included by choice
                        </div>
                      </>
                    )}

                    {/* CHAPTER 09: DIGITAL UNIVERSE (VERIFIED TASHAAN ACTIVITY) */}
                    {currentSlide.kind === 'chapter' &&
                      currentSlide.chapterId === 'digital' &&
                      recap.appStats && (
                        <>
                          <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                            <span>CHAPTER 09 · YOUR DIGITAL UNIVERSE</span>
                            <span>{recap.appStats.xp.toLocaleString()} XP</span>
                          </div>

                          <div className="my-auto space-y-3">
                            <p className={`text-xs leading-relaxed ${secondaryText}`}>
                              {generateChapterNarrative('digital', recap).prose}
                            </p>

                            <div className="grid grid-cols-2 gap-2.5">
                              <div className={`rounded-2xl border p-3 ${surfaceBox}`}>
                                <div className={`text-[10px] font-bold uppercase flex items-center gap-1 ${theme.accentTextClass}`}>
                                  <MessageCircle className="w-3 h-3" />
                                  <span>Messages</span>
                                </div>
                                <div className={`text-2xl font-black mt-0.5 ${primaryText}`}>
                                  <AnimatedCounter value={recap.appStats.messagesCount} />
                                </div>
                                <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                                  {recap.appStats.activeChatsCount} chats ·{' '}
                                  {recap.appStats.groupsCount ?? 0} groups
                                </div>
                              </div>

                              <div className={`rounded-2xl border p-3 ${surfaceBox}`}>
                                <div className={`text-[10px] font-bold uppercase flex items-center gap-1 ${theme.accentTextClass}`}>
                                  <Sparkles className="w-3 h-3" />
                                  <span>Sparks &amp; Blinks</span>
                                </div>
                                <div className={`text-2xl font-black mt-0.5 ${primaryText}`}>
                                  <AnimatedCounter
                                    value={recap.appStats.sparksCount + recap.appStats.blinksCount}
                                  />
                                </div>
                                <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                                  {recap.appStats.sparkLikes} likes ·{' '}
                                  {recap.appStats.savedMemoriesCount ?? 0} saved
                                </div>
                              </div>

                              <div className={`rounded-2xl border p-3 ${surfaceBox}`}>
                                <div className={`text-[10px] font-bold uppercase flex items-center gap-1 ${theme.accentTextClass}`}>
                                  <Flame className="w-3 h-3" />
                                  <span>Streaks &amp; Jams</span>
                                </div>
                                <div className={`text-2xl font-black mt-0.5 ${primaryText}`}>
                                  <AnimatedCounter value={recap.appStats.bestStreak} suffix="d" />
                                </div>
                                <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                                  {recap.appStats.jamPlaylistsCount ?? 0} Jam playlists ·{' '}
                                  {recap.appStats.friendsCount ?? recap.appStats.followersCount} connections
                                </div>
                              </div>

                              <div className={`rounded-2xl border p-3 ${surfaceBox}`}>
                                <div className={`text-[10px] font-bold uppercase flex items-center gap-1 ${theme.accentTextClass}`}>
                                  <Gamepad2 className="w-3 h-3" />
                                  <span>Games &amp; Badges</span>
                                </div>
                                <div className={`text-2xl font-black mt-0.5 ${primaryText}`}>
                                  <AnimatedCounter value={recap.appStats.gamesWon} />
                                </div>
                                <div className={`text-[10px] mt-0.5 ${mutedText}`}>
                                  wins ({recap.appStats.gamesPlayed} played) ·{' '}
                                  {recap.appStats.badgesUnlockedCount ?? 0} badges
                                </div>
                              </div>
                            </div>

                            {recap.appStats.topBuddyName && (
                              <div className={`rounded-2xl border p-3 flex items-center gap-3 ${surfaceBox}`}>
                                <img
                                  src={
                                    recap.appStats.topBuddyAvatar ||
                                    getUserAvatarFallback(recap.appStats.topBuddyHandle || 'friend')
                                  }
                                  alt={recap.appStats.topBuddyName}
                                  referrerPolicy="no-referrer"
                                  className="w-9 h-9 rounded-full object-cover border border-white/20 shrink-0"
                                />
                                <div className="min-w-0">
                                  <div className={`text-[10px] font-bold uppercase ${theme.accentTextClass}`}>
                                    #1 Chat Connection in 2026
                                  </div>
                                  <div className={`text-sm font-extrabold truncate ${primaryText}`}>
                                    {recap.appStats.topBuddyName}
                                  </div>
                                </div>
                              </div>
                            )}
                          </div>

                          <div className={`pt-3 border-t ${hairlineBorder} text-[11px] ${mutedText}`}>
                            {recap.appStats.historicalNote || 'Verified 2026 Tashaan activity'}
                          </div>
                        </>
                      )}

                    {/* CHAPTER 10: YOUR NEXT CHAPTER */}
                    {currentSlide.kind === 'chapter' && currentSlide.chapterId === 'next_chapter' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>CHAPTER 10 · YOUR NEXT CHAPTER</span>
                          <span>2027 HORIZON</span>
                        </div>

                        <div className="my-auto space-y-3.5">
                          <h3 className={`text-2xl sm:text-3xl font-black tracking-tight ${primaryText}`}>
                            Stepping Into 2027
                          </h3>
                          <p className={`font-editorial italic text-sm sm:text-base ${secondaryText}`}>
                            {generateChapterNarrative('next_chapter', recap).prose}
                          </p>

                          {recap.nextYearGoal.trim() && (
                            <div className={`rounded-2xl border p-4 space-y-1 ${surfaceBox}`}>
                              <div className={`text-[11px] font-bold flex items-center gap-1.5 ${theme.accentTextClass}`}>
                                <Compass className="w-3.5 h-3.5" />
                                <span>Primary 2027 Direction</span>
                              </div>
                              <div className={`text-sm sm:text-base font-bold ${primaryText}`}>
                                {recap.nextYearGoal}
                              </div>
                            </div>
                          )}

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                            {recap.nextChapter?.goals2027 &&
                              recap.nextChapter.goals2027.length > 0 && (
                                <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                  <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                    2027 Goals &amp; Ambitions
                                  </div>
                                  <div className={`text-xs font-semibold ${primaryText}`}>
                                    {recap.nextChapter.goals2027.join(' · ')}
                                  </div>
                                </div>
                              )}
                            {(recap.nextChapter?.thingsToLearn?.length ||
                              recap.nextChapter?.experiencesToExplore?.length) ? (
                              <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                                <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                  To Learn &amp; Explore
                                </div>
                                <div className={`text-xs font-semibold ${primaryText}`}>
                                  {[
                                    ...(recap.nextChapter?.thingsToLearn || []),
                                    ...(recap.nextChapter?.experiencesToExplore || []),
                                  ].join(' · ')}
                                </div>
                              </div>
                            ) : null}
                          </div>

                          {recap.nextChapter?.dreamsAndAmbitions && (
                            <div className={`rounded-2xl border p-3.5 space-y-1 ${surfaceBox}`}>
                              <div className={`text-[11px] font-bold ${theme.accentTextClass}`}>
                                Big Dreams Ahead
                              </div>
                              <p className={`text-xs leading-relaxed ${secondaryText}`}>
                                {recap.nextChapter.dreamsAndAmbitions}
                              </p>
                            </div>
                          )}
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          Chapter 2027 begins next
                        </div>
                      </>
                    )}

                    {/* YOUR 2026 PERSONALITY */}
                    {currentSlide.kind === 'personality' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>YOUR 2026 PERSONALITY</span>
                          <span>{personality.meta.badgeWord}</span>
                        </div>

                        <div className="my-auto space-y-4">
                          <div className={`rounded-2xl border p-5 space-y-2 ${surfaceBox}`}>
                            <div className={`text-[11px] font-mono-num uppercase ${theme.accentTextClass}`}>
                              2026 Identity Title
                            </div>
                            <h3 className={`text-3xl sm:text-4xl font-black tracking-tight ${primaryText}`}>
                              {personality.meta.title}
                            </h3>
                            <p className={`font-editorial italic text-sm ${secondaryText}`}>
                              “{personality.meta.tagline}”
                            </p>
                          </div>

                          <div className="space-y-1.5">
                            <div className={`text-[11px] font-bold uppercase ${theme.accentTextClass}`}>
                              Why you got this title
                            </div>
                            {personality.reasons.map((reason) => (
                              <div
                                key={reason}
                                className={`flex items-start gap-2 text-xs ${secondaryText}`}
                              >
                                <Check className={`w-3.5 h-3.5 shrink-0 mt-0.5 ${theme.accentTextClass}`} />
                                <span>{reason}</span>
                              </div>
                            ))}
                          </div>

                          {isOwnRecap && onOverridePersonality && (
                            <div className="space-y-1.5 pt-1">
                              <div className={`text-[10px] font-semibold ${mutedText}`}>
                                Prefer another title? Choose your own:
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {Object.values(RECAP_2026_PERSONALITIES).map((p) => (
                                  <button
                                    key={p.id}
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      onOverridePersonality(p.id);
                                    }}
                                    className={`min-h-[30px] px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors ${
                                      personality.id === p.id
                                        ? `${theme.buttonClass} border-transparent`
                                        : `${surfaceBox} ${secondaryText}`
                                    }`}
                                  >
                                    {p.title}
                                  </button>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} text-xs ${mutedText}`}>
                          Derived from real 2026 entries &amp; verified activity
                        </div>
                      </>
                    )}

                    {/* FINAL IDENTITY POSTER */}
                    {currentSlide.kind === 'poster' && (
                      <>
                        <div className={`flex items-center justify-between text-[11px] font-mono-num ${mutedText}`}>
                          <span>MY 2026 RECAP</span>
                          <span>@{recap.authorHandle}</span>
                        </div>

                        <div className="my-auto space-y-3.5">
                          <div className="flex items-center gap-3">
                            <img
                              src={recap.authorAvatar || getUserAvatarFallback(recap.authorHandle)}
                              alt={recap.authorName}
                              referrerPolicy="no-referrer"
                              className={`w-14 h-14 rounded-full object-cover border-2 ${theme.borderClass} shrink-0`}
                            />
                            <div className="min-w-0">
                              <div className={`text-xs font-bold uppercase ${theme.accentTextClass}`}>
                                {personality.meta.title}
                              </div>
                              <h3 className={`text-xl sm:text-2xl font-black truncate ${primaryText}`}>
                                {recap.authorName}
                              </h3>
                              <div className={`text-xs ${mutedText}`}>
                                Word of 2026: {recap.wordOfYear}
                              </div>
                            </div>
                          </div>

                          <div className={`rounded-2xl border p-4 space-y-2 ${surfaceBox}`}>
                            {(recap.biggestWin || recap.wins?.projectsBuilt?.[0]) && (
                              <div className="text-xs">
                                <span className={`font-bold ${theme.accentTextClass}`}>Biggest Win: </span>
                                <span className={primaryText}>
                                  {recap.biggestWin || recap.wins?.projectsBuilt?.[0]}
                                </span>
                              </div>
                            )}
                            {(recap.unforgettable?.favoriteDay || recap.moments[0]?.title) && (
                              <div className="text-xs">
                                <span className={`font-bold ${theme.accentTextClass}`}>
                                  Favourite Memory:{' '}
                                </span>
                                <span className={primaryText}>
                                  {recap.unforgettable?.favoriteDay || recap.moments[0]?.title}
                                </span>
                              </div>
                            )}
                            {recap.places.length > 0 && (
                              <div className="text-xs">
                                <span className={`font-bold ${theme.accentTextClass}`}>Places: </span>
                                <span className={primaryText}>{recap.places.slice(0, 4).join(' · ')}</span>
                              </div>
                            )}
                            {recap.includeAppStats && recap.appStats && (
                              <div className="text-xs">
                                <span className={`font-bold ${theme.accentTextClass}`}>Tashaan 2026: </span>
                                <span className={primaryText}>
                                  {recap.appStats.messagesCount.toLocaleString()} msgs ·{' '}
                                  {recap.appStats.sparksCount} Sparks · {recap.appStats.bestStreak}d
                                  streak
                                </span>
                              </div>
                            )}
                            {recap.nextYearGoal && (
                              <div className="text-xs">
                                <span className={`font-bold ${theme.accentTextClass}`}>2027 Goal: </span>
                                <span className={primaryText}>{recap.nextYearGoal}</span>
                              </div>
                            )}
                          </div>
                        </div>

                        <div className={`pt-3 border-t ${hairlineBorder} flex items-center justify-between text-xs ${mutedText}`}>
                          <span className="inline-flex items-center gap-1.5 font-bold">
                            {recap.includeBranding !== false && (
                              <img
                                src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
                                alt=""
                                className="w-4 h-4 object-contain"
                              />
                            )}
                            <span>{recap.includeBranding !== false ? 'Tashaan 2026' : 'My 2026 Recap'}</span>
                          </span>
                          <span>Save poster, slide, or video</span>
                        </div>
                      </>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>
            )}

            {/* VIDEO EXPORT PROGRESS / NOTICE */}
            {(exportingVideoPct !== null || videoNotice) && (
              <div className="rounded-2xl bg-violet-950/40 border border-violet-400/25 px-3.5 py-2.5 flex items-center justify-between gap-3">
                {exportingVideoPct !== null ? (
                  <>
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center justify-between text-[11px] font-semibold text-violet-100">
                        <span>{exportingVideoLabel || 'Rendering vertical 2026 reel…'}</span>
                        <span className="font-mono-num">{exportingVideoPct}%</span>
                      </div>
                      <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                        <div
                          style={{ width: `${exportingVideoPct}%` }}
                          className="h-full bg-gradient-to-r from-violet-400 to-fuchsia-400 transition-[width] duration-100"
                        />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => videoAbortRef.current?.abort()}
                      className="text-xs font-bold text-rose-300 hover:text-rose-200 px-2 py-1"
                    >
                      Cancel
                    </button>
                  </>
                ) : (
                  <div className="text-xs text-violet-100 font-medium">{videoNotice}</div>
                )}
              </div>
            )}

            {/* SOCIAL ENGAGEMENT FOR FRIEND'S SHARED RECAP */}
            {!isOwnRecap && (onReactToRecap || onReplyToRecap || canMutualCompare) && (
              <div className="rounded-2xl bg-white/[0.03] border border-white/10 p-3 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  {onReactToRecap && (
                    <div className="flex items-center gap-1.5">
                      {QUICK_REACTIONS.map((em) => (
                        <button
                          key={em}
                          type="button"
                          onClick={() => void handleSendQuickReaction(em)}
                          className={`w-9 h-9 rounded-xl border text-base flex items-center justify-center transition-all ${
                            sentReaction === em
                              ? 'bg-violet-500/30 border-violet-400 scale-105'
                              : 'bg-white/[0.04] border-white/10 hover:bg-white/10'
                          }`}
                        >
                          {em}
                        </button>
                      ))}
                    </div>
                  )}

                  {canMutualCompare && (
                    <button
                      type="button"
                      onClick={() => setShowComparePanel((p) => !p)}
                      className="min-h-[36px] px-3 rounded-xl bg-violet-500/20 hover:bg-violet-500/30 border border-violet-400/35 text-xs font-bold text-violet-100 inline-flex items-center gap-1.5"
                    >
                      <ArrowLeftRight className="w-3.5 h-3.5" />
                      <span>{showComparePanel ? 'View Recap' : 'Compare 2026'}</span>
                    </button>
                  )}
                </div>

                {onReplyToRecap && (
                  <form onSubmit={(e) => void handleSubmitReply(e)} className="flex gap-2">
                    <input
                      type="text"
                      maxLength={140}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder={
                        replySent
                          ? 'Response sent!'
                          : `Reply to ${recap.authorName.split(' ')[0]}’s 2026 Recap…`
                      }
                      className="flex-1 min-h-[38px] px-3 rounded-xl bg-[#120b21] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim() || sendingReply}
                      className="min-h-[38px] px-3.5 rounded-xl bg-violet-500 hover:bg-violet-400 disabled:opacity-40 text-xs font-bold text-white inline-flex items-center gap-1"
                    >
                      {sendingReply ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Send</span>
                    </button>
                  </form>
                )}
              </div>
            )}

            {/* EXPORT & NAVIGATION FOOTER */}
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleExportCurrentSlide()}
                  disabled={Boolean(exportingPng)}
                  className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {exportingPng === 'slide' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Download className="w-3.5 h-3.5 text-violet-300" />
                  )}
                  <span>Save Slide PNG</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportPoster()}
                  disabled={Boolean(exportingPng)}
                  className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {exportingPng === 'poster' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Layers className="w-3.5 h-3.5 text-fuchsia-300" />
                  )}
                  <span>Identity Poster</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleExportVideo()}
                  disabled={exportingVideoPct !== null}
                  className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/12 text-[11px] font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  {exportingVideoPct !== null ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Video className="w-3.5 h-3.5 text-purple-300" />
                  )}
                  <span>Export Video</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={slideIndex === 0}
                  onClick={() => goToSlide(slideIndex - 1)}
                  aria-label="Previous chapter"
                  className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 flex items-center justify-center disabled:opacity-35 transition-colors"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>

                <div className="flex items-center gap-2 flex-1 justify-center">
                  {isOwnRecap ? (
                    <>
                      {onEditOwn && (
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onEditOwn();
                          }}
                          className="min-h-[44px] px-3.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-xs font-bold text-zinc-100 inline-flex items-center gap-1.5 whitespace-nowrap transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                          <span>Edit Yearbook</span>
                        </button>
                      )}
                      {onSendToFriends && (
                        <button
                          type="button"
                          onClick={() =>
                            onSendToFriends(
                              currentSlide.kind === 'chapter' ? currentSlide.chapterId : undefined
                            )
                          }
                          className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shadow-lg shadow-violet-950/50 hover:brightness-110 transition-all"
                        >
                          <Send className="w-3.5 h-3.5" />
                          <span>
                            {currentSlide.kind === 'chapter'
                              ? `Share ${currentSlide.label}`
                              : 'Send 2026 Recap'}
                          </span>
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        openRecap2026Studio();
                      }}
                      className="min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 whitespace-nowrap shadow-lg shadow-violet-950/50 hover:brightness-110 transition-all"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Craft Your 2026 Recap</span>
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={slideIndex >= slides.length - 1}
                  onClick={() => goToSlide(slideIndex + 1)}
                  aria-label="Next chapter"
                  className="min-w-[44px] min-h-[44px] rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-zinc-200 flex items-center justify-center disabled:opacity-35 transition-colors"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </div>
            </div>
          </>
        )}
      </div>

      {/* LIGHTBOX FOR EXPANDING MEMORIES */}
      {lightboxPhoto && (
        <div
          onClick={(e) => {
            e.stopPropagation();
            setLightboxPhoto(null);
          }}
          className="fixed inset-0 z-[90] bg-black/95 flex flex-col items-center justify-center p-4"
        >
          <button
            type="button"
            onClick={() => setLightboxPhoto(null)}
            aria-label="Close photo"
            className="absolute top-4 right-4 w-10 h-10 rounded-full bg-white/10 text-white flex items-center justify-center"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={optimizeCloudinaryUrl(lightboxPhoto.url, { width: 1400 })}
            alt={lightboxPhoto.caption || '2026 memory'}
            referrerPolicy="no-referrer"
            className="max-w-full max-h-[82dvh] rounded-2xl object-contain"
          />
          {lightboxPhoto.caption && (
            <p className="mt-3 text-sm font-semibold text-violet-100 text-center">
              {lightboxPhoto.caption}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

interface GroupRecap2026ViewerModalProps {
  groupRecap: Recap2026GroupCardMeta | null;
  onClose: () => void;
}

export function GroupRecap2026ViewerModal({
  groupRecap,
  onClose,
}: GroupRecap2026ViewerModalProps) {
  if (!groupRecap) return null;
  const theme = RECAP_2026_THEMES[groupRecap.themeId] || RECAP_2026_THEMES.violet_prism;
  const isLight = Boolean(theme.isLight);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[78] bg-[#040208]/90 backdrop-blur-xl flex items-center justify-center p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${groupRecap.groupName} 2026 Group Recap`}
        onClick={(e) => e.stopPropagation()}
        className={`w-full max-w-md rounded-3xl border p-6 space-y-4 shadow-2xl bg-gradient-to-br ${theme.stageBgClass} ${theme.borderClass}`}
      >
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-xs font-mono-num text-violet-300">
            <Users className="w-4 h-4" />
            <span>GROUP 2026 RECAP</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group recap"
            className="w-9 h-9 rounded-xl bg-white/10 text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-1.5">
          <h3 className={`text-2xl font-black ${isLight ? 'text-stone-950' : 'text-white'}`}>
            {groupRecap.title}
          </h3>
          <p className={`text-xs font-semibold ${theme.accentTextClass}`}>
            {groupRecap.groupName}
            {groupRecap.includeMemberCount !== false ? ` · ${groupRecap.memberCount} members` : ''}
            {groupRecap.includeStreak && groupRecap.groupStreakCount
              ? ` · ${groupRecap.groupStreakCount}d streak`
              : ''}
          </p>
          <p className={`font-editorial italic text-sm pt-1 ${isLight ? 'text-stone-700' : 'text-violet-100/85'}`}>
            {groupRecap.summaryLine}
          </p>
        </div>

        {groupRecap.highlights.length > 0 && (
          <div className="space-y-1.5">
            {groupRecap.highlights.map((hl) => (
              <div
                key={hl}
                className="rounded-xl bg-white/[0.06] border border-white/10 px-3 py-2 text-xs font-semibold text-white"
              >
                {hl}
              </div>
            ))}
          </div>
        )}

        {groupRecap.sharedMemories && (
          <div className="rounded-2xl bg-black/30 border border-white/10 p-3.5 text-xs leading-relaxed text-violet-100/85">
            {groupRecap.sharedMemories}
          </div>
        )}

        <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] text-violet-200/60">
          <span>Created by {groupRecap.creatorName}</span>
          <span className="inline-flex items-center gap-1">
            <ShieldCheck className="w-3.5 h-3.5" />
            <span>No private chats exposed</span>
          </span>
        </div>
      </div>
    </div>
  );
}
