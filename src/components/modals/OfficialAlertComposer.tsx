import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  BellRing,
  Bold,
  CheckCircle2,
  Code2,
  ImagePlus,
  List,
  Loader2,
  Megaphone,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  Sparkles,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isOwnerAdminEmail } from '../../lib/admin';
import {
  getAlertPollReactionKey,
  isAlertPollReactionKey,
  isOfficialAlertSenderEligible,
  OFFICIAL_ALERT_CATEGORIES,
  OFFICIAL_ALERT_TEMPLATES,
  OfficialAlertActionTab,
  OfficialAlertCategory,
  OfficialAlertHighlight,
  OfficialAlertMeta,
  OfficialAlertRecord,
  canUserSendOfficialAlert,
  formatOfficialInboxDate,
} from '../../lib/officialAlerts';
import { getUserAvatarFallback } from '../../services/avatarService';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { UserProfile } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { OfficialAlertCard } from '../chat/OfficialAlertCard';

interface OfficialAlertComposerProps {
  mode: 'admin' | 'official';
  authenticatedEmail?: string;
  onSent?: (result: { recipientCount: number; pushSentCount: number }) => void;
  compact?: boolean;
}

const ACTION_TAB_OPTIONS: { id: '' | OfficialAlertActionTab; label: string; defaultCta: string }[] = [
  { id: '', label: 'None', defaultCta: '' },
  { id: 'chats', label: 'Chats', defaultCta: 'Open Chats' },
  { id: 'sparks', label: 'Sparks', defaultCta: 'View Sparks' },
  { id: 'explore', label: 'Explore', defaultCta: 'Open Explore' },
  { id: 'profile', label: 'Profile', defaultCta: 'Open Profile' },
];

const QUICK_INSERT_EMOJIS = ['✨', '🚀', '🔥', '🔒', '🎵'];

