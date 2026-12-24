import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookOpen,
  Check,
  Compass,
  Eye,
  EyeOff,
  Film,
  Flame,
  Heart,
  ImagePlus,
  Layers,
  Link2,
  Loader2,
  Lock,
  MapPin,
  Music2,
  Palette,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  UserPlus,
  Users,
  Video,
  Wand2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  RECAP_2026_CHAPTERS,
  RECAP_2026_GUIDED_PROMPTS,
  RECAP_2026_MOMENT_CATEGORIES,
  RECAP_2026_MONTHS,
  RECAP_2026_OPTION_PRESETS,
  RECAP_2026_PERSONALITIES,
  RECAP_2026_PROMPT_TEMPLATES,
  RECAP_2026_THEMES,
  Recap2026AutofillPatch,
  Recap2026AutofillRequest,
  buildSmartLocalAutofillPatch,
  compute2026AppStats,
  createInitialRecap2026,
  getActiveRecapChapters,
  resolveRecap2026Personality,
  scrubRecapForSharing,
  toggleStringInList,
} from '../../lib/recap2026';
import {
  exportRecapIdentityPosterPng,
  exportRecapVerticalVideo,
} from '../../lib/recap2026Media';
import { generateFullYearSynopsis } from '../../lib/recap2026Narrator';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl, uploadImageToCloudinary } from '../../services/cloudinaryService';
import { getChatStreakStatus } from '../../services/streakService';
import {
  Recap2026ChapterId,
  Recap2026GroupCardMeta,
  Recap2026Moment,
  Recap2026MomentCategory,
  Recap2026Payload,
  Recap2026PersonalityId,
  Recap2026Shoutout,
  Recap2026SoundMood,
  Recap2026ThemeId,
} from '../../types';
import { Recap2026ViewerModal } from './Recap2026ViewerModal';

interface Recap2026StudioModalProps {
  isOpen: boolean;
  initialChatId?: string | null;
  onClose: () => void;
}

type StudioSection =
  | 'frame'
  | 'wins_growth'
  | 'people_adv'
  | 'creative_moments'
  | 'hidden_2027'
  | 'digital_privacy';

const MOOD_EMOJI_CHOICES = ['✨', '💜', '🔥', '🥂', '🌊', '🚀', '🎬', '🏆'];

function splitCommaTags(raw: string): string[] {
  return raw
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 8);
}

function joinCommaTags(arr?: string[]): string {
  return (arr || []).join(', ');
}

function toggleCommaString(current: string | undefined, value: string, maxLen = 90): string {
  const parts = (current || '')
    .split('·')
    .map((s) => s.trim())
    .filter(Boolean);
  const exists = parts.some((p) => p.toLowerCase() === value.toLowerCase());
  const next = exists
    ? parts.filter((p) => p.toLowerCase() !== value.toLowerCase())
    : [...parts, value];
  return next.join(' · ').slice(0, maxLen);
}

function mergeUniqueLists(base?: string[], incoming?: string[], max = 8): string[] | undefined {
  const merged = Array.from(
    new Set([...(base || []), ...(incoming || [])].map((x) => x.trim()).filter(Boolean))
  ).slice(0, max);
  return merged.length > 0 ? merged : base;
}

function QuickOptionChips({
  options,
  selected,
  onToggle,
}: {
  options: string[];
  selected?: string[];
  onToggle: (value: string) => void;
}) {
  const cur = selected || [];
  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5">
      {options.map((item) => {
        const active = cur.some((s) => s.toLowerCase() === item.toLowerCase());
        return (
          <button
            key={item}
            type="button"
            onClick={() => onToggle(item)}
            className={`min-h-[30px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 transition-all ${
              active
                ? 'bg-violet-500 border-violet-400 text-white shadow-sm shadow-violet-950/60'
                : 'bg-[#120b21] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
            }`}
          >
            {active ? <Check className="w-3 h-3 shrink-0" /> : <Plus className="w-3 h-3 shrink-0 opacity-70" />}
            <span>{item}</span>
          </button>
        );
      })}
    </div>
  );
}

