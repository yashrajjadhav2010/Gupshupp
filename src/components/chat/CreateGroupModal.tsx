import React, { useState } from 'react';
import { Camera, Check, Loader2, Megaphone, Users, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface CreateGroupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateGroupModal({ isOpen, onClose }: CreateGroupModalProps) {
  const { currentUser, users, createGroupChat } = useApp();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [broadcastMode, setBroadcastMode] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [creating, setCreating] = useState(false);

  if (!isOpen || !currentUser) return null;

  const candidates = users.filter((u) => u.id !== currentUser.id && u.onboarding_completed);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageToCloudinary(file, { maxWidth: 640, maxHeight: 640 });
      setAvatarUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const toggleMember = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || selectedIds.length === 0 || creating) return;
    if (containsRestrictedEmoji([name, description])) {
      notifyRestrictedEmoji();
      return;
    }
    setCreating(true);
    try {
      await createGroupChat({
        name,
        description,
        avatarUrl,
        participantIds: selectedIds,
        broadcastMode,
      });
      setName('');
      setDescription('');
      setAvatarUrl('');
      setSelectedIds([]);
      setBroadcastMode(false);
      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onSubmit={handleCreate}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 flex flex-col max-h-[86dvh] sm:max-h-[82dvh] shadow-2xl space-y-3.5 sm:space-y-4"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Users className="w-4 h-4 text-fuchsia-400" />
            <span>Create Group Chat</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close create group"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <label className="relative w-16 h-16 rounded-2xl overflow-hidden bg-[#0c0e14] border border-white/15 cursor-pointer shrink-0 flex items-center justify-center">
            <img
              src={avatarUrl || getGroupAvatarFallback(name || 'Group')}
              alt="Group avatar"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-70 sm:opacity-0 sm:hover:opacity-100 transition-opacity">
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Camera className="w-4 h-4 text-white" />
              )}
            </div>
            <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
          </label>
          <div className="flex-1 min-w-0 space-y-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(sanitizeRestrictedInput(e.target.value).value)}
              placeholder="Group name..."
              required
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(sanitizeRestrictedInput(e.target.value).value)}
              placeholder="Description (optional)"
              className="w-full min-h-[42px] px-3.5 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>

        <label className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#0c0e14] border border-white/10 cursor-pointer">
          <div className="flex items-start gap-2.5 min-w-0">
            <Megaphone className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
            <div className="min-w-0">
              <div className="text-xs font-bold text-white">Announcement Broadcast Mode</div>
              <div className="text-[11px] text-zinc-400">
                Only admins post updates; members react, vote in polls, and reply in comments.
              </div>
            </div>
          </div>
          <input
            type="checkbox"
            checked={broadcastMode}
            onChange={(e) => setBroadcastMode(e.target.checked)}
            className="accent-emerald-500 w-4 h-4 shrink-0"
          />
        </label>

        <div className="text-xs font-semibold text-zinc-400">
          Select Members ({selectedIds.length} selected)
        </div>

        <div className="flex-1 overflow-y-auto space-y-1.5 min-h-[140px]">
          {candidates.map((u) => {
            const picked = selectedIds.includes(u.id);
            return (
              <button
                key={u.id}
                type="button"
                onClick={() => toggleMember(u.id)}
                className={`w-full min-h-[52px] flex items-center justify-between gap-3 p-2.5 rounded-2xl border active:scale-[0.99] transition-all ${
                  picked
                    ? 'bg-violet-600/20 border-violet-500/50'
                    : 'bg-[#0c0e14] border-white/5 hover:border-white/15'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <img
                    src={u.avatar_url || getUserAvatarFallback(u.handle)}
                    alt={u.display_name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover"
                  />
                  <div className="text-left min-w-0">
                    <div className="text-xs font-semibold text-white truncate flex items-center gap-1">
                      <span className="truncate">{u.display_name}</span>
                      <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">@{u.handle}</div>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border shrink-0 ${
                    picked ? 'bg-fuchsia-600 border-fuchsia-400 text-white' : 'border-white/20'
                  }`}
                >
                  {picked && <Check className="w-3 h-3" />}
                </span>
              </button>
            );
          })}
        </div>

        <button
          type="submit"
          disabled={!name.trim() || selectedIds.length === 0 || creating}
          className="w-full min-h-[46px] py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
        >
          {creating && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Create Group</span>
        </button>
      </form>
    </div>
  );
}