export function OfficialAlertComposer({
  mode,
  authenticatedEmail,
  onSent,
  compact = false,
}: OfficialAlertComposerProps) {
  const { currentUser, users, sendOfficialAlertBroadcast, setUserVerificationTier } = useApp();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const isOwner = isOwnerAdminEmail(authenticatedEmail || currentUser?.email);

  const officialSenders = useMemo(() => {
    const tagged = users.filter((u) => isOfficialAlertSenderEligible(u));
    if (
      currentUser &&
      isOfficialAlertSenderEligible(currentUser) &&
      !tagged.some((u) => u.id === currentUser.id)
    ) {
      return [currentUser, ...tagged];
    }
    return tagged;
  }, [currentUser, users]);

  const [selectedSenderId, setSelectedSenderId] = useState<string>(() => {
    if (mode === 'official' && currentUser && isOfficialAlertSenderEligible(currentUser)) {
      return currentUser.id;
    }
    const primaryOfficial = users.find((u) => isOfficialAlertSenderEligible(u));
    return primaryOfficial?.id || '';
  });
  const [promoteCandidateId, setPromoteCandidateId] = useState<string>('');
  const [promotingSender, setPromotingSender] = useState(false);

  useEffect(() => {
    if (mode === 'official' && currentUser && isOfficialAlertSenderEligible(currentUser)) {
      setSelectedSenderId(currentUser.id);
      return;
    }
    if (!officialSenders.some((u) => u.id === selectedSenderId)) {
      setSelectedSenderId(officialSenders[0]?.id || '');
    }
  }, [currentUser, mode, officialSenders, selectedSenderId]);

  useEffect(() => {
    if (officialSenders.length === 0 && !promoteCandidateId && users.length > 0) {
      const preferred =
        users.find((u) => /tashaan|gupshup/i.test(u.handle) || /tashaan|gupshup/i.test(u.display_name)) ||
        users[0];
      if (preferred) setPromoteCandidateId(preferred.id);
    }
  }, [officialSenders.length, promoteCandidateId, users]);

  const activeSender: UserProfile | null = useMemo(
    () => officialSenders.find((u) => u.id === selectedSenderId) || officialSenders[0] || null,
    [officialSenders, selectedSenderId]
  );
  const hasEligibleSender = Boolean(activeSender && isOfficialAlertSenderEligible(activeSender));

  const defaultTemplate = OFFICIAL_ALERT_TEMPLATES[0];
  const [category, setCategory] = useState<OfficialAlertCategory>(defaultTemplate?.category || 'feature');
  const [title, setTitle] = useState(defaultTemplate?.title || '');
  const [message, setMessage] = useState(defaultTemplate?.message || '');
  const [bannerUrl, setBannerUrl] = useState('');
  const [uploadingBanner, setUploadingBanner] = useState(false);
  const [highlights, setHighlights] = useState<OfficialAlertHighlight[]>(
    () => defaultTemplate?.highlights?.map((h) => ({ ...h })) || []
  );
  const [pollEnabled, setPollEnabled] = useState(
    Boolean(defaultTemplate?.pollQuestion && (defaultTemplate?.pollOptions?.length || 0) >= 2)
  );
  const [pollQuestion, setPollQuestion] = useState(defaultTemplate?.pollQuestion || '');
  const [pollOptions, setPollOptions] = useState<string[]>(
    () => (defaultTemplate?.pollOptions?.length ? [...defaultTemplate.pollOptions] : ['', ''])
  );
  const [actionTab, setActionTab] = useState<'' | OfficialAlertActionTab>(
    defaultTemplate?.actionTab || 'profile'
  );
  const [ctaLabel, setCtaLabel] = useState(defaultTemplate?.ctaLabel || 'Open Profile');
  const [sendPush, setSendPush] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<{
    title: string;
    recipientCount: number;
    pushSentCount: number;
  } | null>(null);

  // Interactive local state for the live preview card
  const [previewReactions, setPreviewReactions] = useState<Record<string, string[]>>({
    '🔥': ['preview_sample_1', 'preview_sample_2'],
    '👏': ['preview_sample_3'],
  });

  const [history, setHistory] = useState<OfficialAlertRecord[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(false);

  const fetchHistory = useCallback(async () => {
    setLoadingHistory(true);
    try {
      const res = await fetch('/api/official-alerts/history');
      if (res.ok) {
        const data = (await res.json()) as { broadcasts?: OfficialAlertRecord[] };
        setHistory(Array.isArray(data.broadcasts) ? data.broadcasts : []);
      }
    } catch {
      // Keep cached history when offline
    } finally {
      setLoadingHistory(false);
    }
  }, []);

  useEffect(() => {
    void fetchHistory();
  }, [fetchHistory]);

  const recipientEstimate = useMemo(() => {
    if (!activeSender) return Math.max(0, users.length - 1);
    return users.filter((u) => u.id !== activeSender.id).length;
  }, [activeSender, users]);

  const canBroadcast = canUserSendOfficialAlert(currentUser, authenticatedEmail);
  const previewTitle = title.trim() || '24h Music Notes & Interactive Cards';
  const previewBody =
    message.trim() ||
    'Share richer updates using **bold highlights**, clean bullet lists:\n- Tap any card item below to expand tips\n- Vote directly in the feedback poll';
  const previewLine = `${previewTitle}: ${previewBody.replace(/[*`]/g, '')}`;

  const cleanPreviewHighlights = useMemo(
    () => highlights.filter((h) => h.title.trim().length > 0).slice(0, 4),
    [highlights]
  );

  const cleanPreviewPollOptions = useMemo(
    () =>
      pollEnabled
        ? pollOptions.map((o) => o.trim()).filter(Boolean).slice(0, 4)
        : [],
    [pollEnabled, pollOptions]
  );

  const previewMeta: OfficialAlertMeta = useMemo(
    () => ({
      alertId: 'preview',
      category,
      title: previewTitle,
      ...(bannerUrl.trim() ? { bannerUrl: bannerUrl.trim() } : {}),
      ...(cleanPreviewHighlights.length > 0 ? { highlights: cleanPreviewHighlights } : {}),
      ...(pollEnabled && pollQuestion.trim() && cleanPreviewPollOptions.length >= 2
        ? { pollQuestion: pollQuestion.trim(), pollOptions: cleanPreviewPollOptions }
        : {}),
      ...(actionTab ? { actionTab, ctaLabel: ctaLabel.trim() || 'Open Section' } : {}),
      sentAt: new Date().toISOString(),
    }),
    [
      actionTab,
      bannerUrl,
      category,
      cleanPreviewHighlights,
      cleanPreviewPollOptions,
      ctaLabel,
      pollEnabled,
      pollQuestion,
      previewTitle,
    ]
  );

  const insertFormatting = (prefix: string, suffix = '', fallbackText = '') => {
    const el = textareaRef.current;
    if (!el) {
      setMessage((prev) => `${prev}${prefix}${fallbackText}${suffix}`.slice(0, 1000));
      return;
    }
    const start = el.selectionStart ?? message.length;
    const end = el.selectionEnd ?? message.length;
    const selected = message.slice(start, end) || fallbackText;
    const needsNewline = prefix === '\n- ' && start > 0 && message[start - 1] !== '\n';
    const actualPrefix = needsNewline ? '\n- ' : prefix === '\n- ' ? '- ' : prefix;
    const nextValue = (
      message.slice(0, start) +
      actualPrefix +
      selected +
      suffix +
      message.slice(end)
    ).slice(0, 1000);
    setMessage(nextValue);
    window.requestAnimationFrame(() => {
      el.focus();
      const pos = Math.min(nextValue.length, start + actualPrefix.length + selected.length + suffix.length);
      el.setSelectionRange(pos, pos);
    });
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setUploadingBanner(true);
    setErrorMsg(null);
    try {
      const url = await uploadImageToCloudinary(file, { maxWidth: 1200, maxHeight: 720 });
      setBannerUrl(url);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not upload cover image.');
    } finally {
      setUploadingBanner(false);
    }
  };

  const handleApplyTemplate = (tpl: (typeof OFFICIAL_ALERT_TEMPLATES)[number]) => {
    setCategory(tpl.category);
    setTitle(tpl.title);
    setMessage(tpl.message);
    setHighlights(tpl.highlights ? tpl.highlights.map((h) => ({ ...h })) : []);
    if (tpl.pollQuestion && tpl.pollOptions && tpl.pollOptions.length >= 2) {
      setPollEnabled(true);
      setPollQuestion(tpl.pollQuestion);
      setPollOptions([...tpl.pollOptions]);
    } else {
      setPollEnabled(false);
      setPollQuestion('');
      setPollOptions(['', '']);
    }
    setActionTab(tpl.actionTab || '');
    setCtaLabel(tpl.ctaLabel || '');
    setErrorMsg(null);
    setSuccessBanner(null);
  };

  const handleAddHighlight = () => {
    if (highlights.length >= 4) return;
    setHighlights((prev) => [
      ...prev,
      { id: `hl_${Date.now()}_${prev.length}`, title: '', detail: '' },
    ]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canBroadcast || sending) return;
    setErrorMsg(null);
    setSuccessBanner(null);

    if (!activeSender || !isOfficialAlertSenderEligible(activeSender)) {
      setErrorMsg(
        'Select an account with our special Tashaan Official badge. Regular blue-tick verified IDs cannot send official alerts.'
      );
      return;
    }

    if (!title.trim() || !message.trim()) {
      setErrorMsg('Please enter both a headline and an announcement message.');
      return;
    }

    if (pollEnabled && (!pollQuestion.trim() || cleanPreviewPollOptions.length < 2)) {
      setErrorMsg('Add a poll question and at least 2 options, or turn off the poll.');
      return;
    }

    if (
      [
        title,
        message,
        ctaLabel,
        pollQuestion,
        ...pollOptions,
        ...highlights.map((h) => `${h.title} ${h.detail || ''}`),
      ].some((v) => containsRestrictedEmoji(v))
    ) {
      setErrorMsg(RESTRICTED_EMOJI_ERROR);
      notifyRestrictedEmoji();
      return;
    }

    setSending(true);
    try {
      const res = await sendOfficialAlertBroadcast({
        senderUserId: activeSender.id,
        category,
        title: title.trim(),
        message: message.trim(),
        bannerUrl: bannerUrl.trim() || undefined,
        highlights: cleanPreviewHighlights,
        pollQuestion: pollEnabled ? pollQuestion.trim() : undefined,
        pollOptions: pollEnabled ? cleanPreviewPollOptions : undefined,
        actionTab: actionTab || undefined,
        ctaLabel: actionTab ? ctaLabel.trim() || undefined : undefined,
        sendPush,
      });

      if (!res.ok) {
        setErrorMsg(res.error || 'Could not deliver official broadcast.');
        return;
      }

      const delivered = res.recipientCount ?? recipientEstimate;
      const pushed = res.pushSentCount ?? 0;
      setSuccessBanner({
        title: title.trim(),
        recipientCount: delivered,
        pushSentCount: pushed,
      });
      setTitle('');
      setMessage('');
      setBannerUrl('');
      setHighlights([]);
      setPollEnabled(false);
      setPollQuestion('');
      setPollOptions(['', '']);
      void fetchHistory();
      try {
        onSent?.({ recipientCount: delivered, pushSentCount: pushed });
      } catch {
        // Non-fatal callback error after successful broadcast
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to deliver official broadcast.');
    } finally {
      setSending(false);
    }
  };

  if (!canBroadcast) {
    return (
      <div className="rounded-2xl bg-[#0b0e17] border border-white/10 p-6 text-center space-y-2">
        <Megaphone className="w-7 h-7 text-zinc-500 mx-auto" />
        <div className="text-sm font-bold text-white">Official Broadcast Access Required</div>
        <p className="text-xs text-zinc-400">
          Only verified Tashaan Official accounts or the platform owner admin can send platform-wide alerts.
        </p>
      </div>
    );
  }

  return (
    <div className={`grid gap-5 ${compact ? 'grid-cols-1' : 'grid-cols-1 xl:grid-cols-12'}`}>
      {/* Composer Form */}
      <form
        onSubmit={handleSubmit}
        className={`${
          compact ? '' : 'xl:col-span-7'
        } rounded-2xl bg-[#0b0e17] border border-white/[0.08] p-4 sm:p-5 space-y-4`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-white/[0.07]">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-emerald-500/15 border border-emerald-500/35 flex items-center justify-center shrink-0">
              <Megaphone className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="min-w-0">
              <div className="text-sm font-bold text-white truncate">
                Create Interactive Official Alert
              </div>
              <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 font-mono tabular-nums">
                <Users className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>Reaches {recipientEstimate} member chat inboxes + notification bell</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sender Picker / Special Badge Guard */}
        {officialSenders.length === 0 ? (
          <div className="rounded-xl bg-amber-500/10 border border-amber-400/30 p-3.5 space-y-2.5">
            <div className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
              <div className="space-y-1 min-w-0">
                <div className="text-xs font-bold text-amber-200">
                  Special Tashaan Official Badge Required
                </div>
                <p className="text-[11px] text-amber-100/80 leading-relaxed">
                  Only accounts holding our special Tashaan Official badge can send official alerts.
                  Regular blue-tick accounts are verified users only and cannot be used as official
                  senders.
                </p>
              </div>
            </div>
            {isOwner && users.length > 0 && (
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                <select
                  value={promoteCandidateId}
                  onChange={(e) => setPromoteCandidateId(e.target.value)}
                  className="flex-1 min-h-[38px] px-2.5 rounded-lg bg-[#06070c] border border-white/15 text-xs text-white focus:outline-none focus:border-fuchsia-400"
                >
                  {users.map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.display_name} (@{u.handle})
                      {u.is_verified ? ' · Blue Tick' : ''}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  disabled={!promoteCandidateId || promotingSender}
                  onClick={async () => {
                    if (!promoteCandidateId || promotingSender) return;
                    setPromotingSender(true);
                    setErrorMsg(null);
                    try {
                      await setUserVerificationTier(promoteCandidateId, 'gupshup');
                      setSelectedSenderId(promoteCandidateId);
                    } finally {
                      setPromotingSender(false);
                    }
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded-lg bg-gradient-to-r from-fuchsia-500 to-violet-600 text-white text-xs font-bold whitespace-nowrap disabled:opacity-50"
                >
                  {promotingSender ? 'Assigning...' : 'Grant Special Official Badge'}
                </button>
              </div>
            )}
          </div>
        ) : (
          mode === 'admin' && (
            <div className="space-y-1.5">
              <label className="text-[11px] font-semibold text-zinc-400">
                Send From Official Account (Special Badge Only)
              </label>
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5">
                {officialSenders.map((u) => {
                  const selected = activeSender?.id === u.id;
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => setSelectedSenderId(u.id)}
                      className={`min-h-[42px] px-3 py-1.5 rounded-xl border flex items-center gap-2 shrink-0 transition-all ${
                        selected
                          ? 'bg-emerald-500/15 border-emerald-400/50 text-white'
                          : 'bg-[#06070c] border-white/[0.08] text-zinc-300 hover:bg-white/[0.04]'
                      }`}
                    >
                      <img
                        src={u.avatar_url || getUserAvatarFallback(u.handle)}
                        alt={u.display_name}
                        referrerPolicy="no-referrer"
                        className="w-6 h-6 rounded-full object-cover shrink-0"
                      />
                      <span className="text-xs font-bold whitespace-nowrap">{u.display_name}</span>
                      <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                    </button>
                  );
                })}
              </div>
            </div>
          )
        )}

        {/* Quick Templates */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-zinc-400 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-fuchsia-400" />
            <span>Interactive Templates</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {OFFICIAL_ALERT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tpl)}
                className="min-h-[36px] px-3 py-1 rounded-lg bg-[#06070c] hover:bg-white/[0.06] border border-white/[0.08] text-[11px] font-semibold text-zinc-200 transition-colors whitespace-nowrap"
              >
                {tpl.title.split(' ').slice(0, 3).join(' ')}…
              </button>
            ))}
          </div>
        </div>

        {/* Category Selector */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold text-zinc-400">
            Update Category
          </label>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
            {(Object.keys(OFFICIAL_ALERT_CATEGORIES) as OfficialAlertCategory[]).map((catId) => {
              const meta = OFFICIAL_ALERT_CATEGORIES[catId];
              const active = category === catId;
              return (
                <button
                  key={catId}
                  type="button"
                  onClick={() => setCategory(catId)}
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all whitespace-nowrap ${
                    active
                      ? `${meta.surfaceClass} text-white`
                      : 'bg-[#06070c] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className="truncate">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Headline + Optional Cover Banner */}
        <div className="space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <label htmlFor="official-alert-title" className="font-semibold text-zinc-400">
                Headline
              </label>
              <span className="font-mono tabular-nums text-zinc-500">{title.length}/100</span>
            </div>
            <input
              id="official-alert-title"
              type="text"
              maxLength={100}
              value={title}
              onChange={(e) => setTitle(sanitizeRestrictedInput(e.target.value).value)}
              placeholder="e.g. Disappearing Messages & 24h Note Likes are live"
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070c] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="cursor-pointer min-h-[38px] px-3 py-1.5 rounded-xl bg-[#06070c] hover:bg-white/[0.05] border border-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1.5 transition-colors">
              {uploadingBanner ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-emerald-400" />
              ) : (
                <ImagePlus className="w-3.5 h-3.5 text-emerald-400" />
              )}
              <span>{bannerUrl ? 'Change Cover Image' : 'Add Cover Image (Optional)'}</span>
              <input
                type="file"
                accept="image/*"
                onChange={handleBannerUpload}
                className="hidden"
              />
            </label>
            {bannerUrl && (
              <button
                type="button"
                onClick={() => setBannerUrl('')}
                className="min-h-[38px] px-2.5 py-1.5 rounded-xl bg-rose-500/10 border border-rose-500/25 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 inline-flex items-center gap-1"
              >
                <X className="w-3.5 h-3.5" />
                <span>Remove Cover</span>
              </button>
            )}
          </div>
        </div>

        {/* Rich Formatted Message Body */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2 text-[11px]">
            <label htmlFor="official-alert-body" className="font-semibold text-zinc-400">
              Rich Announcement Text
            </label>
            <span className="font-mono tabular-nums text-zinc-500">{message.length}/1000</span>
          </div>

          {/* Formatting Toolbar */}
          <div className="flex items-center gap-1 flex-wrap p-1.5 rounded-xl bg-[#06070c] border border-white/[0.08]">
            <button
              type="button"
              onClick={() => insertFormatting('**', '**', 'bold text')}
              title="Bold"
              className="min-h-[32px] px-2.5 rounded-lg hover:bg-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1"
            >
              <Bold className="w-3.5 h-3.5" />
              <span>Bold</span>
            </button>
            <button
              type="button"
              onClick={() => insertFormatting('\n- ', '', 'New highlight')}
              title="Bullet point"
              className="min-h-[32px] px-2.5 rounded-lg hover:bg-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1"
            >
              <List className="w-3.5 h-3.5" />
              <span>Bullet</span>
            </button>
            <button
              type="button"
              onClick={() => insertFormatting('`', '`', 'tag')}
              title="Inline badge highlight"
              className="min-h-[32px] px-2.5 rounded-lg hover:bg-white/10 text-xs font-semibold text-zinc-200 inline-flex items-center gap-1"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Highlight</span>
            </button>
            <div className="flex items-center gap-0.5 ml-auto">
              {QUICK_INSERT_EMOJIS.map((em) => (
                <button
                  key={em}
                  type="button"
                  onClick={() => insertFormatting(em, ' ')}
                  className="w-8 h-8 rounded-lg hover:bg-white/10 text-sm flex items-center justify-center"
                >
                  {em}
                </button>
              ))}
            </div>
          </div>

          <textarea
            ref={textareaRef}
            id="official-alert-body"
            rows={4}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(sanitizeRestrictedInput(e.target.value).value)}
            placeholder="Use **bold**, `highlights`, or `- bullet points` to make updates easy to scan..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070c] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 resize-none"
          />
        </div>

        {/* Interactive Feature Highlights Builder */}
        <div className="rounded-xl bg-[#06070c] border border-white/[0.08] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="text-xs font-bold text-white">Interactive Expandable Tips</div>
              <div className="text-[11px] text-zinc-400">
                Users can tap each item inside the message card to reveal details.
              </div>
            </div>
            {highlights.length < 4 && (
              <button
                type="button"
                onClick={handleAddHighlight}
                className="min-h-[34px] px-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1 shrink-0"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Tip</span>
              </button>
            )}
          </div>

          {highlights.length > 0 && (
            <div className="space-y-2">
              {highlights.map((hl, idx) => (
                <div
                  key={hl.id}
                  className="rounded-xl bg-[#111420] border border-white/[0.08] p-2.5 space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      maxLength={72}
                      value={hl.title}
                      onChange={(e) =>
                        setHighlights((prev) =>
                          prev.map((item, i) =>
                            i === idx ? { ...item, title: sanitizeRestrictedInput(e.target.value).value } : item
                          )
                        )
                      }
                      placeholder={`Tip ${idx + 1} title (e.g. How to lock a chat)`}
                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-[#06070c] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setHighlights((prev) => prev.filter((_, i) => i !== idx))
                      }
                      aria-label="Remove tip"
                      className="w-8 h-8 rounded-lg text-zinc-400 hover:text-rose-400 hover:bg-rose-500/10 flex items-center justify-center shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <input
                    type="text"
                    maxLength={180}
                    value={hl.detail || ''}
                    onChange={(e) =>
                      setHighlights((prev) =>
                        prev.map((item, i) =>
                          i === idx ? { ...item, detail: sanitizeRestrictedInput(e.target.value).value } : item
                        )
                      )
                    }
                    placeholder="Expandable explanation shown when tapped..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-[#06070c] border border-white/10 text-xs text-zinc-200 placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Interactive Quick Poll Builder */}
        <div className="rounded-xl bg-[#06070c] border border-white/[0.08] p-3.5 space-y-2.5">
          <label className="flex items-center justify-between gap-3 cursor-pointer">
            <div className="flex items-center gap-2 min-w-0">
              <BarChart3 className="w-4 h-4 text-fuchsia-400 shrink-0" />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">Attach Interactive Feedback Poll</div>
                <div className="text-[11px] text-zinc-400">
                  Let users vote directly inside your announcement card.
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={pollEnabled}
              onChange={(e) => setPollEnabled(e.target.checked)}
              className="w-4 h-4 accent-fuchsia-500 shrink-0"
            />
          </label>

          {pollEnabled && (
            <div className="space-y-2 pt-1 border-t border-white/[0.06]">
              <input
                type="text"
                maxLength={120}
                value={pollQuestion}
                onChange={(e) => setPollQuestion(sanitizeRestrictedInput(e.target.value).value)}
                placeholder="Poll question (e.g. Which feature should we launch next?)"
                className="w-full px-3 py-2 rounded-lg bg-[#111420] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
              />
              <div className="space-y-1.5">
                {pollOptions.map((opt, idx) => (
                  <div key={idx} className="flex items-center gap-1.5">
                    <input
                      type="text"
                      maxLength={48}
                      value={opt}
                      onChange={(e) =>
                        setPollOptions((prev) =>
                          prev.map((val, i) => (i === idx ? sanitizeRestrictedInput(e.target.value).value : val))
                        )
                      }
                      placeholder={`Option ${idx + 1}`}
                      className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#111420] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                    />
                    {pollOptions.length > 2 && (
                      <button
                        type="button"
                        onClick={() =>
                          setPollOptions((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="Remove poll option"
                        className="w-8 h-8 rounded-lg text-zinc-400 hover:text-rose-400 flex items-center justify-center shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
              {pollOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setPollOptions((prev) => [...prev, ''])}
                  className="text-xs font-semibold text-fuchsia-300 hover:text-fuchsia-200 inline-flex items-center gap-1"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Add option</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Optional CTA Button */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold text-zinc-400">
              Action Button Destination
            </label>
            <div className="flex flex-wrap gap-1.5">
              {ACTION_TAB_OPTIONS.map((opt) => {
                const active = actionTab === opt.id;
                return (
                  <button
                    key={opt.id || 'none'}
                    type="button"
                    onClick={() => {
                      setActionTab(opt.id);
                      if (opt.id) setCtaLabel(opt.defaultCta);
                      else setCtaLabel('');
                    }}
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-violet-600/25 border-violet-400/50 text-white'
                        : 'bg-[#06070c] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {actionTab && (
            <div className="space-y-1.5">
              <label htmlFor="official-alert-cta" className="text-[11px] font-semibold text-zinc-400">
                Button Label
              </label>
              <input
                id="official-alert-cta"
                type="text"
                maxLength={36}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(sanitizeRestrictedInput(e.target.value).value)}
                placeholder="Open Explore"
                className="w-full px-3 py-2 rounded-xl bg-[#06070c] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
            </div>
          )}
        </div>

        {/* Web Push Toggle */}
        <label className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-[#06070c] border border-white/[0.08] cursor-pointer">
          <div className="flex items-center gap-2.5 min-w-0">
            <BellRing className="w-4 h-4 text-emerald-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">Also Send Web Push Notification</div>
              <div className="text-[11px] text-zinc-400 truncate">
                Notifies subscribed users even when Tashaan is in the background
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={sendPush}
            onChange={(e) => setSendPush(e.target.checked)}
            className="w-4 h-4 accent-emerald-500 shrink-0"
          />
        </label>

        {errorMsg && (
          <div className="px-3.5 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs text-rose-200">
            {errorMsg}
          </div>
        )}

        {successBanner && (
          <div className="px-3.5 py-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-xs text-emerald-100 flex items-start gap-2.5">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="space-y-0.5">
              <div className="font-bold">Official Alert Delivered: “{successBanner.title}”</div>
              <div className="text-emerald-200/85 font-mono tabular-nums">
                Sent to {successBanner.recipientCount} user chat{' '}
                {successBanner.recipientCount === 1 ? 'inbox' : 'inboxes'}
                {successBanner.pushSentCount > 0
                  ? ` · ${successBanner.pushSentCount} web push sent`
                  : ''}
              </div>
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={!hasEligibleSender || sending || !title.trim() || !message.trim()}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-all"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>
            {sending
              ? 'Broadcasting to all users...'
              : `Broadcast Interactive Alert (${recipientEstimate} users)`}
          </span>
        </button>
      </form>

      {/* Right Column: Interactive Live Card Preview + Recent History */}
      <div className={`${compact ? '' : 'xl:col-span-5'} space-y-4`}>
        <div className="rounded-2xl bg-[#0b0e17] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-zinc-400">
            <span>Interactive Card Preview</span>
            <span className="text-zinc-500">Tap tips, poll, or reactions</span>
          </div>

          {/* Chat List Row Preview */}
          <div className="rounded-2xl bg-[#09090b] border border-white/10 p-3 flex items-center gap-3">
            <img
              src={
                activeSender?.avatar_url ||
                getUserAvatarFallback(activeSender?.handle || 'tashaan_official')
              }
              alt={activeSender?.display_name || 'Tashaan'}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-emerald-400/35 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                  <span className="truncate">{activeSender?.display_name || 'Tashaan'}</span>
                  <VerificationBadge
                    tier={activeSender ? getUserVerificationTier(activeSender) : 'gupshup'}
                    size="xs"
                  />
                </span>
                <span className="text-[11px] font-mono tabular-nums text-emerald-400 font-semibold shrink-0">
                  {formatOfficialInboxDate(new Date().toISOString())}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="text-xs text-zinc-200 font-semibold truncate">{previewLine}</span>
                <span className="px-2 min-w-[20px] h-5 rounded-full bg-emerald-500 text-zinc-950 text-[11px] font-extrabold flex items-center justify-center font-mono tabular-nums shrink-0">
                  1
                </span>
              </div>
            </div>
          </div>

          {/* Interactive Card Preview */}
          <OfficialAlertCard
            alert={previewMeta}
            bodyText={previewBody}
            reactions={previewReactions}
            currentUserId={currentUser?.id || 'preview_me'}
            previewMode
            onToggleReaction={(emoji) => {
              const uid = currentUser?.id || 'preview_me';
              setPreviewReactions((prev) => {
                const list = prev[emoji] || [];
                const next = list.includes(uid)
                  ? list.filter((id) => id !== uid)
                  : [...list, uid];
                return { ...prev, [emoji]: next };
              });
            }}
            onVotePollOption={(idx) => {
              const uid = currentUser?.id || 'preview_me';
              const targetKey = getAlertPollReactionKey(idx);
              setPreviewReactions((prev) => {
                const next = { ...prev };
                const already = (next[targetKey] || []).includes(uid);
                for (const k of Object.keys(next)) {
                  if (isAlertPollReactionKey(k)) {
                    next[k] = (next[k] || []).filter((id) => id !== uid);
                  }
                }
                if (!already) {
                  next[targetKey] = [...(next[targetKey] || []), uid];
                }
                return next;
              });
            }}
          />
        </div>

        {/* Recent Broadcast History */}
        <div className="rounded-2xl bg-[#0b0e17] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold text-zinc-400">
              Recent Broadcasts ({history.length})
            </span>
            <button
              type="button"
              onClick={() => void fetchHistory()}
              disabled={loadingHistory}
              aria-label="Refresh broadcast history"
              className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] disabled:opacity-40"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loadingHistory ? 'animate-spin' : ''}`} />
            </button>
          </div>

          {history.length === 0 ? (
            <p className="text-xs text-zinc-500 py-4 text-center">
              No official broadcasts sent from this server yet.
            </p>
          ) : (
            <div className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
              {history.slice(0, 10).map((item) => {
                const cat = OFFICIAL_ALERT_CATEGORIES[item.category];
                return (
                  <div
                    key={item.id}
                    className="rounded-xl bg-[#06070c] border border-white/[0.07] p-3 space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2 text-[10px]">
                      <span className={`font-semibold ${cat.accentText}`}>
                        {cat.label}
                      </span>
                      <span className="font-mono tabular-nums text-zinc-500">
                        {new Date(item.createdAt).toLocaleDateString()} · {item.recipientCount} users
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">{item.title}</div>
                    <div className="text-[11px] text-zinc-400 line-clamp-2">
                      {item.message.replace(/[*`]/g, '')}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
