import React, { useEffect, useRef, useState } from 'react';
import {
  AtSign,
  BarChart3,
  CalendarClock,
  Camera,
  CheckCircle2,
  Eye,
  Globe,
  HelpCircle,
  Layers,
  Link2,
  Loader2,
  Maximize2,
  MessageSquare,
  Move,
  Music2,
  Play,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  SlidersHorizontal,
  Sparkles,
  Star,
  Sticker,
  Trash2,
  Type,
  X,
  Youtube,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  BlinkAddYoursChainSeed,
  BlinkSticker,
  clampBlinkVideoPlacement,
  getUrlDisplayHost,
  normalizeStickerHttpUrl,
} from '../../lib/blinkExtras';
import { BLINK_GRADIENTS } from '../../lib/constants';
import {
  applyMentionSuggestion,
  filterMentionCandidates,
  getActiveMentionQuery,
} from '../../lib/mentions';
import { getUserAvatarFallback } from '../../services/avatarService';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { BlinkMention, MusicTrack, UserProfile } from '../../types';
import { formatMediaTimestamp } from '../../lib/youtubePlayer';
import { MusicPickerModal } from '../chat/MusicPickerModal';
import { MentionSuggestionList } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { BlinkStickerPreviewChip } from './BlinkStickerOverlay';
import { BlinkYouTubePlayer } from './BlinkYouTubePlayer';
import { CloseFriendsModal } from './CloseFriendsModal';
import { BlinkYouTubeClipDraft, YouTubeBlinkSongModal } from './YouTubeBlinkSongModal';

interface StoryCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialAddYoursChain?: BlinkAddYoursChainSeed | null;
}

const ADD_YOURS_IDEAS = [
  'Show your workspace right now',
  'Last photo in your camera roll',
  'Coffee or matcha check',
  'Tonight’s soundtrack',
];

const MOOD_TAGS = ['✨ Vibing', '🔥 Lit', '☕ Chill', '🎧 Music', '🚀 Grinding', '🌙 Late Night'];
const MENTION_STYLES: BlinkMention['style'][] = ['rainbow', 'frosted', 'minimal', 'solid'];

