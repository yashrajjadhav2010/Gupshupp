import React from 'react';
import { BarChart3, CheckCircle2, Users } from 'lucide-react';
import { getUserAvatarFallback } from '../../services/avatarService';
import { Message, UserProfile } from '../../types';

interface PollMessageBubbleProps {
  message: Message;
  currentUserId: string;
  usersById?: Record<string, UserProfile>;
  onVote: (optionId: string) => void;
  onInspectVotes?: (optionId?: string) => void;
}

export function PollMessageBubble({
  message,
  currentUserId,
  usersById = {},
  onVote,
  onInspectVotes,
}: PollMessageBubbleProps) {
  const poll = message.poll_data;
  if (!poll) return null;

  const totalVotes = poll.options.reduce((sum, o) => sum + o.votes.length, 0);
  const uniqueVoterIds: string[] = [];
  const seenVoters = new Set<string>();
  for (const opt of poll.options) {
    for (const uid of opt.votes) {
      if (!seenVoters.has(uid)) {
        seenVoters.add(uid);
        uniqueVoterIds.push(uid);
      }
    }
  }

  return (
    <div className="min-w-[240px] max-w-[310px] rounded-2xl bg-[#11121A]/90 border border-white/15 p-3.5 space-y-3 text-white">
      <div className="flex items-start gap-2">
        <BarChart3 className="w-4 h-4 text-fuchsia-400 shrink-0 mt-0.5" />
        <div>
          <div className="text-xs font-bold leading-snug">{poll.question}</div>
          <div className="text-[10px] text-zinc-400 mt-0.5">
            {poll.allowMultiple ? 'Multiple choice' : 'Single choice'} ·{' '}
            <span className="font-mono-num">{totalVotes}</span> vote{totalVotes === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      <div className="space-y-2">
        {poll.options.map((opt) => {
          const voted = opt.votes.includes(currentUserId);
          const pct = totalVotes > 0 ? Math.round((opt.votes.length / totalVotes) * 100) : 0;

          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onVote(opt.id)}
              className={`relative w-full text-left rounded-xl overflow-hidden border transition-all px-3 py-2 ${
                voted
                  ? 'border-fuchsia-400 bg-violet-600/20'
                  : 'border-white/10 bg-[#0c0e14] hover:border-white/25'
              }`}
            >
              <div
                className="absolute inset-y-0 left-0 bg-gradient-to-r from-violet-600/35 to-fuchsia-600/25 transition-all duration-300"
                style={{ width: `${pct}%` }}
              />
              <div className="relative z-10 flex items-center justify-between gap-2 text-xs">
                <span className="font-medium flex items-center gap-1.5 truncate">
                  {voted && <CheckCircle2 className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />}
                  <span className="truncate">{opt.text}</span>
                </span>
                <span className="flex items-center gap-1.5 shrink-0">
                  {opt.votes.length > 0 && (
                    <span className="flex items-center -space-x-1.5">
                      {opt.votes.slice(0, 3).map((uid) => {
                        const voter = usersById[uid];
                        return (
                          <img
                            key={uid}
                            src={voter?.avatar_url || getUserAvatarFallback(voter?.handle || uid)}
                            alt=""
                            referrerPolicy="no-referrer"
                            className="w-4 h-4 rounded-full object-cover ring-1 ring-[#11121A]"
                          />
                        );
                      })}
                    </span>
                  )}
                  <span className="font-mono-num text-[11px] font-bold text-zinc-300">
                    {opt.votes.length > 0 ? `${opt.votes.length} · ` : ''}
                    {pct}%
                  </span>
                </span>
              </div>
            </button>
          );
        })}
      </div>

      {onInspectVotes && (
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            onInspectVotes();
          }}
          className="w-full pt-2 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-zinc-400 hover:text-zinc-200 transition-colors"
        >
          <span className="flex items-center gap-2 min-w-0">
            {uniqueVoterIds.length > 0 ? (
              <span className="flex items-center -space-x-1.5 shrink-0">
                {uniqueVoterIds.slice(0, 3).map((uid) => {
                  const voter = usersById[uid];
                  return (
                    <img
                      key={uid}
                      src={voter?.avatar_url || getUserAvatarFallback(voter?.handle || uid)}
                      alt=""
                      referrerPolicy="no-referrer"
                      className="w-4 h-4 rounded-full object-cover ring-1 ring-[#11121A]"
                    />
                  );
                })}
              </span>
            ) : (
              <Users className="w-3.5 h-3.5 text-zinc-500 shrink-0" />
            )}
            <span className="truncate font-mono-num">
              {totalVotes} {totalVotes === 1 ? 'vote' : 'votes'}
            </span>
          </span>
          <span className="text-[10px] font-semibold text-fuchsia-300 shrink-0">
            View Votes
          </span>
        </button>
      )}
    </div>
  );
}

