import React, { useState } from 'react';
import { Ban, Check, ChevronDown, ChevronUp, Inbox, Shield, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { containsHiddenWord } from '../../lib/safetyFilters';
import { getUserAvatarFallback } from '../../services/avatarService';
import { MessageRequest } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface MessageRequestsInboxProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MessageRequestsInbox({ isOpen, onClose }: MessageRequestsInboxProps) {
  const { currentUser, messageRequests, usersById, respondMessageRequest } = useApp();
  const [showFiltered, setShowFiltered] = useState(false);
  if (!isOpen || !currentUser) return null;

  const hiddenWords = currentUser.vault_settings?.hiddenWords || [];
  const incoming = messageRequests.filter(
    (r) => r.recipient_id === currentUser.id && r.status === 'pending'
  );
  const cleanIncoming = incoming.filter(
    (r) => !containsHiddenWord(r.initial_message, hiddenWords)
  );
  const hiddenIncoming = incoming.filter((r) =>
    containsHiddenWord(r.initial_message, hiddenWords)
  );

  const renderRequestCard = (req: MessageRequest) => {
    const sender = usersById[req.sender_id];
    return (
      <div
        key={req.id}
        className="p-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 space-y-3"
      >
        <div className="flex items-center gap-3">
          <img
            src={sender?.avatar_url || getUserAvatarFallback(sender?.handle || 'user')}
            alt={sender?.display_name || 'User'}
            referrerPolicy="no-referrer"
            className="w-10 h-10 rounded-full object-cover"
          />
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate flex items-center gap-1">
              <span className="truncate">{sender?.display_name || 'GupShup User'}</span>
              <VerificationBadge tier={getUserVerificationTier(sender)} size="xs" />
            </div>
            <div className="text-xs text-zinc-400 truncate">
              @{sender?.handle || 'user'}
            </div>
          </div>
        </div>
        <p className="text-xs text-zinc-300 bg-white/[0.03] rounded-xl p-2.5">
          {req.initial_message}
        </p>
        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={async () => {
              await respondMessageRequest(req, 'accepted');
              onClose();
            }}
            className="min-h-[42px] py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-1 active:scale-95 transition-all"
          >
            <Check className="w-3.5 h-3.5" />
            <span>Accept</span>
          </button>
          <button
            type="button"
            onClick={() => respondMessageRequest(req, 'declined')}
            className="min-h-[42px] py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-all"
          >
            <X className="w-3.5 h-3.5" />
            <span>Decline</span>
          </button>
          <button
            type="button"
            onClick={() => respondMessageRequest(req, 'block')}
            className="min-h-[42px] py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-semibold flex items-center justify-center gap-1 active:scale-95 transition-all"
          >
            <Ban className="w-3.5 h-3.5" />
            <span>Block</span>
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 flex flex-col max-h-[82dvh] sm:max-h-[75dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Inbox className="w-4 h-4 text-fuchsia-400" />
            <span>Message Requests ({cleanIncoming.length})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close message requests"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
          {cleanIncoming.length === 0 && hiddenIncoming.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No pending message requests right now.
            </div>
          ) : (
            <>
              {cleanIncoming.length === 0 ? (
                <div className="py-6 text-center text-xs text-zinc-500">
                  No regular pending requests.
                </div>
              ) : (
                cleanIncoming.map((req) => renderRequestCard(req))
              )}

              {hiddenIncoming.length > 0 && (
                <div className="pt-2 border-t border-white/10 space-y-2">
                  <button
                    type="button"
                    onClick={() => setShowFiltered((v) => !v)}
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-white/[0.04] hover:bg-white/[0.07] border border-white/10 text-xs font-semibold text-zinc-300 flex items-center justify-between"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      <span>Filtered by Hidden Words ({hiddenIncoming.length})</span>
                    </span>
                    {showFiltered ? (
                      <ChevronUp className="w-4 h-4 text-zinc-400" />
                    ) : (
                      <ChevronDown className="w-4 h-4 text-zinc-400" />
                    )}
                  </button>
                  {showFiltered && (
                    <div className="space-y-2.5 opacity-85">
                      {hiddenIncoming.map((req) => renderRequestCard(req))}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
