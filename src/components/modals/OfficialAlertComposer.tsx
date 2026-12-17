import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BellRing,
  CheckCircle2,
  Loader2,
  Megaphone,
  RefreshCw,
  Send,
  Sparkles,
  Users,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  OFFICIAL_ALERT_CATEGORIES,
  OFFICIAL_ALERT_TEMPLATES,
  OfficialAlertActionTab,
  OfficialAlertCategory,
  OfficialAlertRecord,
  canUserSendOfficialAlert,
  formatOfficialInboxDate,
} from '../../lib/officialAlerts';
import { getUserAvatarFallback } from '../../services/avatarService';
import { UserProfile } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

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

export function OfficialAlertComposer({
  mode,
  authenticatedEmail,
  onSent,
  compact = false,
}: OfficialAlertComposerProps) {
  const { currentUser, users, sendOfficialAlertBroadcast } = useApp();

  const officialSenders = useMemo(() => {
    const tagged = users.filter((u) => getUserVerificationTier(u) === 'gupshup');
    if (mode === 'admin') {
      if (currentUser && !tagged.some((u) => u.id === currentUser.id)) {
        return [...tagged, currentUser];
      }
      return tagged;
    }
    return currentUser ? [currentUser] : tagged;
  }, [currentUser, mode, users]);

  const [selectedSenderId, setSelectedSenderId] = useState<string>(() => {
    if (mode === 'official' && currentUser) return currentUser.id;
    const primaryOfficial = users.find((u) => getUserVerificationTier(u) === 'gupshup');
    return primaryOfficial?.id || currentUser?.id || '';
  });

  useEffect(() => {
    if (mode === 'official' && currentUser) {
      setSelectedSenderId(currentUser.id);
      return;
    }
    if (!officialSenders.some((u) => u.id === selectedSenderId) && officialSenders[0]) {
      setSelectedSenderId(officialSenders[0].id);
    }
  }, [currentUser, mode, officialSenders, selectedSenderId]);

  const activeSender: UserProfile | null = useMemo(
    () =>
      officialSenders.find((u) => u.id === selectedSenderId) ||
      officialSenders[0] ||
      currentUser ||
      null,
    [currentUser, officialSenders, selectedSenderId]
  );

  const [category, setCategory] = useState<OfficialAlertCategory>('feature');
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [actionTab, setActionTab] = useState<'' | OfficialAlertActionTab>('explore');
  const [ctaLabel, setCtaLabel] = useState('Open Explore');
  const [sendPush, setSendPush] = useState(true);
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successBanner, setSuccessBanner] = useState<{
    title: string;
    recipientCount: number;
    pushSentCount: number;
  } | null>(null);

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
  const categoryMeta = OFFICIAL_ALERT_CATEGORIES[category];
  const previewTitle = title.trim() || 'Your official update headline';
  const previewBody =
    message.trim() ||
    'Write a clear announcement about a new feature, release update, or important notice for all GupShup members.';
  const previewLine = `${previewTitle}: ${previewBody}`;

  const handleApplyTemplate = (tpl: (typeof OFFICIAL_ALERT_TEMPLATES)[number]) => {
    setCategory(tpl.category);
    setTitle(tpl.title);
    setMessage(tpl.message);
    setActionTab(tpl.actionTab || '');
    setCtaLabel(tpl.ctaLabel || '');
    setErrorMsg(null);
    setSuccessBanner(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canBroadcast || sending) return;
    setErrorMsg(null);
    setSuccessBanner(null);

    if (!title.trim() || !message.trim()) {
      setErrorMsg('Please enter both a headline and an announcement message.');
      return;
    }

    setSending(true);
    try {
      const res = await sendOfficialAlertBroadcast({
        senderUserId: activeSender?.id,
        category,
        title: title.trim(),
        message: message.trim(),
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
      void fetchHistory();
      onSent?.({ recipientCount: delivered, pushSentCount: pushed });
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
          Only verified GupShup Official accounts or the platform owner admin can send platform-wide alerts.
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
                Send Official Update to All Users
              </div>
              <div className="text-[11px] text-zinc-400 flex items-center gap-1.5 font-mono-num">
                <Users className="w-3 h-3 text-emerald-400 shrink-0" />
                <span>Reaches {recipientEstimate} member chat inboxes + notification bell</span>
              </div>
            </div>
          </div>
        </div>

        {/* Sender Picker (for Admin Console when multiple official accounts exist) */}
        {mode === 'admin' && officialSenders.length > 0 && (
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
              Send From Official Account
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
        )}

        {/* Quick Templates */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
            <Sparkles className="w-3 h-3 text-fuchsia-400" />
            <span>Quick Templates</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {OFFICIAL_ALERT_TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tpl)}
                className="min-h-[34px] px-2.5 py-1 rounded-lg bg-[#06070c] hover:bg-white/[0.06] border border-white/[0.08] text-[11px] font-semibold text-zinc-200 transition-colors"
              >
                {tpl.title.split(' ').slice(0, 3).join(' ')}…
              </button>
            ))}
          </div>
        </div>

        {/* Category Selector */}
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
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
                  className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                    active
                      ? `${meta.surfaceClass} text-white`
                      : 'bg-[#06070c] border-white/[0.08] text-zinc-400 hover:text-zinc-200'
                  }`}
                >
                  <span className={`w-1.5 h-1.5 rounded-full ${meta.dotClass}`} />
                  <span className="truncate">{meta.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Headline */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="official-alert-title" className="font-semibold uppercase tracking-wider text-zinc-400">
              Headline
            </label>
            <span className="font-mono-num text-zinc-500">{title.length}/100</span>
          </div>
          <input
            id="official-alert-title"
            type="text"
            maxLength={100}
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Floating Profile Notes & New Chat Themes are live"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070c] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500"
          />
        </div>

        {/* Message Body */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-[11px]">
            <label htmlFor="official-alert-body" className="font-semibold uppercase tracking-wider text-zinc-400">
              Announcement Message
            </label>
            <span className="font-mono-num text-zinc-500">{message.length}/1000</span>
          </div>
          <textarea
            id="official-alert-body"
            rows={4}
            maxLength={1000}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Explain what is new, how users can try it, or share important release notes..."
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#06070c] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-emerald-500 resize-none"
          />
        </div>

        {/* Optional CTA Button */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1.5">
            <label className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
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
                    className={`min-h-[34px] px-2.5 rounded-lg border text-xs font-semibold transition-colors ${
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
              <label htmlFor="official-alert-cta" className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
                Button Label
              </label>
              <input
                id="official-alert-cta"
                type="text"
                maxLength={36}
                value={ctaLabel}
                onChange={(e) => setCtaLabel(e.target.value)}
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
                Notifies subscribed users even when GupShup is in the background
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
              <div className="text-emerald-200/85 font-mono-num">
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
          disabled={sending || !title.trim() || !message.trim()}
          className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-500 hover:brightness-105 text-zinc-950 text-xs font-extrabold flex items-center justify-center gap-2 disabled:opacity-50 active:scale-[0.99] transition-all"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
          <span>
            {sending
              ? 'Broadcasting to all users...'
              : `Broadcast Official Alert (${recipientEstimate} users)`}
          </span>
        </button>
      </form>

      {/* Right Column: Live WhatsApp-Style Preview + Recent History */}
      <div className={`${compact ? '' : 'xl:col-span-5'} space-y-4`}>
        {/* Live Inbox & Bubble Preview */}
        <div className="rounded-2xl bg-[#0b0e17] border border-white/[0.08] p-4 space-y-3">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
            Live User Preview
          </div>

          {/* WhatsApp-style Chat Row Preview */}
          <div className="rounded-2xl bg-[#09090b] border border-white/10 p-3 flex items-center gap-3">
            <img
              src={
                activeSender?.avatar_url ||
                getUserAvatarFallback(activeSender?.handle || 'gupshup_official')
              }
              alt={activeSender?.display_name || 'GupShup'}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-full object-cover border border-emerald-400/35 shrink-0"
            />
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-sm font-bold text-white truncate flex items-center gap-1.5">
                  <span className="truncate">{activeSender?.display_name || 'GupShup'}</span>
                  <VerificationBadge tier="gupshup" size="xs" />
                </span>
                <span className="text-[11px] font-mono-num text-emerald-400 font-semibold shrink-0">
                  {formatOfficialInboxDate(new Date(Date.now() - 86400000 * 2).toISOString())}
                </span>
              </div>
              <div className="flex items-center justify-between gap-2 mt-0.5">
                <span className="text-xs text-zinc-200 font-semibold truncate">{previewLine}</span>
                <span className="px-2 min-w-[20px] h-5 rounded-full bg-emerald-500 text-zinc-950 text-[11px] font-extrabold flex items-center justify-center font-mono-num shrink-0">
                  1
                </span>
              </div>
            </div>
          </div>

          {/* Message Bubble Preview */}
          <div className="rounded-2xl bg-[#161824] border border-white/10 p-3.5 space-y-2">
            <div className="flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider">
              <span className={`w-1.5 h-1.5 rounded-full ${categoryMeta.dotClass}`} />
              <span className={categoryMeta.accentText}>{categoryMeta.kicker}</span>
              <span className="text-zinc-400 font-medium normal-case tracking-normal">
                · Official GupShup Update
              </span>
            </div>
            <div className="text-sm font-extrabold text-white leading-snug">{previewTitle}</div>
            <div className="text-xs text-zinc-200 leading-relaxed whitespace-pre-wrap">
              {previewBody}
            </div>
            {actionTab && (
              <div className="pt-1">
                <div className="min-h-[36px] px-3 py-1.5 rounded-xl bg-white/12 border border-white/15 text-xs font-bold text-white flex items-center justify-center gap-1.5">
                  <span>{ctaLabel.trim() || 'Open Section'}</span>
                  <ArrowUpRight className="w-3.5 h-3.5" />
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Recent Broadcast History */}
        <div className="rounded-2xl bg-[#0b0e17] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-zinc-400">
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
                      <span className={`font-bold uppercase tracking-wider ${cat.accentText}`}>
                        {cat.kicker}
                      </span>
                      <span className="font-mono-num text-zinc-500">
                        {new Date(item.createdAt).toLocaleDateString()} · {item.recipientCount} users
                      </span>
                    </div>
                    <div className="text-xs font-bold text-white truncate">{item.title}</div>
                    <div className="text-[11px] text-zinc-400 line-clamp-2">{item.message}</div>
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
