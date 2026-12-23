import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import { Compass, Flame, MessageCircle, Plus, User } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useWatchParty } from '../../contexts/WatchPartyContext';
import { getUserAvatarFallback } from '../../services/avatarService';

interface BottomNavProps {
  onOpenCreateSpark: () => void;
}

export const BottomNav = React.memo(function BottomNav({ onOpenCreateSpark }: BottomNavProps) {
  const { activeTab, setActiveTab, activeChatId, chats, currentUser } = useApp();
  const { activeRoom } = useWatchParty();

  const totalUnread = useMemo(
    () =>
      chats.reduce((sum, c) => {
        if (!currentUser || c.deleted_by?.includes(currentUser.id)) return sum;
        if (c.locked_by?.includes(currentUser.id) && currentUser.vault_settings?.hideLockedChats) {
          return sum;
        }
        return sum + (c.unread_counts?.[currentUser.id] || 0);
      }, 0),
    [chats, currentUser]
  );

  // Hide mobile bottom nav while inside an active full-screen chat or active Watch Party room
  if ((activeTab === 'chats' && activeChatId) || (activeTab === 'watch' && activeRoom)) {
    return null;
  }

  return (
    <nav className="md:hidden fixed bottom-0 left-0 right-0 z-40 px-2 pb-[max(0.45rem,env(safe-area-inset-bottom))] pt-1 bg-[#08090f]/97 md:bg-[#08090f]/92 md:backdrop-blur-2xl border-t border-white/10">
      <div className="grid grid-cols-5 items-center h-14 max-w-md mx-auto">
        {/* Chats */}
        <button
          type="button"
          onClick={() => setActiveTab('chats')}
          className="relative flex flex-col items-center justify-center min-h-[44px] text-zinc-400 active:scale-95 transition-transform"
        >
          {activeTab === 'chats' && (
            <motion.span
              layoutId="mobileBottomPill"
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="absolute inset-x-1.5 inset-y-1 rounded-2xl bg-white/10"
            />
          )}
          <div className="relative z-10 flex flex-col items-center">
            <MessageCircle
              className={`w-5 h-5 ${activeTab === 'chats' ? 'text-fuchsia-400' : 'text-zinc-400'}`}
            />
            {totalUnread > 0 && (
              <span className="absolute -top-1 -right-2 px-1.5 min-w-[16px] h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center font-mono-num">
                {totalUnread > 9 ? '9+' : totalUnread}
              </span>
            )}
            <span
              className={`text-[10px] mt-0.5 font-semibold whitespace-nowrap ${
                activeTab === 'chats' ? 'text-white' : 'text-zinc-500'
              }`}
            >
              Chats
            </span>
          </div>
        </button>

        {/* Sparks */}
        <button
          type="button"
          onClick={() => setActiveTab('sparks')}
          className="relative flex flex-col items-center justify-center min-h-[44px] text-zinc-400 active:scale-95 transition-transform"
        >
          {activeTab === 'sparks' && (
            <motion.span
              layoutId="mobileBottomPill"
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="absolute inset-x-1.5 inset-y-1 rounded-2xl bg-white/10"
            />
          )}
          <div className="relative z-10 flex flex-col items-center">
            <Flame
              className={`w-5 h-5 ${activeTab === 'sparks' ? 'text-fuchsia-400' : 'text-zinc-400'}`}
            />
            <span
              className={`text-[10px] mt-0.5 font-semibold whitespace-nowrap ${
                activeTab === 'sparks' ? 'text-white' : 'text-zinc-500'
              }`}
            >
              Sparks
            </span>
          </div>
        </button>

        {/* Elevated Central + Spark Button */}
        <div className="flex items-center justify-center">
          <button
            type="button"
            onClick={onOpenCreateSpark}
            aria-label="Create Spark"
            className="-mt-4 w-12 h-12 rounded-2xl bg-gradient-to-br from-violet-600 via-fuchsia-600 to-pink-500 text-white shadow-lg shadow-fuchsia-600/35 flex items-center justify-center active:scale-95 transition-transform border border-white/20"
          >
            <Plus className="w-6 h-6" />
          </button>
        </div>

        {/* Explore */}
        <button
          type="button"
          onClick={() => setActiveTab('explore')}
          className="relative flex flex-col items-center justify-center min-h-[44px] text-zinc-400 active:scale-95 transition-transform"
        >
          {activeTab === 'explore' && (
            <motion.span
              layoutId="mobileBottomPill"
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="absolute inset-x-1.5 inset-y-1 rounded-2xl bg-white/10"
            />
          )}
          <div className="relative z-10 flex flex-col items-center">
            <Compass
              className={`w-5 h-5 ${activeTab === 'explore' ? 'text-fuchsia-400' : 'text-zinc-400'}`}
            />
            <span
              className={`text-[10px] mt-0.5 font-semibold whitespace-nowrap ${
                activeTab === 'explore' ? 'text-white' : 'text-zinc-500'
              }`}
            >
              Explore
            </span>
          </div>
        </button>

        {/* Profile */}
        <button
          type="button"
          onClick={() => setActiveTab('profile')}
          className="relative flex flex-col items-center justify-center min-h-[44px] text-zinc-400 active:scale-95 transition-transform"
        >
          {activeTab === 'profile' && (
            <motion.span
              layoutId="mobileBottomPill"
              transition={{ type: 'spring', stiffness: 380, damping: 30 }}
              className="absolute inset-x-1.5 inset-y-1 rounded-2xl bg-white/10"
            />
          )}
          <div className="relative z-10 flex flex-col items-center">
            {currentUser ? (
              <div
                className={`w-[22px] h-[22px] rounded-full p-[1.5px] ${
                  activeTab === 'profile'
                    ? 'bg-gradient-to-tr from-violet-500 to-fuchsia-500'
                    : 'bg-white/20'
                }`}
              >
                <img
                  src={currentUser.avatar_url || getUserAvatarFallback(currentUser.handle)}
                  alt="Profile"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className="w-full h-full rounded-full object-cover"
                />
              </div>
            ) : (
              <User
                className={`w-5 h-5 ${activeTab === 'profile' ? 'text-fuchsia-400' : 'text-zinc-400'}`}
              />
            )}
            <span
              className={`text-[10px] mt-0.5 font-semibold whitespace-nowrap ${
                activeTab === 'profile' ? 'text-white' : 'text-zinc-500'
              }`}
            >
              Profile
            </span>
          </div>
        </button>
      </div>
    </nav>
  );
});
