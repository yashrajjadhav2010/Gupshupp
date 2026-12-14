import React from 'react';
import { AtSign } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { filterMentionCandidates, findUserByHandle } from '../../lib/mentions';
import { getUserAvatarFallback } from '../../services/avatarService';
import { UserProfile } from '../../types';
import { getUserVerificationTier, VerificationBadge } from './VerificationBadge';

interface MentionSuggestionListProps {
  query: string | null;
  onSelect: (user: UserProfile) => void;
  excludeUserId?: string | null;
  placement?: 'above' | 'below';
  className?: string;
}

export function MentionSuggestionList({
  query,
  onSelect,
  excludeUserId,
  placement = 'below',
  className = '',
}: MentionSuggestionListProps) {
  const { users } = useApp();

  if (query === null) return null;

  const candidates = filterMentionCandidates(users, query, excludeUserId, 6);
  if (candidates.length === 0) return null;

  return (
    <div
      className={`rounded-2xl bg-[#131520] border border-white/15 shadow-2xl overflow-hidden z-40 ${
        placement === 'above' ? 'mb-1.5' : 'mt-1.5'
      } ${className}`}
    >
      <div className="px-3 py-1.5 border-b border-white/[0.07] flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
        <AtSign className="w-3 h-3 text-fuchsia-400" />
        <span>Mention people</span>
      </div>
      <div className="max-h-44 overflow-y-auto divide-y divide-white/[0.05]">
        {candidates.map((u) => (
          <button
            key={u.id}
            type="button"
            onMouseDown={(e) => {
              e.preventDefault();
              onSelect(u);
            }}
            className="w-full px-3 py-2 flex items-center gap-2.5 text-left hover:bg-white/[0.07] active:bg-white/[0.1] transition-colors"
          >
            <img
              src={u.avatar_url || getUserAvatarFallback(u.handle)}
              alt={u.display_name}
              referrerPolicy="no-referrer"
              className="w-7 h-7 rounded-full object-cover border border-white/15 shrink-0"
            />
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white flex items-center gap-1 min-w-0">
                <span className="truncate">{u.display_name}</span>
                <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
              </div>
              <div className="text-[11px] text-zinc-400 truncate">@{u.handle}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
  );
}

interface MentionTextProps {
  text: string;
  onMentionClick?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
  mentionClassName?: string;
  hashtagClassName?: string;
}

export function MentionText({
  text,
  onMentionClick,
  onHashtagClick,
  mentionClassName = 'text-sky-400 hover:underline font-semibold',
  hashtagClassName = 'text-sky-400 hover:underline font-medium',
}: MentionTextProps) {
  const { users } = useApp();
  const parts = text.split(/(#[A-Za-z0-9_]+|@[A-Za-z0-9_.]+)/g);

  return (
    <>
      {parts.map((part, idx) => {
        if (/^#[A-Za-z0-9_]+$/.test(part)) {
          if (onHashtagClick) {
            const cleanTag = part.slice(1);
            return (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onHashtagClick(cleanTag);
                }}
                className={`inline cursor-pointer align-baseline ${hashtagClassName}`}
              >
                {part}
              </button>
            );
          }
          return (
            <span key={idx} className={hashtagClassName}>
              {part}
            </span>
          );
        }
        if (/^@[A-Za-z0-9_.]+$/.test(part)) {
          const matchedUser = findUserByHandle(users, part);
          if (matchedUser && onMentionClick) {
            return (
              <button
                key={idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onMentionClick(matchedUser.id);
                }}
                className={`inline cursor-pointer align-baseline ${mentionClassName}`}
              >
                {part}
              </button>
            );
          }
          return (
            <span key={idx} className={mentionClassName}>
              {part}
            </span>
          );
        }
        return <React.Fragment key={idx}>{part}</React.Fragment>;
      })}
    </>
  );
}
