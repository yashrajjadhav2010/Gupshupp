import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  AtSign,
  BarChart3,
  Bookmark,
  CalendarClock,
  Captions,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  EyeOff,
  Flame,
  FolderOpen,
  Globe,
  ImagePlus,
  Layers,
  ListTree,
  Loader2,
  MapPin,
  MessageSquareOff,
  MessageSquareText,
  Music2,
  Plus,
  Send,
  Sliders,
  Sparkles,
  Star,
  Tag,
  Trash2,
  UserPlus,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { applyMentionSuggestion, getActiveMentionQuery } from '../../lib/mentions';
import {
  encodeSparkCarouselPayload,
  encodeSparkPhotoPayload,
  encodeSparkPollPayload,
  encodeSparkTextPayload,
  encodeSparkThreadPayload,
  getSparkTheme,
  SPARK_THEMES,
  SparkCollabMeta,
  SparkPostKind,
  SparkThreadItem,
} from '../../lib/sparkContent';
import { getUserAvatarFallback } from '../../services/avatarService';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import {
  MusicTrack,
  SparkAudience,
  SparkCarouselSlide,
  SparkCommentPolicy,
  SparkDraft,
  UserProfile,
} from '../../types';
import { MusicPickerModal } from '../chat/MusicPickerModal';
import { MentionSuggestionList } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { PhotoFilterEditorModal } from './PhotoFilterEditorModal';

interface SparkCreatorModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialHashtag?: string | null;
}

type MentionableField = 'text' | 'caption' | 'pollQuestion' | `thread_${number}`;

const MAX_TEXT_POST_CHARS = 500;
const MAX_THREAD_POST_CHARS = 360;
const MAX_CAPTION_CHARS = 220;
const MAX_POLL_QUESTION_CHARS = 160;
const MAX_CAROUSEL_SLIDES = 10;