export function StoryCreatorModal({
  isOpen,
  onClose,
  initialAddYoursChain,
}: StoryCreatorModalProps) {
  const { currentUser, users, createBlink } = useApp();
  const [mediaType, setMediaType] = useState<'image' | 'text'>('text');
  const [imageUrl, setImageUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [textContent, setTextContent] = useState('');
  const [gradientStyle, setGradientStyle] = useState(BLINK_GRADIENTS[0]);
  const [fontStyle, setFontStyle] = useState<'sans' | 'serif' | 'mono' | 'bold'>('bold');
  const [moodTag, setMoodTag] = useState('');
  const [mentions, setMentions] = useState<BlinkMention[]>([]);
  const [stickers, setStickers] = useState<BlinkSticker[]>([]);
  const [showStickerTray, setShowStickerTray] = useState(false);
  const [stickerDraftTab, setStickerDraftTab] = useState<
    'poll' | 'quiz' | 'question' | 'slider' | 'countdown' | 'link' | 'add_yours'
  >('poll');
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['Yes', 'No']);
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState<string[]>(['', '']);
  const [quizCorrectIdx, setQuizCorrectIdx] = useState(0);
  const [questionPrompt, setQuestionPrompt] = useState('Ask me anything!');
  const [sliderPrompt, setSliderPrompt] = useState('Rate this vibe!');
  const [sliderEmoji, setSliderEmoji] = useState('🔥');
  const [countdownTitle, setCountdownTitle] = useState('');
  const [countdownEmoji, setCountdownEmoji] = useState('🎉');
  const [countdownDate, setCountdownDate] = useState(() => {
    const d = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  });
  const [countdownTime, setCountdownTime] = useState('20:00');
  const [linkUrlInput, setLinkUrlInput] = useState('');
  const [linkLabelInput, setLinkLabelInput] = useState('');
  const [addYoursPrompt, setAddYoursPrompt] = useState('');
  const [showMentionPicker, setShowMentionPicker] = useState(false);
  const [mentionSearch, setMentionSearch] = useState('');
  const [mentionStyle, setMentionStyle] = useState<BlinkMention['style']>('rainbow');
  const [textCursorPos, setTextCursorPos] = useState(0);
  const [musicTrack, setMusicTrack] = useState<MusicTrack | null>(null);
  const [showMusicModal, setShowMusicModal] = useState(false);
  const [youtubeClip, setYoutubeClip] = useState<BlinkYouTubeClipDraft | null>(null);
  const [showYouTubeModal, setShowYouTubeModal] = useState(false);
  const [showFullBlinkPreview, setShowFullBlinkPreview] = useState(false);
  const [closeFriendsOnly, setCloseFriendsOnly] = useState(false);
  const [showCloseFriendsModal, setShowCloseFriendsModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [youtubeActiveDrag, setYoutubeActiveDrag] = useState(false);

  const previewRef = useRef<HTMLDivElement | null>(null);
  const textAreaRef = useRef<HTMLTextAreaElement | null>(null);
  const draggingItemRef = useRef<
    | { kind: 'mention' | 'sticker'; index: number }
    | { kind: 'youtube_clip'; offsetX: number; offsetY: number }
    | { kind: 'youtube_clip_resize'; startClientX: number; startWidthPct: number }
    | null
  >(null);

  useEffect(() => {
    if (!isOpen || !initialAddYoursChain) return;
    setStickers((prev) => {
      const alreadyHasChain = prev.some(
        (s) => s.stickerType === 'add_yours' && s.chainId === initialAddYoursChain.chainId
      );
      if (alreadyHasChain) return prev;
      const withoutOtherChains = prev.filter((s) => s.stickerType !== 'add_yours');
      return [
        ...withoutOtherChains.slice(0, 2),
        {
          kind: 'sticker',
          stickerId: `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          stickerType: 'add_yours',
          x: 50,
          y: 66,
          chainId: initialAddYoursChain.chainId,
          prompt: initialAddYoursChain.prompt,
          starterUserId: initialAddYoursChain.starterUserId,
          starterHandle: initialAddYoursChain.starterHandle,
        },
      ];
    });
  }, [initialAddYoursChain, isOpen]);

  if (!isOpen || !currentUser) return null;

  const closeFriendsCount = currentUser.vault_settings?.closeFriendsIds?.length || 0;
  const normalizedLinkUrl = normalizeStickerHttpUrl(linkUrlInput);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setUploadError('');
    try {
      const url = await uploadImageToCloudinary(file);
      setImageUrl(url);
      setMediaType('image');
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Photo upload failed');
    } finally {
      setUploading(false);
    }
  };

  const activeInlineMention = getActiveMentionQuery(textContent, textCursorPos);

  const handleAddMention = (userId: string, handle: string) => {
    if (mentions.some((m) => m.userId === userId)) return;
    const offset = (mentions.length % 3) * 8;
    setMentions((prev) => [
      ...prev,
      { userId, handle, x: 50, y: Math.min(84, 68 + offset), style: mentionStyle },
    ]);
    setMentionSearch('');
    setShowMentionPicker(false);
  };

  const handleRemoveMention = (userId: string) => {
    setMentions((prev) => prev.filter((m) => m.userId !== userId));
  };

  const handleSelectInlineMention = (u: UserProfile) => {
    if (!activeInlineMention) return;
    const { nextText, nextCursor } = applyMentionSuggestion(
      textContent,
      activeInlineMention.startIndex,
      activeInlineMention.endIndex,
      u.handle,
      180
    );
    setTextContent(nextText);
    setTextCursorPos(nextCursor);
    window.requestAnimationFrame(() => {
      textAreaRef.current?.focus();
      textAreaRef.current?.setSelectionRange(nextCursor, nextCursor);
    });
  };

  const handlePreviewPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const dragging = draggingItemRef.current;
    if (!dragging || !previewRef.current) return;
    const rect = previewRef.current.getBoundingClientRect();
    if (dragging.kind === 'youtube_clip') {
      const rawX = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100 - dragging.offsetX;
      const rawY = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100 - dragging.offsetY;
      setYoutubeClip((prev) => {
        if (!prev) return prev;
        const clamped = clampBlinkVideoPlacement(rawX, rawY, prev.widthPct);
        return { ...prev, ...clamped };
      });
      return;
    }
    if (dragging.kind === 'youtube_clip_resize') {
      const dxPct = ((e.clientX - dragging.startClientX) / Math.max(1, rect.width)) * 100;
      const targetWidth = dragging.startWidthPct + dxPct * 1.4;
      setYoutubeClip((prev) => {
        if (!prev) return prev;
        const clamped = clampBlinkVideoPlacement(prev.x, prev.y, targetWidth);
        return { ...prev, ...clamped };
      });
      return;
    }
    const x = Math.max(14, Math.min(86, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(16, Math.min(84, ((e.clientY - rect.top) / rect.height) * 100));
    if (dragging.kind === 'mention') {
      setMentions((prev) => prev.map((m, i) => (i === dragging.index ? { ...m, x, y } : m)));
    } else {
      setStickers((prev) => prev.map((s, i) => (i === dragging.index ? { ...s, x, y } : s)));
    }
  };

  const handleAddInteractiveSticker = () => {
    if (stickers.length >= 3) return;
    const id = `stk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const y = Math.min(76, 56 + (stickers.length % 2) * 16);
    if (stickerDraftTab === 'poll') {
      const q = pollQuestion.trim();
      const opts = pollOptions.map((o) => o.trim()).filter(Boolean);
      if (!q || opts.length < 2) return;
      if (containsRestrictedEmoji(q) || opts.some((o) => containsRestrictedEmoji(o))) {
        notifyRestrictedEmoji();
        return;
      }
      setStickers((prev) => [
        ...prev,
        {
          kind: 'sticker',
          stickerId: id,
          stickerType: 'poll',
          x: 50,
          y,
          question: q.slice(0, 90),
          options: opts.slice(0, 4).map((text, i) => ({ id: `po_${i}_${Date.now()}`, text, votes: [] })),
        },
      ]);
      setPollQuestion('');
      setPollOptions(['Yes', 'No']);
      setShowStickerTray(false);
    } else if (stickerDraftTab === 'quiz') {
      const q = quizQuestion.trim();
      const validPairs = quizOptions
        .map((text, origIdx) => ({ text: text.trim(), origIdx }))
        .filter((item) => Boolean(item.text))
        .slice(0, 4);
      if (!q || validPairs.length < 2) return;
      if (containsRestrictedEmoji(q) || validPairs.some((v) => containsRestrictedEmoji(v.text))) {
        notifyRestrictedEmoji();
        return;
      }
      const mapped = validPairs.map((item, i) => ({
        id: `qo_${i}_${Date.now()}`,
        text: item.text,
        votes: [],
        isCorrect: item.origIdx === quizCorrectIdx,
      }));
      const correct = mapped.find((m) => m.isCorrect) || mapped[0];
      setStickers((prev) => [
        ...prev,
        {
          kind: 'sticker',
          stickerId: id,
          stickerType: 'quiz',
          x: 50,
          y,
          question: q.slice(0, 90),
          options: mapped.map(({ id: oid, text, votes }) => ({ id: oid, text, votes })),
          correctOptionId: correct.id,
        },
      ]);
      setQuizQuestion('');
      setQuizOptions(['', '']);
      setQuizCorrectIdx(0);
      setShowStickerTray(false);
    } else if (stickerDraftTab === 'question') {
      const prompt = questionPrompt.trim();
      if (!prompt) return;
      if (containsRestrictedEmoji(prompt)) {
        notifyRestrictedEmoji();
        return;
      }
      setStickers((prev) => [
        ...prev,
        {
          kind: 'sticker',
          stickerId: id,
          stickerType: 'question',
          x: 50,
          y,
          prompt: prompt.slice(0, 80),
          responses: [],
        },
      ]);
      setShowStickerTray(false);
    } else if (stickerDraftTab === 'slider') {
      const prompt = sliderPrompt.trim();
      if (!prompt) return;
      if (containsRestrictedEmoji(prompt) || containsRestrictedEmoji(sliderEmoji)) {
        notifyRestrictedEmoji();
        return;
      }
      setStickers((prev) => [
        ...prev,
        {
          kind: 'sticker',
          stickerId: id,
          stickerType: 'slider',
          x: 50,
          y,
          prompt: prompt.slice(0, 70),
          emoji: sliderEmoji || '🔥',
          scores: {},
        },
      ]);
      setShowStickerTray(false);
    } else if (stickerDraftTab === 'countdown') {
      const title = countdownTitle.trim();
      const target = new Date(`${countdownDate}T${countdownTime}`);
      if (!title || Number.isNaN(target.getTime())) return;
      if (containsRestrictedEmoji(title) || containsRestrictedEmoji(countdownEmoji)) {
        notifyRestrictedEmoji();
        return;
      }
      setStickers((prev) => [
        ...prev,
        {
          kind: 'sticker',
          stickerId: id,
          stickerType: 'countdown',
          x: 50,
          y,
          title: title.slice(0, 60),
          targetAt: target.toISOString(),
          emoji: countdownEmoji || '🎉',
          subscribers: [],
        },
      ]);
      setCountdownTitle('');
      setShowStickerTray(false);
    } else if (stickerDraftTab === 'link') {
      if (!normalizedLinkUrl) return;
      const label = (linkLabelInput.trim() || getUrlDisplayHost(normalizedLinkUrl)).slice(0, 36);
      if (containsRestrictedEmoji(label)) {
        notifyRestrictedEmoji();
        return;
      }
      setStickers((prev) => [
        ...prev,
        {
          kind: 'sticker',
          stickerId: id,
          stickerType: 'link',
          x: 50,
          y,
          url: normalizedLinkUrl,
          label,
          clicks: 0,
        },
      ]);
      setLinkUrlInput('');
      setLinkLabelInput('');
      setShowStickerTray(false);
    } else {
      const prompt = addYoursPrompt.trim();
      if (!prompt) return;
      if (containsRestrictedEmoji(prompt)) {
        notifyRestrictedEmoji();
        return;
      }
      const chainId = `chain_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
      setStickers((prev) => [
        ...prev.filter((s) => s.stickerType !== 'add_yours'),
        {
          kind: 'sticker',
          stickerId: id,
          stickerType: 'add_yours',
          x: 50,
          y,
          chainId,
          prompt: prompt.slice(0, 80),
          starterUserId: currentUser.id,
          starterHandle: currentUser.handle,
        },
      ]);
      setAddYoursPrompt('');
      setShowStickerTray(false);
    }
  };

  const handlePublish = async () => {
    if (submitting) return;
    if (mediaType === 'image' && !imageUrl) return;
    if (mediaType === 'text' && !textContent.trim() && stickers.length === 0 && !youtubeClip) {
      return;
    }
    if (
      containsRestrictedEmoji(textContent) ||
      containsRestrictedEmoji(moodTag) ||
      containsRestrictedEmoji(JSON.stringify(stickers))
    ) {
      setUploadError(RESTRICTED_EMOJI_ERROR);
      notifyRestrictedEmoji();
      return;
    }
    setSubmitting(true);
    try {
      const combinedMentions = [...mentions, ...(stickers as any[])];
      await createBlink({
        mediaType,
        imageUrl: mediaType === 'image' ? imageUrl : undefined,
        textContent: textContent.trim(),
        gradientStyle,
        fontStyle,
        moodTag,
        closeFriendsOnly,
        mentions: combinedMentions,
        musicTrack: youtubeClip ? null : musicTrack,
        youtubeClip,
      });
      setTextContent('');
      setImageUrl('');
      setMentions([]);
      setStickers([]);
      setMoodTag('');
      setCloseFriendsOnly(false);
      setMusicTrack(null);
      setYoutubeClip(null);
      setShowFullBlinkPreview(false);
      onClose();
    } finally {
      setSubmitting(false);
    }
  };

  const fontClass =
    fontStyle === 'serif'
      ? 'font-editorial italic'
      : fontStyle === 'mono'
      ? 'font-mono-num'
      : fontStyle === 'bold'
      ? 'font-extrabold tracking-tight'
      : 'font-medium';

  const mentionChipClass = (s: BlinkMention['style']) => {
    if (s === 'rainbow') return 'bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 text-white';
    if (s === 'frosted') return 'bg-white/20 backdrop-blur-md border border-white/30 text-white';
    if (s === 'solid') return 'bg-zinc-950 text-white border border-white/20';
    return 'bg-transparent text-white underline';
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[92dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Sparkles className="w-4 h-4 text-fuchsia-400" />
            <span>Create 24h Blink</span>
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

        {initialAddYoursChain && (
          <div className="rounded-xl bg-fuchsia-500/15 border border-fuchsia-500/35 px-3 py-2 flex items-center justify-between gap-2 text-xs text-fuchsia-200">
            <span className="inline-flex items-center gap-1.5 min-w-0">
              <Layers className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
              <span className="truncate">
                Adding to <strong>@{initialAddYoursChain.starterHandle}</strong>&apos;s prompt chain
              </span>
            </span>
          </div>
        )}

        {uploadError && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
            {uploadError}
          </div>
        )}

        {/* Mode Switch */}
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => setMediaType('text')}
            className={`py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
              mediaType === 'text'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                : 'bg-[#0c0e14] text-zinc-400 border border-white/10'
            }`}
          >
            <Type className="w-4 h-4" />
            <span>Text Story</span>
          </button>
          <label
            className={`cursor-pointer py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 ${
              mediaType === 'image'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                : 'bg-[#0c0e14] text-zinc-400 border border-white/10'
            }`}
          >
            {uploading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Camera className="w-4 h-4" />}
            <span>Photo Story</span>
            <input type="file" accept="image/*" onChange={handlePhotoUpload} className="hidden" />
          </label>
        </div>

        {/* Interactive Preview Canvas */}
        <div
          ref={previewRef}
          onPointerMove={handlePreviewPointerMove}
          onPointerUp={() => {
            draggingItemRef.current = null;
            setYoutubeActiveDrag(false);
          }}
          onPointerCancel={() => {
            draggingItemRef.current = null;
            setYoutubeActiveDrag(false);
          }}
          className={`relative w-full aspect-[9/13] rounded-3xl overflow-hidden border border-white/15 flex items-center justify-center p-6 select-none ${
            mediaType === 'text' ? `bg-gradient-to-br ${gradientStyle}` : 'bg-black'
          }`}
        >
          {mediaType === 'image' && imageUrl && (
            <img
              src={imageUrl}
              alt="Blink preview"
              referrerPolicy="no-referrer"
              className="absolute inset-0 w-full h-full object-cover"
            />
          )}

          {moodTag && (
            <div className="absolute top-4 left-4 z-10 px-3 py-1 rounded-full bg-black/50 backdrop-blur-md text-xs font-semibold text-white">
              {moodTag}
            </div>
          )}

          {musicTrack && !youtubeClip && (
            <div className="absolute top-4 right-4 z-10 px-3 py-1 rounded-full bg-black/55 backdrop-blur-md text-[11px] font-semibold text-fuchsia-200 max-w-[160px] truncate flex items-center gap-1">
              <Music2 className="w-3 h-3 shrink-0" />
              <span className="truncate">{musicTrack.title}</span>
            </div>
          )}

          {youtubeClip && (() => {
            const placement = clampBlinkVideoPlacement(
              youtubeClip.x,
              youtubeClip.y,
              youtubeClip.widthPct
            );
            return (
              <div
                onPointerDown={(e) => {
                  e.stopPropagation();
                  if (!previewRef.current) return;
                  const rect = previewRef.current.getBoundingClientRect();
                  const pointerXPct = ((e.clientX - rect.left) / Math.max(1, rect.width)) * 100;
                  const pointerYPct = ((e.clientY - rect.top) / Math.max(1, rect.height)) * 100;
                  draggingItemRef.current = {
                    kind: 'youtube_clip',
                    offsetX: pointerXPct - placement.x,
                    offsetY: pointerYPct - placement.y,
                  };
                  setYoutubeActiveDrag(true);
                  try {
                    previewRef.current.setPointerCapture(e.pointerId);
                  } catch {
                    // ignore
                  }
                }}
                style={{
                  left: `${placement.x}%`,
                  top: `${placement.y}%`,
                  width: `${placement.widthPct}%`,
                }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 rounded-2xl overflow-hidden bg-black/85 backdrop-blur-xl border shadow-2xl touch-none cursor-grab active:cursor-grabbing transition-[border-color,box-shadow] ${
                  youtubeActiveDrag
                    ? 'border-fuchsia-400 ring-2 ring-fuchsia-500/40'
                    : 'border-white/25 hover:border-fuchsia-400/70'
                }`}
              >
                <div className="relative w-full aspect-video bg-black">
                  <img
                    src={youtubeClip.thumbnailUrl}
                    alt={youtubeClip.title}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover opacity-90 pointer-events-none"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/15 to-black/45 pointer-events-none" />
                  <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                    <span className="w-9 h-9 rounded-full bg-black/65 border border-white/25 flex items-center justify-center text-white shadow-lg">
                      <Play className="w-4 h-4 fill-current ml-0.5" />
                    </span>
                  </div>
                  <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-black/75 text-[9px] font-mono-num font-bold text-white inline-flex items-center gap-1 pointer-events-none">
                    <Youtube className="w-2.5 h-2.5 text-rose-400" />
                    <span>
                      {formatMediaTimestamp(youtubeClip.startSec)}–
                      {formatMediaTimestamp(youtubeClip.endSec)}
                    </span>
                  </div>
                  <div className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-full bg-black/70 text-[9px] font-bold text-zinc-200 inline-flex items-center gap-1 pointer-events-none">
                    <Move className="w-2.5 h-2.5 text-fuchsia-300" />
                    <span>{placement.widthPct}%</span>
                  </div>
                </div>

                <div className="px-2.5 py-1.5 flex items-center justify-between gap-2 bg-[#131420]/95">
                  <div className="min-w-0 flex-1 pointer-events-none">
                    <div className="text-[10px] font-bold text-white truncate">
                      {youtubeClip.title}
                    </div>
                    <div className="text-[9px] text-zinc-400 truncate">
                      {youtubeClip.channelName}
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label="Drag to resize video player"
                    title="Drag to resize"
                    onPointerDown={(e) => {
                      e.stopPropagation();
                      draggingItemRef.current = {
                        kind: 'youtube_clip_resize',
                        startClientX: e.clientX,
                        startWidthPct: placement.widthPct,
                      };
                      setYoutubeActiveDrag(true);
                      try {
                        previewRef.current?.setPointerCapture(e.pointerId);
                      } catch {
                        // ignore
                      }
                    }}
                    className="w-6 h-6 rounded-lg bg-white/10 hover:bg-fuchsia-500/35 border border-white/20 text-white flex items-center justify-center shrink-0 cursor-nwse-resize touch-none"
                  >
                    <Maximize2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })()}

          <textarea
            ref={textAreaRef}
            value={textContent}
            onChange={(e) => {
              const { value: next } = sanitizeRestrictedInput(e.target.value.slice(0, 180));
              setTextContent(next);
              setTextCursorPos(e.target.selectionStart ?? next.length);
            }}
            onClick={(e) => setTextCursorPos(e.currentTarget.selectionStart ?? textContent.length)}
            onKeyUp={(e) => setTextCursorPos(e.currentTarget.selectionStart ?? textContent.length)}
            placeholder={
              mediaType === 'text'
                ? 'Type your Blink... (@ to mention)'
                : 'Add a caption... (@ to mention)'
            }
            rows={4}
            className={`relative z-10 w-full bg-transparent text-center text-xl text-white placeholder:text-white/50 focus:outline-none resize-none drop-shadow ${fontClass}`}
          />

          {/* Draggable @Mentions */}
          {mentions.map((m, idx) => (
            <div
              key={m.userId}
              onPointerDown={() => {
                draggingItemRef.current = { kind: 'mention', index: idx };
              }}
              style={{ left: `${m.x}%`, top: `${m.y}%` }}
              className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-grab active:cursor-grabbing pl-3 pr-1.5 py-1 rounded-full text-xs font-bold shadow-lg inline-flex items-center gap-1 ${mentionChipClass(
                m.style
              )}`}
            >
              <span>@{m.handle}</span>
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={(e) => {
                  e.stopPropagation();
                  handleRemoveMention(m.userId);
                }}
                aria-label={`Remove @${m.handle}`}
                className="w-4 h-4 rounded-full bg-black/30 hover:bg-black/60 flex items-center justify-center text-white"
              >
                <X className="w-2.5 h-2.5" />
              </button>
            </div>
          ))}

          {/* Draggable Interactive Stickers */}
          {stickers.map((stk, idx) => (
            <BlinkStickerPreviewChip
              key={stk.stickerId}
              sticker={stk}
              onPointerDown={() => {
                draggingItemRef.current = { kind: 'sticker', index: idx };
              }}
              onRemove={() =>
                setStickers((prev) => prev.filter((item) => item.stickerId !== stk.stickerId))
              }
            />
          ))}
        </div>

        <MentionSuggestionList
          query={activeInlineMention ? activeInlineMention.query : null}
          excludeUserId={currentUser.id}
          onSelect={handleSelectInlineMention}
        />

        {/* Customization Controls */}
        {mediaType === 'text' && (
          <div className="space-y-2">
            <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
              {BLINK_GRADIENTS.map((g) => (
                <button
                  key={g}
                  type="button"
                  onClick={() => setGradientStyle(g)}
                  className={`w-7 h-7 rounded-full bg-gradient-to-br ${g} shrink-0 border-2 ${
                    gradientStyle === g ? 'border-white scale-110' : 'border-transparent'
                  }`}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {(['sans', 'serif', 'mono', 'bold'] as const).map((fs) => (
                <button
                  key={fs}
                  type="button"
                  onClick={() => setFontStyle(fs)}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold capitalize ${
                    fontStyle === fs ? 'bg-violet-600 text-white' : 'bg-white/5 text-zinc-400'
                  }`}
                >
                  {fs}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Mood Tags */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {MOOD_TAGS.map((tag) => (
            <button
              key={tag}
              type="button"
              onClick={() => setMoodTag((prev) => (prev === tag ? '' : tag))}
              className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                moodTag === tag
                  ? 'bg-fuchsia-600 text-white'
                  : 'bg-[#0c0e14] border border-white/10 text-zinc-300'
              }`}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Stickers + @Mentions + Music + YouTube Song Row */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <button
            type="button"
            onClick={() => {
              setShowStickerTray((s) => !s);
              setShowMentionPicker(false);
            }}
            className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              showStickerTray || stickers.length > 0
                ? 'bg-fuchsia-500/15 border-fuchsia-500/40 text-fuchsia-200'
                : 'bg-[#0c0e14] border-white/10 text-zinc-200'
            }`}
          >
            <Sticker className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
            <span className="truncate">
              Stickers{stickers.length > 0 ? ` (${stickers.length})` : ''}
            </span>
          </button>
          <button
            type="button"
            onClick={() => {
              setShowMentionPicker((s) => !s);
              setShowStickerTray(false);
            }}
            className="py-2 px-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center justify-center gap-1.5"
          >
            <AtSign className="w-3.5 h-3.5 text-sky-400 shrink-0" />
            <span className="truncate">Tag Friend</span>
          </button>
          <button
            type="button"
            onClick={() => setShowMusicModal(true)}
            className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              musicTrack && !youtubeClip
                ? 'bg-violet-500/15 border-violet-500/40 text-violet-200'
                : 'bg-[#0c0e14] border-white/10 text-zinc-200'
            }`}
          >
            <Music2 className="w-3.5 h-3.5 text-violet-400 shrink-0" />
            <span className="truncate">{musicTrack && !youtubeClip ? 'Song Set' : 'Music'}</span>
          </button>
          <button
            type="button"
            onClick={() => setShowYouTubeModal(true)}
            className={`py-2 px-2.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
              youtubeClip
                ? 'bg-rose-500/15 border-rose-500/40 text-rose-200'
                : 'bg-[#0c0e14] border-white/10 text-zinc-200 hover:border-rose-500/35'
            }`}
          >
            <Youtube className="w-3.5 h-3.5 text-rose-400 shrink-0" />
            <span className="truncate">{youtubeClip ? 'YT 30s' : 'YouTube Song'}</span>
          </button>
        </div>

        {/* Selected YouTube Video Song Card + Size & Position Controls */}
        {youtubeClip && (() => {
          const placement = clampBlinkVideoPlacement(
            youtubeClip.x,
            youtubeClip.y,
            youtubeClip.widthPct
          );
          const applyPlacement = (nextX: number, nextY: number, nextWidthPct: number) => {
            const clamped = clampBlinkVideoPlacement(nextX, nextY, nextWidthPct);
            setYoutubeClip((prev) => (prev ? { ...prev, ...clamped } : prev));
          };
          return (
            <div className="rounded-2xl bg-[#0c0e14] border border-rose-500/30 p-3 space-y-2.5">
              <div className="flex items-center gap-3">
                <img
                  src={youtubeClip.thumbnailUrl}
                  alt={youtubeClip.title}
                  referrerPolicy="no-referrer"
                  className="w-16 h-11 rounded-xl object-cover shrink-0 border border-white/10"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-white truncate">{youtubeClip.title}</div>
                  <div className="text-[11px] text-zinc-400 truncate">
                    {youtubeClip.channelName} ·{' '}
                    <span className="font-mono-num text-rose-300 font-semibold">
                      {formatMediaTimestamp(youtubeClip.startSec)} –{' '}
                      {formatMediaTimestamp(youtubeClip.endSec)} (
                      {youtubeClip.endSec - youtubeClip.startSec}s)
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowYouTubeModal(true)}
                    title="Adjust 30s clip"
                    aria-label="Adjust 30-second YouTube clip"
                    className="min-w-[34px] min-h-[34px] rounded-xl bg-white/5 hover:bg-white/15 text-zinc-200 flex items-center justify-center"
                  >
                    <Scissors className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setYoutubeClip(null)}
                    title="Remove YouTube clip"
                    aria-label="Remove YouTube clip"
                    className="min-w-[34px] min-h-[34px] rounded-xl bg-white/5 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Size & Position Controls */}
              <div className="pt-2 border-t border-white/10 space-y-2">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-zinc-300 font-semibold">
                    Video Size ({placement.widthPct}%) · Drag card on canvas to move
                  </span>
                  <button
                    type="button"
                    onClick={() => applyPlacement(50, 46, 82)}
                    className="px-2 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-[10px] font-bold text-fuchsia-300 inline-flex items-center gap-1 shrink-0"
                  >
                    <RotateCcw className="w-2.5 h-2.5" />
                    <span>Center</span>
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <div className="flex items-center gap-1 shrink-0">
                    {[
                      { label: 'S', pct: 60 },
                      { label: 'M', pct: 76 },
                      { label: 'L', pct: 92 },
                    ].map((preset) => {
                      const active = Math.abs(placement.widthPct - preset.pct) <= 4;
                      return (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => applyPlacement(placement.x, placement.y, preset.pct)}
                          className={`min-w-[30px] min-h-[30px] px-2 rounded-lg text-[11px] font-extrabold transition-colors ${
                            active
                              ? 'bg-fuchsia-600 text-white'
                              : 'bg-white/5 hover:bg-white/10 text-zinc-300'
                          }`}
                        >
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>
                  <input
                    type="range"
                    min={54}
                    max={94}
                    step={2}
                    aria-label="Adjust YouTube video display size"
                    value={placement.widthPct}
                    onChange={(e) =>
                      applyPlacement(placement.x, placement.y, Number(e.target.value))
                    }
                    className="flex-1 accent-fuchsia-500 cursor-pointer"
                  />
                </div>
              </div>
            </div>
          );
        })()}

        {/* Interactive Sticker Builder Tray */}
        {showStickerTray && (
          <div className="rounded-2xl bg-[#0c0e14] border border-white/15 p-3 space-y-3">
            <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#11121A] border border-white/10">
              {(
                [
                  { id: 'poll', label: 'Poll', icon: BarChart3 },
                  { id: 'quiz', label: 'Quiz', icon: HelpCircle },
                  { id: 'add_yours', label: 'Add Yours', icon: Layers },
                  { id: 'link', label: 'Link', icon: Link2 },
                  { id: 'question', label: 'Q&A', icon: MessageSquare },
                  { id: 'slider', label: 'Slider', icon: SlidersHorizontal },
                  { id: 'countdown', label: 'Event', icon: CalendarClock },
                ] as const
              ).map((t) => {
                const Icon = t.icon;
                const active = stickerDraftTab === t.id;
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setStickerDraftTab(t.id)}
                    className={`min-h-[34px] py-1.5 px-1.5 rounded-lg text-[11px] font-bold flex items-center justify-center gap-1 whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                        : 'text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    <Icon className="w-3 h-3 shrink-0" />
                    <span className="truncate">{t.label}</span>
                  </button>
                );
              })}
            </div>

            {stickerDraftTab === 'poll' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={pollQuestion}
                  onChange={(e) => setPollQuestion(sanitizeRestrictedInput(e.target.value.slice(0, 90)).value)}
                  placeholder="Ask a question (e.g., Coffee or Matcha?)"
                  className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <div className="space-y-1.5">
                  {pollOptions.map((opt, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={opt}
                        onChange={(e) =>
                          setPollOptions((prev) =>
                            prev.map((v, i) => (i === idx ? sanitizeRestrictedInput(e.target.value.slice(0, 40)).value : v))
                          )
                        }
                        placeholder={`Option ${idx + 1}`}
                        className="flex-1 px-3 py-1.5 rounded-xl bg-[#11121A] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                      />
                      {pollOptions.length > 2 && (
                        <button
                          type="button"
                          onClick={() => setPollOptions((prev) => prev.filter((_, i) => i !== idx))}
                          className="p-1.5 rounded-lg bg-white/5 text-zinc-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))}
                  {pollOptions.length < 4 && (
                    <button
                      type="button"
                      onClick={() => setPollOptions((prev) => [...prev, ''])}
                      className="text-[11px] font-semibold text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add option</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {stickerDraftTab === 'quiz' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={quizQuestion}
                  onChange={(e) => setQuizQuestion(sanitizeRestrictedInput(e.target.value.slice(0, 90)).value)}
                  placeholder="Quiz question (e.g., Guess my favorite album)"
                  className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <div className="space-y-1.5">
                  {quizOptions.map((opt, idx) => {
                    const isCorrect = quizCorrectIdx === idx;
                    return (
                      <div key={idx} className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => setQuizCorrectIdx(idx)}
                          title="Mark as correct answer"
                          aria-label={`Mark option ${idx + 1} as correct`}
                          className={`min-w-[32px] min-h-[32px] rounded-xl border flex items-center justify-center transition-colors shrink-0 ${
                            isCorrect
                              ? 'bg-emerald-500/25 border-emerald-400 text-emerald-300'
                              : 'bg-white/5 border-white/10 text-zinc-500 hover:text-zinc-200'
                          }`}
                        >
                          <CheckCircle2 className="w-4 h-4" />
                        </button>
                        <input
                          type="text"
                          value={opt}
                          onChange={(e) =>
                            setQuizOptions((prev) =>
                              prev.map((v, i) => (i === idx ? sanitizeRestrictedInput(e.target.value.slice(0, 40)).value : v))
                            )
                          }
                          placeholder={isCorrect ? `Option ${idx + 1} (Correct answer)` : `Option ${idx + 1}`}
                          className="flex-1 px-3 py-1.5 rounded-xl bg-[#11121A] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                        />
                        {quizOptions.length > 2 && (
                          <button
                            type="button"
                            onClick={() => {
                              setQuizOptions((prev) => prev.filter((_, i) => i !== idx));
                              if (quizCorrectIdx >= idx) {
                                setQuizCorrectIdx((c) => Math.max(0, c - 1));
                              }
                            }}
                            className="p-1.5 rounded-lg bg-white/5 text-zinc-400 hover:text-rose-400"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                  <div className="flex items-center justify-between gap-2">
                    {quizOptions.length < 4 ? (
                      <button
                        type="button"
                        onClick={() => setQuizOptions((prev) => [...prev, ''])}
                        className="text-[11px] font-semibold text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1"
                      >
                        <Plus className="w-3 h-3" />
                        <span>Add option</span>
                      </button>
                    ) : (
                      <span />
                    )}
                    <span className="text-[10px] text-emerald-300/90">
                      Tap check icon to set answer
                    </span>
                  </div>
                </div>
              </div>
            )}

            {stickerDraftTab === 'add_yours' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={addYoursPrompt}
                  onChange={(e) => setAddYoursPrompt(sanitizeRestrictedInput(e.target.value.slice(0, 80)).value)}
                  placeholder="Start a chain prompt (e.g., Show your sunset view)"
                  className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <div className="flex flex-wrap gap-1.5">
                  {ADD_YOURS_IDEAS.map((idea) => (
                    <button
                      key={idea}
                      type="button"
                      onClick={() => setAddYoursPrompt(idea)}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.06] hover:bg-fuchsia-500/20 border border-white/10 text-[10px] font-semibold text-zinc-300 transition-colors"
                    >
                      {idea}
                    </button>
                  ))}
                </div>
                <p className="text-[11px] text-zinc-400">
                  Friends can tap Add Yours on your Blink to join this shared prompt chain.
                </p>
              </div>
            )}

            {stickerDraftTab === 'link' && (
              <div className="space-y-2">
                <input
                  type="url"
                  value={linkUrlInput}
                  onChange={(e) => setLinkUrlInput(sanitizeRestrictedInput(e.target.value.slice(0, 260)).value)}
                  placeholder="Paste URL (e.g., open.spotify.com/... or tashaan.app)"
                  className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <input
                  type="text"
                  value={linkLabelInput}
                  onChange={(e) => setLinkLabelInput(sanitizeRestrictedInput(e.target.value.slice(0, 36)).value)}
                  placeholder="Custom label (optional, e.g. Listen Now)"
                  className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                {linkUrlInput.trim() && !normalizedLinkUrl && (
                  <p className="text-[11px] text-rose-300">
                    Enter a valid http/https website address.
                  </p>
                )}
              </div>
            )}

            {stickerDraftTab === 'question' && (
              <div className="space-y-1.5">
                <input
                  type="text"
                  value={questionPrompt}
                  onChange={(e) => setQuestionPrompt(sanitizeRestrictedInput(e.target.value.slice(0, 80)).value)}
                  placeholder="Ask me anything!"
                  className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <p className="text-[11px] text-zinc-400">
                  Viewers can drop named or anonymous replies directly on your Blink.
                </p>
              </div>
            )}

            {stickerDraftTab === 'slider' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={sliderPrompt}
                  onChange={(e) => setSliderPrompt(sanitizeRestrictedInput(e.target.value.slice(0, 70)).value)}
                  placeholder="Rate this vibe!"
                  className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <div className="flex items-center gap-1.5">
                  {['🔥', '😍', '💯', '🤯', '🎵', '😂', '✨'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setSliderEmoji(em)}
                      className={`w-8 h-8 rounded-xl text-base flex items-center justify-center transition-transform ${
                        sliderEmoji === em
                          ? 'bg-fuchsia-500/25 border border-fuchsia-400 scale-105'
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {stickerDraftTab === 'countdown' && (
              <div className="space-y-2">
                <input
                  type="text"
                  value={countdownTitle}
                  onChange={(e) => setCountdownTitle(sanitizeRestrictedInput(e.target.value.slice(0, 60)).value)}
                  placeholder="Countdown title (e.g., Weekend Trip, Album Drop)"
                  className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="date"
                    value={countdownDate}
                    onChange={(e) => setCountdownDate(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#11121A] border border-white/10 text-xs text-white focus:outline-none focus:border-fuchsia-500"
                  />
                  <input
                    type="time"
                    value={countdownTime}
                    onChange={(e) => setCountdownTime(e.target.value)}
                    className="w-full px-2.5 py-1.5 rounded-xl bg-[#11121A] border border-white/10 text-xs text-white focus:outline-none focus:border-fuchsia-500"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  {['🎉', '⏳', '🎂', '🎬', '🎵', '✈️', '🚀'].map((em) => (
                    <button
                      key={em}
                      type="button"
                      onClick={() => setCountdownEmoji(em)}
                      className={`w-8 h-8 rounded-xl text-base flex items-center justify-center transition-transform ${
                        countdownEmoji === em
                          ? 'bg-amber-500/25 border border-amber-400 scale-105'
                          : 'bg-white/5 hover:bg-white/10'
                      }`}
                    >
                      {em}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <button
              type="button"
              disabled={
                stickers.length >= 3 ||
                (stickerDraftTab === 'poll'
                  ? !pollQuestion.trim() || pollOptions.filter((o) => o.trim()).length < 2
                  : stickerDraftTab === 'quiz'
                  ? !quizQuestion.trim() ||
                    quizOptions.filter((o) => o.trim()).length < 2 ||
                    !quizOptions[quizCorrectIdx]?.trim()
                  : stickerDraftTab === 'add_yours'
                  ? !addYoursPrompt.trim()
                  : stickerDraftTab === 'link'
                  ? !normalizedLinkUrl
                  : stickerDraftTab === 'question'
                  ? !questionPrompt.trim()
                  : stickerDraftTab === 'slider'
                  ? !sliderPrompt.trim()
                  : !countdownTitle.trim() || Number.isNaN(new Date(`${countdownDate}T${countdownTime}`).getTime()))
              }
              onClick={handleAddInteractiveSticker}
              className="w-full min-h-[38px] py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-xs font-bold text-white"
            >
              {stickers.length >= 3 ? 'Max 3 stickers per Blink' : 'Add Sticker to Blink (Drag to move)'}
            </button>
          </div>
        )}

        {showMentionPicker && (
          <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-3 space-y-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={mentionSearch}
                onChange={(e) => setMentionSearch(e.target.value)}
                placeholder="Search people to tag..."
                className="w-full pl-8 pr-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-zinc-400">Sticker:</span>
              {MENTION_STYLES.map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => setMentionStyle(st)}
                  className={`px-2 py-0.5 rounded-lg text-[10px] font-semibold capitalize ${
                    mentionStyle === st ? 'bg-fuchsia-600 text-white' : 'bg-white/5 text-zinc-400'
                  }`}
                >
                  {st}
                </button>
              ))}
            </div>
            <div className="max-h-36 overflow-y-auto space-y-1">
              {filterMentionCandidates(users, mentionSearch, currentUser.id, 12).map((u) => {
                const alreadyTagged = mentions.some((m) => m.userId === u.id);
                return (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() =>
                      alreadyTagged ? handleRemoveMention(u.id) : handleAddMention(u.id, u.handle)
                    }
                    className={`w-full text-left px-2.5 py-1.5 rounded-xl flex items-center justify-between gap-2 transition-colors ${
                      alreadyTagged
                        ? 'bg-fuchsia-500/15 border border-fuchsia-500/35'
                        : 'hover:bg-white/5'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <img
                        src={u.avatar_url || getUserAvatarFallback(u.handle)}
                        alt={u.display_name}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover shrink-0 border border-white/10"
                      />
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white flex items-center gap-1 min-w-0">
                          <span className="truncate">{u.display_name}</span>
                          <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                        </div>
                        <div className="text-[11px] text-zinc-400 truncate">@{u.handle}</div>
                      </div>
                    </div>
                    <span className="text-[10px] font-bold text-fuchsia-300 shrink-0">
                      {alreadyTagged ? 'Tagged' : '+ Tag'}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Audience Selector: Everyone vs Close Friends */}
        <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-2.5 space-y-2">
          <div className="grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => setCloseFriendsOnly(false)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                !closeFriendsOnly
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Everyone</span>
            </button>
            <button
              type="button"
              onClick={() => setCloseFriendsOnly(true)}
              className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
                closeFriendsOnly
                  ? 'bg-emerald-500/20 border border-emerald-500/40 text-emerald-300'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Star className="w-3.5 h-3.5 fill-current" />
              <span>Close Friends ({closeFriendsCount})</span>
            </button>
          </div>
          {closeFriendsOnly && (
            <div className="flex items-center justify-between gap-2 px-1 text-[11px]">
              <span className="text-zinc-400">
                {closeFriendsCount > 0
                  ? 'Only your Close Friends circle will see this green-ring Blink.'
                  : 'Add at least 1 friend to your Close Friends list.'}
              </span>
              <button
                type="button"
                onClick={() => setShowCloseFriendsModal(true)}
                className="text-emerald-400 hover:text-emerald-300 font-bold whitespace-nowrap shrink-0"
              >
                Edit list
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={
              mediaType === 'image'
                ? !imageUrl
                : !textContent.trim() && stickers.length === 0 && !youtubeClip
            }
            onClick={() => setShowFullBlinkPreview(true)}
            className="min-h-[46px] px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/15 disabled:opacity-40 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 shrink-0 transition-colors"
          >
            <Eye className="w-4 h-4 text-fuchsia-300" />
            <span>Preview</span>
          </button>

          <button
            type="button"
            disabled={
              submitting ||
              (mediaType === 'image'
                ? !imageUrl
                : !textContent.trim() && stickers.length === 0 && !youtubeClip)
            }
            onClick={handlePublish}
            className={`flex-1 min-h-[46px] py-3 rounded-2xl disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 transition-all ${
              closeFriendsOnly
                ? 'bg-gradient-to-r from-emerald-600 to-teal-600'
                : 'bg-gradient-to-r from-violet-600 to-fuchsia-600'
            }`}
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            {closeFriendsOnly && <Star className="w-3.5 h-3.5 fill-current" />}
            <span>{closeFriendsOnly ? 'Share to Close Friends (24h)' : 'Share Blink (24h)'}</span>
          </button>
        </div>
      </div>

      {/* Complete Blink Preview Overlay */}
      {showFullBlinkPreview && (
        <div
          onClick={() => setShowFullBlinkPreview(false)}
          className="fixed inset-0 z-[85] bg-black/90 backdrop-blur-xl flex items-center justify-center p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`relative w-full max-w-md h-[84dvh] rounded-3xl overflow-hidden border border-white/20 flex flex-col justify-between shadow-2xl ${
              mediaType === 'text' ? `bg-gradient-to-br ${gradientStyle}` : 'bg-black'
            }`}
          >
            {mediaType === 'image' && imageUrl && (
              <img
                src={imageUrl}
                alt="Blink full preview"
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover"
              />
            )}
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/60 via-transparent to-black/80" />

            <div className="relative z-20 p-4 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <img
                  src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                  alt={currentUser.display_name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover border border-white/30"
                />
                <div>
                  <div className="text-xs font-bold text-white flex items-center gap-1">
                    <span>{currentUser.display_name}</span>
                    <VerificationBadge tier={getUserVerificationTier(currentUser)} size="xs" />
                  </div>
                  <div className="text-[11px] text-white/75 flex items-center gap-1.5">
                    <span>Blink Preview</span>
                    {moodTag ? <span>· {moodTag}</span> : null}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowFullBlinkPreview(false)}
                aria-label="Close Blink preview"
                className="p-2 rounded-full bg-black/50 text-white hover:bg-black/75"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="relative z-20 px-5 flex-1 flex flex-col items-center justify-center gap-4 pointer-events-none">
              {textContent.trim() && (
                <p className={`text-2xl text-white text-center drop-shadow-lg ${fontClass}`}>
                  {textContent.trim()}
                </p>
              )}
            </div>

            {youtubeClip && (
              <BlinkYouTubePlayer
                clip={youtubeClip}
                paused={false}
                loop
                interactivePlacement
                onPlacementChange={(next) =>
                  setYoutubeClip((prev) => (prev ? { ...prev, ...next } : prev))
                }
              />
            )}

            {mentions.map((m) => (
              <div
                key={m.userId}
                style={{ left: `${m.x}%`, top: `${m.y}%` }}
                className={`absolute -translate-x-1/2 -translate-y-1/2 z-20 px-3 py-1 rounded-full text-xs font-bold shadow-lg ${mentionChipClass(
                  m.style
                )}`}
              >
                @{m.handle}
              </div>
            ))}

            {stickers.map((stk) => (
              <BlinkStickerPreviewChip
                key={stk.stickerId}
                sticker={stk}
                onPointerDown={() => {}}
                onRemove={() => {}}
              />
            ))}

            <div className="relative z-20 p-4 flex items-center gap-2">
              <button
                type="button"
                onClick={() => setShowFullBlinkPreview(false)}
                className="min-h-[44px] px-4 rounded-2xl bg-black/60 border border-white/20 text-xs font-bold text-white"
              >
                Back to Edit
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handlePublish}
                className="flex-1 min-h-[44px] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-xs font-extrabold text-white flex items-center justify-center gap-1.5"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>Publish Blink</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <MusicPickerModal
        isOpen={showMusicModal}
        onClose={() => setShowMusicModal(false)}
        onSelect={(track) => {
          setMusicTrack(track);
          if (track) setYoutubeClip(null);
        }}
        selectedTrackId={musicTrack?.id}
      />

      <YouTubeBlinkSongModal
        isOpen={showYouTubeModal}
        initialClip={youtubeClip}
        onClose={() => setShowYouTubeModal(false)}
        onConfirm={(clip) => {
          setYoutubeClip(clip);
          setMusicTrack(null);
        }}
      />

      <CloseFriendsModal
        isOpen={showCloseFriendsModal}
        onClose={() => setShowCloseFriendsModal(false)}
      />
    </div>
  );
}
