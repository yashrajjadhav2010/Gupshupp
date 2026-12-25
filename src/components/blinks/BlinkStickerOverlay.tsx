import React, { useEffect, useState } from 'react';
import {
  BarChart3,
  Bell,
  BellRing,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  EyeOff,
  HelpCircle,
  Layers,
  Link2,
  MessageSquare,
  Plus,
  Send,
  X,
} from 'lucide-react';
import {
  BlinkAddYoursChainSeed,
  BlinkSticker,
  getBlinkAddYoursEntries,
  getUrlDisplayHost,
  normalizeStickerHttpUrl,
} from '../../lib/blinkExtras';
import { FollowingLookup } from '../../lib/privacy';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserAvatarFallback } from '../../services/avatarService';
import { BlinkStory, UserProfile } from '../../types';
import { formatCountdownParts } from '../chat/EventMessageBubble';

interface BlinkStickerOverlayProps {
  blink: BlinkStory;
  stickers: BlinkSticker[];
  currentUserId: string;
  isOwner: boolean;
  allBlinks?: BlinkStory[];
  usersById?: Record<string, UserProfile>;
  mutedUserIds?: string[];
  followingIds?: FollowingLookup;
  onPauseChange: (paused: boolean) => void;
  onInteract: (
    stickerId: string,
    action:
      | { type: 'poll_vote'; optionId: string }
      | { type: 'slider_score'; value: number }
      | { type: 'question_reply'; text: string; anonymous?: boolean }
      | { type: 'countdown_toggle' }
      | { type: 'quiz_answer'; optionId: string }
      | { type: 'link_click' }
  ) => Promise<void>;
  onReplyToResponder?: (userId: string, quoteText: string) => void;
  onJoinAddYours?: (seed: BlinkAddYoursChainSeed) => void;
  onInspectAddYoursChain?: (seed: BlinkAddYoursChainSeed) => void;
}

