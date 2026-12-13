import React from 'react';
import { Ban, Check, Inbox, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getUserAvatarFallback } from '../../services/avatarService';

interface MessageRequestsInboxProps {
  isOpen: boolean;
  onClose: () => void;
}

export function MessageRequestsInbox({ isOpen, onClose }: MessageRequestsInboxProps) {
  const { currentUser, messageRequests, usersById, respondMessageRequest } = useApp();
  if (!isOpen || !currentUser) return null;

  const incoming = messageRequests.filter(
    (r) => r.recipient_id === currentUser.id && r.status === 'pending'
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-3xl p-5 flex flex-col max-h-[75dvh] shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Inbox className="w-4 h-4 text-fuchsia-400" />
            <span>Message Requests ({incoming.length})</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
          {incoming.length === 0 ? (
            <div className="py-10 text-center text-xs text-zinc-500">
              No pending message requests right now.
            </div>
          ) : (
            incoming.map((req) => {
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
                      <div className="text-sm font-bold text-white truncate">
                        {sender?.display_name || 'GupShup User'}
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
                      className="py-2 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-1"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>Accept</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => respondMessageRequest(req, 'declined')}
                      className="py-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      <span>Decline</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => respondMessageRequest(req, 'block')}
                      className="py-2 rounded-xl bg-rose-500/15 hover:bg-rose-500/25 text-rose-400 text-xs font-semibold flex items-center justify-center gap-1"
                    >
                      <Ban className="w-3.5 h-3.5" />
                      <span>Block</span>
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
