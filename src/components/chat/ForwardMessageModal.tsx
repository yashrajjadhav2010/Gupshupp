import React, { useState } from 'react';
import { Check, Forward, Loader2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { Message } from '../../types';

interface ForwardMessageModalProps {
  message: Message | null;
  onClose: () => void;
}

export function ForwardMessageModal({ message, onClose }: ForwardMessageModalProps) {
  const { currentUser, chats, usersById, forwardMessage } = useApp();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [sending, setSending] = useState(false);

  if (!message || !currentUser) return null;

  const visibleChats = chats.filter((c) => !c.deleted_by?.includes(currentUser.id));

  const toggle = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleForward = async () => {
    if (selectedIds.length === 0 || sending) return;
    setSending(true);
    try {
      await forwardMessage(message, selectedIds);
      setSelectedIds([]);
      onClose();
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-3xl p-5 flex flex-col max-h-[75dvh] shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Forward className="w-4 h-4 text-fuchsia-400" />
            <span>Forward Message</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-1.5">
          {visibleChats.map((c) => {
            const otherId = !c.is_group
              ? c.participants.find((id) => id !== currentUser.id) || ''
              : '';
            const other = otherId ? usersById[otherId] : null;
            const name = c.is_group
              ? c.group_name || 'Group'
              : other?.display_name || 'Chat';
            const avatar = c.is_group
              ? c.group_avatar || getGroupAvatarFallback(name)
              : other?.avatar_url || getUserAvatarFallback(other?.handle || 'user');
            const chosen = selectedIds.includes(c.id);

            return (
              <button
                key={c.id}
                type="button"
                onClick={() => toggle(c.id)}
                className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl border transition-colors ${
                  chosen
                    ? 'bg-violet-600/20 border-violet-500/50'
                    : 'bg-[#0c0e14] border-white/5 hover:border-white/15'
                }`}
              >
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={avatar}
                    alt={name}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-full object-cover"
                  />
                  <span className="text-xs font-semibold text-white truncate">{name}</span>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border ${
                    chosen
                      ? 'bg-fuchsia-600 border-fuchsia-400 text-white'
                      : 'border-white/20'
                  }`}
                >
                  {chosen && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={selectedIds.length === 0 || sending}
          onClick={handleForward}
          className="mt-2 w-full py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2"
        >
          {sending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Forward className="w-4 h-4" />}
          <span>Forward to {selectedIds.length} chat{selectedIds.length === 1 ? '' : 's'}</span>
        </button>
      </div>
    </div>
  );
}