export function BlinkStickerOverlay({
  blink,
  stickers,
  currentUserId,
  isOwner,
  allBlinks = [],
  usersById = {},
  mutedUserIds = [],
  followingIds,
  onPauseChange,
  onInteract,
  onReplyToResponder,
  onJoinAddYours,
  onInspectAddYoursChain,
}: BlinkStickerOverlayProps) {
  const [questionDrafts, setQuestionDrafts] = useState<Record<string, string>>({});
  const [anonBySticker, setAnonBySticker] = useState<Record<string, boolean>>({});
  const [sentNoticeBySticker, setSentNoticeBySticker] = useState<Record<string, boolean>>({});
  const [expandedResponsesId, setExpandedResponsesId] = useState<string | null>(null);
  const [sliderDrafts, setSliderDrafts] = useState<Record<string, number>>({});
  const [nowMs, setNowMs] = useState(() => Date.now());
  const hasCountdown = stickers.some((s) => s.stickerType === 'countdown');

  useEffect(() => {
    if (!hasCountdown) return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [hasCountdown]);

  if (!stickers.length) return null;

  return (
    <>
      {stickers.map((sticker) => {
        if (sticker.stickerType === 'poll') {
          const totalVotes = sticker.options.reduce((sum, o) => sum + (o.votes?.length || 0), 0);
          const hasVoted = sticker.options.some((o) => o.votes?.includes(currentUserId));

          return (
            <div
              key={`${blink.id}_${sticker.stickerId}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-[236px] max-w-[82%] rounded-2xl bg-[#11121A]/90 backdrop-blur-xl border border-white/20 shadow-2xl overflow-hidden"
            >
              <div className="px-3.5 py-2.5 bg-gradient-to-r from-violet-600/85 via-fuchsia-600/85 to-pink-600/85 flex items-center gap-1.5">
                <BarChart3 className="w-3.5 h-3.5 text-white shrink-0" />
                <span className="text-xs font-extrabold text-white leading-snug break-words">
                  {sticker.question}
                </span>
              </div>
              <div className="p-2.5 space-y-1.5">
                {sticker.options.map((opt) => {
                  const count = opt.votes?.length || 0;
                  const pct = totalVotes > 0 ? Math.round((count / totalVotes) * 100) : 0;
                  const picked = opt.votes?.includes(currentUserId);
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() =>
                        void onInteract(sticker.stickerId, { type: 'poll_vote', optionId: opt.id })
                      }
                      className={`relative w-full min-h-[38px] px-3 py-1.5 rounded-xl border text-left overflow-hidden transition-all active:scale-[0.98] ${
                        picked
                          ? 'border-fuchsia-400/70 bg-fuchsia-500/15'
                          : 'border-white/15 bg-white/[0.06] hover:bg-white/[0.12]'
                      }`}
                    >
                      {(hasVoted || isOwner) && (
                        <div
                          style={{ width: `${pct}%` }}
                          className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${
                            picked ? 'bg-fuchsia-500/35' : 'bg-white/15'
                          }`}
                        />
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-bold text-white">
                        <span className="truncate flex items-center gap-1.5">
                          {picked && <Check className="w-3.5 h-3.5 text-fuchsia-300 shrink-0" />}
                          <span className="truncate">{opt.text}</span>
                        </span>
                        {(hasVoted || isOwner) && (
                          <span className="text-[11px] font-mono-num text-white/90 shrink-0">
                            {pct}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
                {(hasVoted || isOwner) && (
                  <div className="text-[10px] font-mono-num text-zinc-400 text-right pr-0.5">
                    {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
                  </div>
                )}
              </div>
            </div>
          );
        }

        if (sticker.stickerType === 'quiz') {
          const totalAnswers = sticker.options.reduce((sum, o) => sum + (o.votes?.length || 0), 0);
          const pickedOption = sticker.options.find((o) => o.votes?.includes(currentUserId));
          const hasAnswered = Boolean(pickedOption);
          const showKey = hasAnswered || isOwner;
          const isCorrectPick = pickedOption?.id === sticker.correctOptionId;
          const letters = ['A', 'B', 'C', 'D'];

          return (
            <div
              key={`${blink.id}_${sticker.stickerId}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-[244px] max-w-[84%] rounded-2xl bg-[#11121A]/92 backdrop-blur-xl border border-white/20 shadow-2xl overflow-hidden"
            >
              <div className="px-3.5 py-2.5 bg-gradient-to-r from-indigo-600/90 via-violet-600/90 to-fuchsia-600/90 flex items-center gap-1.5">
                <HelpCircle className="w-3.5 h-3.5 text-white shrink-0" />
                <span className="text-xs font-extrabold text-white leading-snug break-words">
                  {sticker.question}
                </span>
              </div>
              <div className="p-2.5 space-y-1.5">
                {sticker.options.map((opt, idx) => {
                  const count = opt.votes?.length || 0;
                  const pct = totalAnswers > 0 ? Math.round((count / totalAnswers) * 100) : 0;
                  const isPicked = pickedOption?.id === opt.id;
                  const isCorrectOpt = opt.id === sticker.correctOptionId;

                  let rowStyle = 'border-white/15 bg-white/[0.06] hover:bg-white/[0.12]';
                  let fillStyle = 'bg-white/15';
                  if (showKey) {
                    if (isCorrectOpt) {
                      rowStyle = 'border-emerald-400/70 bg-emerald-500/20';
                      fillStyle = 'bg-emerald-500/35';
                    } else if (isPicked) {
                      rowStyle = 'border-rose-400/70 bg-rose-500/20';
                      fillStyle = 'bg-rose-500/35';
                    }
                  }

                  return (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={hasAnswered}
                      onClick={() =>
                        void onInteract(sticker.stickerId, {
                          type: 'quiz_answer',
                          optionId: opt.id,
                        })
                      }
                      className={`relative w-full min-h-[38px] px-2.5 py-1.5 rounded-xl border text-left overflow-hidden transition-all active:scale-[0.98] disabled:cursor-default ${rowStyle}`}
                    >
                      {showKey && (
                        <div
                          style={{ width: `${pct}%` }}
                          className={`pointer-events-none absolute inset-y-0 left-0 transition-all duration-300 ${fillStyle}`}
                        />
                      )}
                      <div className="relative z-10 flex items-center justify-between gap-2 text-xs font-bold text-white">
                        <span className="flex items-center gap-2 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-lg text-[10px] font-extrabold flex items-center justify-center shrink-0 ${
                              showKey && isCorrectOpt
                                ? 'bg-emerald-400 text-zinc-950'
                                : showKey && isPicked
                                ? 'bg-rose-400 text-zinc-950'
                                : 'bg-white/15 text-white'
                            }`}
                          >
                            {showKey && isCorrectOpt ? (
                              <Check className="w-3 h-3" />
                            ) : showKey && isPicked ? (
                              <X className="w-3 h-3" />
                            ) : (
                              letters[idx] || idx + 1
                            )}
                          </span>
                          <span className="truncate">{opt.text}</span>
                        </span>
                        {showKey && (
                          <span className="text-[11px] font-mono-num text-white/90 shrink-0">
                            {pct}%
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
                {showKey && (
                  <div className="flex items-center justify-between text-[10px] pt-0.5 px-0.5">
                    <span
                      className={`font-bold ${
                        hasAnswered
                          ? isCorrectPick
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                          : 'text-emerald-300/90'
                      }`}
                    >
                      {hasAnswered
                        ? isCorrectPick
                          ? 'Spot on!'
                          : 'Not quite!'
                        : 'Answer key active'}
                    </span>
                    <span className="font-mono-num text-zinc-400">
                      {totalAnswers} {totalAnswers === 1 ? 'answer' : 'answers'}
                    </span>
                  </div>
                )}
              </div>
            </div>
          );
        }

        if (sticker.stickerType === 'link') {
          const safeUrl = normalizeStickerHttpUrl(sticker.url);
          if (!safeUrl) return null;
          const host = getUrlDisplayHost(safeUrl);

          return (
            <div
              key={`${blink.id}_${sticker.stickerId}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 max-w-[82%]"
            >
              <a
                href={safeUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => void onInteract(sticker.stickerId, { type: 'link_click' })}
                className="min-h-[42px] px-3.5 py-2 rounded-2xl bg-white/95 hover:bg-white text-zinc-950 shadow-2xl border border-white flex items-center gap-2.5 active:scale-95 transition-transform"
              >
                <span className="w-7 h-7 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shrink-0">
                  <Link2 className="w-3.5 h-3.5" />
                </span>
                <span className="min-w-0 text-left">
                  <span className="block text-xs font-extrabold text-zinc-950 truncate leading-tight">
                    {sticker.label}
                  </span>
                  <span className="block text-[10px] font-semibold text-zinc-500 truncate leading-tight">
                    {host}
                    {isOwner && (sticker.clicks || 0) > 0
                      ? ` · ${sticker.clicks} ${sticker.clicks === 1 ? 'tap' : 'taps'}`
                      : ''}
                  </span>
                </span>
                <ExternalLink className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
              </a>
            </div>
          );
        }

        if (sticker.stickerType === 'add_yours') {
          const chainSeed: BlinkAddYoursChainSeed = {
            chainId: sticker.chainId,
            prompt: sticker.prompt,
            starterUserId: sticker.starterUserId,
            starterHandle: sticker.starterHandle,
          };
          const chainEntries = getBlinkAddYoursEntries(
            allBlinks,
            sticker.chainId,
            currentUserId,
            usersById,
            mutedUserIds,
            followingIds
          );
          const participantCount = Math.max(1, chainEntries.length);

          return (
            <div
              key={`${blink.id}_${sticker.stickerId}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-[244px] max-w-[84%] rounded-2xl bg-[#11121A]/92 backdrop-blur-xl border border-white/25 shadow-2xl overflow-hidden"
            >
              <div className="px-3.5 py-2.5 bg-gradient-to-r from-amber-500/90 via-pink-600/90 to-violet-600/90 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-white uppercase tracking-wide">
                  <Layers className="w-3.5 h-3.5 shrink-0" />
                  <span>Add Yours</span>
                </span>
                <span className="text-[10px] font-mono-num font-bold text-white/90">
                  {participantCount} {participantCount === 1 ? 'entry' : 'entries'}
                </span>
              </div>

              <div className="p-3 space-y-2.5">
                <div className="text-xs font-extrabold text-white leading-snug break-words">
                  {sticker.prompt}
                </div>

                <div className="flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onInspectAddYoursChain?.(chainSeed)}
                    className="flex items-center gap-1.5 min-w-0 hover:opacity-90 text-left"
                  >
                    <div className="flex items-center -space-x-2 shrink-0">
                      {chainEntries.slice(0, 4).map((entry) => {
                        const u = usersById[entry.blink.author_id];
                        return (
                          <img
                            key={entry.blink.id}
                            src={u?.avatar_url || getUserAvatarFallback(u?.handle || 'u')}
                            alt={u?.display_name || 'Participant'}
                            referrerPolicy="no-referrer"
                            className="w-6 h-6 rounded-full object-cover border-2 border-[#11121A]"
                          />
                        );
                      })}
                    </div>
                    <span className="text-[10px] font-semibold text-zinc-300 underline decoration-white/25 underline-offset-2 truncate">
                      See chain
                    </span>
                  </button>

                  {onJoinAddYours && (
                    <button
                      type="button"
                      onClick={() => onJoinAddYours(chainSeed)}
                      className="min-h-[34px] px-3 py-1.5 rounded-xl bg-white hover:bg-zinc-100 text-zinc-950 text-[11px] font-extrabold inline-flex items-center gap-1 active:scale-95 transition-transform shrink-0 shadow"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Add Yours</span>
                    </button>
                  )}
                </div>
              </div>
            </div>
          );
        }

        if (sticker.stickerType === 'slider') {
          const scores = sticker.scores || {};
          const scoreValues = Object.values(scores);
          const mySavedScore = scores[currentUserId];
          const hasRated = typeof mySavedScore === 'number';
          const currentVal =
            sliderDrafts[sticker.stickerId] ?? (hasRated ? mySavedScore : 50);
          const avgScore =
            scoreValues.length > 0
              ? Math.round(scoreValues.reduce((a, b) => a + b, 0) / scoreValues.length)
              : null;

          const commitSlider = (val: number) => {
            onPauseChange(false);
            void onInteract(sticker.stickerId, { type: 'slider_score', value: val });
          };

          return (
            <div
              key={`${blink.id}_${sticker.stickerId}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-[240px] max-w-[84%] rounded-2xl bg-white/95 text-zinc-950 px-4 py-3.5 shadow-2xl border border-white/60 space-y-2.5"
            >
              <div className="text-xs font-extrabold text-zinc-900 text-center leading-snug break-words">
                {sticker.prompt}
              </div>

              <div className="relative pt-2 pb-1">
                <div className="relative h-2.5 rounded-full bg-zinc-200 overflow-hidden">
                  <div
                    style={{ width: `${currentVal}%` }}
                    className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400"
                  />
                </div>
                {avgScore !== null && (hasRated || isOwner) && (
                  <div
                    style={{ left: `${avgScore}%` }}
                    title={`Average: ${avgScore}%`}
                    className="pointer-events-none absolute top-0.5 -translate-x-1/2 w-1.5 h-4 rounded-full bg-zinc-900/70"
                  />
                )}
                <div
                  style={{ left: `${currentVal}%` }}
                  className="pointer-events-none absolute top-1/2 -translate-x-1/2 -translate-y-1/2 text-2xl drop-shadow-md transition-transform"
                >
                  {sticker.emoji || '🔥'}
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={currentVal}
                  aria-label={sticker.prompt}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    onPauseChange(true);
                  }}
                  onChange={(e) => {
                    const nextVal = Number(e.target.value);
                    setSliderDrafts((prev) => ({ ...prev, [sticker.stickerId]: nextVal }));
                  }}
                  onPointerUp={(e) => commitSlider(Number((e.target as HTMLInputElement).value))}
                  onTouchEnd={() => commitSlider(currentVal)}
                  onKeyUp={(e) => commitSlider(Number((e.target as HTMLInputElement).value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-between text-[10px] font-bold text-zinc-500">
                <span>
                  {hasRated ? `Your vibe: ${mySavedScore}%` : 'Slide to react'}
                </span>
                {avgScore !== null && (hasRated || isOwner) && (
                  <span className="font-mono-num text-fuchsia-600">
                    Avg {avgScore}% · {scoreValues.length}
                  </span>
                )}
              </div>
            </div>
          );
        }

        if (sticker.stickerType === 'countdown') {
          const countdown = formatCountdownParts(sticker.targetAt, nowMs);
          const subscribers = sticker.subscribers || [];
          const isSubscribed = subscribers.includes(currentUserId);
          const pad = (n: number) => String(n).padStart(2, '0');
          const dateLabel = new Date(sticker.targetAt).toLocaleString([], {
            month: 'short',
            day: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
          });

          return (
            <div
              key={`${blink.id}_${sticker.stickerId}`}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
              style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
              className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-[248px] max-w-[86%] rounded-2xl bg-[#11121A]/92 backdrop-blur-xl border border-white/20 shadow-2xl overflow-hidden"
            >
              <div className="px-3.5 py-2.5 bg-gradient-to-r from-amber-500/90 via-fuchsia-600/90 to-violet-600/90 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="text-sm leading-none shrink-0">{sticker.emoji || '⏳'}</span>
                  <span className="text-xs font-extrabold text-white truncate">
                    {sticker.title}
                  </span>
                </div>
                <CalendarClock className="w-3.5 h-3.5 text-white/85 shrink-0" />
              </div>

              <div className="p-3 space-y-2.5">
                {countdown.status === 'upcoming' ? (
                  <div className="grid grid-cols-4 gap-1 text-center">
                    {[
                      { label: 'D', val: pad(countdown.days) },
                      { label: 'H', val: pad(countdown.hours) },
                      { label: 'M', val: pad(countdown.mins) },
                      { label: 'S', val: pad(countdown.secs) },
                    ].map((cell) => (
                      <div
                        key={cell.label}
                        className="rounded-xl bg-white/[0.08] border border-white/10 py-1.5"
                      >
                        <div className="text-sm font-extrabold text-white font-mono-num leading-tight">
                          {cell.val}
                        </div>
                        <div className="text-[9px] font-bold text-zinc-400">{cell.label}</div>
                      </div>
                    ))}
                  </div>
                ) : countdown.status === 'live' ? (
                  <div className="py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-center text-xs font-extrabold text-emerald-300">
                    Happening Now!
                  </div>
                ) : (
                  <div className="py-2 rounded-xl bg-white/10 text-center text-xs font-bold text-zinc-400">
                    Countdown Ended
                  </div>
                )}

                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold text-zinc-400 truncate">
                    {dateLabel}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      void onInteract(sticker.stickerId, { type: 'countdown_toggle' })
                    }
                    className={`min-h-[32px] px-2.5 py-1 rounded-xl text-[11px] font-bold inline-flex items-center gap-1 transition-all active:scale-95 shrink-0 ${
                      isSubscribed
                        ? 'bg-emerald-500/25 border border-emerald-400/60 text-emerald-200'
                        : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                    }`}
                  >
                    {isSubscribed ? (
                      <BellRing className="w-3 h-3" />
                    ) : (
                      <Bell className="w-3 h-3" />
                    )}
                    <span>
                      {isSubscribed ? 'Going' : 'Remind Me'}
                      {subscribers.length > 0 ? ` · ${subscribers.length}` : ''}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          );
        }

        // Question Box Sticker
        const draft = questionDrafts[sticker.stickerId] || '';
        const isAnon = Boolean(anonBySticker[sticker.stickerId]);
        const sent = Boolean(sentNoticeBySticker[sticker.stickerId]);
        const responses = sticker.responses || [];
        const isExpanded = expandedResponsesId === sticker.stickerId;

        return (
          <div
            key={`${blink.id}_${sticker.stickerId}`}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => e.stopPropagation()}
            style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 z-30 w-[248px] max-w-[86%] rounded-2xl bg-[#11121A]/92 backdrop-blur-xl border border-white/20 shadow-2xl overflow-hidden"
          >
            <div className="px-3.5 py-2.5 bg-gradient-to-r from-indigo-600/85 via-violet-600/85 to-fuchsia-600/85 flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-w-0">
                <MessageSquare className="w-3.5 h-3.5 text-white shrink-0" />
                <span className="text-xs font-extrabold text-white leading-snug break-words">
                  {sticker.prompt}
                </span>
              </div>
            </div>

            {isOwner ? (
              <div className="p-2.5 space-y-2">
                <button
                  type="button"
                  onClick={() => {
                    const nextOpen = isExpanded ? null : sticker.stickerId;
                    setExpandedResponsesId(nextOpen);
                    onPauseChange(Boolean(nextOpen));
                  }}
                  className="w-full min-h-[36px] px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center justify-between gap-2"
                >
                  <span>
                    {responses.length === 0
                      ? 'No answers yet'
                      : `View Answers (${responses.length})`}
                  </span>
                  {isExpanded ? (
                    <ChevronUp className="w-3.5 h-3.5" />
                  ) : (
                    <ChevronDown className="w-3.5 h-3.5" />
                  )}
                </button>

                {isExpanded && responses.length > 0 && (
                  <div className="max-h-36 overflow-y-auto space-y-1.5 pr-0.5">
                    {responses.map((r) => (
                      <div
                        key={r.id}
                        className="rounded-xl bg-white/[0.06] border border-white/10 p-2 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {r.anonymous ? (
                              <span className="w-5 h-5 rounded-full bg-zinc-800 flex items-center justify-center shrink-0">
                                <EyeOff className="w-3 h-3 text-zinc-400" />
                              </span>
                            ) : (
                              <img
                                src={r.avatarUrl || getUserAvatarFallback(r.handle)}
                                alt={r.displayName}
                                referrerPolicy="no-referrer"
                                className="w-5 h-5 rounded-full object-cover shrink-0"
                              />
                            )}
                            <span className="text-[11px] font-bold text-zinc-200 truncate">
                              {r.anonymous ? 'Anonymous' : `@${r.handle}`}
                            </span>
                          </div>
                          {!r.anonymous && onReplyToResponder && (
                            <button
                              type="button"
                              onClick={() =>
                                onReplyToResponder(
                                  r.userId,
                                  `Re: "${r.text}" (from your Blink question)`
                                )
                              }
                              className="text-[10px] font-bold text-fuchsia-300 hover:text-fuchsia-200 shrink-0"
                            >
                              Reply
                            </button>
                          )}
                        </div>
                        <p className="text-xs text-white leading-snug break-words">{r.text}</p>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!draft.trim()) return;
                  if (containsRestrictedEmoji(draft)) {
                    notifyRestrictedEmoji();
                    return;
                  }
                  await onInteract(sticker.stickerId, {
                    type: 'question_reply',
                    text: draft.trim(),
                    anonymous: isAnon,
                  });
                  setQuestionDrafts((prev) => ({ ...prev, [sticker.stickerId]: '' }));
                  setSentNoticeBySticker((prev) => ({ ...prev, [sticker.stickerId]: true }));
                  onPauseChange(false);
                  window.setTimeout(() => {
                    setSentNoticeBySticker((prev) => ({ ...prev, [sticker.stickerId]: false }));
                  }, 2200);
                }}
                className="p-2.5 space-y-2"
              >
                {sent ? (
                  <div className="py-2 text-center text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5">
                    <Check className="w-4 h-4" />
                    <span>Response sent!</span>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={draft}
                        onFocus={() => onPauseChange(true)}
                        onBlur={() => onPauseChange(false)}
                        onChange={(e) =>
                          setQuestionDrafts((prev) => ({
                            ...prev,
                            [sticker.stickerId]: sanitizeRestrictedInput(e.target.value.slice(0, 180)).value,
                          }))
                        }
                        placeholder="Type something..."
                        className="flex-1 min-w-0 px-3 py-2 rounded-xl bg-white/[0.08] border border-white/15 text-xs text-white placeholder:text-zinc-400 focus:outline-none focus:border-fuchsia-400"
                      />
                      <button
                        type="submit"
                        disabled={!draft.trim()}
                        aria-label="Send answer"
                        className="min-w-[34px] min-h-[34px] rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white flex items-center justify-center shrink-0"
                      >
                        <Send className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <label className="flex items-center justify-between text-[10px] text-zinc-400 cursor-pointer select-none px-0.5">
                      <span className="inline-flex items-center gap-1">
                        <EyeOff className="w-3 h-3" />
                        Send anonymously
                      </span>
                      <input
                        type="checkbox"
                        checked={isAnon}
                        onChange={(e) =>
                          setAnonBySticker((prev) => ({
                            ...prev,
                            [sticker.stickerId]: e.target.checked,
                          }))
                        }
                        className="accent-fuchsia-500 rounded"
                      />
                    </label>
                  </>
                )}
              </form>
            )}
          </div>
        );
      })}
    </>
  );
}

interface BlinkStickerPreviewChipProps {
  sticker: BlinkSticker;
  onPointerDown: () => void;
  onRemove: () => void;
}

export function BlinkStickerPreviewChip({
  sticker,
  onPointerDown,
  onRemove,
}: BlinkStickerPreviewChipProps) {
  return (
    <div
      onPointerDown={onPointerDown}
      style={{ left: `${sticker.x}%`, top: `${sticker.y}%` }}
      className="absolute -translate-x-1/2 -translate-y-1/2 z-20 cursor-grab active:cursor-grabbing w-[195px] rounded-2xl bg-[#11121A]/90 backdrop-blur-md border border-white/25 shadow-xl overflow-hidden"
    >
      <button
        type="button"
        onPointerDown={(e) => e.stopPropagation()}
        onClick={(e) => {
          e.stopPropagation();
          onRemove();
        }}
        aria-label="Remove sticker"
        className="absolute top-1.5 right-1.5 z-10 w-5 h-5 rounded-full bg-black/60 hover:bg-black/80 text-white flex items-center justify-center"
      >
        <X className="w-3 h-3" />
      </button>

      {sticker.stickerType === 'poll' && (
        <div className="p-2.5 space-y-1.5">
          <div className="text-[11px] font-extrabold text-fuchsia-200 pr-5 truncate">
            {sticker.question}
          </div>
          <div className="space-y-1">
            {sticker.options.slice(0, 3).map((o) => (
              <div
                key={o.id}
                className="px-2 py-1 rounded-lg bg-white/10 text-[10px] font-semibold text-white truncate"
              >
                {o.text}
              </div>
            ))}
          </div>
        </div>
      )}

      {sticker.stickerType === 'question' && (
        <div className="p-2.5 space-y-1.5">
          <div className="text-[11px] font-extrabold text-violet-200 pr-5 truncate">
            {sticker.prompt}
          </div>
          <div className="px-2 py-1.5 rounded-lg bg-white/10 text-[10px] text-zinc-400">
            Type something...
          </div>
        </div>
      )}

      {sticker.stickerType === 'slider' && (
        <div className="p-2.5 space-y-2 bg-white/95 text-zinc-950">
          <div className="text-[11px] font-extrabold pr-5 truncate">{sticker.prompt}</div>
          <div className="relative h-2 rounded-full bg-zinc-200">
            <div className="w-3/5 h-full rounded-full bg-gradient-to-r from-violet-500 to-fuchsia-500" />
            <span className="absolute left-[60%] top-1/2 -translate-x-1/2 -translate-y-1/2 text-base">
              {sticker.emoji}
            </span>
          </div>
        </div>
      )}

      {sticker.stickerType === 'countdown' && (
        <div className="p-2.5 space-y-1.5">
          <div className="text-[11px] font-extrabold text-amber-200 pr-5 truncate flex items-center gap-1">
            <span>{sticker.emoji || '⏳'}</span>
            <span className="truncate">{sticker.title}</span>
          </div>
          <div className="grid grid-cols-4 gap-1 text-center font-mono-num text-[10px] font-bold text-white">
            <span className="py-1 rounded-md bg-white/10">00d</span>
            <span className="py-1 rounded-md bg-white/10">12h</span>
            <span className="py-1 rounded-md bg-white/10">30m</span>
            <span className="py-1 rounded-md bg-white/10">00s</span>
          </div>
        </div>
      )}

      {sticker.stickerType === 'quiz' && (
        <div className="p-2.5 space-y-1.5">
          <div className="text-[11px] font-extrabold text-indigo-200 pr-5 truncate flex items-center gap-1">
            <HelpCircle className="w-3 h-3 shrink-0" />
            <span className="truncate">{sticker.question}</span>
          </div>
          <div className="space-y-1">
            {sticker.options.slice(0, 3).map((o, idx) => (
              <div
                key={o.id}
                className={`px-2 py-1 rounded-lg text-[10px] font-semibold truncate flex items-center gap-1.5 ${
                  o.id === sticker.correctOptionId
                    ? 'bg-emerald-500/25 border border-emerald-400/50 text-emerald-200'
                    : 'bg-white/10 text-white'
                }`}
              >
                <span className="opacity-70">{['A', 'B', 'C', 'D'][idx]}</span>
                <span className="truncate">{o.text}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {sticker.stickerType === 'link' && (
        <div className="p-2.5 pr-7 bg-white/95 text-zinc-950 flex items-center gap-2">
          <span className="w-6 h-6 rounded-lg bg-gradient-to-br from-violet-600 to-fuchsia-600 text-white flex items-center justify-center shrink-0">
            <Link2 className="w-3 h-3" />
          </span>
          <div className="min-w-0">
            <div className="text-[11px] font-extrabold truncate">{sticker.label}</div>
            <div className="text-[9px] font-semibold text-zinc-500 truncate">
              {getUrlDisplayHost(sticker.url)}
            </div>
          </div>
        </div>
      )}

      {sticker.stickerType === 'add_yours' && (
        <div className="p-2.5 space-y-1.5">
          <div className="text-[10px] font-extrabold text-amber-300 uppercase tracking-wide flex items-center gap-1 pr-5">
            <Layers className="w-3 h-3 shrink-0" />
            <span>Add Yours</span>
          </div>
          <div className="text-[11px] font-bold text-white leading-snug line-clamp-2">
            {sticker.prompt}
          </div>
          <div className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white text-zinc-950 text-[10px] font-extrabold">
            <Plus className="w-2.5 h-2.5" />
            <span>Add Yours</span>
          </div>
        </div>
      )}
    </div>
  );
}
