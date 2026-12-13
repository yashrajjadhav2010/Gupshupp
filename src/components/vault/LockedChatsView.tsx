import React from 'react';
import { Lock, Settings, Unlock, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';
import { getChatVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface LockedChatsViewProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenSettings: () => void;
}

export function LockedChatsView({
  isOpen,
  onClose,
  onOpenSettings,
}: LockedChatsViewProps) {
  const {
    currentUser,
    chats,
    usersById,
    setActiveChatId,
    toggleLockChat,
    setVaultUnlocked,
  } = useApp();

  if (!isOpen || !currentUser) return null;

  const lockedChats = chats.filter(
    (c) =>
      c.locked_by?.includes(currentUser.id) && !c.deleted_by?.includes(currentUser.id)
  );

  return (
    <div
      onClick={() => {
        setVaultUnlocked(false);
        onClose();
      }}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-amber-500/30 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 flex flex-col max-h-[82dvh] sm:max-h-[80dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-2.5 shrink-0" />
        <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-amber-300">
            <Lock className="w-4 h-4" />
            <span>GupShup Locked Chats</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={onOpenSettings}
              title="Vault Settings"
              aria-label="Vault Settings"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setVaultUnlocked(false);
                onClose();
              }}
              aria-label="Close locked chats"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto py-3 space-y-2">
          {lockedChats.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Lock className="w-8 h-8 text-zinc-600 mx-auto" />
              <p className="text-xs text-zinc-400">
                No locked chats yet. Open any chat’s Settings to lock it inside your Secret Vault.
              </p>
            </div>
          ) : (
            lockedChats.map((chat) => {
              const otherId = !chat.is_group
                ? chat.participants.find((id) => id !== currentUser.id) || ''
                : '';
              const other = otherId ? usersById[otherId] : null;
              const name = chat.is_group
                ? chat.group_name || 'Group'
                : other?.display_name || 'Direct Chat';
              const avatar = chat.is_group
                ? chat.group_avatar || getGroupAvatarFallback(name)
                : other?.avatar_url || getUserAvatarFallback(other?.handle || 'user');

              return (
                <div
                  key={chat.id}
                  className="min-h-[60px] flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#0c0e14] border border-white/10"
                >
                  <button
                    type="button"
                    onClick={() => {
                      setActiveChatId(chat.id);
                      onClose();
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <img
                      src={avatar}
                      alt={name}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                        <span className="truncate">{name}</span>
                        <VerificationBadge
                          tier={getChatVerificationTier(chat, usersById, currentUser.id)}
                          size="xs"
                        />
                      </div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {chat.last_message_text || 'Locked conversation'}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLockChat(chat.id)}
                    title="Unlock chat"
                    aria-label="Unlock chat"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl bg-white/5 hover:bg-amber-500/20 text-amber-300 active:scale-95 transition-all shrink-0"
                  >
                    <Unlock className="w-4 h-4" />
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
