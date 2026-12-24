import React, { useEffect, useMemo, useState } from 'react';
import { BarChart3, CheckCircle2, X } from 'lucide-react';
import { getUserAvatarFallback } from '../../services/avatarService';
import { Message, UserProfile } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface PollVotesModalProps {
  message: Message | null;
  initialOptionId?: string | null;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  nicknames?: Record<string, string>;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
}

export function PollVotesModal({
  message,
  initialOptionId,
  currentUserId,
  usersById,
  nicknames,
  onClose,
  onViewProfile,
}: PollVotesModalProps) {
  const poll = message?.poll_data || null;
  const [selectedTab, setSelectedTab] = useState<string>(initialOptionId || 'all');

  useEffect(() => {
    if (!poll) return;
    if (initialOptionId && poll.options.some((o) => o.id === initialOptionId)) {
      setSelectedTab(initialOptionId);
    } else {
      setSelectedTab('all');
    }
  }, [initialOptionId, message?.id, poll]);

  const totalVotes = useMemo(
    () => (poll ? poll.options.reduce((sum, o) => sum + o.votes.length, 0) : 0),
    [poll]
  );

  const visibleRows = useMemo(() => {
    if (!poll) return [];
    const optionsToShow =
      selectedTab === 'all'
        ? poll.options
        : poll.options.filter((o) => o.id === selectedTab);

    const rows: { uid: string; optionId: string; optionText: string; name: string }[] = [];
    for (const opt of optionsToShow) {
      for (const uid of opt.votes) {
        const user = usersById[uid];
        const name =
          uid === currentUserId
            ? 'You'
            : nicknames?.[uid] || user?.display_name || 'Member';
        rows.push({
          uid,
          optionId: opt.id,
          optionText: opt.text,
          name,
        });
      }
    }

    return rows.sort((a, b) => {
      if (a.uid === currentUserId && b.uid !== currentUserId) return -1;
      if (b.uid === currentUserId && a.uid !== currentUserId) return 1;
      return a.name.localeCompare(b.name);
    });
  }, [currentUserId, nicknames, poll, selectedTab, usersById]);

  if (!message || !poll) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="Poll votes"
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[82dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        {/* Header */}
        <div className="px-5 py-3.5 border-b border-white/10 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <BarChart3 className="w-4 h-4 text-fuchsia-400 shrink-0" />
              <span>Poll Votes</span>
              <span className="text-xs font-mono-num text-zinc-400">{totalVotes}</span>
            </div>
            <p className="text-xs text-zinc-400 mt-0.5 line-clamp-2 break-words">
              {poll.question}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close poll votes"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Option Filter Tabs */}
        <div className="px-4 py-2.5 border-b border-white/[0.08] flex items-center gap-1.5 overflow-x-auto no-scrollbar shrink-0 bg-[#0d0e16]">
          <button
            type="button"
            onClick={() => setSelectedTab('all')}
            className={`min-h-[34px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 border transition-colors shrink-0 ${
              selectedTab === 'all'
                ? 'bg-fuchsia-600/25 border-fuchsia-400/50 text-white'
                : 'bg-white/[0.04] border-white/10 text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>All</span>
            <span className="font-mono-num text-[11px] opacity-80">{totalVotes}</span>
          </button>

          {poll.options.map((opt) => {
            const isActive = selectedTab === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedTab(opt.id)}
                className={`min-h-[34px] max-w-[180px] px-3 py-1 rounded-xl text-xs font-bold whitespace-nowrap inline-flex items-center gap-1.5 border transition-colors shrink-0 ${
                  isActive
                    ? 'bg-fuchsia-600/25 border-fuchsia-400/50 text-white'
                    : 'bg-white/[0.04] border-white/10 text-zinc-300 hover:bg-white/[0.08]'
                }`}
              >
                <span className="truncate">{opt.text}</span>
                <span className="font-mono-num text-[11px] opacity-85 shrink-0">
                  {opt.votes.length}
                </span>
              </button>
            );
          })}
        </div>

        {/* Voters List */}
        <div className="flex-1 overflow-y-auto px-4 py-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-1.5">
          {visibleRows.length === 0 ? (
            <div className="py-10 text-center space-y-1">
              <p className="text-xs font-semibold text-zinc-300">No votes for this option yet</p>
              <p className="text-[11px] text-zinc-500">
                Tap an option inside the poll card to cast your vote.
              </p>
            </div>
          ) : (
            visibleRows.map(({ uid, optionId, optionText, name }) => {
              const user = usersById[uid];
              const isMe = uid === currentUserId;
              return (
                <button
                  key={`${optionId}_${uid}`}
                  type="button"
                  disabled={isMe || !onViewProfile || !user}
                  onClick={() => {
                    if (isMe || !onViewProfile || !user) return;
                    onClose();
                    onViewProfile(uid);
                  }}
                  className="w-full min-h-[50px] px-3 py-2 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.06] disabled:hover:bg-[#0c0e14] border border-white/[0.06] flex items-center justify-between gap-3 text-left transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={user?.avatar_url || getUserAvatarFallback(user?.handle || uid)}
                      alt={name}
                      referrerPolicy="no-referrer"
                      className="w-9 h-9 rounded-full object-cover border border-white/10 shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1 min-w-0">
                        <span className="text-xs font-bold text-white truncate">{name}</span>
                        {!isMe && (
                          <VerificationBadge
                            tier={getUserVerificationTier(user)}
                            size="xs"
                          />
                        )}
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {selectedTab === 'all'
                          ? `Voted: ${optionText}`
                          : user?.handle
                          ? `@${user.handle}`
                          : 'Group member'}
                      </div>
                    </div>
                  </div>
                  <CheckCircle2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
