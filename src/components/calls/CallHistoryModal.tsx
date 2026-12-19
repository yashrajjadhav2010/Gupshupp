import React, { useEffect, useState } from 'react';
import {
  Phone,
  PhoneIncoming,
  PhoneMissed,
  PhoneOff,
  PhoneOutgoing,
  Shield,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useCall } from '../../contexts/CallContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { CallLog } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface CallHistoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
}

function formatDurationBadge(sec: number): string {
  if (!sec || sec <= 0) return '0s';
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  if (m === 0) return `${s}s`;
  return `${m}m ${s}s`;
}

function formatTimestamp(iso: string): string {
  const d = new Date(iso);
  const now = new Date();
  const time = d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  if (d.toDateString() === now.toDateString()) {
    return `Today, ${time}`;
  }
  return `${d.toLocaleDateString([], { month: 'short', day: 'numeric' })} · ${time}`;
}

export function CallHistoryModal({
  isOpen,
  onClose,
  onViewProfile,
}: CallHistoryModalProps) {
  const { currentUser, usersById, blockedUsers, chats } = useApp();
  const {
    callHistory,
    refreshCallHistory,
    clearMissedBadge,
    startCall,
    firewallRelayMode,
    setFirewallRelayMode,
  } = useCall();
  const [filter, setFilter] = useState<'all' | 'missed'>('all');

  useEffect(() => {
    if (isOpen) {
      clearMissedBadge();
      void refreshCallHistory();
    }
  }, [clearMissedBadge, isOpen, refreshCallHistory]);

  if (!isOpen || !currentUser) return null;

  const filtered = callHistory.filter((log) => {
    if (filter === 'missed') {
      return (
        log.status === 'missed' ||
        log.status === 'declined' ||
        log.status === 'failed'
      );
    }
    return true;
  });

  const renderStatusMeta = (log: CallLog) => {
    const isOutgoing = log.caller_id === currentUser.id;
    if (log.status === 'missed') {
      return {
        icon: <PhoneMissed className="w-3.5 h-3.5 text-rose-400" />,
        label: isOutgoing ? 'No answer' : 'Missed voice call',
        tone: 'text-rose-400',
      };
    }
    if (log.status === 'declined') {
      return {
        icon: <PhoneOff className="w-3.5 h-3.5 text-amber-400" />,
        label: isOutgoing ? 'Declined' : 'Declined incoming call',
        tone: 'text-amber-300',
      };
    }
    if (log.status === 'cancelled') {
      return {
        icon: <PhoneOutgoing className="w-3.5 h-3.5 text-zinc-400" />,
        label: isOutgoing ? 'Cancelled' : 'Missed call',
        tone: 'text-zinc-400',
      };
    }
    if (log.status === 'failed') {
      return {
        icon: <PhoneOff className="w-3.5 h-3.5 text-rose-400" />,
        label: log.ended_reason || 'Connection failed',
        tone: 'text-rose-300',
      };
    }
    if (isOutgoing) {
      return {
        icon: <PhoneOutgoing className="w-3.5 h-3.5 text-violet-400" />,
        label: `Outgoing · ${formatDurationBadge(log.duration_sec)}`,
        tone: 'text-zinc-300',
      };
    }
    return {
      icon: <PhoneIncoming className="w-3.5 h-3.5 text-emerald-400" />,
      label: `Incoming · ${formatDurationBadge(log.duration_sec)}`,
      tone: 'text-emerald-300',
    };
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[85dvh] shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mb-3" />

        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Phone className="w-4 h-4 text-fuchsia-400" />
            <span>Voice Calls</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close call history"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Firewall-Safe Mode Toggle */}
        <div className="mt-3 flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0 text-fuchsia-300">
              <ShieldCheck className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate">
                Firewall-Safe Mode (HTTPS)
              </div>
              <div className="text-[11px] text-zinc-400 truncate">
                Bypass blocked Wi-Fi / office firewalls automatically
              </div>
            </div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={firewallRelayMode}
            aria-label="Toggle Firewall-Safe Mode"
            onClick={() => setFirewallRelayMode(!firewallRelayMode)}
            className={`relative w-11 h-6 rounded-full transition-colors shrink-0 ${
              firewallRelayMode ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600' : 'bg-white/15'
            }`}
          >
            <span
              className={`absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform ${
                firewallRelayMode ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        {/* Filter Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 mt-2.5 rounded-2xl bg-[#0c0e14] border border-white/10">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`py-2 rounded-xl text-xs font-bold transition-colors ${
              filter === 'all'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            All Calls
          </button>
          <button
            type="button"
            onClick={() => setFilter('missed')}
            className={`py-2 rounded-xl text-xs font-bold transition-colors ${
              filter === 'missed'
                ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                : 'text-zinc-400 hover:text-white'
            }`}
          >
            Missed &amp; Declined
          </button>
        </div>

        {/* Logs List */}
        <div className="flex-1 overflow-y-auto py-3 space-y-2">
          {filtered.length === 0 ? (
            <div className="py-14 text-center space-y-2">
              <div className="w-12 h-12 rounded-2xl bg-white/[0.04] border border-white/10 mx-auto flex items-center justify-center text-zinc-500">
                <Phone className="w-5 h-5" />
              </div>
              <div className="text-sm font-semibold text-zinc-300">
                {filter === 'missed' ? 'No missed calls' : 'No recent voice calls'}
              </div>
              <p className="text-xs text-zinc-500 max-w-xs mx-auto">
                Start a free peer-to-peer voice call from any 1-to-1 chat or user profile.
              </p>
            </div>
          ) : (
            filtered.map((log) => {
              const peerId =
                log.caller_id === currentUser.id ? log.callee_id : log.caller_id;
              const peer = usersById[peerId];
              const meta = renderStatusMeta(log);
              const isBlocked = blockedUsers.some(
                (b) =>
                  (b.blocker_id === currentUser.id && b.blocked_id === peerId) ||
                  (b.blocker_id === peerId && b.blocked_id === currentUser.id)
              );
              const directChat = chats.find(
                (c) =>
                  !c.is_group &&
                  c.participants.includes(currentUser.id) &&
                  c.participants.includes(peerId)
              );

              return (
                <div
                  key={log.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#0c0e14] border border-white/5 hover:border-white/10 transition-colors"
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (peer && onViewProfile) {
                        onClose();
                        onViewProfile(peer.id);
                      }
                    }}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left"
                  >
                    <img
                      src={
                        peer?.avatar_url ||
                        getUserAvatarFallback(peer?.handle || peerId)
                      }
                      alt={peer?.display_name || 'User'}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-full object-cover border border-white/10 shrink-0"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate flex items-center gap-1">
                        <span className="truncate">
                          {peer?.display_name || 'Tashaan User'}
                        </span>
                        <VerificationBadge tier={getUserVerificationTier(peer)} size="xs" />
                      </div>
                      <div className={`text-[11px] flex items-center gap-1.5 mt-0.5 ${meta.tone}`}>
                        {meta.icon}
                        <span className="truncate">{meta.label}</span>
                      </div>
                      <div className="text-[10px] text-zinc-500 mt-0.5 font-mono-num">
                        {formatTimestamp(log.created_at)}
                      </div>
                    </div>
                  </button>

                  {peer && !isBlocked && (
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        void startCall(peer, log.chat_id || directChat?.id || null);
                      }}
                      title={`Call ${peer.display_name}`}
                      aria-label={`Call ${peer.display_name}`}
                      className="w-10 h-10 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 border border-emerald-500/30 text-emerald-400 flex items-center justify-center shrink-0 active:scale-95 transition-all"
                    >
                      <Phone className="w-4 h-4" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="pt-2.5 border-t border-white/10 flex items-center justify-center gap-1.5 text-[11px] text-zinc-500">
          <Shield className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <span>Only call metadata is saved — conversations are never recorded.</span>
        </div>
      </div>
    </div>
  );
}