function SinglePickChips({
  options,
  value,
  onPick,
}: {
  options: string[];
  value?: string;
  onPick: (value: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-1.5 mt-1.5">
      {options.map((item) => {
        const active = (value || '').trim().toLowerCase() === item.toLowerCase();
        return (
          <button
            key={item}
            type="button"
            onClick={() => onPick(active ? '' : item)}
            className={`min-h-[30px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 transition-all ${
              active
                ? 'bg-violet-500 border-violet-400 text-white shadow-sm shadow-violet-950/60'
                : 'bg-[#120b21] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
            }`}
          >
            {active && <Check className="w-3 h-3 shrink-0" />}
            <span className="text-left">{item}</span>
          </button>
        );
      })}
    </div>
  );
}

export function Recap2026StudioModal({
  isOpen,
  initialChatId,
  onClose,
}: Recap2026StudioModalProps) {
  const {
    currentUser,
    users,
    usersById,
    chats,
    messagesByChat,
    sparks,
    blinks,
    follows,
    userRewards,
    updateVaultSettings,
    sendMessage,
    openOrCreateDirectChat,
    setActiveChatId,
    setActiveTab,
  } = useApp();

  const [draft, setDraft] = useState<Recap2026Payload | null>(null);
  const [activeSection, setActiveSection] = useState<StudioSection>('frame');
  const [mobileMode, setMobileMode] = useState<'craft' | 'send'>('craft');
  const [showPromptsDrawer, setShowPromptsDrawer] = useState(false);
  const [showAutofillDrawer, setShowAutofillDrawer] = useState(false);
  const [promptAnswers, setPromptAnswers] = useState<Record<string, string>>({});

  // Quick Auto-Fill states (options + optional casual note -> Groq AI or smart composer)
  const [afVibes, setAfVibes] = useState<string[]>([]);
  const [afWins, setAfWins] = useState<string[]>([]);
  const [afSkills, setAfSkills] = useState<string[]>([]);
  const [afAdventures, setAfAdventures] = useState<string[]>([]);
  const [afCreative, setAfCreative] = useState<string[]>([]);
  const [afGoals, setAfGoals] = useState<string[]>([]);
  const [afNotes, setAfNotes] = useState('');
  const [autofilling, setAutofilling] = useState(false);

  // Tag & Shoutout temporary inputs
  const [placeInput, setPlaceInput] = useState('');
  const [customShoutoutName, setCustomShoutoutName] = useState('');
  const [customShoutoutNote, setCustomShoutoutNote] = useState('');
  const [friendSearch, setFriendSearch] = useState('');
  const [recipientSearch, setRecipientSearch] = useState('');
  const [selectedChatIds, setSelectedChatIds] = useState<string[]>([]);
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);

  // Share & Export states
  const [shareScope, setShareScope] = useState<'full' | 'chapter' | 'group'>('full');
  const [selectedShareChapter, setSelectedShareChapter] = useState<Recap2026ChapterId>('frame');
  const [sendNote, setSendNote] = useState('Here’s my 2026 Recap! ✨');
  const [groupTitle, setGroupTitle] = useState('Our 2026 Together');
  const [groupHighlightsText, setGroupHighlightsText] = useState('');
  const [groupMemoriesText, setGroupMemoriesText] = useState('');
  const [groupIncludeStreak, setGroupIncludeStreak] = useState(true);
  const [groupIncludeCount, setGroupIncludeCount] = useState(true);

  const [uploadingTarget, setUploadingTarget] = useState<string | null>(null);
  const [savingDraft, setSavingDraft] = useState(false);
  const [savedNotice, setSavedNotice] = useState('');
  const [sending, setSending] = useState(false);
  const [sendSuccess, setSendSuccess] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [showPreviewViewer, setShowPreviewViewer] = useState(false);
  const [exportingPoster, setExportingPoster] = useState(false);
  const [videoPct, setVideoPct] = useState<number | null>(null);
  const [videoLabel, setVideoLabel] = useState('');

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const uploadKindRef = useRef<{ type: 'moment'; id: string } | { type: 'favoritePhoto' } | null>(
    null
  );
  const videoAbortRef = useRef<AbortController | null>(null);

  const computedAppStats = useMemo(() => {
    if (!currentUser) return undefined;
    return compute2026AppStats({
      currentUser,
      usersById,
      chats,
      messagesByChat,
      sparks,
      blinks,
      follows,
      userRewards,
    });
  }, [blinks, chats, currentUser, follows, messagesByChat, sparks, userRewards, usersById]);

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    const initial = createInitialRecap2026(currentUser, computedAppStats);
    setDraft(initial);
    setActiveSection('frame');
    setMobileMode('craft');
    setShowPromptsDrawer(false);
    setShowAutofillDrawer(false);
    setAfVibes([]);
    setAfWins([]);
    setAfSkills([]);
    setAfAdventures([]);
    setAfCreative([]);
    setAfGoals([]);
    setAfNotes('');
    setAutofilling(false);
    setSelectedChatIds(initialChatId ? [initialChatId] : []);
    setSelectedUserIds([]);
    setShareScope('full');
    setSelectedShareChapter('frame');
    setSendSuccess('');
    setSavedNotice('');
    setErrorMsg('');
    setShowPreviewViewer(false);
    setVideoPct(null);

    return () => {
      videoAbortRef.current?.abort();
    };
  }, [isOpen, currentUser?.id, initialChatId]);

  useEffect(() => {
    if (!isOpen || !computedAppStats) return;
    setDraft((prev) => (prev ? { ...prev, appStats: computedAppStats } : prev));
  }, [computedAppStats, isOpen]);

  useEffect(() => {
    if (!isOpen || showPreviewViewer) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [isOpen, onClose, showPreviewViewer]);

  const availableChats = useMemo(() => {
    if (!currentUser) return [];
    const q = recipientSearch.trim().toLowerCase();
    return chats
      .filter((c) => {
        if (c.deleted_by?.includes(currentUser.id)) return false;
        if (c.is_group) {
          return !q || (c.group_name || '').toLowerCase().includes(q);
        }
        const otherId = c.participants.find((id) => id !== currentUser.id) || '';
        const other = usersById[otherId];
        if (!other) return false;
        return (
          !q ||
          other.display_name.toLowerCase().includes(q) ||
          other.handle.toLowerCase().includes(q)
        );
      })
      .sort(
        (a, b) =>
          new Date(b.last_message_at).getTime() - new Date(a.last_message_at).getTime()
      );
  }, [chats, currentUser, recipientSearch, usersById]);

  const selectedGroupChats = useMemo(
    () => availableChats.filter((c) => c.is_group && selectedChatIds.includes(c.id)),
    [availableChats, selectedChatIds]
  );

  const directChatUserIds = useMemo(() => {
    if (!currentUser) return new Set<string>();
    const set = new Set<string>();
    for (const c of chats) {
      if (c.is_group || c.deleted_by?.includes(currentUser.id)) continue;
      const otherId = c.participants.find((id) => id !== currentUser.id);
      if (otherId) set.add(otherId);
    }
    return set;
  }, [chats, currentUser]);

  const additionalFriends = useMemo(() => {
    if (!currentUser) return [];
    const q = recipientSearch.trim().toLowerCase();
    return users
      .filter((u) => {
        if (u.id === currentUser.id || !u.onboarding_completed) return false;
        if (directChatUserIds.has(u.id)) return false;
        if (!q) return true;
        return (
          u.display_name.toLowerCase().includes(q) ||
          u.handle.toLowerCase().includes(q)
        );
      })
      .slice(0, 12);
  }, [currentUser, directChatUserIds, recipientSearch, users]);

  const shoutoutFriendSuggestions = useMemo(() => {
    if (!currentUser) return [];
    const q = friendSearch.trim().toLowerCase();
    return users
      .filter((u) => {
        if (u.id === currentUser.id || !u.onboarding_completed) return false;
        if (!q) return true;
        return (
          u.display_name.toLowerCase().includes(q) ||
          u.handle.toLowerCase().includes(q)
        );
      })
      .slice(0, 8);
  }, [currentUser, friendSearch, users]);

  if (!isOpen || !currentUser || !draft) return null;

  const theme = RECAP_2026_THEMES[draft.themeId] || RECAP_2026_THEMES.violet_prism;
  const totalSelectedRecipients = selectedChatIds.length + selectedUserIds.length;
  const personality = resolveRecap2026Personality(draft);

  const buildCleanedPayload = (): Recap2026Payload => ({
    ...draft,
    authorId: currentUser.id,
    authorName: currentUser.display_name,
    authorHandle: currentUser.handle,
    authorAvatar: currentUser.avatar_url,
    headline: draft.headline.trim() || `${currentUser.display_name.split(' ')[0]}’s 2026`,
    eraTagline: draft.eraTagline.trim(),
    wordOfYear: draft.wordOfYear.trim() || 'Momentum',
    moments: draft.moments
      .filter((m) => m.title.trim() || m.story.trim() || m.photoUrl)
      .map((m) => ({
        ...m,
        title: m.title.trim() || '2026 Highlight',
        story: m.story.trim(),
      })),
    places: draft.places.map((p) => p.trim()).filter(Boolean),
    favorites: {
      song: draft.favorites.song?.trim() || '',
      movieOrShow: draft.favorites.movieOrShow?.trim() || '',
      bookOrHobby: draft.favorites.bookOrHobby?.trim() || '',
      foodOrSpot: draft.favorites.foodOrSpot?.trim() || '',
    },
    biggestWin: draft.biggestWin.trim(),
    lessonLearned: draft.lessonLearned.trim(),
    nextYearGoal: draft.nextYearGoal.trim(),
    shoutouts: draft.shoutouts.filter((s) => s.name.trim()),
    appStats: draft.includeAppStats ? computedAppStats || draft.appStats : undefined,
    updatedAt: new Date().toISOString(),
  });

  const cleanedPreview = buildCleanedPayload();
  const activeChapters = getActiveRecapChapters(cleanedPreview);
  const synopsis = generateFullYearSynopsis(cleanedPreview);

  const persistDraft = async (silent = false): Promise<Recap2026Payload> => {
    const cleaned = buildCleanedPayload();
    if (!silent) setSavingDraft(true);
    try {
      await updateVaultSettings({ recap2026: cleaned });
      if (!silent) {
        setSavedNotice('Saved privately to your profile');
        window.setTimeout(() => setSavedNotice(''), 2400);
      }
    } finally {
      if (!silent) setSavingDraft(false);
    }
    return cleaned;
  };

  const applyGuidedPrompts = () => {
    setDraft((prev) => {
      if (!prev) return prev;
      const next = { ...prev };
      if (promptAnswers.proudest?.trim()) {
        next.biggestWin = promptAnswers.proudest.trim();
      }
      if (promptAnswers.favoriteDay?.trim()) {
        next.unforgettable = {
          ...next.unforgettable,
          favoriteDay: promptAnswers.favoriteDay.trim(),
        };
      }
      if (promptAnswers.newSkill?.trim()) {
        const list = splitCommaTags(promptAnswers.newSkill);
        next.growth = {
          ...next.growth,
          skillsDeveloped: Array.from(
            new Set([...(next.growth?.skillsDeveloped || []), ...list])
          ),
        };
      }
      if (promptAnswers.meaningfulProject?.trim()) {
        next.creative = {
          ...next.creative,
          codingProjects: promptAnswers.meaningfulProject.trim(),
        };
      }
      if (promptAnswers.biggestAdventure?.trim()) {
        next.adventures = {
          ...next.adventures,
          trips: Array.from(
            new Set([...(next.adventures?.trips || []), promptAnswers.biggestAdventure.trim()])
          ),
        };
      }
      if (promptAnswers.rememberForever?.trim()) {
        next.unforgettable = {
          ...next.unforgettable,
          mostMemorableExperience: promptAnswers.rememberForever.trim(),
        };
      }
      return next;
    });
    setShowPromptsDrawer(false);
    setSavedNotice('Prompts added to your Yearbook chapters');
    window.setTimeout(() => setSavedNotice(''), 2200);
  };

  const handleRunAutofill = async () => {
    if (autofilling || !currentUser || !draft) return;
    if (
      afVibes.length === 0 &&
      afWins.length === 0 &&
      afSkills.length === 0 &&
      afAdventures.length === 0 &&
      afCreative.length === 0 &&
      afGoals.length === 0 &&
      !afNotes.trim()
    ) {
      setErrorMsg('Tap at least 1 option chip or write a short note so Quick Auto-Fill knows your vibe.');
      return;
    }

    setAutofilling(true);
    setErrorMsg('');

    const payload: Recap2026AutofillRequest = {
      authorName: currentUser.display_name,
      vibes: afVibes,
      selectedWins: afWins,
      selectedSkills: afSkills,
      selectedAdventures: afAdventures,
      selectedCreative: afCreative,
      selectedGoals2027: afGoals,
      freeNotes: afNotes.trim(),
      appStats: draft.includeAppStats ? computedAppStats || draft.appStats : undefined,
    };

    let patch: Recap2026AutofillPatch;
    let usedGroq = false;

    try {
      const resp = await fetch('/api/recap-autofill', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          ok?: boolean;
          source?: string;
          fields?: Recap2026AutofillPatch;
        };
        if (json.ok && json.fields) {
          patch = json.fields;
          usedGroq = json.source === 'groq';
        } else {
          patch = buildSmartLocalAutofillPatch(payload);
        }
      } else {
        patch = buildSmartLocalAutofillPatch(payload);
      }
    } catch {
      patch = buildSmartLocalAutofillPatch(payload);
    }

    setDraft((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        headline: patch.headline || prev.headline,
        wordOfYear: patch.wordOfYear || prev.wordOfYear,
        eraTagline: patch.eraTagline || prev.eraTagline,
        frameHighlights: mergeUniqueLists(prev.frameHighlights, patch.frameHighlights, 6) || [],
        biggestWin: patch.biggestWin || prev.biggestWin,
        wins: {
          ...prev.wins,
          projectsBuilt: mergeUniqueLists(prev.wins?.projectsBuilt, patch.projectsBuilt, 8),
        },
        growth: {
          ...prev.growth,
          skillsDeveloped: mergeUniqueLists(prev.growth?.skillsDeveloped, patch.skillsDeveloped, 8),
        },
        places: mergeUniqueLists(prev.places, patch.places, 10) || prev.places,
        adventures: {
          ...prev.adventures,
          trips: mergeUniqueLists(prev.adventures?.trips, patch.trips, 8),
          firstTimes: mergeUniqueLists(prev.adventures?.firstTimes, patch.firstTimes, 8),
        },
        creative: {
          ...prev.creative,
          codingProjects: patch.codingProjects || prev.creative?.codingProjects,
        },
        unforgettable: {
          ...prev.unforgettable,
          favoriteDay: patch.favoriteDay || prev.unforgettable?.favoriteDay,
        },
        includeHiddenWins:
          patch.smallAchievements?.length || patch.lessonLearned
            ? true
            : prev.includeHiddenWins,
        hiddenWins: {
          ...prev.hiddenWins,
          smallAchievements: mergeUniqueLists(
            prev.hiddenWins?.smallAchievements,
            patch.smallAchievements,
            6
          ),
        },
        lessonLearned: patch.lessonLearned || prev.lessonLearned,
        nextYearGoal: patch.nextYearGoal || prev.nextYearGoal,
        nextChapter: {
          ...prev.nextChapter,
          goals2027: mergeUniqueLists(prev.nextChapter?.goals2027, patch.goals2027, 6),
          thingsToLearn: mergeUniqueLists(
            prev.nextChapter?.thingsToLearn,
            patch.thingsToLearn2027,
            6
          ),
          closingMessage: patch.closingMessage || prev.nextChapter?.closingMessage,
        },
      };
    });

    setAutofilling(false);
    setShowAutofillDrawer(false);
    setSavedNotice(
      usedGroq
        ? 'Auto-filled with Groq AI ✨'
        : 'Auto-filled from your selections ✨'
    );
    window.setTimeout(() => setSavedNotice(''), 2800);
  };

  const handleAddMoment = (template?: {
    category: Recap2026MomentCategory;
    title: string;
    hint: string;
  }) => {
    if (draft.moments.length >= 6) return;
    const next: Recap2026Moment = {
      id: `m_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: template?.title || '',
      month: 'Jul',
      category: template?.category || 'Memory',
      story: '',
    };
    setDraft((prev) => (prev ? { ...prev, moments: [...prev.moments, next] } : prev));
  };

  const handleUpdateMoment = (id: string, patch: Partial<Recap2026Moment>) => {
    setDraft((prev) =>
      prev
        ? {
            ...prev,
            moments: prev.moments.map((m) => (m.id === id ? { ...m, ...patch } : m)),
          }
        : prev
    );
  };

  const handleRemoveMoment = (id: string) => {
    setDraft((prev) =>
      prev ? { ...prev, moments: prev.moments.filter((m) => m.id !== id) } : prev
    );
  };

  const handlePhotoSelected = async (file: File) => {
    const target = uploadKindRef.current;
    if (!target) return;
    const key = target.type === 'moment' ? target.id : 'favoritePhoto';
    setUploadingTarget(key);
    setErrorMsg('');
    try {
      const url = await uploadImageToCloudinary(file, {
        maxWidth: 1200,
        maxHeight: 1200,
        quality: 0.84,
      });
      if (target.type === 'moment') {
        handleUpdateMoment(target.id, { photoUrl: url });
      } else {
        setDraft((prev) =>
          prev
            ? {
                ...prev,
                unforgettable: { ...prev.unforgettable, favoritePhotoUrl: url },
              }
            : prev
        );
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Photo upload failed.');
    } finally {
      setUploadingTarget(null);
      uploadKindRef.current = null;
    }
  };

  const handleAddPlace = () => {
    const clean = placeInput.trim();
    if (!clean || draft.places.length >= 10) return;
    if (draft.places.some((p) => p.toLowerCase() === clean.toLowerCase())) {
      setPlaceInput('');
      return;
    }
    setDraft((prev) => (prev ? { ...prev, places: [...prev.places, clean] } : prev));
    setPlaceInput('');
  };

  const handleAddShoutout = (item: Omit<Recap2026Shoutout, 'id'>) => {
    if (draft.shoutouts.length >= 8 || !item.name.trim()) return;
    const entry: Recap2026Shoutout = {
      ...item,
      id: `so_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    };
    setDraft((prev) => (prev ? { ...prev, shoutouts: [...prev.shoutouts, entry] } : prev));
  };

  const toggleHiddenChapter = (chapterId: Recap2026ChapterId) => {
    if (chapterId === 'frame') return;
    setDraft((prev) => {
      if (!prev) return prev;
      const cur = prev.hiddenChapterIds || [];
      const next = cur.includes(chapterId)
        ? cur.filter((id) => id !== chapterId)
        : [...cur, chapterId];
      return { ...prev, hiddenChapterIds: next };
    });
  };

  const toggleChatSelection = (chatId: string) => {
    setSelectedChatIds((prev) =>
      prev.includes(chatId) ? prev.filter((id) => id !== chatId) : [...prev, chatId]
    );
  };

  const toggleUserSelection = (userId: string) => {
    setSelectedUserIds((prev) =>
      prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]
    );
  };

  const handleDownloadPoster = async () => {
    if (exportingPoster) return;
    setExportingPoster(true);
    try {
      await exportRecapIdentityPosterPng(scrubRecapForSharing(cleanedPreview));
    } finally {
      setExportingPoster(false);
    }
  };

  const handleDownloadVideo = async () => {
    if (videoPct !== null) return;
    setErrorMsg('');
    setVideoPct(1);
    setVideoLabel('Preparing vertical reel…');
    const controller = new AbortController();
    videoAbortRef.current = controller;
    try {
      const res = await exportRecapVerticalVideo({
        recap: scrubRecapForSharing(cleanedPreview),
        soundMood: draft.soundMood || 'midnight_violet',
        signal: controller.signal,
        onProgress: (pct, label) => {
          setVideoPct(pct);
          setVideoLabel(label);
        },
      });
      if (res.ok) {
        setSavedNotice('2026 vertical video downloaded!');
        window.setTimeout(() => setSavedNotice(''), 2600);
      } else {
        setErrorMsg(res.error);
      }
    } finally {
      setVideoPct(null);
      setVideoLabel('');
      videoAbortRef.current = null;
    }
  };

  const handleSendToFriends = async () => {
    if (sending) return;
    if (shareScope === 'group' && selectedGroupChats.length === 0) {
      setErrorMsg('Select a Group Chat below to publish your Group 2026 Recap card.');
      return;
    }
    if (shareScope !== 'group' && totalSelectedRecipients === 0) return;

    setSending(true);
    setErrorMsg('');
    setSendSuccess('');
    try {
      const saved = await persistDraft(true);

      if (shareScope === 'group') {
        for (const groupChat of selectedGroupChats) {
          const streakStatus = getChatStreakStatus(groupChat, currentUser.id);
          const groupMeta: Recap2026GroupCardMeta = {
            id: `grecap2026_${groupChat.id}_${Date.now()}`,
            year: 2026,
            chatId: groupChat.id,
            groupName: groupChat.group_name || 'Group Chat',
            memberCount: groupChat.participants.length,
            creatorId: currentUser.id,
            creatorName: currentUser.display_name,
            themeId: saved.themeId,
            title: groupTitle.trim() || `${groupChat.group_name || 'Squad'} · 2026`,
            summaryLine: sendNote.trim() || 'Our shared 2026 moments in one card',
            highlights: groupHighlightsText
              .split('\n')
              .map((l) => l.trim())
              .filter(Boolean)
              .slice(0, 5),
            sharedMemories: groupMemoriesText.trim(),
            includeStreak: groupIncludeStreak,
            groupStreakCount: groupIncludeStreak
              ? Math.max(streakStatus.count, streakStatus.bestCount)
              : undefined,
            includeMemberCount: groupIncludeCount,
            createdAt: new Date().toISOString(),
          };
          await sendMessage({
            chatId: groupChat.id,
            text: groupMeta.title,
            type: 'text',
            mediaMeta: {
              cardKind: 'group_recap_2026',
              chatPreview: `✨ Shared ${groupMeta.groupName} 2026 Recap`,
              groupRecap2026: groupMeta,
            },
          });
        }

        setSendSuccess(
          `Shared Group 2026 Recap to ${selectedGroupChats.length} group${
            selectedGroupChats.length === 1 ? '' : 's'
          }!`
        );
        window.setTimeout(() => onClose(), 950);
        return;
      }

      const scrubbedPayload = scrubRecapForSharing(saved, {
        sharedChapterId: shareScope === 'chapter' ? selectedShareChapter : undefined,
      });
      const caption =
        sendNote.trim() ||
        (shareScope === 'chapter'
          ? `Check out this chapter from my 2026 Recap ✨`
          : `${scrubbedPayload.headline} — Open my 2026 Recap ✨`);

      const targetChatIds = [...selectedChatIds];
      for (const uid of selectedUserIds) {
        const res = await openOrCreateDirectChat(uid);
        if (res.chatId && !targetChatIds.includes(res.chatId)) {
          targetChatIds.push(res.chatId);
        }
      }

      if (targetChatIds.length === 0) {
        setErrorMsg('Could not open chat for the selected friend(s).');
        return;
      }

      for (const cid of targetChatIds) {
        await sendMessage({
          chatId: cid,
          text: caption,
          type: 'text',
          mediaMeta: {
            cardKind: 'recap_2026',
            chatPreview:
              shareScope === 'chapter'
                ? '✨ Shared a 2026 Recap Chapter'
                : '✨ Shared their 2026 Recap',
            recap2026: scrubbedPayload,
          },
        });
      }

      setSendSuccess(
        `Sent to ${targetChatIds.length} chat${targetChatIds.length === 1 ? '' : 's'}!`
      );
      if (targetChatIds.length === 1) {
        setActiveTab('chats');
        setActiveChatId(targetChatIds[0]);
      }
      window.setTimeout(() => onClose(), 950);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to send 2026 Recap.');
    } finally {
      setSending(false);
    }
  };

  const sectionTabs: { id: StudioSection; label: string }[] = [
    { id: 'frame', label: '01 · Frame & Tone' },
    { id: 'wins_growth', label: '02–03 · Wins & Growth' },
    { id: 'people_adv', label: '04–05 · People & Trips' },
    { id: 'creative_moments', label: '06–07 · Craft & Photos' },
    { id: 'hidden_2027', label: '08 & 10 · Hidden & 2027' },
    { id: 'digital_privacy', label: '09 · Stats & Privacy' },
  ];

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-[72] bg-[#040209]/85 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Tashaan 2026 Recap Yearbook Studio"
          onClick={(e) => e.stopPropagation()}
          className="w-full sm:max-w-6xl bg-[#090512] border border-violet-400/20 rounded-t-3xl sm:rounded-3xl shadow-[0_30px_90px_-15px_rgba(124,58,237,0.35)] flex flex-col max-h-[94dvh] overflow-hidden"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handlePhotoSelected(file);
              e.target.value = '';
            }}
            className="hidden"
          />

          {/* TOP BAR */}
          <div className="px-4 sm:px-6 pt-3.5 pb-3 border-b border-white/10 flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-violet-600/40 to-fuchsia-600/30 border border-violet-400/35 flex items-center justify-center shrink-0">
                <img
                  src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
                  alt="Tashaan"
                  className="w-6 h-6 object-contain"
                />
              </div>
              <div className="min-w-0">
                <h2 className="text-sm sm:text-base font-black text-white truncate tracking-tight">
                  TASHAAN 2026 RECAP STUDIO
                </h2>
                <p className="text-[11px] text-violet-200/70 truncate">
                  Your year. Your people. Your story. Private by default until you share.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {savedNotice && (
                <span className="hidden md:inline text-xs font-semibold text-emerald-300">
                  {savedNotice}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setShowPromptsDrawer(false);
                  setShowAutofillDrawer((p) => !p);
                }}
                className={`min-h-[38px] px-3 rounded-xl border text-xs font-bold inline-flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  showAutofillDrawer
                    ? 'bg-fuchsia-500 border-fuchsia-400 text-white'
                    : 'bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border-fuchsia-400/35 text-fuchsia-100'
                }`}
              >
                <Wand2 className="w-3.5 h-3.5 text-fuchsia-300" />
                <span className="hidden sm:inline">Quick Auto-Fill</span>
                <span className="sm:hidden">Auto-Fill</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowAutofillDrawer(false);
                  setShowPromptsDrawer((p) => !p);
                }}
                className="min-h-[38px] px-3 rounded-xl bg-violet-500/15 hover:bg-violet-500/25 border border-violet-400/30 text-xs font-bold text-violet-100 inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-violet-300" />
                <span className="hidden sm:inline">Yearbook Prompts</span>
                <span className="sm:hidden">Prompts</span>
              </button>
              <button
                type="button"
                onClick={() => setShowPreviewViewer(true)}
                className="min-h-[38px] px-3.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 text-xs font-extrabold text-white inline-flex items-center gap-1.5 whitespace-nowrap shadow-md shadow-violet-950/50"
              >
                <Eye className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Launch Experience</span>
                <span className="sm:hidden">Play</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Studio"
                className="min-w-[38px] min-h-[38px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* QUICK AUTO-FILL WIZARD DRAWER */}
          {showAutofillDrawer && (
            <div className="px-4 sm:px-6 py-4 bg-gradient-to-b from-[#170b2e] to-[#100720] border-b border-fuchsia-400/30 space-y-3.5 overflow-y-auto max-h-[55dvh] shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider flex items-center gap-1.5">
                    <Wand2 className="w-3.5 h-3.5 text-fuchsia-300" />
                    <span>Zero-Typing 2026 Recap Auto-Fill</span>
                  </h3>
                  <p className="text-[11px] text-violet-200/75">
                    Tap the options that fit your 2026 (plus an optional note) — we craft all chapters cleanly without inventing anything.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowAutofillDrawer(false)}
                  className="text-xs font-semibold text-zinc-400 hover:text-white"
                >
                  Close
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="rounded-2xl bg-[#090512] border border-white/10 p-3 space-y-1">
                  <div className="text-[11px] font-bold text-violet-200">1. Overall 2026 Vibes</div>
                  <QuickOptionChips
                    options={RECAP_2026_OPTION_PRESETS.quickVibes}
                    selected={afVibes}
                    onToggle={(v) => setAfVibes((prev) => toggleStringInList(prev, v, 4))}
                  />
                </div>

                <div className="rounded-2xl bg-[#090512] border border-white/10 p-3 space-y-1">
                  <div className="text-[11px] font-bold text-violet-200">2. Biggest Wins</div>
                  <QuickOptionChips
                    options={RECAP_2026_OPTION_PRESETS.biggestWins}
                    selected={afWins}
                    onToggle={(v) => setAfWins((prev) => toggleStringInList(prev, v, 5))}
                  />
                </div>

                <div className="rounded-2xl bg-[#090512] border border-white/10 p-3 space-y-1">
                  <div className="text-[11px] font-bold text-violet-200">3. Skills &amp; Growth</div>
                  <QuickOptionChips
                    options={RECAP_2026_OPTION_PRESETS.skillsDeveloped}
                    selected={afSkills}
                    onToggle={(v) => setAfSkills((prev) => toggleStringInList(prev, v, 6))}
                  />
                </div>

                <div className="rounded-2xl bg-[#090512] border border-white/10 p-3 space-y-1">
                  <div className="text-[11px] font-bold text-violet-200">4. Places &amp; Firsts</div>
                  <QuickOptionChips
                    options={[
                      ...RECAP_2026_OPTION_PRESETS.places.slice(0, 5),
                      ...RECAP_2026_OPTION_PRESETS.firstTimes.slice(0, 4),
                    ]}
                    selected={afAdventures}
                    onToggle={(v) => setAfAdventures((prev) => toggleStringInList(prev, v, 6))}
                  />
                </div>

                <div className="rounded-2xl bg-[#090512] border border-white/10 p-3 space-y-1">
                  <div className="text-[11px] font-bold text-violet-200">5. Creative Work</div>
                  <QuickOptionChips
                    options={RECAP_2026_OPTION_PRESETS.creativeOutputs}
                    selected={afCreative}
                    onToggle={(v) => setAfCreative((prev) => toggleStringInList(prev, v, 5))}
                  />
                </div>

                <div className="rounded-2xl bg-[#090512] border border-white/10 p-3 space-y-1">
                  <div className="text-[11px] font-bold text-violet-200">6. 2027 Goals</div>
                  <QuickOptionChips
                    options={RECAP_2026_OPTION_PRESETS.goals2027}
                    selected={afGoals}
                    onToggle={(v) => setAfGoals((prev) => toggleStringInList(prev, v, 5))}
                  />
                </div>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5">
                <input
                  type="text"
                  maxLength={220}
                  value={afNotes}
                  onChange={(e) => setAfNotes(e.target.value)}
                  placeholder="Optional 1-line note (e.g., visited Goa in Oct, shipped my portfolio, cleared finals)..."
                  className="flex-1 min-h-[40px] px-3.5 rounded-xl bg-[#090512] border border-white/15 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-400"
                />
                <button
                  type="button"
                  disabled={autofilling}
                  onClick={() => void handleRunAutofill()}
                  className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:brightness-110 disabled:opacity-50 text-xs font-extrabold text-white inline-flex items-center justify-center gap-1.5 whitespace-nowrap shadow-md shadow-fuchsia-950/50"
                >
                  {autofilling ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wand2 className="w-3.5 h-3.5" />
                  )}
                  <span>{autofilling ? 'Crafting Recap…' : 'Auto-Fill My 2026 Recap'}</span>
                </button>
              </div>
            </div>
          )}

          {/* GUIDED YEARBOOK PROMPTS DRAWER */}
          {showPromptsDrawer && (
            <div className="px-4 sm:px-6 py-4 bg-[#120926] border-b border-violet-400/25 space-y-3 overflow-y-auto max-h-[45dvh] shrink-0">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-xs font-extrabold text-white uppercase tracking-wider">
                    Quick Yearbook Prompts (All Optional — Skip Any)
                  </h3>
                  <p className="text-[11px] text-violet-200/70">
                    Answer any prompts below and apply them straight into your chapters.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowPromptsDrawer(false)}
                  className="text-xs font-semibold text-zinc-400 hover:text-white"
                >
                  Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                {RECAP_2026_GUIDED_PROMPTS.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-2xl bg-[#090512] border border-white/10 p-3 space-y-1.5"
                  >
                    <div className="text-xs font-bold text-white">{q.question}</div>
                    <input
                      type="text"
                      maxLength={140}
                      value={promptAnswers[q.id] || ''}
                      onChange={(e) =>
                        setPromptAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      placeholder={q.placeholder}
                      className="w-full min-h-[36px] px-2.5 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                    />
                    <div className="text-[10px] text-violet-300/75">{q.chapterHint}</div>
                  </div>
                ))}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={applyGuidedPrompts}
                  className="min-h-[38px] px-4 rounded-xl bg-violet-500 hover:bg-violet-400 text-xs font-extrabold text-white"
                >
                  Add Answers to Chapters
                </button>
              </div>
            </div>
          )}

          {/* MOBILE SWITCHER */}
          <div className="lg:hidden px-4 pt-2.5 shrink-0">
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-white/[0.05] border border-white/10">
              <button
                type="button"
                onClick={() => setMobileMode('craft')}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  mobileMode === 'craft'
                    ? 'bg-white text-zinc-950'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                1. Yearbook Builder
              </button>
              <button
                type="button"
                onClick={() => setMobileMode('send')}
                className={`min-h-[38px] rounded-lg text-xs font-bold transition-colors ${
                  mobileMode === 'send'
                    ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500 text-white'
                    : 'text-zinc-300 hover:text-white'
                }`}
              >
                2. Export &amp; Share
                {totalSelectedRecipients > 0 ? ` (${totalSelectedRecipients})` : ''}
              </button>
            </div>
          </div>

          {/* WORKSPACE GRID */}
          <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-[1.28fr_0.72fr] overflow-hidden">
            {/* LEFT COLUMN: YEARBOOK BUILDER */}
            <div
              className={`${
                mobileMode === 'craft' ? 'flex' : 'hidden lg:flex'
              } flex-col min-h-0 border-r border-white/10`}
            >
              <div className="px-4 sm:px-6 pt-3 pb-2 flex items-center gap-1.5 overflow-x-auto no-scrollbar border-b border-white/10 shrink-0">
                {sectionTabs.map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveSection(tab.id)}
                    className={`min-h-[36px] px-3 rounded-xl text-[11px] font-bold whitespace-nowrap shrink-0 transition-colors ${
                      activeSection === tab.id
                        ? 'bg-violet-500 text-white shadow-sm shadow-violet-950/60'
                        : 'bg-white/[0.05] text-zinc-300 hover:bg-white/[0.1]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-4 space-y-5">
                {/* SECTION 1: FRAME & TONE */}
                {activeSection === 'frame' && (
                  <div className="space-y-4">
                    <div className="rounded-2xl bg-gradient-to-r from-violet-950/60 via-[#150a2c] to-fuchsia-950/50 border border-fuchsia-400/30 p-3.5 flex flex-wrap items-center justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-xs font-extrabold text-white flex items-center gap-1.5">
                          <Wand2 className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />
                          <span>Don&apos;t want to type everything?</span>
                        </div>
                        <p className="text-[11px] text-violet-200/75 mt-0.5">
                          Tap quick option chips below, or let AI Quick Auto-Fill draft your entire 2026 Recap in 15 seconds.
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => setShowAutofillDrawer(true)}
                        className="min-h-[36px] px-3.5 rounded-xl bg-gradient-to-r from-violet-500 to-fuchsia-500 hover:brightness-110 text-xs font-extrabold text-white inline-flex items-center gap-1.5 shrink-0"
                      >
                        <Wand2 className="w-3.5 h-3.5" />
                        <span>Quick Auto-Fill</span>
                      </button>
                    </div>

                    <div>
                      <div className="text-xs font-bold text-violet-200 mb-2 flex items-center gap-1.5">
                        <Palette className="w-3.5 h-3.5" />
                        <span>Visual Direction</span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {Object.values(RECAP_2026_THEMES).map((t) => (
                          <button
                            key={t.id}
                            type="button"
                            onClick={() =>
                              setDraft((prev) =>
                                prev ? { ...prev, themeId: t.id as Recap2026ThemeId } : prev
                              )
                            }
                            className={`min-h-[56px] p-2.5 rounded-2xl border text-left transition-all ${
                              draft.themeId === t.id
                                ? 'bg-violet-500/20 border-violet-400 text-white'
                                : 'bg-[#120b21] border-white/10 text-zinc-300 hover:border-white/25'
                            }`}
                          >
                            <span
                              className={`block w-full h-2.5 rounded-full bg-gradient-to-r ${t.swatchClass} mb-2`}
                            />
                            <span className="text-[11px] font-bold block truncate">{t.name}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                          Chapter 01 Headline
                        </label>
                        <input
                          type="text"
                          maxLength={48}
                          value={draft.headline}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev ? { ...prev, headline: e.target.value } : prev
                            )
                          }
                          placeholder="e.g., 2026: Built in Silence"
                          className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#120b21] border border-white/12 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                      </div>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                          Word of 2026
                        </label>
                        <input
                          type="text"
                          maxLength={24}
                          value={draft.wordOfYear}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev ? { ...prev, wordOfYear: e.target.value } : prev
                            )
                          }
                          placeholder="e.g., Momentum, Clarity, Craft"
                          className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#120b21] border border-white/12 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <SinglePickChips
                          options={RECAP_2026_OPTION_PRESETS.wordsOfYear}
                          value={draft.wordOfYear}
                          onPick={(val) =>
                            setDraft((prev) =>
                              prev ? { ...prev, wordOfYear: val || 'Momentum' } : prev
                            )
                          }
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                        One-Line Year Theme
                      </label>
                      <input
                        type="text"
                        maxLength={96}
                        value={draft.eraTagline}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev ? { ...prev, eraTagline: e.target.value } : prev
                          )
                        }
                        placeholder="365 days. Countless moments. One story worth remembering."
                        className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#120b21] border border-white/12 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                      />
                      <SinglePickChips
                        options={RECAP_2026_OPTION_PRESETS.eraTaglines}
                        value={draft.eraTagline}
                        onPick={(val) =>
                          setDraft((prev) =>
                            prev ? { ...prev, eraTagline: val } : prev
                          )
                        }
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                        Top Frame Highlights (tap options or type custom, comma-separated)
                      </label>
                      <input
                        type="text"
                        value={joinCommaTags(draft.frameHighlights)}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev
                              ? { ...prev, frameHighlights: splitCommaTags(e.target.value) }
                              : prev
                          )
                        }
                        placeholder="e.g., Graduated, Shipped 2 apps, First solo trip"
                        className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#120b21] border border-white/12 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                      />
                      <QuickOptionChips
                        options={RECAP_2026_OPTION_PRESETS.frameHighlights}
                        selected={draft.frameHighlights}
                        onToggle={(val) =>
                          setDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  frameHighlights: toggleStringInList(
                                    prev.frameHighlights,
                                    val,
                                    6
                                  ),
                                }
                              : prev
                          )
                        }
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <div className="text-xs font-semibold text-zinc-300 mb-2">
                          Signature Icon
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {MOOD_EMOJI_CHOICES.map((em) => (
                            <button
                              key={em}
                              type="button"
                              onClick={() =>
                                setDraft((prev) => (prev ? { ...prev, moodEmoji: em } : prev))
                              }
                              className={`w-10 h-10 rounded-xl border text-base flex items-center justify-center transition-all ${
                                draft.moodEmoji === em
                                  ? 'bg-violet-500/25 border-violet-300 scale-105'
                                  : 'bg-[#120b21] border-white/10 hover:bg-white/10'
                              }`}
                            >
                              {em}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div>
                        <div className="text-xs font-semibold text-zinc-300 mb-2">
                          Intro &amp; Video Ambient Audio
                        </div>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              { id: 'midnight_violet', label: 'Midnight' },
                              { id: 'aurora_chime', label: 'Aurora' },
                              { id: 'silent', label: 'Silent' },
                            ] as { id: Recap2026SoundMood; label: string }[]
                          ).map((m) => (
                            <button
                              key={m.id}
                              type="button"
                              onClick={() =>
                                setDraft((prev) =>
                                  prev ? { ...prev, soundMood: m.id } : prev
                                )
                              }
                              className={`min-h-[40px] px-2 rounded-xl border text-xs font-bold ${
                                (draft.soundMood || 'midnight_violet') === m.id
                                  ? 'bg-violet-500/25 border-violet-300 text-white'
                                  : 'bg-[#120b21] border-white/10 text-zinc-300'
                              }`}
                            >
                              {m.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 2: CHAPTERS 02 & 03 — BIGGEST WINS & GROWTH ERA */}
                {activeSection === 'wins_growth' && (
                  <div className="space-y-5">
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                        <Award className="w-4 h-4" />
                        <span>Chapter 02 · Your Biggest Wins</span>
                      </h3>

                      <div>
                        <label className="block text-xs font-semibold text-zinc-300 mb-1">
                          Headline Achievement / Proudest Win
                        </label>
                        <input
                          type="text"
                          maxLength={140}
                          value={draft.biggestWin}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev ? { ...prev, biggestWin: e.target.value } : prev
                            )
                          }
                          placeholder="e.g., Landed my first engineering internship & completed capstone"
                          className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#120b21] border border-white/12 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <SinglePickChips
                          options={RECAP_2026_OPTION_PRESETS.biggestWins}
                          value={draft.biggestWin}
                          onPick={(val) =>
                            setDraft((prev) => (prev ? { ...prev, biggestWin: val } : prev))
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1">
                            Projects Built (tap or type comma-separated)
                          </label>
                          <input
                            type="text"
                            value={joinCommaTags(draft.wins?.projectsBuilt)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      wins: {
                                        ...prev.wins,
                                        projectsBuilt: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="e.g., Tashaan web app, Portfolio v2"
                            className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <QuickOptionChips
                            options={RECAP_2026_OPTION_PRESETS.projectsBuilt}
                            selected={draft.wins?.projectsBuilt}
                            onToggle={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      wins: {
                                        ...prev.wins,
                                        projectsBuilt: toggleStringInList(
                                          prev.wins?.projectsBuilt,
                                          val,
                                          8
                                        ),
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1">
                            Exams &amp; Certifications (tap or type)
                          </label>
                          <input
                            type="text"
                            value={joinCommaTags(draft.wins?.certifications)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      wins: {
                                        ...prev.wins,
                                        certifications: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="e.g., AWS Cloud Practitioner, Semester Honors"
                            className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <QuickOptionChips
                            options={RECAP_2026_OPTION_PRESETS.certifications}
                            selected={draft.wins?.certifications}
                            onToggle={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      wins: {
                                        ...prev.wins,
                                        certifications: toggleStringInList(
                                          prev.wins?.certifications,
                                          val,
                                          8
                                        ),
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1">
                            Competitions Won / Recognition
                          </label>
                          <input
                            type="text"
                            value={joinCommaTags(draft.wins?.competitionsWon)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      wins: {
                                        ...prev.wins,
                                        competitionsWon: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="e.g., College Hackathon Finalist"
                            className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1">
                            Project or Certificate Link (Optional URL)
                          </label>
                          <div className="relative">
                            <Link2 className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                            <input
                              type="url"
                              value={draft.wins?.projectLink || ''}
                              onChange={(e) =>
                                setDraft((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        wins: { ...prev.wins, projectLink: e.target.value },
                                      }
                                    : prev
                                )
                              }
                              placeholder="https://github.com/..."
                              className="w-full min-h-[42px] pl-9 pr-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                            />
                          </div>
                        </div>
                      </div>
                    </div>

                    <div className="h-px bg-white/10" />

                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                        <BookOpen className="w-4 h-4" />
                        <span>Chapter 03 · Your Growth Era</span>
                      </h3>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1">
                            Skills Developed (comma-separated)
                          </label>
                          <input
                            type="text"
                            value={joinCommaTags(draft.growth?.skillsDeveloped)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      growth: {
                                        ...prev.growth,
                                        skillsDeveloped: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="e.g., TypeScript, Video editing, Guitar"
                            className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <QuickOptionChips
                            options={RECAP_2026_OPTION_PRESETS.skillsDeveloped}
                            selected={draft.growth?.skillsDeveloped}
                            onToggle={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      growth: {
                                        ...prev.growth,
                                        skillsDeveloped: toggleStringInList(
                                          prev.growth?.skillsDeveloped,
                                          val,
                                          8
                                        ),
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1">
                            New Things Learned
                          </label>
                          <input
                            type="text"
                            value={joinCommaTags(draft.growth?.thingsLearned)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      growth: {
                                        ...prev.growth,
                                        thingsLearned: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="e.g., Cooking from scratch, Swimming"
                            className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <QuickOptionChips
                            options={RECAP_2026_OPTION_PRESETS.thingsLearned}
                            selected={draft.growth?.thingsLearned}
                            onToggle={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      growth: {
                                        ...prev.growth,
                                        thingsLearned: toggleStringInList(
                                          prev.growth?.thingsLearned,
                                          val,
                                          8
                                        ),
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1">
                            Books / Hobbies Explored
                          </label>
                          <input
                            type="text"
                            value={joinCommaTags(draft.growth?.booksCompleted)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      growth: {
                                        ...prev.growth,
                                        booksCompleted: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="e.g., Deep Work, Tomorrow and Tomorrow"
                            className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <QuickOptionChips
                            options={RECAP_2026_OPTION_PRESETS.booksAndHobbies}
                            selected={draft.growth?.booksCompleted}
                            onToggle={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      growth: {
                                        ...prev.growth,
                                        booksCompleted: toggleStringInList(
                                          prev.growth?.booksCompleted,
                                          val,
                                          8
                                        ),
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1">
                            Experiments &amp; Side Quests
                          </label>
                          <input
                            type="text"
                            value={joinCommaTags(draft.growth?.experimentsCompleted)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      growth: {
                                        ...prev.growth,
                                        experimentsCompleted: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="e.g., 30-day sketch challenge"
                            className="w-full min-h-[42px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 3: CHAPTERS 04 & 05 — YOUR PEOPLE & YOUR ADVENTURES */}
                {activeSection === 'people_adv' && (
                  <div className="space-y-5">
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                        <Heart className="w-4 h-4 text-fuchsia-400" />
                        <span>Chapter 04 · Your People ({draft.shoutouts.length}/8)</span>
                      </h3>

                      <div className="rounded-2xl bg-[#120b21] border border-white/10 p-3 space-y-2.5">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          <input
                            type="text"
                            maxLength={40}
                            value={customShoutoutName}
                            onChange={(e) => setCustomShoutoutName(e.target.value)}
                            placeholder="Person's name (e.g., Mom, Kabir)..."
                            className="min-h-[40px] px-3 rounded-xl bg-[#090512] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <input
                            type="text"
                            maxLength={100}
                            value={customShoutoutNote}
                            onChange={(e) => setCustomShoutoutNote(e.target.value)}
                            placeholder="Shared memory or appreciation..."
                            className="min-h-[40px] px-3 rounded-xl bg-[#090512] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={!customShoutoutName.trim() || draft.shoutouts.length >= 8}
                          onClick={() => {
                            handleAddShoutout({
                              name: customShoutoutName.trim(),
                              note: customShoutoutNote.trim() || 'Made 2026 unforgettable',
                            });
                            setCustomShoutoutName('');
                            setCustomShoutoutNote('');
                          }}
                          className="min-h-[36px] px-3.5 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-40 text-xs font-bold text-white inline-flex items-center gap-1.5"
                        >
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>Add Person</span>
                        </button>
                      </div>

                      <div className="space-y-2">
                        <div className="relative">
                          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                          <input
                            type="text"
                            value={friendSearch}
                            onChange={(e) => setFriendSearch(e.target.value)}
                            placeholder="Quick-pick a Tashaan friend..."
                            className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#120b21] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                        </div>
                        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
                          {shoutoutFriendSuggestions.map((u) => {
                            const already = draft.shoutouts.some((s) => s.userId === u.id);
                            return (
                              <button
                                key={u.id}
                                type="button"
                                disabled={already || draft.shoutouts.length >= 8}
                                onClick={() =>
                                  handleAddShoutout({
                                    userId: u.id,
                                    name: u.display_name,
                                    handle: u.handle,
                                    avatarUrl: u.avatar_url,
                                    note:
                                      customShoutoutNote.trim() ||
                                      'Thanks for being part of my 2026 ✨',
                                  })
                                }
                                className="min-h-[36px] px-2.5 py-1.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-xs text-zinc-200 flex items-center gap-2 shrink-0 disabled:opacity-40"
                              >
                                <img
                                  src={u.avatar_url || getUserAvatarFallback(u.handle)}
                                  alt={u.display_name}
                                  referrerPolicy="no-referrer"
                                  className="w-5 h-5 rounded-full object-cover"
                                />
                                <span className="font-semibold">{u.display_name.split(' ')[0]}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      {draft.shoutouts.length > 0 && (
                        <div className="space-y-2">
                          {draft.shoutouts.map((s) => (
                            <div
                              key={s.id}
                              className="rounded-xl bg-[#120b21] border border-white/10 p-2.5 flex items-center gap-2.5"
                            >
                              <img
                                src={s.avatarUrl || getUserAvatarFallback(s.handle || s.name)}
                                alt={s.name}
                                referrerPolicy="no-referrer"
                                className="w-8 h-8 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0 flex-1 space-y-1">
                                <div className="text-xs font-bold text-white truncate">
                                  {s.name}
                                </div>
                                <input
                                  type="text"
                                  maxLength={100}
                                  value={s.note}
                                  onChange={(e) =>
                                    setDraft((prev) =>
                                      prev
                                        ? {
                                            ...prev,
                                            shoutouts: prev.shoutouts.map((item) =>
                                              item.id === s.id
                                                ? { ...item, note: e.target.value }
                                                : item
                                            ),
                                          }
                                        : prev
                                    )
                                  }
                                  className="w-full px-2.5 py-1 rounded-lg bg-[#090512] border border-white/10 text-xs text-zinc-200 focus:outline-none focus:border-violet-400"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={() =>
                                  setDraft((prev) =>
                                    prev
                                      ? {
                                          ...prev,
                                          shoutouts: prev.shoutouts.filter((x) => x.id !== s.id),
                                        }
                                      : prev
                                  )
                                }
                                aria-label="Remove shoutout"
                                className="min-w-[34px] min-h-[34px] rounded-lg text-zinc-400 hover:text-rose-400 flex items-center justify-center"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          maxLength={120}
                          value={draft.peopleMeta?.celebrations || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    peopleMeta: {
                                      ...prev.peopleMeta,
                                      celebrations: e.target.value,
                                    },
                                  }
                                : prev
                            )
                          }
                          placeholder="Important celebrations (birthdays, weddings, parties)..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <input
                          type="text"
                          maxLength={120}
                          value={draft.peopleMeta?.sharedMemories || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    peopleMeta: {
                                      ...prev.peopleMeta,
                                      sharedMemories: e.target.value,
                                    },
                                  }
                                : prev
                            )
                          }
                          placeholder="Shared memories note..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                      </div>
                    </div>

                    <div className="h-px bg-white/10" />

                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                        <MapPin className="w-4 h-4" />
                        <span>Chapter 05 · Your Adventures</span>
                      </h3>

                      <div className="flex gap-2">
                        <input
                          type="text"
                          maxLength={32}
                          value={placeInput}
                          onChange={(e) => setPlaceInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddPlace();
                            }
                          }}
                          placeholder="Add a city, trip, or destination visited in 2026..."
                          className="flex-1 min-h-[42px] px-3.5 rounded-2xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <button
                          type="button"
                          onClick={handleAddPlace}
                          className="min-h-[42px] px-4 rounded-2xl bg-white/10 hover:bg-white/20 text-xs font-bold text-white"
                        >
                          Add Place
                        </button>
                      </div>

                      <QuickOptionChips
                        options={RECAP_2026_OPTION_PRESETS.places}
                        selected={draft.places}
                        onToggle={(val) =>
                          setDraft((prev) =>
                            prev
                              ? { ...prev, places: toggleStringInList(prev.places, val, 10) }
                              : prev
                          )
                        }
                      />

                      {draft.places.length > 0 && (
                        <div className="flex flex-wrap gap-1.5">
                          {draft.places.map((p) => (
                            <button
                              key={p}
                              type="button"
                              onClick={() =>
                                setDraft((prev) =>
                                  prev
                                    ? { ...prev, places: prev.places.filter((x) => x !== p) }
                                    : prev
                                )
                              }
                              className="min-h-[32px] px-3 rounded-xl bg-white/[0.06] hover:bg-rose-500/15 border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5"
                            >
                              <span>{p}</span>
                              <X className="w-3 h-3 text-zinc-400" />
                            </button>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <input
                            type="text"
                            value={joinCommaTags(draft.adventures?.eventsAttended)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      adventures: {
                                        ...prev.adventures,
                                        eventsAttended: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="Events or concerts attended (comma-separated)..."
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <QuickOptionChips
                            options={RECAP_2026_OPTION_PRESETS.eventsAttended}
                            selected={draft.adventures?.eventsAttended}
                            onToggle={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      adventures: {
                                        ...prev.adventures,
                                        eventsAttended: toggleStringInList(
                                          prev.adventures?.eventsAttended,
                                          val,
                                          8
                                        ),
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>
                        <div>
                          <input
                            type="text"
                            value={joinCommaTags(draft.adventures?.firstTimes)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      adventures: {
                                        ...prev.adventures,
                                        firstTimes: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="First-time experiences in 2026..."
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <QuickOptionChips
                            options={RECAP_2026_OPTION_PRESETS.firstTimes}
                            selected={draft.adventures?.firstTimes}
                            onToggle={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      adventures: {
                                        ...prev.adventures,
                                        firstTimes: toggleStringInList(
                                          prev.adventures?.firstTimes,
                                          val,
                                          8
                                        ),
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* SECTION 4: CHAPTERS 06 & 07 — CREATIVE UNIVERSE & UNFORGETTABLE MOMENTS */}
                {activeSection === 'creative_moments' && (
                  <div className="space-y-5">
                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                        <Film className="w-4 h-4" />
                        <span>Chapter 06 · Your Creative Universe &amp; Favorites</span>
                      </h3>

                      <div>
                        <div className="text-[11px] font-semibold text-zinc-400 mb-1">
                          Quick-pick what you created in 2026:
                        </div>
                        <QuickOptionChips
                          options={RECAP_2026_OPTION_PRESETS.creativeOutputs}
                          selected={(draft.creative?.codingProjects || '')
                            .split('·')
                            .map((s) => s.trim())
                            .filter(Boolean)}
                          onToggle={(val) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    creative: {
                                      ...prev.creative,
                                      codingProjects: toggleCommaString(
                                        prev.creative?.codingProjects,
                                        val,
                                        90
                                      ),
                                    },
                                  }
                                : prev
                            )
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <input
                          type="text"
                          maxLength={90}
                          value={draft.creative?.codingProjects || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    creative: { ...prev.creative, codingProjects: e.target.value },
                                  }
                                : prev
                            )
                          }
                          placeholder="Coding projects / apps built..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <input
                          type="text"
                          maxLength={90}
                          value={draft.creative?.websitesBuilt || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    creative: { ...prev.creative, websitesBuilt: e.target.value },
                                  }
                                : prev
                            )
                          }
                          placeholder="Websites or UI/UX pieces..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <input
                          type="text"
                          maxLength={90}
                          value={draft.creative?.photography || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    creative: { ...prev.creative, photography: e.target.value },
                                  }
                                : prev
                            )
                          }
                          placeholder="Photography / Art series..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <input
                          type="text"
                          maxLength={90}
                          value={draft.creative?.musicAndWriting || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    creative: { ...prev.creative, musicAndWriting: e.target.value },
                                  }
                                : prev
                            )
                          }
                          placeholder="Music, Writing, or Videos created..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <input
                          type="text"
                          maxLength={64}
                          value={draft.favorites.song || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    favorites: { ...prev.favorites, song: e.target.value },
                                  }
                                : prev
                            )
                          }
                          placeholder="Song of 2026 (Title — Artist)..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                        <input
                          type="url"
                          value={draft.creative?.projectUrl || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    creative: { ...prev.creative, projectUrl: e.target.value },
                                  }
                                : prev
                            )
                          }
                          placeholder="Link to showcase project (https://...)..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                      </div>
                    </div>

                    <div className="h-px bg-white/10" />

                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300">
                          Chapter 07 · Unforgettable Moments ({draft.moments.length}/6)
                        </h3>
                        <button
                          type="button"
                          disabled={draft.moments.length >= 6}
                          onClick={() => handleAddMoment()}
                          className="min-h-[36px] px-3 rounded-xl bg-violet-500 text-white text-xs font-extrabold inline-flex items-center gap-1.5 disabled:opacity-40"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>Add Scene</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <input
                            type="text"
                            maxLength={90}
                            value={draft.unforgettable?.favoriteDay || ''}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      unforgettable: {
                                        ...prev.unforgettable,
                                        favoriteDay: e.target.value,
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="Favourite day of 2026..."
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                          />
                          <SinglePickChips
                            options={[
                              'Late-night celebration with friends',
                              'Sunset road trip day',
                              'The day my project launched',
                              'Best birthday or festival night',
                            ]}
                            value={draft.unforgettable?.favoriteDay}
                            onPick={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      unforgettable: {
                                        ...prev.unforgettable,
                                        favoriteDay: val,
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>
                        <input
                          type="text"
                          maxLength={90}
                          value={draft.unforgettable?.funniestMemory || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    unforgettable: {
                                      ...prev.unforgettable,
                                      funniestMemory: e.target.value,
                                    },
                                  }
                                : prev
                            )
                          }
                          placeholder="Funniest memory of 2026..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                        />
                      </div>

                      {/* Favourite Photograph Quick Upload */}
                      <div className="rounded-2xl bg-[#120b21] border border-white/10 p-3 flex flex-wrap items-center justify-between gap-3">
                        {draft.unforgettable?.favoritePhotoUrl ? (
                          <div className="flex items-center gap-3 flex-1 min-w-0">
                            <img
                              src={optimizeCloudinaryUrl(draft.unforgettable.favoritePhotoUrl, {
                                width: 220,
                              })}
                              alt="Favourite 2026 memory"
                              referrerPolicy="no-referrer"
                              className="w-12 h-12 rounded-xl object-cover shrink-0"
                            />
                            <input
                              type="text"
                              maxLength={80}
                              value={draft.unforgettable.favoritePhotoCaption || ''}
                              onChange={(e) =>
                                setDraft((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        unforgettable: {
                                          ...prev.unforgettable,
                                          favoritePhotoCaption: e.target.value,
                                        },
                                      }
                                    : prev
                                )
                              }
                              placeholder="Caption for your favourite photo..."
                              className="flex-1 min-h-[36px] px-2.5 rounded-lg bg-[#090512] border border-white/10 text-xs text-white"
                            />
                            <button
                              type="button"
                              onClick={() =>
                                setDraft((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        unforgettable: {
                                          ...prev.unforgettable,
                                          favoritePhotoUrl: undefined,
                                        },
                                      }
                                    : prev
                                )
                              }
                              className="text-xs text-rose-300 font-semibold"
                            >
                              Remove
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            disabled={uploadingTarget === 'favoritePhoto'}
                            onClick={() => {
                              uploadKindRef.current = { type: 'favoritePhoto' };
                              fileInputRef.current?.click();
                            }}
                            className="min-h-[38px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5"
                          >
                            {uploadingTarget === 'favoritePhoto' ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-300" />
                            ) : (
                              <ImagePlus className="w-3.5 h-3.5 text-violet-300" />
                            )}
                            <span>Upload Favourite Photo of 2026</span>
                          </button>
                        )}
                      </div>

                      {draft.moments.length < 6 && (
                        <div className="flex flex-wrap gap-1.5">
                          {RECAP_2026_PROMPT_TEMPLATES.map((tpl) => (
                            <button
                              key={tpl.label}
                              type="button"
                              onClick={() => handleAddMoment(tpl)}
                              className="min-h-[32px] px-2.5 py-1 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-[11px] font-semibold text-zinc-200"
                            >
                              + {tpl.label}
                            </button>
                          ))}
                        </div>
                      )}

                      {draft.moments.map((moment, idx) => (
                        <div
                          key={moment.id}
                          className="rounded-2xl bg-[#120b21] border border-white/12 p-3.5 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-bold text-violet-300">
                              Scene {idx + 1}
                            </span>
                            <button
                              type="button"
                              onClick={() => handleRemoveMoment(moment.id)}
                              className="text-zinc-400 hover:text-rose-400"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-[1fr_120px_90px] gap-2">
                            <input
                              type="text"
                              maxLength={60}
                              value={moment.title}
                              onChange={(e) =>
                                handleUpdateMoment(moment.id, { title: e.target.value })
                              }
                              placeholder="Scene title..."
                              className="min-h-[38px] px-3 rounded-xl bg-[#090512] border border-white/10 text-xs text-white"
                            />
                            <select
                              value={moment.category}
                              onChange={(e) =>
                                handleUpdateMoment(moment.id, {
                                  category: e.target.value as Recap2026MomentCategory,
                                })
                              }
                              className="min-h-[38px] px-2 rounded-xl bg-[#090512] border border-white/10 text-xs text-white"
                            >
                              {RECAP_2026_MOMENT_CATEGORIES.map((c) => (
                                <option key={c} value={c}>
                                  {c}
                                </option>
                              ))}
                            </select>
                            <select
                              value={moment.month || ''}
                              onChange={(e) =>
                                handleUpdateMoment(moment.id, { month: e.target.value })
                              }
                              className="min-h-[38px] px-2 rounded-xl bg-[#090512] border border-white/10 text-xs text-white"
                            >
                              <option value="">Month</option>
                              {RECAP_2026_MONTHS.map((m) => (
                                <option key={m} value={m}>
                                  {m}
                                </option>
                              ))}
                            </select>
                          </div>

                          <textarea
                            rows={2}
                            maxLength={220}
                            value={moment.story}
                            onChange={(e) =>
                              handleUpdateMoment(moment.id, { story: e.target.value })
                            }
                            placeholder="What happened?"
                            className="w-full px-3 py-2 rounded-xl bg-[#090512] border border-white/10 text-xs text-white resize-none"
                          />

                          <div className="flex items-center gap-2">
                            {moment.photoUrl ? (
                              <>
                                <img
                                  src={optimizeCloudinaryUrl(moment.photoUrl, { width: 160 })}
                                  alt=""
                                  referrerPolicy="no-referrer"
                                  className="w-12 h-12 rounded-xl object-cover"
                                />
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleUpdateMoment(moment.id, { photoUrl: undefined })
                                  }
                                  className="text-xs text-rose-300 font-semibold"
                                >
                                  Remove Photo
                                </button>
                              </>
                            ) : (
                              <button
                                type="button"
                                disabled={uploadingTarget === moment.id}
                                onClick={() => {
                                  uploadKindRef.current = { type: 'moment', id: moment.id };
                                  fileInputRef.current?.click();
                                }}
                                className="min-h-[34px] px-3 rounded-xl bg-white/[0.06] border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5"
                              >
                                {uploadingTarget === moment.id ? (
                                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                ) : (
                                  <ImagePlus className="w-3.5 h-3.5 text-violet-300" />
                                )}
                                <span>Add Photo</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* SECTION 5: CHAPTERS 08 & 10 — HIDDEN WINS & 2027 */}
                {activeSection === 'hidden_2027' && (
                  <div className="space-y-5">
                    <div className="rounded-2xl bg-[#120b21] border border-violet-400/20 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300">
                            Chapter 08 · Hidden Wins (Optional &amp; You Control)
                          </h3>
                          <p className="text-[11px] text-zinc-400 mt-0.5">
                            Quiet victories, tough goals, or lessons — only included if you turn this on.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(draft.includeHiddenWins)}
                          onClick={() =>
                            setDraft((prev) =>
                              prev
                                ? { ...prev, includeHiddenWins: !prev.includeHiddenWins }
                                : prev
                            )
                          }
                          className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                            draft.includeHiddenWins ? 'bg-violet-500' : 'bg-white/15'
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                              draft.includeHiddenWins ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {draft.includeHiddenWins && (
                        <div className="space-y-3 pt-1">
                          <div>
                            <input
                              type="text"
                              value={joinCommaTags(draft.hiddenWins?.smallAchievements)}
                              onChange={(e) =>
                                setDraft((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        hiddenWins: {
                                          ...prev.hiddenWins,
                                          smallAchievements: splitCommaTags(e.target.value),
                                        },
                                      }
                                    : prev
                                )
                              }
                              placeholder="Small everyday wins (tap below or type comma-separated)..."
                              className="w-full min-h-[40px] px-3 rounded-xl bg-[#090512] border border-white/10 text-xs text-white"
                            />
                            <QuickOptionChips
                              options={RECAP_2026_OPTION_PRESETS.hiddenWins}
                              selected={draft.hiddenWins?.smallAchievements}
                              onToggle={(val) =>
                                setDraft((prev) =>
                                  prev
                                    ? {
                                        ...prev,
                                        hiddenWins: {
                                          ...prev.hiddenWins,
                                          smallAchievements: toggleStringInList(
                                            prev.hiddenWins?.smallAchievements,
                                            val,
                                            6
                                          ),
                                        },
                                      }
                                    : prev
                                )
                              }
                            />
                          </div>
                          <input
                            type="text"
                            value={joinCommaTags(draft.hiddenWins?.difficultGoalsCompleted)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      hiddenWins: {
                                        ...prev.hiddenWins,
                                        difficultGoalsCompleted: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="Difficult goals completed..."
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#090512] border border-white/10 text-xs text-white"
                          />
                          <div>
                            <input
                              type="text"
                              maxLength={160}
                              value={draft.lessonLearned}
                              onChange={(e) =>
                                setDraft((prev) =>
                                  prev ? { ...prev, lessonLearned: e.target.value } : prev
                                )
                              }
                              placeholder="Biggest lesson carried forward..."
                              className="w-full min-h-[40px] px-3 rounded-xl bg-[#090512] border border-white/10 text-xs text-white"
                            />
                            <SinglePickChips
                              options={RECAP_2026_OPTION_PRESETS.lessonsLearned}
                              value={draft.lessonLearned}
                              onPick={(val) =>
                                setDraft((prev) =>
                                  prev ? { ...prev, lessonLearned: val } : prev
                                )
                              }
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="space-y-3">
                      <h3 className="text-xs font-extrabold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                        <Compass className="w-4 h-4" />
                        <span>Chapter 10 · Your Next Chapter (2027)</span>
                      </h3>

                      <div>
                        <input
                          type="text"
                          maxLength={140}
                          value={draft.nextYearGoal}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev ? { ...prev, nextYearGoal: e.target.value } : prev
                            )
                          }
                          placeholder="Primary 2027 Goal / North Star..."
                          className="w-full min-h-[42px] px-3.5 rounded-2xl bg-[#120b21] border border-white/12 text-sm text-white"
                        />
                        <SinglePickChips
                          options={RECAP_2026_OPTION_PRESETS.goals2027}
                          value={draft.nextYearGoal}
                          onPick={(val) =>
                            setDraft((prev) =>
                              prev ? { ...prev, nextYearGoal: val } : prev
                            )
                          }
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <input
                            type="text"
                            value={joinCommaTags(draft.nextChapter?.thingsToLearn)}
                            onChange={(e) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      nextChapter: {
                                        ...prev.nextChapter,
                                        thingsToLearn: splitCommaTags(e.target.value),
                                      },
                                    }
                                  : prev
                              )
                            }
                            placeholder="Things to learn in 2027 (comma-separated)..."
                            className="w-full min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white"
                          />
                          <QuickOptionChips
                            options={RECAP_2026_OPTION_PRESETS.learn2027}
                            selected={draft.nextChapter?.thingsToLearn}
                            onToggle={(val) =>
                              setDraft((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      nextChapter: {
                                        ...prev.nextChapter,
                                        thingsToLearn: toggleStringInList(
                                          prev.nextChapter?.thingsToLearn,
                                          val,
                                          6
                                        ),
                                      },
                                    }
                                  : prev
                              )
                            }
                          />
                        </div>
                        <input
                          type="text"
                          value={joinCommaTags(draft.nextChapter?.experiencesToExplore)}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    nextChapter: {
                                      ...prev.nextChapter,
                                      experiencesToExplore: splitCommaTags(e.target.value),
                                    },
                                  }
                                : prev
                            )
                          }
                          placeholder="Experiences to explore in 2027..."
                          className="min-h-[40px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white self-start"
                        />
                      </div>

                      <textarea
                        rows={2}
                        maxLength={180}
                        value={draft.nextChapter?.closingMessage || ''}
                        onChange={(e) =>
                          setDraft((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  nextChapter: {
                                    ...prev.nextChapter,
                                    closingMessage: e.target.value,
                                  },
                                }
                              : prev
                          )
                        }
                        placeholder="Personal closing message for 2027..."
                        className="w-full px-3.5 py-2.5 rounded-2xl bg-[#120b21] border border-white/12 text-xs text-white resize-none"
                      />
                    </div>
                  </div>
                )}

                {/* SECTION 6: DIGITAL UNIVERSE, PERSONALITY & PRIVACY */}
                {activeSection === 'digital_privacy' && (
                  <div className="space-y-4">
                    {/* Personality Showcase + Override */}
                    <div className="rounded-2xl bg-[#120b21] border border-violet-400/25 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-mono-num text-violet-300 uppercase">
                            Your 2026 Personality
                          </div>
                          <div className="text-lg font-black text-white">
                            {personality.meta.title}
                          </div>
                        </div>
                        {personality.isOverride && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraft((prev) =>
                                prev ? { ...prev, personalityOverrideId: undefined } : prev
                              )
                            }
                            className="text-xs font-semibold text-violet-300 underline"
                          >
                            Reset Auto
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-zinc-300">{personality.meta.tagline}</p>
                      <div className="space-y-1">
                        {personality.reasons.map((r) => (
                          <div key={r} className="text-[11px] text-violet-200/80 flex items-center gap-1.5">
                            <Check className="w-3 h-3 text-violet-400 shrink-0" />
                            <span>{r}</span>
                          </div>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {Object.values(RECAP_2026_PERSONALITIES).map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() =>
                              setDraft((prev) =>
                                prev
                                  ? { ...prev, personalityOverrideId: p.id as Recap2026PersonalityId }
                                  : prev
                              )
                            }
                            className={`px-2.5 py-1.5 rounded-xl border text-[11px] font-bold ${
                              personality.id === p.id
                                ? 'bg-violet-500 border-violet-400 text-white'
                                : 'bg-[#090512] border-white/10 text-zinc-300'
                            }`}
                          >
                            {p.title}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Chapter 09: Verified Digital Universe */}
                    <div className="rounded-2xl bg-[#120b21] border border-white/12 p-4 space-y-3">
                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-white flex items-center gap-1.5">
                            <Flame className="w-4 h-4 text-violet-400" />
                            <span>Chapter 09 · Verified Tashaan 2026 Stats</span>
                          </div>
                          <p className="text-[11px] text-zinc-400">
                            Synced counts from your Tashaan account (zero guessed metrics).
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={draft.includeAppStats}
                          onClick={() =>
                            setDraft((prev) =>
                              prev ? { ...prev, includeAppStats: !prev.includeAppStats } : prev
                            )
                          }
                          className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                            draft.includeAppStats ? 'bg-violet-500' : 'bg-white/15'
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                              draft.includeAppStats ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      {computedAppStats && draft.includeAppStats && (
                        <div className="grid grid-cols-3 gap-2 text-center font-mono-num">
                          <div className="rounded-xl bg-[#090512] border border-white/10 p-2">
                            <div className="text-sm font-extrabold text-white">
                              {computedAppStats.messagesCount}
                            </div>
                            <div className="text-[10px] text-zinc-400">Messages</div>
                          </div>
                          <div className="rounded-xl bg-[#090512] border border-white/10 p-2">
                            <div className="text-sm font-extrabold text-white">
                              {computedAppStats.sparksCount}
                            </div>
                            <div className="text-[10px] text-zinc-400">Sparks</div>
                          </div>
                          <div className="rounded-xl bg-[#090512] border border-white/10 p-2">
                            <div className="text-sm font-extrabold text-white">
                              {computedAppStats.bestStreak}d
                            </div>
                            <div className="text-[10px] text-zinc-400">Best Streak</div>
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Privacy & Social Controls */}
                    <div className="rounded-2xl bg-[#120b21] border border-white/12 p-4 space-y-3">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                        <Lock className="w-3.5 h-3.5" />
                        <span>Privacy Controls Before Sharing</span>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-white">
                            Allow Opt-In Mutual Stat Comparison
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            Friends can compare selected Tashaan counts only if they also opt in.
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={Boolean(draft.allowStatComparison)}
                          onClick={() =>
                            setDraft((prev) =>
                              prev
                                ? { ...prev, allowStatComparison: !prev.allowStatComparison }
                                : prev
                            )
                          }
                          className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                            draft.allowStatComparison ? 'bg-violet-500' : 'bg-white/15'
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                              draft.allowStatComparison ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <div className="text-xs font-bold text-white">
                            Include Tashaan Branding on Posters
                          </div>
                          <div className="text-[11px] text-zinc-400">
                            Show Tashaan logo &amp; footer badge on downloaded posters/slides.
                          </div>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={draft.includeBranding !== false}
                          onClick={() =>
                            setDraft((prev) =>
                              prev
                                ? { ...prev, includeBranding: prev.includeBranding === false }
                                : prev
                            )
                          }
                          className={`w-12 h-7 rounded-full p-1 transition-colors shrink-0 ${
                            draft.includeBranding !== false ? 'bg-violet-500' : 'bg-white/15'
                          }`}
                        >
                          <span
                            className={`block w-5 h-5 rounded-full bg-white transition-transform ${
                              draft.includeBranding !== false ? 'translate-x-5' : 'translate-x-0'
                            }`}
                          />
                        </button>
                      </div>

                      <div className="space-y-1.5 pt-1">
                        <div className="text-[11px] font-semibold text-zinc-300">
                          Hide specific chapters when sending to friends:
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {RECAP_2026_CHAPTERS.filter((c) => c.id !== 'frame').map((ch) => {
                            const hidden = draft.hiddenChapterIds?.includes(ch.id);
                            return (
                              <button
                                key={ch.id}
                                type="button"
                                onClick={() => toggleHiddenChapter(ch.id)}
                                className={`min-h-[32px] px-2.5 py-1 rounded-xl border text-[11px] font-semibold inline-flex items-center gap-1 ${
                                  hidden
                                    ? 'bg-rose-500/15 border-rose-400/40 text-rose-200 line-through'
                                    : 'bg-[#090512] border-white/10 text-zinc-200'
                                }`}
                              >
                                {hidden && <EyeOff className="w-3 h-3" />}
                                <span>
                                  {ch.number} · {ch.shortLabel}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* RIGHT COLUMN: STORYTELLER PREVIEW, EXPORTS & SHARING */}
            <div
              className={`${
                mobileMode === 'send' ? 'flex' : 'hidden lg:flex'
              } flex-col min-h-0 bg-[#07040e]`}
            >
              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
                {/* Live Storyteller Preview */}
                <div
                  className={`rounded-2xl border overflow-hidden p-4 space-y-2 ${theme.cardClass} ${theme.borderClass}`}
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className={`font-bold ${theme.accentTextClass}`}>
                      {personality.meta.title} · {activeChapters.length} active chapters
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowPreviewViewer(true)}
                      className={`font-bold underline underline-offset-2 ${
                        theme.isLight ? 'text-stone-900' : 'text-white'
                      }`}
                    >
                      Play Intro
                    </button>
                  </div>
                  <div
                    className={`text-base font-black leading-snug ${
                      theme.isLight ? 'text-stone-950' : 'text-white'
                    }`}
                  >
                    {draft.headline || `${currentUser.display_name.split(' ')[0]}’s 2026`}
                  </div>
                  <p
                    className={`text-xs leading-relaxed ${
                      theme.isLight ? 'text-stone-700' : 'text-violet-100/80'
                    }`}
                  >
                    {synopsis}
                  </p>
                </div>

                {/* Quick Export Poster + Video */}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => void handleDownloadPoster()}
                    disabled={exportingPoster}
                    className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-bold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    {exportingPoster ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Layers className="w-3.5 h-3.5 text-violet-300" />
                    )}
                    <span>Save Poster PNG</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleDownloadVideo()}
                    disabled={videoPct !== null}
                    className="min-h-[40px] px-3 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-bold text-white inline-flex items-center justify-center gap-1.5"
                  >
                    {videoPct !== null ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Video className="w-3.5 h-3.5 text-fuchsia-300" />
                    )}
                    <span>{videoPct !== null ? `${videoPct}%…` : 'Export Video'}</span>
                  </button>
                </div>

                {videoPct !== null && (
                  <div className="rounded-xl bg-violet-950/40 border border-violet-400/25 p-2.5 space-y-1">
                    <div className="flex items-center justify-between text-[11px] text-violet-100">
                      <span>{videoLabel}</span>
                      <button
                        type="button"
                        onClick={() => videoAbortRef.current?.abort()}
                        className="text-rose-300 font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                    <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        style={{ width: `${videoPct}%` }}
                        className="h-full bg-gradient-to-r from-violet-400 to-fuchsia-400"
                      />
                    </div>
                  </div>
                )}

                {/* Share Mode Picker */}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold text-violet-200 flex items-center justify-between">
                    <span>What would you like to send?</span>
                    <span className="inline-flex items-center gap-1 text-[10px] text-zinc-400">
                      <ShieldCheck className="w-3 h-3" />
                      <span>Scrubbed</span>
                    </span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {(
                      [
                        { id: 'full', label: 'Full Recap' },
                        { id: 'chapter', label: '1 Chapter' },
                        { id: 'group', label: 'Group Card' },
                      ] as const
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setShareScope(m.id)}
                        className={`min-h-[34px] rounded-xl border text-[11px] font-bold ${
                          shareScope === m.id
                            ? 'bg-violet-500 border-violet-400 text-white'
                            : 'bg-[#120b21] border-white/10 text-zinc-300'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {shareScope === 'chapter' && (
                    <select
                      value={selectedShareChapter}
                      onChange={(e) =>
                        setSelectedShareChapter(e.target.value as Recap2026ChapterId)
                      }
                      className="w-full min-h-[38px] px-3 rounded-xl bg-[#120b21] border border-white/12 text-xs text-white"
                    >
                      {activeChapters.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.kicker} · {c.title}
                        </option>
                      ))}
                    </select>
                  )}

                  {shareScope === 'group' && (
                    <div className="rounded-xl bg-[#120b21] border border-violet-400/25 p-3 space-y-2">
                      <input
                        type="text"
                        maxLength={50}
                        value={groupTitle}
                        onChange={(e) => setGroupTitle(e.target.value)}
                        placeholder="Group Recap title (e.g., Squad 2026)..."
                        className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#090512] border border-white/10 text-xs text-white"
                      />
                      <textarea
                        rows={2}
                        maxLength={180}
                        value={groupHighlightsText}
                        onChange={(e) => setGroupHighlightsText(e.target.value)}
                        placeholder="Shared group highlights (one per line)..."
                        className="w-full px-2.5 py-1.5 rounded-lg bg-[#090512] border border-white/10 text-xs text-white resize-none"
                      />
                      <input
                        type="text"
                        maxLength={160}
                        value={groupMemoriesText}
                        onChange={(e) => setGroupMemoriesText(e.target.value)}
                        placeholder="Favorite group memory note..."
                        className="w-full min-h-[36px] px-2.5 rounded-lg bg-[#090512] border border-white/10 text-xs text-white"
                      />
                      <div className="flex items-center gap-3 text-[11px] text-zinc-300">
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={groupIncludeStreak}
                            onChange={(e) => setGroupIncludeStreak(e.target.checked)}
                          />
                          <span>Include streak</span>
                        </label>
                        <label className="inline-flex items-center gap-1.5 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={groupIncludeCount}
                            onChange={(e) => setGroupIncludeCount(e.target.checked)}
                          />
                          <span>Include member count</span>
                        </label>
                      </div>
                    </div>
                  )}
                </div>

                {/* Recipient Search & Picker */}
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Users className="w-3.5 h-3.5 text-violet-300" />
                      <span>
                        {shareScope === 'group' ? 'Select Group Chats' : 'Send to Friends or Groups'}
                      </span>
                    </h3>
                    {totalSelectedRecipients > 0 && (
                      <span className="text-[11px] font-bold text-violet-300 font-mono-num">
                        {totalSelectedRecipients} selected
                      </span>
                    )}
                  </div>

                  <div className="relative">
                    <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={recipientSearch}
                      onChange={(e) => setRecipientSearch(e.target.value)}
                      placeholder="Search chats, groups, or friends..."
                      className="w-full min-h-[38px] pl-9 pr-3 rounded-xl bg-[#120b21] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                    />
                  </div>

                  <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                    {availableChats
                      .filter((c) => (shareScope === 'group' ? c.is_group : true))
                      .map((chat) => {
                        const selected = selectedChatIds.includes(chat.id);
                        const otherId = !chat.is_group
                          ? chat.participants.find((id) => id !== currentUser.id)
                          : undefined;
                        const other = otherId ? usersById[otherId] : undefined;
                        const label = chat.is_group
                          ? chat.group_name || 'Group Chat'
                          : other?.display_name || 'Friend';
                        const sub = chat.is_group
                          ? `${chat.participants.length} members`
                          : `@${other?.handle || 'friend'}`;
                        const avatar = chat.is_group
                          ? chat.group_avatar || getGroupAvatarFallback(label)
                          : other?.avatar_url || getUserAvatarFallback(other?.handle || label);

                        return (
                          <button
                            key={chat.id}
                            type="button"
                            onClick={() => toggleChatSelection(chat.id)}
                            className={`w-full min-h-[44px] px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                              selected
                                ? 'bg-violet-500/20 border-violet-400/60'
                                : 'bg-[#120b21] border-white/10 hover:bg-white/[0.06]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={avatar}
                                alt={label}
                                referrerPolicy="no-referrer"
                                className="w-7 h-7 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">{label}</div>
                                <div className="text-[10px] text-zinc-400 truncate">{sub}</div>
                              </div>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                selected
                                  ? 'bg-violet-500 border-violet-400 text-white'
                                  : 'border-white/25'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })}

                    {shareScope !== 'group' &&
                      additionalFriends.map((friend) => {
                        const selected = selectedUserIds.includes(friend.id);
                        return (
                          <button
                            key={friend.id}
                            type="button"
                            onClick={() => toggleUserSelection(friend.id)}
                            className={`w-full min-h-[44px] px-3 py-1.5 rounded-xl border flex items-center justify-between gap-2 text-left transition-colors ${
                              selected
                                ? 'bg-violet-500/20 border-violet-400/60'
                                : 'bg-[#120b21] border-white/10 hover:bg-white/[0.06]'
                            }`}
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={friend.avatar_url || getUserAvatarFallback(friend.handle)}
                                alt={friend.display_name}
                                referrerPolicy="no-referrer"
                                className="w-7 h-7 rounded-full object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-white truncate">
                                  {friend.display_name}
                                </div>
                                <div className="text-[10px] text-zinc-400 truncate">
                                  @{friend.handle} · Start DM
                                </div>
                              </div>
                            </div>
                            <span
                              className={`w-5 h-5 rounded-full border flex items-center justify-center shrink-0 ${
                                selected
                                  ? 'bg-violet-500 border-violet-400 text-white'
                                  : 'border-white/25'
                              }`}
                            >
                              {selected && <Check className="w-3 h-3" />}
                            </span>
                          </button>
                        );
                      })}
                  </div>

                  <input
                    type="text"
                    maxLength={140}
                    value={sendNote}
                    onChange={(e) => setSendNote(e.target.value)}
                    placeholder="Personal message to include..."
                    className="w-full min-h-[38px] px-3 rounded-xl bg-[#120b21] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-400"
                  />
                </div>
              </div>
            </div>
          </div>

          {/* STICKY FOOTER */}
          <div className="px-4 sm:px-6 py-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#090512] space-y-2 shrink-0">
            {errorMsg && (
              <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
                {errorMsg}
              </div>
            )}
            {sendSuccess && (
              <div className="text-xs text-emerald-300 bg-emerald-500/10 border border-emerald-500/25 rounded-xl px-3 py-2 font-semibold">
                {sendSuccess}
              </div>
            )}

            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={savingDraft}
                onClick={() => void persistDraft(false)}
                className="min-h-[44px] px-4 rounded-2xl bg-white/[0.07] hover:bg-white/[0.14] border border-white/12 text-xs font-bold text-white inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                {savingDraft ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Save className="w-4 h-4 text-emerald-300" />
                )}
                <span>{savedNotice ? 'Saved!' : 'Save Draft'}</span>
              </button>

              {mobileMode === 'craft' && (
                <button
                  type="button"
                  onClick={() => setMobileMode('send')}
                  className="lg:hidden flex-1 min-h-[44px] px-4 rounded-2xl bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 text-white text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap"
                >
                  <Send className="w-4 h-4" />
                  <span>Export &amp; Share</span>
                </button>
              )}

              <button
                type="button"
                disabled={
                  sending ||
                  (shareScope === 'group'
                    ? selectedGroupChats.length === 0
                    : totalSelectedRecipients === 0)
                }
                onClick={() => void handleSendToFriends()}
                className={`${
                  mobileMode === 'send' ? 'flex-1' : 'hidden lg:inline-flex'
                } min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-violet-500 via-purple-500 to-fuchsia-500 hover:brightness-110 disabled:opacity-40 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2 shadow-lg shadow-violet-950/50 whitespace-nowrap transition-all`}
              >
                {sending ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>
                  {sending
                    ? 'Sending...'
                    : shareScope === 'group'
                    ? `Send Group Card (${selectedGroupChats.length})`
                    : shareScope === 'chapter'
                    ? `Share Chapter (${totalSelectedRecipients})`
                    : totalSelectedRecipients > 0
                    ? `Send 2026 Recap (${totalSelectedRecipients})`
                    : 'Select Friends to Send'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <Recap2026ViewerModal
        recap={showPreviewViewer ? scrubRecapForSharing(cleanedPreview) : null}
        currentUserId={currentUser.id}
        viewerOwnRecap={cleanedPreview}
        onClose={() => setShowPreviewViewer(false)}
        onOverridePersonality={(pid) =>
          setDraft((prev) => (prev ? { ...prev, personalityOverrideId: pid } : prev))
        }
        onSendToFriends={(chapterId) => {
          setShowPreviewViewer(false);
          if (chapterId) {
            setShareScope('chapter');
            setSelectedShareChapter(chapterId);
          }
          setMobileMode('send');
        }}
      />
    </>
  );
}
