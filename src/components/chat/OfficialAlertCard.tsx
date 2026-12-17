import React, { useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  Check,
  ChevronDown,
  Megaphone,
  ShieldCheck,
  Sparkles,
  Zap,
} from 'lucide-react';
import {
  getAlertPollReactionKey,
  OFFICIAL_ALERT_CATEGORIES,
  OfficialAlertActionTab,
  OfficialAlertCategory,
  OfficialAlertMeta,
} from '../../lib/officialAlerts';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { VerificationBadge } from '../common/VerificationBadge';

interface OfficialAlertCardProps {
  alert: OfficialAlertMeta;
  bodyText: string;
  reactions?: Record<string, string[]>;
  currentUserId: string;
  searchHighlight?: string;
  onNavigateTab?: (tab: OfficialAlertActionTab) => void;
  onToggleReaction?: (emoji: string) => void;
  onVotePollOption?: (optionIndex: number) => void;
  onOpenComments?: () => void;
  commentCount?: number;
  previewMode?: boolean;
}

const QUICK_REACTIONS = [
  { emoji: '🔥', label: 'Love it' },
  { emoji: '👏', label: 'Helpful' },
  { emoji: '🚀', label: 'Hyped' },
  { emoji: '💡', label: 'Insightful' },
];

const CATEGORY_HEADER_STYLES: Record<
  OfficialAlertCategory,
  {
    headerBg: string;
    ctaBg: string;
    pollFill: string;
    pollActiveBorder: string;
    bulletIcon: React.ReactNode;
  }
> = {
  feature: {
    headerBg: 'from-fuchsia-950/75 via-[#171326] to-[#111420]',
    ctaBg: 'from-fuchsia-500 to-violet-500 text-white',
    pollFill: 'bg-fuchsia-500/25',
    pollActiveBorder: 'border-fuchsia-400/60',
    bulletIcon: <Sparkles className="w-3.5 h-3.5 text-fuchsia-300 shrink-0 mt-0.5" />,
  },
  update: {
    headerBg: 'from-emerald-950/75 via-[#0f1f1d] to-[#111420]',
    ctaBg: 'from-emerald-500 to-teal-500 text-zinc-950',
    pollFill: 'bg-emerald-500/25',
    pollActiveBorder: 'border-emerald-400/60',
    bulletIcon: <Zap className="w-3.5 h-3.5 text-emerald-300 shrink-0 mt-0.5" />,
  },
  announcement: {
    headerBg: 'from-violet-950/75 via-[#161529] to-[#111420]',
    ctaBg: 'from-violet-500 to-indigo-500 text-white',
    pollFill: 'bg-violet-500/25',
    pollActiveBorder: 'border-violet-400/60',
    bulletIcon: <Megaphone className="w-3.5 h-3.5 text-violet-300 shrink-0 mt-0.5" />,
  },
  security: {
    headerBg: 'from-amber-950/70 via-[#221a12] to-[#111420]',
    ctaBg: 'from-amber-400 to-orange-400 text-zinc-950',
    pollFill: 'bg-amber-500/25',
    pollActiveBorder: 'border-amber-400/60',
    bulletIcon: <ShieldCheck className="w-3.5 h-3.5 text-amber-300 shrink-0 mt-0.5" />,
  },
};

function renderHighlightedSegment(text: string, query?: string, keyPrefix = 'seg') {
  const q = query?.trim();
  if (!q) return text;
  const lower = text.toLowerCase();
  const qLower = q.toLowerCase();
  const out: React.ReactNode[] = [];
  let cursor = 0;
  let matchIdx = lower.indexOf(qLower, cursor);
  let part = 0;
  while (matchIdx !== -1) {
    if (matchIdx > cursor) out.push(text.slice(cursor, matchIdx));
    out.push(
      <mark
        key={`${keyPrefix}_${part++}`}
        className="bg-amber-400/35 text-amber-100 rounded px-0.5"
      >
        {text.slice(matchIdx, matchIdx + q.length)}
      </mark>
    );
    cursor = matchIdx + q.length;
    matchIdx = lower.indexOf(qLower, cursor);
  }
  if (cursor < text.length) out.push(text.slice(cursor));
  return out;
}

