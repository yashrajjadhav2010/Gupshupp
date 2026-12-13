import React from 'react';
import { Lock, Settings, Unlock, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getGroupAvatarFallback, getUserAvatarFallback } from '../../services/avatarService';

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
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xl flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#11121A] border border-amber-500/30 rounded-3xl p-5 flex flex-col max-h-[80dvh] shadow-2xl">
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
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <Settings className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => {
                setVaultUnlocked(false);
                onClose();
              }}
              className="p-2 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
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
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#0c0e14] border border-white/10"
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
                      <div className="text-xs font-bold text-white truncate">{name}</div>
                      <div className="text-[11px] text-zinc-400 truncate">
                        {chat.last_message_text || 'Locked conversation'}
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleLockChat(chat.id)}
                    title="Unlock chat"
                    className="p-2 rounded-xl bg-white/5 hover:bg-amber-500/20 text-amber-300 transition-colors shrink-0"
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
