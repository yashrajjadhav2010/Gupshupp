import React, { useState } from 'react';
import { BadgeCheck, Search, ShieldCheck, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getUserAvatarFallback } from '../../services/avatarService';

interface AdminPanelProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AdminPanel({ isOpen, onClose }: AdminPanelProps) {
  const { users, toggleUserVerified } = useApp();
  const [query, setQuery] = useState('');

  if (!isOpen) return null;

  const q = query.trim().toLowerCase();
  const list = users.filter((u) => {
    if (!q) return true;
    return u.display_name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q);
  });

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
            <ShieldCheck className="w-4 h-4 text-blue-400" />
            <span>Verification Badge Manager</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close admin panel"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white active:scale-95 transition-all"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="relative my-3">
          <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter users..."
            className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white focus:outline-none focus:border-violet-500"
          />
        </div>

        <div className="flex-1 overflow-y-auto space-y-2">
          {list.map((u) => (
            <div
              key={u.id}
              className="flex items-center justify-between gap-3 p-2.5 rounded-2xl bg-[#0c0e14] border border-white/5"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={u.avatar_url || getUserAvatarFallback(u.handle)}
                  alt={u.display_name}
                  referrerPolicy="no-referrer"
                  className="w-9 h-9 rounded-full object-cover"
                />
                <div className="min-w-0">
                  <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                    <span>{u.display_name}</span>
                    {u.is_verified && <BadgeCheck className="w-3.5 h-3.5 text-blue-400" />}
                  </div>
                  <div className="text-[11px] text-zinc-500 truncate">@{u.handle}</div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => toggleUserVerified(u.id, !u.is_verified)}
                className={`min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 active:scale-95 transition-all ${
                  u.is_verified
                    ? 'bg-blue-500/20 text-blue-300 border border-blue-500/30'
                    : 'bg-white/10 text-zinc-300 hover:bg-white/15'
                }`}
              >
                {u.is_verified ? 'Verified' : 'Verify'}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