function renderInlineFormatting(text: string, searchHighlight?: string): React.ReactNode[] {
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|https?:\/\/[^\s]+)/g;
  const nodes: React.ReactNode[] = [];
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(
        <React.Fragment key={`t_${idx++}`}>
          {renderHighlightedSegment(text.slice(lastIndex, match.index), searchHighlight, `p_${idx}`)}
        </React.Fragment>
      );
    }

    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      nodes.push(
        <strong key={`b_${idx++}`} className="font-bold text-white">
          {renderHighlightedSegment(token.slice(2, -2), searchHighlight, `b_${idx}`)}
        </strong>
      );
    } else if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      nodes.push(
        <code
          key={`c_${idx++}`}
          className="px-1.5 py-0.5 rounded-md bg-white/[0.08] border border-white/10 text-emerald-200 font-mono text-[11px]"
        >
          {token.slice(1, -1)}
        </code>
      );
    } else if (token.startsWith('*') && token.endsWith('*') && token.length > 2) {
      nodes.push(
        <em key={`i_${idx++}`} className="italic text-zinc-100">
          {renderHighlightedSegment(token.slice(1, -1), searchHighlight, `i_${idx}`)}
        </em>
      );
    } else if (/^https?:\/\//i.test(token)) {
      nodes.push(
        <a
          key={`u_${idx++}`}
          href={token}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          className="underline decoration-emerald-400/60 text-emerald-300 hover:text-emerald-200 break-all"
        >
          {token}
        </a>
      );
    }

    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(
      <React.Fragment key={`tail_${idx++}`}>
        {renderHighlightedSegment(text.slice(lastIndex), searchHighlight, `tail_${idx}`)}
      </React.Fragment>
    );
  }

  return nodes;
}

export function RichAlertBody({
  text,
  category,
  searchHighlight,
}: {
  text: string;
  category: OfficialAlertCategory;
  searchHighlight?: string;
}) {
  const lines = text.split(/\r?\n/);
  const style = CATEGORY_HEADER_STYLES[category];

  return (
    <div className="space-y-1.5 text-xs sm:text-[13px] text-zinc-200 leading-relaxed">
      {lines.map((rawLine, idx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) {
          return <div key={`sp_${idx}`} className="h-1" />;
        }

        const bulletMatch = trimmed.match(/^(?:[-•*])\s+(.+)$/);
        if (bulletMatch) {
          return (
            <div key={`bl_${idx}`} className="flex items-start gap-2 pl-0.5">
              {style.bulletIcon}
              <span className="flex-1 min-w-0 break-words">
                {renderInlineFormatting(bulletMatch[1], searchHighlight)}
              </span>
            </div>
          );
        }

        const numMatch = trimmed.match(/^(\d+)\.\s+(.+)$/);
        if (numMatch) {
          return (
            <div key={`nm_${idx}`} className="flex items-start gap-2 pl-0.5">
              <span className="w-4 text-[11px] font-bold font-mono tabular-nums text-zinc-400 shrink-0 pt-0.5">
                {numMatch[1]}.
              </span>
              <span className="flex-1 min-w-0 break-words">
                {renderInlineFormatting(numMatch[2], searchHighlight)}
              </span>
            </div>
          );
        }

        return (
          <p key={`ln_${idx}`} className="break-words">
            {renderInlineFormatting(trimmed, searchHighlight)}
          </p>
        );
      })}
    </div>
  );
}

