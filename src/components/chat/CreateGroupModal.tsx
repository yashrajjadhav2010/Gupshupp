import React, { useState } from 'react';
import { Camera, Check, Loader2, Users, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';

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
    setCreating(true);
    try {
      await createGroupChat({
        name,
        description,
        avatarUrl,
        participantIds: selectedIds,
      });
      setName('');
      setDescription('');
      setAvatarUrl('');
      setSelectedIds([]);
      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <form
        onSubmit={handleCreate}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-3xl p-5 flex flex-col max-h-[82dvh] shadow-2xl space-y-4"
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Users className="w-4 h-4 text-fuchsia-400" />
            <span>Create Group Chat</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <label className="relative w-14 h-14 rounded-2xl overflow-hidden bg-[#0c0e14] border border-white/15 cursor-pointer shrink-0 flex items-center justify-center">
            <img
              src={avatarUrl || getGroupAvatarFallback(name || 'Group')}
              alt="Group avatar"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 hover:opacity-100 transition-opacity">
              {uploading ? (
                <Loader2 className="w-4 h-4 animate-spin text-white" />
              ) : (
                <Camera className="w-4 h-4 text-white" />
              )}
            </div>
            <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
          </label>
          <div className="flex-1 space-y-2">
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Group name..."
              required
              className="w-full px-3.5 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description (optional)"
              className="w-full px-3.5 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
          </div>
        </div>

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
                className={`w-full flex items-center justify-between gap-3 p-2.5 rounded-2xl border transition-colors ${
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
                    <div className="text-xs font-semibold text-white truncate">
                      {u.display_name}
                    </div>
                    <div className="text-[11px] text-zinc-500 truncate">@{u.handle}</div>
                  </div>
                </div>
                <span
                  className={`w-5 h-5 rounded-full flex items-center justify-center border ${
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
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2"
        >
          {creating && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Create Group</span>
        </button>
      </form>
    </div>
  );
}