export function SparkCreatorModal({ isOpen, onClose, initialHashtag }: SparkCreatorModalProps) {
  const {
    currentUser,
    users,
    blockedUsers,
    follows,
    createSpark,
    saveSparkDraft,
    deleteSparkDraft,
    scheduleSpark,
    cancelScheduledSpark,
    publishScheduledSparkNow,
    setActiveTab,
  } = useApp();

  const [postKind, setPostKind] = useState<SparkPostKind>('photo');

  // Carousel / Photo state (1..10 slides)
  const [slides, setSlides] = useState<SparkCarouselSlide[]>([]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState('');
  const [editingSlideIdx, setEditingSlideIdx] = useState<number | null>(null);

  // Photo Tagging state
  const [taggingMode, setTaggingMode] = useState(false);
  const [pendingTagPoint, setPendingTagPoint] = useState<{ x: number; y: number } | null>(null);
  const [tagSearch, setTagSearch] = useState('');

  // Twitter-style text post state
  const [textContent, setTextContent] = useState('');

  // Multi-post Thread state
  const [threadItems, setThreadItems] = useState<SparkThreadItem[]>([
    { id: 'tp_1', text: '', imageUrl: null },
    { id: 'tp_2', text: '', imageUrl: null },
  ]);
  const [uploadingThreadIdx, setUploadingThreadIdx] = useState<number | null>(null);

  // Poll post state
  const [pollQuestion, setPollQuestion] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [allowMultiple, setAllowMultiple] = useState(false);
  const [themeId, setThemeId] = useState(SPARK_THEMES[0].id);

  // Shared metadata
  const [caption, setCaption] = useState('');
  const [location, setLocation] = useState('');
  const [musicTrack, setMusicTrack] = useState<MusicTrack | null>(null);
  const [musicModalOpen, setMusicModalOpen] = useState(false);
  const [collabUser, setCollabUser] = useState<UserProfile | null>(null);
  const [showCollabPicker, setShowCollabPicker] = useState(false);
  const [collabSearch, setCollabSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Controls, Drafts & Scheduling state
  const [showControls, setShowControls] = useState(false);
  const [audience, setAudience] = useState<SparkAudience>('everyone');
  const [showAltEditor, setShowAltEditor] = useState(false);
  const [hideLikeCount, setHideLikeCount] = useState(false);
  const [commentPolicy, setCommentPolicy] = useState<SparkCommentPolicy>('everyone');
  const [scheduleEnabled, setScheduleEnabled] = useState(false);
  const [scheduledFor, setScheduledFor] = useState('');
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  const [drawerTab, setDrawerTab] = useState<'none' | 'drafts' | 'scheduled'>('none');
  const [statusToast, setStatusToast] = useState('');

  // Mention autocomplete state
  const [activeField, setActiveField] = useState<MentionableField | null>(null);
  const [cursorPos, setCursorPos] = useState<number>(0);
  const textRef = useRef<HTMLTextAreaElement | null>(null);
  const captionRef = useRef<HTMLTextAreaElement | null>(null);
  const pollQuestionRef = useRef<HTMLInputElement | null>(null);
  const threadRefs = useRef<Record<number, HTMLTextAreaElement | null>>({});

  useEffect(() => {
    if (!isOpen || !initialHashtag) return;
    const clean = initialHashtag.replace(/^#/, '').trim();
    if (!clean) return;
    const tagToken = `#${clean} `;
    setPostKind('text');
    setTextContent((prev) => (prev.trim() ? prev : tagToken));
    setCaption((prev) => (prev.trim() ? prev : tagToken));
  }, [initialHashtag, isOpen]);

  useEffect(() => {
    if (!statusToast) return;
    const t = window.setTimeout(() => setStatusToast(''), 2600);
    return () => window.clearTimeout(t);
  }, [statusToast]);

  if (!isOpen) return null;

  const savedDrafts = currentUser?.vault_settings?.sparkDrafts || [];
  const scheduledList = currentUser?.vault_settings?.scheduledSparks || [];
  const activeSlide = slides[activeSlideIdx] || null;

  const activeTheme = getSparkTheme(themeId);
  const cleanedPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
  const validThreadItems = threadItems.filter(
    (item) => item.text.trim().length > 0 || Boolean(item.imageUrl)
  );
  const charsRemaining = MAX_TEXT_POST_CHARS - textContent.length;

  const minScheduleLocal = (() => {
    const d = new Date(Date.now() + 2 * 60 * 1000);
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 16);
  })();

  const getFieldValue = (field: MentionableField | null): string => {
    if (!field) return '';
    if (field === 'text') return textContent;
    if (field === 'caption') return caption;
    if (field === 'pollQuestion') return pollQuestion;
    if (field.startsWith('thread_')) {
      const idx = Number(field.slice(7));
      return threadItems[idx]?.text || '';
    }
    return '';
  };

  const activeFieldValue = getFieldValue(activeField);
  const activeMention = activeField ? getActiveMentionQuery(activeFieldValue, cursorPos) : null;

  const handleSelectMention = (user: UserProfile) => {
    if (!activeField || !activeMention) return;
    const isThreadField = activeField.startsWith('thread_');
    const maxLen =
      activeField === 'text'
        ? MAX_TEXT_POST_CHARS
        : activeField === 'caption'
        ? MAX_CAPTION_CHARS
        : isThreadField
        ? MAX_THREAD_POST_CHARS
        : MAX_POLL_QUESTION_CHARS;

    const { nextText, nextCursor } = applyMentionSuggestion(
      activeFieldValue,
      activeMention.startIndex,
      activeMention.endIndex,
      user.handle,
      maxLen
    );

    if (activeField === 'text') setTextContent(nextText);
    else if (activeField === 'caption') setCaption(nextText);
    else if (activeField === 'pollQuestion') setPollQuestion(nextText);
    else if (isThreadField) {
      const idx = Number(activeField.slice(7));
      setThreadItems((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, text: nextText } : item))
      );
    }

    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      const el =
        activeField === 'text'
          ? textRef.current
          : activeField === 'caption'
          ? captionRef.current
          : activeField === 'pollQuestion'
          ? pollQuestionRef.current
          : threadRefs.current[Number(activeField.slice(7))];
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleTriggerMention = (field: MentionableField) => {
    const isThreadField = field.startsWith('thread_');
    const currentVal = getFieldValue(field);
    const maxLen =
      field === 'text'
        ? MAX_TEXT_POST_CHARS
        : field === 'caption'
        ? MAX_CAPTION_CHARS
        : isThreadField
        ? MAX_THREAD_POST_CHARS
        : MAX_POLL_QUESTION_CHARS;

    const el =
      field === 'text'
        ? textRef.current
        : field === 'caption'
        ? captionRef.current
        : field === 'pollQuestion'
        ? pollQuestionRef.current
        : threadRefs.current[Number(field.slice(7))];

    const insertPos =
      activeField === field && typeof el?.selectionStart === 'number'
        ? el.selectionStart
        : currentVal.length;
    const before = currentVal.slice(0, insertPos);
    const after = currentVal.slice(insertPos);
    const needsSpace = before.length > 0 && !/[\s([{"']$/.test(before);
    const addition = needsSpace ? ' @' : '@';
    const nextVal = `${before}${addition}${after}`.slice(0, maxLen);
    const nextCursor = Math.min(nextVal.length, before.length + addition.length);

    if (field === 'text') setTextContent(nextVal);
    else if (field === 'caption') setCaption(nextVal);
    else if (field === 'pollQuestion') setPollQuestion(nextVal);
    else if (isThreadField) {
      const idx = Number(field.slice(7));
      setThreadItems((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, text: nextVal } : item))
      );
    }

    setActiveField(field);
    setCursorPos(nextCursor);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(nextCursor, nextCursor);
      }
    });
  };

  const handleThreadPhotoSelect = async (idx: number, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingThreadIdx(idx);
    setUploadError('');
    try {
      const url = await uploadImageToCloudinary(file);
      setThreadItems((prev) =>
        prev.map((item, i) => (i === idx ? { ...item, imageUrl: url } : item))
      );
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload photo');
    } finally {
      setUploadingThreadIdx(null);
    }
  };

  const handlePhotoSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const fileList = Array.from(e.target.files || []);
    e.target.value = '';
    if (fileList.length === 0) return;
    const remainingSlots = MAX_CAROUSEL_SLIDES - slides.length;
    if (remainingSlots <= 0) return;

    const toUpload = fileList.slice(0, remainingSlots);
    setUploading(true);
    setUploadError('');
    try {
      const uploadedUrls: string[] = [];
      for (const file of toUpload) {
        const url = await uploadImageToCloudinary(file);
        uploadedUrls.push(url);
      }
      setSlides((prev) => {
        const next = [
          ...prev,
          ...uploadedUrls.map((url) => ({ imageUrl: url, tags: [] })),
        ].slice(0, MAX_CAROUSEL_SLIDES);
        setActiveSlideIdx(prev.length);
        return next;
      });
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Failed to upload photo');
    } finally {
      setUploading(false);
    }
  };

  const moveSlide = (fromIdx: number, delta: -1 | 1) => {
    const toIdx = fromIdx + delta;
    if (toIdx < 0 || toIdx >= slides.length) return;
    setSlides((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(fromIdx, 1);
      copy.splice(toIdx, 0, item);
      return copy;
    });
    setActiveSlideIdx(toIdx);
    setPendingTagPoint(null);
  };

  const removeSlide = (idx: number) => {
    setSlides((prev) => {
      const next = prev.filter((_, i) => i !== idx);
      setActiveSlideIdx((cur) => Math.max(0, Math.min(cur, next.length - 1)));
      return next;
    });
    setPendingTagPoint(null);
  };

  const handlePhotoSurfaceClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!taggingMode || !activeSlide) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.max(10, Math.min(90, ((e.clientX - rect.left) / rect.width) * 100));
    const y = Math.max(12, Math.min(88, ((e.clientY - rect.top) / rect.height) * 100));
    setPendingTagPoint({ x: Math.round(x), y: Math.round(y) });
    setTagSearch('');
  };

  const handleAddPhotoTag = (user: UserProfile) => {
    if (!pendingTagPoint) return;
    setSlides((prev) =>
      prev.map((slide, idx) => {
        if (idx !== activeSlideIdx) return slide;
        const filtered = (slide.tags || []).filter((t) => t.userId !== user.id);
        return {
          ...slide,
          tags: [
            ...filtered,
            {
              userId: user.id,
              handle: user.handle,
              displayName: user.display_name,
              x: pendingTagPoint.x,
              y: pendingTagPoint.y,
            },
          ],
        };
      })
    );
    setPendingTagPoint(null);
    setTagSearch('');
  };

  const handleRemovePhotoTag = (userId: string) => {
    setSlides((prev) =>
      prev.map((slide, idx) =>
        idx === activeSlideIdx
          ? { ...slide, tags: (slide.tags || []).filter((t) => t.userId !== userId) }
          : slide
      )
    );
  };

  const blockedSet = new Set(
    blockedUsers
      .filter((b) => b.blocker_id === currentUser?.id || b.blocked_id === currentUser?.id)
      .map((b) => (b.blocker_id === currentUser?.id ? b.blocked_id : b.blocker_id))
  );
  const followingIds = new Set(
    follows.filter((f) => f.follower_id === currentUser?.id).map((f) => f.following_id)
  );
  const searchCandidates = (queryStr: string) =>
    users
      .filter((u) => u.id !== currentUser?.id && !blockedSet.has(u.id))
      .filter((u) => {
        const q = queryStr.trim().toLowerCase();
        if (!q) return true;
        return u.handle.toLowerCase().includes(q) || u.display_name.toLowerCase().includes(q);
      })
      .sort((a, b) => Number(followingIds.has(b.id)) - Number(followingIds.has(a.id)))
      .slice(0, 12);

  const collabCandidates = searchCandidates(collabSearch);
  const tagCandidates = searchCandidates(tagSearch);

  const hasAnyContent =
    slides.length > 0 ||
    textContent.trim().length > 0 ||
    validThreadItems.length > 0 ||
    pollQuestion.trim().length > 0;

  const canSubmit =
    !submitting &&
    (!scheduleEnabled || Boolean(scheduledFor && new Date(scheduledFor).getTime() > Date.now())) &&
    (postKind === 'photo'
      ? slides.length > 0
      : postKind === 'text'
      ? textContent.trim().length > 0
      : postKind === 'thread'
      ? validThreadItems.length >= 2
      : pollQuestion.trim().length > 0 && cleanedPollOptions.length >= 2);

  const resetForm = () => {
    setSlides([]);
    setActiveSlideIdx(0);
    setUploadError('');
    setTaggingMode(false);
    setPendingTagPoint(null);
    setTagSearch('');
    setTextContent('');
    setThreadItems([
      { id: 'tp_1', text: '', imageUrl: null },
      { id: 'tp_2', text: '', imageUrl: null },
    ]);
    setPollQuestion('');
    setPollOptions(['', '']);
    setAllowMultiple(false);
    setThemeId(SPARK_THEMES[0].id);
    setCaption('');
    setLocation('');
    setMusicTrack(null);
    setCollabUser(null);
    setShowCollabPicker(false);
    setCollabSearch('');
    setShowControls(false);
    setAudience('everyone');
    setShowAltEditor(false);
    setHideLikeCount(false);
    setCommentPolicy('everyone');
    setScheduleEnabled(false);
    setScheduledFor('');
    setActiveDraftId(null);
    setPostKind('photo');
    setActiveField(null);
    setCursorPos(0);
  };

  const buildEncodedMediaUrl = (): string => {
    const collabMeta: SparkCollabMeta | null = collabUser
      ? {
          userId: collabUser.id,
          handle: collabUser.handle,
          displayName: collabUser.display_name,
          avatarUrl: collabUser.avatar_url || getUserAvatarFallback(collabUser.handle),
          status: 'pending',
        }
      : null;

    if (postKind === 'text') {
      return encodeSparkTextPayload({
        text: textContent,
        themeId: 'obsidian-slate',
        fontStyle: 'sans',
        collab: collabMeta,
        hideLikes: hideLikeCount,
        commentPolicy,
        audience,
      });
    }
    if (postKind === 'thread') {
      return encodeSparkThreadPayload({
        items: validThreadItems,
        themeId: 'obsidian-slate',
        collab: collabMeta,
        hideLikes: hideLikeCount,
        commentPolicy,
        audience,
      });
    }
    if (postKind === 'poll') {
      return encodeSparkPollPayload({
        themeId,
        collab: collabMeta,
        hideLikes: hideLikeCount,
        commentPolicy,
        audience,
        poll: {
          question: pollQuestion.trim(),
          allowMultiple,
          options: cleanedPollOptions.map((text, idx) => ({
            id: `opt_${Date.now()}_${idx}`,
            text,
            votes: [],
          })),
        },
      });
    }
    if (slides.length > 1) {
      return encodeSparkCarouselPayload({
        slides,
        collab: collabMeta,
        hideLikes: hideLikeCount,
        commentPolicy,
        audience,
      });
    }
    return encodeSparkPhotoPayload({
      imageUrl: slides[0]?.imageUrl || '',
      photoTags: slides[0]?.tags || [],
      altText: slides[0]?.alt?.trim() || undefined,
      collab: collabMeta,
      hideLikes: hideLikeCount,
      commentPolicy,
      audience,
    });
  };

  const handleSaveDraft = async () => {
    if (!hasAnyContent) return;
    const saved = await saveSparkDraft({
      id: activeDraftId || undefined,
      postKind,
      slides,
      textContent,
      threadItems,
      pollQuestion,
      pollOptions,
      allowMultiple,
      themeId,
      caption,
      location,
      musicTrack,
      collabUserId: collabUser?.id || null,
      commentPolicy,
      hideLikeCount,
      audience,
    });
    if (saved) {
      setActiveDraftId(saved.id);
      setStatusToast('Saved to Drafts');
    }
  };

  const handleLoadDraft = (draft: SparkDraft) => {
    setPostKind(draft.postKind);
    setSlides(draft.slides || []);
    setActiveSlideIdx(0);
    setTextContent(draft.textContent || '');
    setThreadItems(
      draft.threadItems?.length
        ? draft.threadItems
        : [
            { id: 'tp_1', text: '', imageUrl: null },
            { id: 'tp_2', text: '', imageUrl: null },
          ]
    );
    setPollQuestion(draft.pollQuestion || '');
    setPollOptions(draft.pollOptions?.length ? draft.pollOptions : ['', '']);
    setAllowMultiple(Boolean(draft.allowMultiple));
    setThemeId(draft.themeId || SPARK_THEMES[0].id);
    setCaption(draft.caption || '');
    setLocation(draft.location || '');
    setMusicTrack(draft.musicTrack || null);
    setCollabUser(draft.collabUserId ? users.find((u) => u.id === draft.collabUserId) || null : null);
    setCommentPolicy(draft.commentPolicy || 'everyone');
    setHideLikeCount(Boolean(draft.hideLikeCount));
    setAudience(draft.audience === 'close_friends' ? 'close_friends' : 'everyone');
    setActiveDraftId(draft.id);
    setDrawerTab('none');
    setStatusToast('Draft loaded');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    if (
      [textContent, caption, location, pollQuestion, ...pollOptions, ...threadItems.map((t) => t.text)].some(
        (v) => containsRestrictedEmoji(v)
      )
    ) {
      setUploadError(RESTRICTED_EMOJI_ERROR);
      notifyRestrictedEmoji();
      return;
    }
    setSubmitting(true);
    try {
      const encodedMediaUrl = buildEncodedMediaUrl();
      const postCaption = postKind === 'text' || postKind === 'thread' ? '' : caption;

      if (scheduleEnabled && scheduledFor) {
        const schedMs = new Date(scheduledFor).getTime();
        if (Number.isNaN(schedMs) || schedMs <= Date.now()) {
          setUploadError('Pick a future date & time to schedule');
          setSubmitting(false);
          return;
        }
        const previewKind =
          postKind === 'photo' && slides.length > 1 ? 'carousel' : postKind;
        const previewTitle =
          postKind === 'text'
            ? textContent.trim().slice(0, 60)
            : postKind === 'poll'
            ? pollQuestion.trim().slice(0, 60)
            : postKind === 'thread'
            ? validThreadItems[0]?.text.slice(0, 60) || 'Thread'
            : caption.trim().slice(0, 60) || `Photo Spark (${slides.length} slide${slides.length > 1 ? 's' : ''})`;

        await scheduleSpark({
          imageUrl: encodedMediaUrl,
          caption: postCaption,
          location,
          musicTrack,
          scheduledFor: new Date(scheduledFor).toISOString(),
          previewKind,
          previewTitle,
        });
        if (activeDraftId) {
          await deleteSparkDraft(activeDraftId);
        }
        resetForm();
        setDrawerTab('scheduled');
        setStatusToast('Spark scheduled!');
      } else {
        await createSpark({
          imageUrl: encodedMediaUrl,
          caption: postCaption,
          location,
          musicTrack,
        });
        if (activeDraftId) {
          await deleteSparkDraft(activeDraftId);
        }
        resetForm();
        setActiveTab('sparks');
        onClose();
      }
    } finally {
      setSubmitting(false);
    }
  };

  const submitLabel = scheduleEnabled
    ? 'Schedule Spark'
    : postKind === 'photo'
    ? slides.length > 1
      ? `Publish Carousel (${slides.length})`
      : 'Publish Photo Spark'
    : postKind === 'text'
    ? 'Post'
    : postKind === 'thread'
    ? `Publish Thread (${validThreadItems.length} posts)`
    : 'Publish Poll';

  const totalTagsCount = slides.reduce((sum, s) => sum + (s.tags?.length || 0), 0);

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSubmit}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-3.5 max-h-[92dvh] overflow-y-auto shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Flame className="w-4 h-4 text-fuchsia-400" />
            <span>Creator Studio</span>
          </div>
          <div className="flex items-center gap-1.5">
            {savedDrafts.length > 0 && (
              <button
                type="button"
                onClick={() => setDrawerTab((d) => (d === 'drafts' ? 'none' : 'drafts'))}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                  drawerTab === 'drafts'
                    ? 'bg-violet-500/20 border-violet-400/50 text-violet-200'
                    : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:text-white'
                }`}
              >
                <FolderOpen className="w-3 h-3 text-violet-400" />
                <span>Drafts ({savedDrafts.length})</span>
              </button>
            )}
            {scheduledList.length > 0 && (
              <button
                type="button"
                onClick={() => setDrawerTab((d) => (d === 'scheduled' ? 'none' : 'scheduled'))}
                className={`px-2.5 py-1.5 rounded-xl text-[11px] font-bold flex items-center gap-1 border transition-colors ${
                  drawerTab === 'scheduled'
                    ? 'bg-fuchsia-500/20 border-fuchsia-400/50 text-fuchsia-200'
                    : 'bg-white/[0.05] border-white/10 text-zinc-300 hover:text-white'
                }`}
              >
                <CalendarClock className="w-3 h-3 text-fuchsia-400" />
                <span>Queue ({scheduledList.length})</span>
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {statusToast && (
          <div className="text-xs font-semibold text-emerald-300 bg-emerald-500/15 border border-emerald-500/30 rounded-xl px-3 py-2 text-center">
            {statusToast}
          </div>
        )}

        {/* Saved Drafts Drawer */}
        {drawerTab === 'drafts' && (
          <div className="rounded-2xl bg-[#0a0c12] border border-violet-500/30 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-violet-200">
              <span>Saved Drafts</span>
              <button
                type="button"
                onClick={() => setDrawerTab('none')}
                className="text-[11px] text-zinc-400 hover:text-white"
              >
                Done
              </button>
            </div>
            {savedDrafts.length === 0 ? (
              <div className="text-xs text-zinc-500 py-3 text-center">No drafts yet</div>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {savedDrafts.map((d) => {
                  const thumb = d.slides?.[0]?.imageUrl;
                  const summary =
                    d.caption ||
                    d.textContent ||
                    d.pollQuestion ||
                    d.threadItems?.[0]?.text ||
                    `${d.postKind.toUpperCase()} draft`;
                  return (
                    <div
                      key={d.id}
                      className="flex items-center gap-2.5 p-2 rounded-xl bg-white/[0.04] border border-white/10"
                    >
                      {thumb ? (
                        <img
                          src={thumb}
                          alt=""
                          className="w-10 h-10 rounded-lg object-cover shrink-0"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-lg bg-violet-500/20 flex items-center justify-center text-[10px] font-bold text-violet-300 uppercase shrink-0">
                          {d.postKind}
                        </div>
                      )}
                      <button
                        type="button"
                        onClick={() => handleLoadDraft(d)}
                        className="flex-1 min-w-0 text-left"
                      >
                        <div className="text-xs font-semibold text-white truncate">{summary}</div>
                        <div className="text-[10px] text-zinc-400">
                          Updated {new Date(d.updatedAt).toLocaleDateString()}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteSparkDraft(d.id)}
                        aria-label="Delete draft"
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Scheduled Queue Drawer */}
        {drawerTab === 'scheduled' && (
          <div className="rounded-2xl bg-[#0a0c12] border border-fuchsia-500/30 p-3 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-fuchsia-200">
              <span>Scheduled Sparks</span>
              <button
                type="button"
                onClick={() => setDrawerTab('none')}
                className="text-[11px] text-zinc-400 hover:text-white"
              >
                Done
              </button>
            </div>
            {scheduledList.length === 0 ? (
              <div className="text-xs text-zinc-500 py-3 text-center">No scheduled Sparks</div>
            ) : (
              <div className="space-y-1.5 max-h-48 overflow-y-auto">
                {scheduledList.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center gap-2 p-2.5 rounded-xl bg-white/[0.04] border border-white/10"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {item.previewTitle}
                      </div>
                      <div className="text-[10px] text-fuchsia-300">
                        Publishes {new Date(item.scheduledFor).toLocaleString()}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => void publishScheduledSparkNow(item.id)}
                      className="px-2.5 py-1 rounded-lg bg-fuchsia-600 hover:bg-fuchsia-500 text-white text-[10px] font-bold flex items-center gap-1 shrink-0"
                    >
                      <Send className="w-3 h-3" />
                      <span>Post Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void cancelScheduledSpark(item.id)}
                      aria-label="Cancel scheduled Spark"
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-300 hover:bg-rose-500/15 shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Creator Post Mode Switcher */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-2xl bg-[#0a0c12] border border-white/10">
          {(
            [
              { id: 'photo' as SparkPostKind, label: 'Photo', icon: ImagePlus },
              { id: 'text' as SparkPostKind, label: 'Text', icon: MessageSquareText },
              { id: 'thread' as SparkPostKind, label: 'Thread', icon: ListTree },
              { id: 'poll' as SparkPostKind, label: 'Poll', icon: BarChart3 },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const active = postKind === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setPostKind(tab.id);
                  setActiveField(null);
                  setTaggingMode(false);
                  setPendingTagPoint(null);
                }}
                className={`min-h-[40px] px-2 rounded-xl text-[11px] font-bold flex items-center justify-center gap-1 transition-all ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md'
                    : 'text-zinc-400 hover:text-zinc-200 hover:bg-white/[0.04]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Mode 1: Photo / Carousel Studio */}
        {postKind === 'photo' && (
          <div className="space-y-2.5">
            {slides.length === 0 ? (
              <label className="block cursor-pointer rounded-2xl border border-dashed border-white/20 hover:border-fuchsia-400/60 bg-[#0c0e14] aspect-[4/5] max-h-[38dvh] sm:max-h-[320px] w-full flex items-center justify-center">
                <div className="text-center space-y-2 p-6">
                  {uploading ? (
                    <Loader2 className="w-8 h-8 animate-spin text-fuchsia-400 mx-auto" />
                  ) : (
                    <ImagePlus className="w-8 h-8 text-fuchsia-400 mx-auto" />
                  )}
                  <div className="text-xs font-semibold text-zinc-200">
                    {uploading ? 'Uploading photos...' : 'Tap to pick 1–10 photos'}
                  </div>
                  <div className="text-[11px] text-zinc-500">
                    Supports swipeable carousels, filters & people tags
                  </div>
                </div>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  onChange={(e) => void handlePhotoSelect(e)}
                  className="hidden"
                />
              </label>
            ) : (
              <>
                <div
                  onClick={handlePhotoSurfaceClick}
                  className={`relative rounded-2xl bg-[#07080d] border ${
                    taggingMode ? 'border-fuchsia-400 cursor-crosshair' : 'border-white/10'
                  } overflow-hidden aspect-[4/5] max-h-[38dvh] sm:max-h-[320px] w-full flex items-center justify-center`}
                >
                  {activeSlide && (
                    <img
                      src={activeSlide.imageUrl}
                      alt={`Slide ${activeSlideIdx + 1}`}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover select-none"
                    />
                  )}

                  {/* Slide Counter */}
                  {slides.length > 1 && (
                    <div className="absolute top-2.5 left-2.5 px-2.5 py-1 rounded-lg bg-black/70 backdrop-blur-md text-[11px] font-bold text-white flex items-center gap-1">
                      <Layers className="w-3 h-3 text-fuchsia-300" />
                      <span>
                        {activeSlideIdx + 1}/{slides.length}
                      </span>
                    </div>
                  )}

                  {/* Tagging banner */}
                  {taggingMode && (
                    <div className="absolute top-2.5 right-2.5 px-2.5 py-1 rounded-lg bg-fuchsia-600/90 text-white text-[10px] font-bold pointer-events-none">
                      Tap anywhere to tag
                    </div>
                  )}

                  {/* Existing Tag Pins on Active Slide */}
                  {(activeSlide?.tags || []).map((tag) => (
                    <div
                      key={tag.userId}
                      style={{ left: `${tag.x}%`, top: `${tag.y}%` }}
                      onClick={(e) => e.stopPropagation()}
                      className="absolute -translate-x-1/2 -translate-y-1/2 px-2 py-0.5 rounded-lg bg-black/80 border border-white/25 text-white text-[11px] font-semibold flex items-center gap-1 shadow-lg"
                    >
                      <span>@{tag.handle}</span>
                      <button
                        type="button"
                        onClick={() => handleRemovePhotoTag(tag.userId)}
                        className="text-zinc-300 hover:text-rose-300"
                        aria-label={`Remove tag ${tag.handle}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </div>
                  ))}

                  {/* Pending Tag Marker */}
                  {pendingTagPoint && (
                    <div
                      style={{ left: `${pendingTagPoint.x}%`, top: `${pendingTagPoint.y}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-fuchsia-500 border-2 border-white animate-pulse shadow-lg pointer-events-none"
                    />
                  )}

                  {/* Carousel prev / next */}
                  {slides.length > 1 && activeSlideIdx > 0 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveSlideIdx((i) => Math.max(0, i - 1));
                        setPendingTagPoint(null);
                      }}
                      aria-label="Previous slide"
                      className="absolute left-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center"
                    >
                      <ChevronLeft className="w-4 h-4" />
                    </button>
                  )}
                  {slides.length > 1 && activeSlideIdx < slides.length - 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActiveSlideIdx((i) => Math.min(slides.length - 1, i + 1));
                        setPendingTagPoint(null);
                      }}
                      aria-label="Next slide"
                      className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white flex items-center justify-center"
                    >
                      <ChevronRight className="w-4 h-4" />
                    </button>
                  )}
                </div>

                {/* Toolbar: Filter & Crop, Tag People, Reorder */}
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setEditingSlideIdx(activeSlideIdx)}
                    className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-bold text-white flex items-center gap-1.5"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Filters & Crop</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setTaggingMode((v) => !v);
                      setPendingTagPoint(null);
                    }}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                      taggingMode
                        ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200'
                        : 'bg-white/[0.06] hover:bg-white/10 border-white/10 text-white'
                    }`}
                  >
                    <Tag className="w-3.5 h-3.5 text-sky-300" />
                    <span>{taggingMode ? 'Done Tagging' : `Tag People${totalTagsCount ? ` (${totalTagsCount})` : ''}`}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAltEditor((v) => !v)}
                    className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold flex items-center gap-1.5 transition-colors ${
                      showAltEditor || Boolean(activeSlide?.alt?.trim())
                        ? 'bg-emerald-500/15 border-emerald-400/50 text-emerald-200'
                        : 'bg-white/[0.06] hover:bg-white/10 border-white/10 text-white'
                    }`}
                  >
                    <Captions className="w-3.5 h-3.5 text-emerald-300" />
                    <span>{activeSlide?.alt?.trim() ? 'Alt Text ✓' : 'Alt Text'}</span>
                  </button>

                  {slides.length > 1 && (
                    <div className="ml-auto flex items-center gap-1">
                      <button
                        type="button"
                        disabled={activeSlideIdx === 0}
                        onClick={() => moveSlide(activeSlideIdx, -1)}
                        aria-label="Move slide left"
                        className="p-1.5 rounded-xl bg-white/[0.06] disabled:opacity-30 text-zinc-300 hover:text-white"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={activeSlideIdx === slides.length - 1}
                        onClick={() => moveSlide(activeSlideIdx, 1)}
                        aria-label="Move slide right"
                        className="p-1.5 rounded-xl bg-white/[0.06] disabled:opacity-30 text-zinc-300 hover:text-white"
                      >
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Per-Slide Alt Text Editor */}
                {showAltEditor && activeSlide && (
                  <div className="rounded-2xl bg-[#0a0c12] border border-emerald-500/35 p-2.5 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-emerald-300">
                        Alt text {slides.length > 1 ? `(Slide ${activeSlideIdx + 1})` : ''}
                      </span>
                      <span className="text-zinc-500 font-mono-num">
                        {(activeSlide.alt || '').length}/220
                      </span>
                    </div>
                    <input
                      type="text"
                      maxLength={220}
                      value={activeSlide.alt || ''}
                      onChange={(e) => {
                        const val = e.target.value;
                        setSlides((prev) =>
                          prev.map((s, idx) =>
                            idx === activeSlideIdx ? { ...s, alt: val } : s
                          )
                        );
                      }}
                      placeholder="Describe this photo for screen readers & ALT badge..."
                      className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                )}

                {/* Inline People Tag Picker when user taps on image */}
                {taggingMode && pendingTagPoint && (
                  <div className="rounded-2xl bg-[#0a0c12] border border-fuchsia-500/40 p-2.5 space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-bold text-fuchsia-200">
                      <span>Who&apos;s in this photo?</span>
                      <button
                        type="button"
                        onClick={() => setPendingTagPoint(null)}
                        className="text-zinc-400 hover:text-white"
                      >
                        Cancel
                      </button>
                    </div>
                    <input
                      type="text"
                      value={tagSearch}
                      onChange={(e) => setTagSearch(e.target.value)}
                      placeholder="Search friend by name or @handle..."
                      autoFocus
                      className="w-full px-3 py-1.5 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                    />
                    <div className="max-h-32 overflow-y-auto space-y-1">
                      {tagCandidates.map((u) => (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => handleAddPhotoTag(u)}
                          className="w-full flex items-center gap-2 p-1.5 rounded-xl hover:bg-white/[0.07] text-left"
                        >
                          <img
                            src={u.avatar_url || getUserAvatarFallback(u.handle)}
                            alt=""
                            className="w-6 h-6 rounded-full object-cover shrink-0"
                          />
                          <div className="min-w-0 flex-1">
                            <div className="text-xs font-bold text-white truncate">
                              {u.display_name}
                            </div>
                            <div className="text-[10px] text-zinc-400 truncate">@{u.handle}</div>
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {/* Carousel Thumbnail Strip + Add More */}
                <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
                  {slides.map((slide, idx) => (
                    <div
                      key={`${slide.imageUrl}_${idx}`}
                      className={`relative w-14 h-14 rounded-xl overflow-hidden shrink-0 border-2 cursor-pointer ${
                        idx === activeSlideIdx
                          ? 'border-fuchsia-400'
                          : 'border-white/10 opacity-75 hover:opacity-100'
                      }`}
                      onClick={() => {
                        setActiveSlideIdx(idx);
                        setPendingTagPoint(null);
                      }}
                    >
                      <img
                        src={slide.imageUrl}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          removeSlide(idx);
                        }}
                        aria-label={`Remove photo ${idx + 1}`}
                        className="absolute top-0.5 right-0.5 w-4 h-4 rounded-full bg-black/80 text-white flex items-center justify-center"
                      >
                        <X className="w-2.5 h-2.5" />
                      </button>
                    </div>
                  ))}
                  {slides.length < MAX_CAROUSEL_SLIDES && (
                    <label className="w-14 h-14 rounded-xl border border-dashed border-white/25 hover:border-fuchsia-400/60 bg-[#0a0c12] flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold text-zinc-400 hover:text-white cursor-pointer shrink-0">
                      {uploading ? (
                        <Loader2 className="w-4 h-4 animate-spin text-fuchsia-400" />
                      ) : (
                        <>
                          <Plus className="w-4 h-4 text-fuchsia-300" />
                          <span>{slides.length}/10</span>
                        </>
                      )}
                      <input
                        type="file"
                        accept="image/*"
                        multiple
                        onChange={(e) => void handlePhotoSelect(e)}
                        className="hidden"
                      />
                    </label>
                  )}
                </div>
              </>
            )}

            {uploadError && (
              <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                {uploadError}
              </div>
            )}
          </div>
        )}

        {/* Mode 2: Twitter/X-style Text Post */}
        {postKind === 'text' && (
          <div className="space-y-1.5">
            <div className="rounded-2xl bg-[#0a0c12] border border-white/[0.1] p-4 space-y-3">
              <div className="flex items-start gap-3">
                <img
                  src={
                    currentUser?.avatar_url ||
                    getUserAvatarFallback(currentUser?.handle || 'user')
                  }
                  alt={currentUser?.display_name || 'You'}
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-full object-cover border border-white/15 shrink-0 mt-0.5"
                />
                <div className="flex-1 min-w-0 space-y-1.5">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-bold text-white truncate">
                      {currentUser?.display_name || 'You'}
                    </span>
                    <VerificationBadge tier={getUserVerificationTier(currentUser)} size="xs" />
                    <span className="text-xs text-zinc-500 truncate">
                      @{currentUser?.handle || 'user'}
                    </span>
                  </div>
                  <textarea
                    ref={textRef}
                    rows={5}
                    value={textContent}
                    onFocus={(e) => {
                      setActiveField('text');
                      setCursorPos(e.target.selectionStart ?? e.target.value.length);
                    }}
                    onChange={(e) => {
                      const { value: val } = sanitizeRestrictedInput(e.target.value.slice(0, MAX_TEXT_POST_CHARS));
                      setTextContent(val);
                      setActiveField('text');
                      setCursorPos(e.target.selectionStart ?? val.length);
                    }}
                    onClick={(e) => {
                      setActiveField('text');
                      setCursorPos(e.currentTarget.selectionStart ?? textContent.length);
                    }}
                    onKeyUp={(e) => {
                      setCursorPos(e.currentTarget.selectionStart ?? textContent.length);
                    }}
                    placeholder="What's happening? Type @ to mention someone..."
                    className="w-full bg-transparent text-left text-base sm:text-[15px] leading-relaxed text-zinc-100 placeholder:text-zinc-500 focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2 text-[11px]">
                <button
                  type="button"
                  onClick={() => handleTriggerMention('text')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 font-semibold transition-colors"
                >
                  <AtSign className="w-3 h-3" />
                  <span>Mention</span>
                </button>
                <span
                  className={`font-mono-num font-semibold ${
                    charsRemaining <= 0
                      ? 'text-rose-400'
                      : charsRemaining <= 40
                      ? 'text-amber-400'
                      : 'text-zinc-400'
                  }`}
                >
                  {textContent.length}/{MAX_TEXT_POST_CHARS}
                </span>
              </div>
            </div>

            {activeField === 'text' && activeMention && (
              <MentionSuggestionList
                query={activeMention.query}
                onSelect={handleSelectMention}
                excludeUserId={currentUser?.id}
                placement="below"
              />
            )}
          </div>
        )}

        {/* Mode 3: Multi-Post Thread */}
        {postKind === 'thread' && (
          <div className="space-y-2">
            <div className="rounded-2xl bg-[#0a0c12] border border-white/[0.1] p-3.5 space-y-3">
              {threadItems.map((item, idx) => {
                const fieldKey: MentionableField = `thread_${idx}`;
                const isLast = idx === threadItems.length - 1;
                return (
                  <div key={item.id} className="flex items-stretch gap-3">
                    <div className="flex flex-col items-center shrink-0">
                      <img
                        src={
                          currentUser?.avatar_url ||
                          getUserAvatarFallback(currentUser?.handle || 'user')
                        }
                        alt=""
                        referrerPolicy="no-referrer"
                        className="w-8 h-8 rounded-full object-cover border border-white/15 shrink-0"
                      />
                      {!isLast && (
                        <div className="w-0.5 flex-1 my-1 rounded-full bg-gradient-to-b from-fuchsia-500/70 via-violet-500/50 to-white/15 min-h-[24px]" />
                      )}
                    </div>

                    <div className="flex-1 min-w-0 pb-2 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-fuchsia-300 font-mono-num">
                          Post {idx + 1}/{threadItems.length}
                        </span>
                        <div className="flex items-center gap-1.5">
                          <label className="cursor-pointer p-1 rounded-lg bg-white/[0.05] hover:bg-white/10 text-zinc-300">
                            {uploadingThreadIdx === idx ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-fuchsia-400" />
                            ) : (
                              <ImagePlus className="w-3.5 h-3.5 text-fuchsia-300" />
                            )}
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => void handleThreadPhotoSelect(idx, e)}
                              className="hidden"
                            />
                          </label>
                          <button
                            type="button"
                            onClick={() => handleTriggerMention(fieldKey)}
                            className="p-1 rounded-lg bg-white/[0.05] hover:bg-sky-500/20 text-sky-300"
                            title="Mention someone"
                          >
                            <AtSign className="w-3.5 h-3.5" />
                          </button>
                          {threadItems.length > 2 && (
                            <button
                              type="button"
                              onClick={() =>
                                setThreadItems((prev) => prev.filter((_, i) => i !== idx))
                              }
                              aria-label={`Remove thread post ${idx + 1}`}
                              className="p-1 rounded-lg bg-white/[0.05] hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        ref={(el) => {
                          threadRefs.current[idx] = el;
                        }}
                        rows={2}
                        value={item.text}
                        onFocus={(e) => {
                          setActiveField(fieldKey);
                          setCursorPos(e.target.selectionStart ?? e.target.value.length);
                        }}
                        onChange={(e) => {
                          const { value: val } = sanitizeRestrictedInput(e.target.value.slice(0, MAX_THREAD_POST_CHARS));
                          setThreadItems((prev) =>
                            prev.map((p, i) => (i === idx ? { ...p, text: val } : p))
                          );
                          setActiveField(fieldKey);
                          setCursorPos(e.target.selectionStart ?? val.length);
                        }}
                        onClick={(e) => {
                          setActiveField(fieldKey);
                          setCursorPos(e.currentTarget.selectionStart ?? item.text.length);
                        }}
                        onKeyUp={(e) => {
                          setCursorPos(e.currentTarget.selectionStart ?? item.text.length);
                        }}
                        placeholder={
                          idx === 0
                            ? 'Start your thread... (@ to mention, #hashtag)'
                            : 'Add the next thought in your thread...'
                        }
                        className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 focus:border-fuchsia-500/60 text-base sm:text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none resize-none leading-relaxed"
                      />

                      {item.imageUrl && (
                        <div className="relative inline-block">
                          <img
                            src={item.imageUrl}
                            alt={`Thread ${idx + 1}`}
                            referrerPolicy="no-referrer"
                            className="max-h-32 rounded-xl object-cover border border-white/15"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setThreadItems((prev) =>
                                prev.map((p, i) => (i === idx ? { ...p, imageUrl: null } : p))
                              )
                            }
                            aria-label="Remove attached photo"
                            className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-black/70 text-white flex items-center justify-center"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {threadItems.length < 8 && (
                <button
                  type="button"
                  onClick={() =>
                    setThreadItems((prev) => [
                      ...prev,
                      { id: `tp_${Date.now()}_${prev.length}`, text: '', imageUrl: null },
                    ])
                  }
                  className="w-full min-h-[38px] py-2 rounded-xl border border-dashed border-fuchsia-400/35 hover:border-fuchsia-400/65 bg-fuchsia-500/[0.06] text-xs font-bold text-fuchsia-300 flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add another post ({threadItems.length}/8)</span>
                </button>
              )}
            </div>

            {activeField?.startsWith('thread_') && activeMention && (
              <MentionSuggestionList
                query={activeMention.query}
                onSelect={handleSelectMention}
                excludeUserId={currentUser?.id}
                placement="below"
              />
            )}
          </div>
        )}

        {/* Mode 4: Poll Post */}
        {postKind === 'poll' && (
          <div className="space-y-3">
            <div
              className={`rounded-2xl ${activeTheme.bgClass} border border-white/15 p-4 space-y-3`}
            >
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                    Poll Question
                  </label>
                  <button
                    type="button"
                    onClick={() => handleTriggerMention('pollQuestion')}
                    className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-black/35 hover:bg-black/55 border border-white/15 text-[11px] font-semibold text-white/90 transition-colors"
                  >
                    <AtSign className="w-3 h-3 text-sky-300" />
                    <span>Mention</span>
                  </button>
                </div>
                <input
                  ref={pollQuestionRef}
                  type="text"
                  value={pollQuestion}
                  onFocus={(e) => {
                    setActiveField('pollQuestion');
                    setCursorPos(e.target.selectionStart ?? e.target.value.length);
                  }}
                  onChange={(e) => {
                    const { value: val } = sanitizeRestrictedInput(e.target.value.slice(0, MAX_POLL_QUESTION_CHARS));
                    setPollQuestion(val);
                    setActiveField('pollQuestion');
                    setCursorPos(e.target.selectionStart ?? val.length);
                  }}
                  onClick={(e) => {
                    setActiveField('pollQuestion');
                    setCursorPos(e.currentTarget.selectionStart ?? pollQuestion.length);
                  }}
                  onKeyUp={(e) => {
                    setCursorPos(e.currentTarget.selectionStart ?? pollQuestion.length);
                  }}
                  placeholder="Ask your audience something... (@ to mention)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/35 border border-white/15 text-base sm:text-sm font-semibold text-white placeholder:text-white/45 focus:outline-none focus:border-white/50"
                />
                {activeField === 'pollQuestion' && activeMention && (
                  <MentionSuggestionList
                    query={activeMention.query}
                    onSelect={handleSelectMention}
                    excludeUserId={currentUser?.id}
                    placement="below"
                  />
                )}
              </div>

              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-wider text-white/70">
                  Options
                </label>
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={opt}
                      onFocus={() => setActiveField(null)}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((v, i) => (i === idx ? sanitizeRestrictedInput(e.target.value.slice(0, 80)).value : v))
                        )
                      }
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 px-3.5 py-2 rounded-xl bg-black/35 border border-white/15 text-base sm:text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-white/50"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label={`Remove option ${idx + 1}`}
                        className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl bg-black/30 hover:bg-rose-500/25 text-white/70 hover:text-rose-200 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}

                {pollOptions.length < 5 && (
                  <button
                    type="button"
                    onClick={() => setPollOptions((prev) => [...prev, ''])}
                    className="w-full min-h-[38px] px-3 py-2 rounded-xl border border-dashed border-white/25 hover:border-white/50 text-xs font-semibold text-white/85 flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Option ({pollOptions.length}/5)</span>
                  </button>
                )}
              </div>

              <label className="flex items-center justify-between gap-2 pt-1 cursor-pointer select-none">
                <span className="text-xs font-medium text-white/85">
                  Allow multiple choices
                </span>
                <input
                  type="checkbox"
                  checked={allowMultiple}
                  onChange={(e) => setAllowMultiple(e.target.checked)}
                  className="w-4 h-4 accent-fuchsia-500 rounded"
                />
              </label>
            </div>

            <div className="flex items-center justify-between gap-2">
              <span className="text-[11px] font-semibold text-zinc-400">Card Backdrop</span>
              <div className="flex items-center gap-1.5">
                {SPARK_THEMES.map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setThemeId(t.id)}
                    title={t.name}
                    aria-label={`${t.name} theme`}
                    className={`w-6 h-6 rounded-full ${t.swatchClass} transition-transform ${
                      themeId === t.id
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-[#11121A] scale-105'
                        : 'opacity-70 hover:opacity-100'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Caption for Photo & Poll */}
        {postKind !== 'text' && postKind !== 'thread' && (
          <div className="space-y-1.5">
            <div className="rounded-2xl bg-[#0c0e14] border border-white/10 focus-within:border-violet-500 transition-colors overflow-hidden">
              <textarea
                ref={captionRef}
                rows={2}
                value={caption}
                onFocus={(e) => {
                  setActiveField('caption');
                  setCursorPos(e.target.selectionStart ?? e.target.value.length);
                }}
                onChange={(e) => {
                  const { value: val } = sanitizeRestrictedInput(e.target.value.slice(0, MAX_CAPTION_CHARS));
                  setCaption(val);
                  setActiveField('caption');
                  setCursorPos(e.target.selectionStart ?? val.length);
                }}
                onClick={(e) => {
                  setActiveField('caption');
                  setCursorPos(e.currentTarget.selectionStart ?? caption.length);
                }}
                onKeyUp={(e) => {
                  setCursorPos(e.currentTarget.selectionStart ?? caption.length);
                }}
                placeholder={
                  postKind === 'photo'
                    ? 'Write a caption... (@ to mention, #hashtags)'
                    : 'Add context for your poll (optional, @ to mention)...'
                }
                className="w-full px-4 pt-2.5 pb-1 bg-transparent text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none resize-none"
              />
              <div className="px-3 pb-2 flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => handleTriggerMention('caption')}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-white/[0.06] hover:bg-sky-500/20 border border-white/10 hover:border-sky-500/30 text-[11px] font-semibold text-sky-300 transition-colors"
                >
                  <AtSign className="w-3 h-3" />
                  <span>Mention</span>
                </button>
                <span className="text-[11px] font-mono-num text-zinc-500">
                  {caption.length}/{MAX_CAPTION_CHARS}
                </span>
              </div>
            </div>

            {activeField === 'caption' && activeMention && (
              <MentionSuggestionList
                query={activeMention.query}
                onSelect={handleSelectMention}
                excludeUserId={currentUser?.id}
                placement="below"
              />
            )}
          </div>
        )}

        {/* Co-Author Collab Invite Selector */}
        <div className="space-y-2">
          {collabUser ? (
            <div className="px-3 py-2 rounded-xl bg-violet-500/15 border border-violet-500/35 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <img
                  src={collabUser.avatar_url || getUserAvatarFallback(collabUser.handle)}
                  alt={collabUser.display_name}
                  referrerPolicy="no-referrer"
                  className="w-7 h-7 rounded-full object-cover border border-white/20 shrink-0"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate">
                    Collab with @{collabUser.handle}
                  </div>
                  <div className="text-[10px] text-violet-200 truncate">
                    Appears on both profiles once accepted
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setCollabUser(null)}
                aria-label="Remove co-author"
                className="min-w-[30px] min-h-[30px] flex items-center justify-center rounded-lg text-zinc-300 hover:text-white hover:bg-white/10 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setShowCollabPicker((v) => !v)}
              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-[#0c0e14] border border-white/10 hover:border-violet-500/40 text-xs font-semibold text-zinc-200 flex items-center justify-between gap-2 transition-colors"
            >
              <span className="flex items-center gap-2">
                <UserPlus className="w-3.5 h-3.5 text-violet-400" />
                <span>Invite Co-Author (Collab)</span>
              </span>
              <span className="text-[11px] text-zinc-500">
                {showCollabPicker ? 'Close' : 'Optional'}
              </span>
            </button>
          )}

          {showCollabPicker && !collabUser && (
            <div className="rounded-2xl bg-[#0a0c12] border border-white/10 p-2.5 space-y-2">
              <input
                type="text"
                value={collabSearch}
                onChange={(e) => setCollabSearch(e.target.value)}
                placeholder="Search friend by name or @handle..."
                className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
              <div className="max-h-36 overflow-y-auto space-y-1">
                {collabCandidates.length === 0 ? (
                  <div className="py-3 text-center text-[11px] text-zinc-500">
                    No matching users found
                  </div>
                ) : (
                  collabCandidates.map((u) => (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => {
                        setCollabUser(u);
                        setShowCollabPicker(false);
                        setCollabSearch('');
                      }}
                      className="w-full flex items-center gap-2.5 p-2 rounded-xl hover:bg-white/[0.06] text-left transition-colors"
                    >
                      <img
                        src={u.avatar_url || getUserAvatarFallback(u.handle)}
                        alt={u.display_name}
                        referrerPolicy="no-referrer"
                        className="w-7 h-7 rounded-full object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                          <span className="truncate">{u.display_name}</span>
                          <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                        </div>
                        <div className="text-[10px] text-zinc-400 truncate">@{u.handle}</div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Location & Music */}
        <div className="grid grid-cols-2 gap-2">
          <div className="relative">
            <MapPin className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={location}
              onChange={(e) => setLocation(sanitizeRestrictedInput(e.target.value).value)}
              placeholder="Location"
              className="w-full pl-8 pr-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
          </div>

          <button
            type="button"
            onClick={() => setMusicModalOpen(true)}
            className="min-h-[42px] px-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-xs font-semibold text-zinc-200 flex items-center gap-1.5 truncate"
          >
            <Music2 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />
            <span className="truncate">{musicTrack ? musicTrack.title : 'Add Music'}</span>
          </button>
        </div>

        {/* Audience Selector: Everyone vs Close Friends */}
        <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#0c0e14] border border-white/10">
          <button
            type="button"
            onClick={() => setAudience('everyone')}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              audience === 'everyone'
                ? 'bg-white/[0.12] text-white border border-white/15'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Globe className="w-3.5 h-3.5 text-sky-300" />
            <span>Everyone</span>
          </button>
          <button
            type="button"
            onClick={() => setAudience('close_friends')}
            className={`min-h-[38px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-colors ${
              audience === 'close_friends'
                ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/50'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Star className="w-3.5 h-3.5 text-emerald-400 fill-emerald-400" />
            <span>
              Close Friends ({(currentUser?.vault_settings?.closeFriendsIds || []).length})
            </span>
          </button>
        </div>

        {/* Post Controls & Schedule */}
        <div className="rounded-2xl bg-[#0c0e14] border border-white/10 overflow-hidden">
          <button
            type="button"
            onClick={() => setShowControls((v) => !v)}
            className="w-full min-h-[40px] px-3 py-2 flex items-center justify-between text-xs font-semibold text-zinc-200 hover:bg-white/[0.03]"
          >
            <span className="flex items-center gap-2">
              <Sliders className="w-3.5 h-3.5 text-fuchsia-400" />
              <span>Controls, Privacy & Schedule</span>
            </span>
            <span className="flex items-center gap-1.5 text-[10px] text-zinc-400">
              {(hideLikeCount ||
                commentPolicy !== 'everyone' ||
                scheduleEnabled ||
                audience === 'close_friends') && (
                <span className="px-1.5 py-0.5 rounded bg-fuchsia-500/20 text-fuchsia-300 font-bold">
                  Custom
                </span>
              )}
              {showControls ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
            </span>
          </button>

          {showControls && (
            <div className="px-3 pb-3 pt-1 border-t border-white/[0.08] space-y-3">
              {/* Hide Like Count */}
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="flex items-center gap-2 text-xs text-zinc-200">
                  <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Hide like count on this Spark</span>
                </span>
                <input
                  type="checkbox"
                  checked={hideLikeCount}
                  onChange={(e) => setHideLikeCount(e.target.checked)}
                  className="w-4 h-4 accent-fuchsia-500 rounded"
                />
              </label>

              {/* Comment Policy */}
              <div className="space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                  <MessageSquareOff className="w-3.5 h-3.5 text-zinc-400" />
                  <span>Who can comment</span>
                </div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: 'everyone', label: 'Everyone' },
                      { id: 'followers', label: 'Followers' },
                      { id: 'off', label: 'Off' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setCommentPolicy(opt.id)}
                      className={`py-1.5 rounded-xl text-[11px] font-bold border transition-colors ${
                        commentPolicy === opt.id
                          ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200'
                          : 'bg-[#11121A] border-white/10 text-zinc-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Schedule Spark */}
              <div className="space-y-1.5 pt-1 border-t border-white/[0.06]">
                <label className="flex items-center justify-between gap-2 cursor-pointer">
                  <span className="flex items-center gap-2 text-xs text-zinc-200">
                    <CalendarClock className="w-3.5 h-3.5 text-fuchsia-400" />
                    <span>Schedule for later</span>
                  </span>
                  <input
                    type="checkbox"
                    checked={scheduleEnabled}
                    onChange={(e) => {
                      setScheduleEnabled(e.target.checked);
                      if (e.target.checked && !scheduledFor) {
                        setScheduledFor(minScheduleLocal);
                      }
                    }}
                    className="w-4 h-4 accent-fuchsia-500 rounded"
                  />
                </label>
                {scheduleEnabled && (
                  <input
                    type="datetime-local"
                    min={minScheduleLocal}
                    value={scheduledFor}
                    onChange={(e) => setScheduledFor(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-[#11121A] border border-white/15 text-base sm:text-xs text-white focus:outline-none focus:border-fuchsia-500"
                  />
                )}
              </div>
            </div>
          )}
        </div>

        {/* Submit & Save Draft Row */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={!hasAnyContent}
            onClick={() => void handleSaveDraft()}
            className="min-h-[46px] px-3.5 rounded-2xl bg-white/[0.07] hover:bg-white/[0.12] disabled:opacity-35 border border-white/10 text-xs font-bold text-zinc-200 flex items-center justify-center gap-1.5 shrink-0"
          >
            <Bookmark className="w-3.5 h-3.5 text-violet-300" />
            <span>Draft</span>
          </button>

          <button
            type="submit"
            disabled={!canSubmit}
            className="flex-1 min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-transform"
          >
            {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
            <span>{submitLabel}</span>
          </button>
        </div>
      </form>

      <MusicPickerModal
        isOpen={musicModalOpen}
        onClose={() => setMusicModalOpen(false)}
        onSelect={(t) => setMusicTrack(t)}
        selectedTrackId={musicTrack?.id}
      />

      {editingSlideIdx !== null && slides[editingSlideIdx] && (
        <PhotoFilterEditorModal
          isOpen={true}
          imageUrl={slides[editingSlideIdx].imageUrl}
          onClose={() => setEditingSlideIdx(null)}
          onApply={(editedUrl) => {
            setSlides((prev) =>
              prev.map((s, idx) =>
                idx === editingSlideIdx ? { ...s, imageUrl: editedUrl } : s
              )
            );
          }}
        />
      )}
    </div>
  );
}
