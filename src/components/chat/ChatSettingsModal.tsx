import React, { useState } from 'react';
import { Camera, Check, Lock, Megaphone, Palette, Shield, Sparkles, Timer, Unlock, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { CHAT_THEMES } from '../../lib/constants';
import {
  DISAPPEARING_TIMER_OPTIONS,
  formatDisappearingDuration,
  getChatDisappearingSeconds,
} from '../../lib/disappearingMessages';
import { isThemeUnlocked, REWARD_THEME_REQUIREMENTS } from '../../lib/rewards';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { Chat, ChatThemeCategory } from '../../types';
import { isChatBroadcastMode } from '../common/VerificationBadge';
import { GroupInviteAdminSection } from './GroupInviteAdminSection';
import { LiveThemeBackground } from './LiveThemeBackground';

interface ChatSettingsModalProps {
  chat: Chat | null;
  isOpen: boolean;
  onClose: () => void;
  onOpenVaultSettings: () => void;
  onPromptSetVaultPin?: () => void;
}

export function ChatSettingsModal({
  chat,
  isOpen,
  onClose,
  onOpenVaultSettings,
  onPromptSetVaultPin,
}: ChatSettingsModalProps) {
  const {
    currentUser,
    userRewards,
    updateChatSettings,
    toggleLockChat,
    toggleChatBroadcastMode,
    setChatDisappearingTimer,
  } = useApp();
  const [category, setCategory] = useState<ChatThemeCategory>('All');
  const [groupName, setGroupName] = useState(chat?.group_name || '');
  const [groupDesc, setGroupDesc] = useState(chat?.group_description || '');
  const [lockedThemeNotice, setLockedThemeNotice] = useState<string | null>(null);
  const [savingTimer, setSavingTimer] = useState(false);

  if (!isOpen || !chat || !currentUser) return null;

  const isAdmin = chat.admins?.includes(currentUser.id);
  const canEditGroup = chat.is_group && (!chat.restrict_group_info || isAdmin);
  const isLocked = chat.locked_by?.includes(currentUser.id);
  const isBroadcastMode = isChatBroadcastMode(chat);
  const disappearingSec = getChatDisappearingSeconds(chat);
  const canEditDisappearing =
    !chat.is_group || ((!chat.restrict_group_info && !isBroadcastMode) || isAdmin);

  const categories: ChatThemeCategory[] = ['All', 'Live', 'Punch Board', 'Classic'];
  const filteredThemes = CHAT_THEMES.filter(
    (t) => category === 'All' || t.category === category
  );
  const activeTheme =
    CHAT_THEMES.find((t) => t.id === chat.theme_id) ||
    CHAT_THEMES.find((t) => t.id === 'y-signature') ||
    CHAT_THEMES[0];
  const liveCount = CHAT_THEMES.filter((t) => t.category === 'Live').length;

  const handleGroupAvatarChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const url = await uploadImageToCloudinary(file, { maxWidth: 640, maxHeight: 640 });
    await updateChatSettings(chat.id, { group_avatar: url });
  };

  const handleSaveGroupMeta = async () => {
    if (!groupName.trim()) return;
    if (containsRestrictedEmoji(groupName) || containsRestrictedEmoji(groupDesc)) {
      notifyRestrictedEmoji();
      return;
    }
    await updateChatSettings(chat.id, {
      group_name: groupName.trim(),
      group_description: groupDesc.trim(),
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-2xl bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[88dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Palette className="w-4 h-4 text-fuchsia-400" />
            <span>Chat Themes & Settings</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto py-4 space-y-6 pr-1">
          {/* Group Admin Controls */}
          {chat.is_group && (
            <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 space-y-3">
              <div className="text-xs font-bold text-zinc-300">Group Details</div>
              {canEditGroup ? (
                <>
                  <div className="flex items-center gap-3">
                    <label className="cursor-pointer px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0">
                      <Camera className="w-3.5 h-3.5 text-fuchsia-400" />
                      <span>Group Photo</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={handleGroupAvatarChange}
                        className="hidden"
                      />
                    </label>
                    <input
                      type="text"
                      value={groupName}
                      onChange={(e) => setGroupName(sanitizeRestrictedInput(e.target.value).value)}
                      placeholder="Group Name"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#151721] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={groupDesc}
                      onChange={(e) => setGroupDesc(sanitizeRestrictedInput(e.target.value).value)}
                      placeholder="Group description..."
                      className="flex-1 px-3 py-2 rounded-xl bg-[#151721] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
                    />
                    <button
                      type="button"
                      onClick={handleSaveGroupMeta}
                      className="px-4 py-2 rounded-xl bg-violet-600 text-xs font-bold text-white"
                    >
                      Save
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-zinc-500">Only admins can edit this group’s details.</p>
              )}

              {isAdmin && (
                <div className="space-y-2.5 pt-2 border-t border-white/5">
                  <label className="flex items-center justify-between cursor-pointer">
                    <span className="flex items-center gap-2 text-xs text-zinc-300">
                      <Shield className="w-3.5 h-3.5 text-amber-400" />
                      <span>Restrict editing group info to admins only</span>
                    </span>
                    <input
                      type="checkbox"
                      checked={chat.restrict_group_info}
                      onChange={(e) =>
                        updateChatSettings(chat.id, { restrict_group_info: e.target.checked })
                      }
                      className="accent-fuchsia-500 w-4 h-4"
                    />
                  </label>

                  <label className="flex items-start justify-between gap-3 pt-2 border-t border-white/5 cursor-pointer">
                    <span className="flex items-start gap-2 text-xs text-zinc-200 min-w-0">
                      <Megaphone className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        <span className="font-semibold block">Announcement Broadcast Mode</span>
                        <span className="text-[11px] text-zinc-400 block mt-0.5">
                          Only channel admins can post updates. Members can react, vote in polls, and reply in comments.
                        </span>
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={isBroadcastMode}
                      onChange={(e) =>
                        toggleChatBroadcastMode(chat.id, e.target.checked, chat.nicknames)
                      }
                      className="accent-emerald-500 w-4 h-4 shrink-0 mt-0.5"
                    />
                  </label>
                </div>
              )}
            </div>
          )}

          {chat.is_group && isAdmin && <GroupInviteAdminSection chat={chat} />}

          {/* Disappearing Messages Timer */}
          <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <div className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Timer className={`w-3.5 h-3.5 ${disappearingSec > 0 ? 'text-cyan-400' : 'text-zinc-400'}`} />
                  <span>Disappearing Messages</span>
                </div>
                <p className="text-[11px] text-zinc-400 mt-0.5 leading-relaxed">
                  {disappearingSec > 0
                    ? `New messages sent in this chat automatically disappear after ${formatDisappearingDuration(disappearingSec)}.`
                    : 'Turn on to auto-delete new messages after 24 hours, 7 days, or 90 days.'}
                </p>
              </div>
              <span
                className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap shrink-0 border ${
                  disappearingSec > 0
                    ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200'
                    : 'bg-white/5 border-white/10 text-zinc-400'
                }`}
              >
                {formatDisappearingDuration(disappearingSec)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DISAPPEARING_TIMER_OPTIONS.map((opt) => {
                const active = disappearingSec === opt.seconds;
                return (
                  <button
                    key={opt.seconds}
                    type="button"
                    disabled={!canEditDisappearing || savingTimer}
                    onClick={async () => {
                      if (!canEditDisappearing || active || savingTimer) return;
                      setSavingTimer(true);
                      try {
                        await setChatDisappearingTimer(chat.id, opt.seconds);
                      } finally {
                        setSavingTimer(false);
                      }
                    }}
                    className={`min-h-[40px] px-3 py-2 rounded-xl border text-xs font-bold transition-all active:scale-[0.98] disabled:opacity-50 ${
                      active
                        ? 'bg-cyan-500/20 border-cyan-400/60 text-cyan-100 shadow-sm shadow-cyan-500/15'
                        : 'bg-[#151721] border-white/10 text-zinc-300 hover:border-white/25 hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            {!canEditDisappearing && (
              <p className="text-[11px] text-amber-300/80">
                Only group admins can change the disappearing messages timer.
              </p>
            )}
          </div>

          {/* Secret Vault Lock Controls */}
          <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                {isLocked ? (
                  <Lock className="w-3.5 h-3.5 text-amber-400" />
                ) : (
                  <Unlock className="w-3.5 h-3.5 text-zinc-400" />
                )}
                <span>{isLocked ? 'Chat Locked in Secret Vault' : 'Lock Chat in Secret Vault'}</span>
              </div>
              <p className="text-[11px] text-zinc-400 mt-0.5">
                {currentUser.vault_pin_hash
                  ? 'Hidden from main chat list until your Vault PIN is entered.'
                  : 'Default PIN is 1234 — or set a custom PIN in Vault Settings.'}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenVaultSettings}
                className="flex-1 sm:flex-initial min-h-[38px] px-3 py-2 rounded-xl bg-white/5 hover:bg-white/10 text-xs font-semibold text-zinc-300"
              >
                Vault Settings
              </button>
              <button
                type="button"
                onClick={async () => {
                  const locking = !isLocked;
                  await toggleLockChat(chat.id);
                  if (locking) {
                    onClose();
                    if (!currentUser.vault_pin_hash) {
                      onPromptSetVaultPin?.();
                    }
                  }
                }}
                className={`flex-1 sm:flex-initial min-h-[38px] px-3.5 py-2 rounded-xl text-xs font-bold ${
                  isLocked
                    ? 'bg-amber-500 text-zinc-950'
                    : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                }`}
              >
                {isLocked ? 'Unlock' : 'Lock Chat'}
              </button>
            </div>
          </div>

          {/* Chat Themes & Live Wallpapers Picker */}
          <div className="space-y-3.5">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Wallpapers & Themes ({filteredThemes.length})</span>
              </div>
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar max-w-full">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setCategory(cat)}
                    className={`min-h-[32px] px-3 py-1 rounded-xl text-[11px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
                      category === cat
                        ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                        : 'bg-[#0c0e14] text-zinc-400 hover:text-white border border-white/10'
                    }`}
                  >
                    {cat === 'Live' ? `Live (${liveCount})` : cat}
                  </button>
                ))}
              </div>
            </div>

            {/* Active Wallpaper Live Preview Stage */}
            <div
              className={`relative h-32 rounded-2xl overflow-hidden border border-white/15 p-3.5 flex flex-col justify-between ${activeTheme.bgClass}`}
            >
              {activeTheme.liveType && (
                <LiveThemeBackground liveType={activeTheme.liveType} compact />
              )}
              <div className="relative z-10 flex items-center justify-between text-[11px] text-zinc-200/90">
                <span className="font-semibold truncate">{activeTheme.name}</span>
                <span className="text-zinc-300/75 whitespace-nowrap shrink-0">
                  {activeTheme.liveType ? 'Animated Live Canvas' : activeTheme.category}
                </span>
              </div>
              <div className="relative z-10 flex flex-col gap-1.5">
                <div
                  className={`self-start px-3 py-1.5 rounded-2xl rounded-bl-sm text-[11px] max-w-[75%] truncate ${activeTheme.receivedBubbleClass}`}
                >
                  Look how smooth this wallpaper feels ✨
                </div>
                <div
                  className={`self-end px-3 py-1.5 rounded-2xl rounded-br-sm text-[11px] max-w-[75%] truncate ${activeTheme.sentBubbleClass}`}
                >
                  Night vibe locked in 🔥
                </div>
              </div>
            </div>

            {lockedThemeNotice && (
              <div className="px-3 py-2 rounded-xl bg-amber-500/10 border border-amber-400/30 text-[11px] text-amber-200">
                {lockedThemeNotice}
              </div>
            )}

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {filteredThemes.map((t) => {
                const selected = chat.theme_id === t.id;
                const unlocked = isThemeUnlocked(t.id, userRewards);
                const reqLabel =
                  REWARD_THEME_REQUIREMENTS[t.id] || t.unlockRequirementLabel || '';
                return (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => {
                      if (!unlocked) {
                        setLockedThemeNotice(
                          `${t.name} unlocks when you: ${reqLabel}`
                        );
                        return;
                      }
                      setLockedThemeNotice(null);
                      void updateChatSettings(chat.id, { theme_id: t.id });
                    }}
                    className={`group relative rounded-2xl p-2.5 border text-left transition-all active:scale-[0.98] ${
                      selected
                        ? 'border-fuchsia-400 bg-violet-600/15 shadow-lg shadow-fuchsia-950/30'
                        : !unlocked
                        ? 'border-white/5 bg-[#090b10] opacity-75'
                        : 'border-white/10 bg-[#0c0e14] hover:border-white/25'
                    }`}
                  >
                    <div
                      className="h-14 rounded-xl mb-2 p-2 flex flex-col justify-between overflow-hidden relative"
                      style={{ background: t.previewSwatch }}
                    >
                      <span className="self-start px-2 py-0.5 rounded-lg bg-black/50 text-[9px] text-white backdrop-blur-sm">
                        Hey!
                      </span>
                      <span className="self-end px-2 py-0.5 rounded-lg bg-white/25 text-[9px] text-white backdrop-blur-sm">
                        Vibes ✨
                      </span>
                      {!unlocked && (
                        <span className="absolute top-1.5 right-1.5 w-6 h-6 rounded-lg bg-black/70 border border-white/15 flex items-center justify-center">
                          <Lock className="w-3 h-3 text-amber-300" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-xs font-semibold text-white truncate">{t.name}</span>
                      {selected && <Check className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />}
                    </div>
                    <div className="text-[10px] text-zinc-400 mt-0.5 truncate">
                      {!unlocked
                        ? `Reward: ${reqLabel}`
                        : t.category === 'Live'
                        ? 'Live animated'
                        : t.category}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