export function OfficialAlertCard({
  alert,
  bodyText,
  reactions = {},
  currentUserId,
  searchHighlight,
  onNavigateTab,
  onToggleReaction,
  onVotePollOption,
  onOpenComments,
  commentCount = 0,
  previewMode = false,
}: OfficialAlertCardProps) {
  const cat = OFFICIAL_ALERT_CATEGORIES[alert.category];
  const style = CATEGORY_HEADER_STYLES[alert.category];

  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>(() => {
    const firstId = alert.highlights?.[0]?.id;
    return firstId ? { [firstId]: true } : {};
  });
  const [bannerFailed, setBannerFailed] = useState(false);

  const toggleHighlight = (id: string) => {
    setExpandedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const pollOptions = alert.pollOptions || [];
  const hasPoll = Boolean(alert.pollQuestion && pollOptions.length >= 2);
  const pollCounts = pollOptions.map((_, idx) => (reactions[getAlertPollReactionKey(idx)] || []).length);
  const totalPollVotes = pollCounts.reduce((sum, n) => sum + n, 0);
  const myPollVoteIdx = pollOptions.findIndex((_, idx) =>
    (reactions[getAlertPollReactionKey(idx)] || []).includes(currentUserId)
  );

  return (
    <div
      data-bubble-box="true"
      className="w-full max-w-[340px] sm:max-w-[400px] rounded-2xl overflow-hidden bg-[#111420] border border-white/12 shadow-xl shadow-black/40 text-left"
    >
      {/* Optional Cover Banner Image */}
      {alert.bannerUrl && !bannerFailed && (
        <div className="relative aspect-[16/9] w-full bg-[#090b12] overflow-hidden border-b border-white/10">
          <img
            src={optimizeCloudinaryUrl(alert.bannerUrl, { width: 820 })}
            alt={alert.title}
            referrerPolicy="no-referrer"
            onError={() => setBannerFailed(true)}
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#111420] via-black/25 to-transparent" />
        </div>
      )}

      {/* Curated Category Header */}
      <div className={`px-4 pt-3.5 pb-3 bg-gradient-to-br ${style.headerBg} border-b border-white/[0.08] space-y-1.5`}>
        <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
          <span className={cat.accentText}>{cat.label}</span>
          <span aria-hidden="true" className="text-zinc-500">·</span>
          <span className="inline-flex items-center gap-1 text-zinc-300">
            <span>Official GupShup</span>
            <VerificationBadge tier="gupshup" size="xs" />
          </span>
        </div>
        <h4 className="text-[15px] sm:text-base font-extrabold text-white leading-snug [text-wrap:balance]">
          {renderHighlightedSegment(alert.title, searchHighlight, 'title')}
        </h4>
      </div>

      {/* Rich Body + Interactive Sections */}
      <div className="p-4 space-y-3.5">
        {bodyText && (
          <RichAlertBody
            text={bodyText}
            category={alert.category}
            searchHighlight={searchHighlight}
          />
        )}

        {/* Interactive Feature Highlights Accordion */}
        {alert.highlights && alert.highlights.length > 0 && (
          <div className="rounded-xl bg-[#0b0d16] border border-white/[0.08] divide-y divide-white/[0.07] overflow-hidden">
            {alert.highlights.map((hl) => {
              const expanded = Boolean(expandedIds[hl.id]);
              return (
                <div key={hl.id} className="transition-colors">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleHighlight(hl.id);
                    }}
                    aria-expanded={expanded}
                    className="w-full min-h-[44px] px-3 py-2.5 flex items-center justify-between gap-2 text-left hover:bg-white/[0.04] transition-colors"
                  >
                    <span className="text-xs font-bold text-zinc-100 leading-snug">
                      {hl.title}
                    </span>
                    <ChevronDown
                      className={`w-4 h-4 text-zinc-400 shrink-0 transition-transform duration-200 ${
                        expanded ? 'rotate-180 text-white' : ''
                      }`}
                    />
                  </button>
                  {expanded && (hl.detail || hl.actionTab) && (
                    <div className="px-3 pb-3 pt-0.5 space-y-2 text-[11px] text-zinc-300 leading-relaxed">
                      {hl.detail && <p>{hl.detail}</p>}
                      {hl.actionTab && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onNavigateTab?.(hl.actionTab!);
                          }}
                          className="inline-flex items-center gap-1 font-bold text-emerald-300 hover:text-emerald-200 transition-colors"
                        >
                          <span>
                            Open {hl.actionTab.charAt(0).toUpperCase() + hl.actionTab.slice(1)}
                          </span>
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Interactive Quick Feedback Poll */}
        {hasPoll && (
          <div className="rounded-xl bg-[#0b0d16] border border-white/[0.08] p-3 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-xs font-bold text-white min-w-0">
                <BarChart3 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                <span className="truncate">{alert.pollQuestion}</span>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
                {totalPollVotes} {totalPollVotes === 1 ? 'vote' : 'votes'}
              </span>
            </div>

            <div className="space-y-1.5">
              {pollOptions.map((opt, idx) => {
                const votes = pollCounts[idx] || 0;
                const pct = totalPollVotes > 0 ? Math.round((votes / totalPollVotes) * 100) : 0;
                const isSelected = myPollVoteIdx === idx;
                return (
                  <button
                    key={`${opt}_${idx}`}
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onVotePollOption?.(idx);
                    }}
                    className={`relative w-full min-h-[42px] px-3 py-2 rounded-xl border text-left overflow-hidden transition-all active:scale-[0.99] ${
                      isSelected
                        ? `${style.pollActiveBorder} bg-white/[0.05] text-white`
                        : 'border-white/10 bg-[#131624] hover:border-white/20 text-zinc-200'
                    }`}
                  >
                    <div
                      className={`absolute inset-y-0 left-0 ${style.pollFill} transition-all duration-300 pointer-events-none`}
                      style={{ width: `${totalPollVotes > 0 ? pct : 0}%` }}
                    />
                    <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                      <span className="flex items-center gap-1.5 font-semibold min-w-0">
                        {isSelected && <Check className="w-3.5 h-3.5 text-emerald-300 shrink-0" />}
                        <span className="truncate">{opt}</span>
                      </span>
                      {(totalPollVotes > 0 || isSelected) && (
                        <span className="font-mono tabular-nums text-[11px] font-bold text-zinc-200 shrink-0">
                          {pct}%
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Interactive Quick Reaction Bar */}
        <div className="grid grid-cols-4 gap-1.5">
          {QUICK_REACTIONS.map((item) => {
            const usersForEmoji = reactions[item.emoji] || [];
            const active = usersForEmoji.includes(currentUserId);
            const count = usersForEmoji.length;
            return (
              <button
                key={item.emoji}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleReaction?.(item.emoji);
                }}
                title={item.label}
                aria-label={`${item.label} (${count})`}
                className={`min-h-[38px] px-1.5 py-1 rounded-xl border text-[11px] font-semibold flex items-center justify-center gap-1 transition-all active:scale-95 ${
                  active
                    ? 'bg-white/15 border-white/35 text-white'
                    : 'bg-[#0b0d16] border-white/[0.08] text-zinc-300 hover:bg-white/[0.06] hover:text-white'
                }`}
              >
                <span className="text-sm leading-none">{item.emoji}</span>
                {count > 0 ? (
                  <span className="font-mono tabular-nums text-[10px]">{count}</span>
                ) : (
                  <span className="hidden sm:inline text-[10px] text-zinc-400 truncate">
                    {item.label}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Single Primary CTA */}
        {alert.actionTab && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              if (!previewMode) {
                onNavigateTab?.(alert.actionTab!);
              }
            }}
            className={`min-h-[44px] w-full px-4 py-2.5 rounded-xl bg-gradient-to-r ${style.ctaBg} text-xs font-extrabold flex items-center justify-center gap-1.5 hover:brightness-105 active:scale-[0.98] transition-all whitespace-nowrap`}
          >
            <span className="truncate">{alert.ctaLabel || 'Open Section'}</span>
            <ArrowUpRight className="w-4 h-4 shrink-0" />
          </button>
        )}

        {onOpenComments && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onOpenComments();
            }}
            className="w-full text-center text-[11px] font-semibold text-zinc-400 hover:text-zinc-200 py-1 transition-colors"
          >
            {commentCount > 0
              ? `View ${commentCount} comment${commentCount === 1 ? '' : 's'}`
              : 'Leave feedback in comments'}
          </button>
        )}
      </div>
    </div>
  );
}
