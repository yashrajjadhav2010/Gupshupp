import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Link2,
  Loader2,
  RefreshCw,
  Share2,
  ShieldCheck,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  buildGroupInviteUrl,
  GroupJoinRequest,
  readGroupInviteConfig,
  readGroupJoinRequests,
} from '../../lib/groupInvites';
import { getUserAvatarFallback } from '../../services/avatarService';
import { Chat } from '../../types';

interface GroupInviteAdminSectionProps {
  chat: Chat;
  compact?: boolean;
}

export function GroupInviteAdminSection({ chat, compact = false }: GroupInviteAdminSectionProps) {
  const {
    currentUser,
    usersById,
    generateOrUpdateGroupInvite,
    fetchGroupJoinRequests,
    resolveGroupJoinRequest,
  } = useApp();

  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [requests, setRequests] = useState<GroupJoinRequest[]>(() =>
    readGroupJoinRequests(chat)
  );
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [resolvingUserId, setResolvingUserId] = useState<string | null>(null);

  const isAdmin = Boolean(currentUser && chat.admins?.includes(currentUser.id));
  const config = readGroupInviteConfig(chat);

  const refreshRequests = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingRequests(true);
    try {
      const list = await fetchGroupJoinRequests(chat.id);
      setRequests(list);
    } finally {
      setLoadingRequests(false);
    }
  }, [chat.id, fetchGroupJoinRequests, isAdmin]);

  useEffect(() => {
    if (isAdmin) {
      void refreshRequests();
    }
  }, [isAdmin, refreshRequests, chat.nicknames]);

  if (!chat.is_group || !isAdmin) return null;

  const inviteUrl = config?.code ? buildGroupInviteUrl(config.code) : '';

  const handleToggleEnabled = async () => {
    setBusy(true);
    try {
      await generateOrUpdateGroupInvite(chat.id, {
        enabled: config ? !config.enabled : true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleResetCode = async () => {
    setBusy(true);
    try {
      await generateOrUpdateGroupInvite(chat.id, {
        enabled: true,
        resetCode: true,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleToggleApproval = async (checked: boolean) => {
    setBusy(true);
    try {
      await generateOrUpdateGroupInvite(chat.id, {
        enabled: config?.enabled ?? true,
        requireApproval: checked,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCopy = async () => {
    if (!inviteUrl) return;
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleNativeShare = async () => {
    if (!inviteUrl) return;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: `Join ${chat.group_name || 'Group Chat'} on Tashaan`,
          text: `Tap to join ${chat.group_name || 'our group'} on Tashaan.`,
          url: inviteUrl,
        });
        return;
      } catch {
        // Fallback to clipboard copy
      }
    }
    await handleCopy();
  };

  const handleResolve = async (requesterId: string, action: 'approve' | 'decline') => {
    setResolvingUserId(requesterId);
    try {
      const ok = await resolveGroupJoinRequest(chat.id, requesterId, action);
      if (ok) {
        setRequests((prev) => prev.filter((r) => r.userId !== requesterId));
      }
    } finally {
      setResolvingUserId(null);
    }
  };

  return (
    <div
      className={`rounded-2xl border border-white/10 space-y-3 ${
        compact ? 'bg-[#151721] p-3.5' : 'bg-[#0c0e14] p-4'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Link2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-xs font-bold text-white truncate">
              Invite Link & Approvals
            </div>
            <div className="text-[11px] text-zinc-400 truncate">
              {config?.enabled
                ? config.requireApproval
                  ? 'Active · Approval required'
                  : 'Active · Instant join'
                : 'Off · Only admins can add members'}
            </div>
          </div>
        </div>
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleToggleEnabled()}
          className={`min-h-[34px] px-3 rounded-xl text-[11px] font-bold border transition-colors shrink-0 ${
            config?.enabled
              ? 'bg-fuchsia-500/20 border-fuchsia-500/40 text-fuchsia-200 hover:bg-fuchsia-500/30'
              : 'bg-white/5 border-white/10 text-zinc-200 hover:bg-white/10'
          }`}
        >
          {busy ? 'Saving...' : config?.enabled ? 'Enabled' : 'Create Link'}
        </button>
      </div>

      {config?.enabled && (
        <div className="space-y-2.5 pt-2 border-t border-white/5">
          <div className="flex items-center gap-2 rounded-xl bg-[#090b10] border border-white/10 px-3 py-2">
            <span className="text-[11px] font-mono text-zinc-300 truncate flex-1 select-all">
              {inviteUrl}
            </span>
            <button
              type="button"
              onClick={() => void handleCopy()}
              title="Copy invite link"
              aria-label="Copy invite link"
              className="min-w-[34px] min-h-[34px] rounded-lg bg-white/5 hover:bg-white/10 text-zinc-200 flex items-center justify-center shrink-0"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
            </button>
            <button
              type="button"
              onClick={() => void handleNativeShare()}
              title="Share invite link"
              aria-label="Share invite link"
              className="min-w-[34px] min-h-[34px] rounded-lg bg-violet-600/25 hover:bg-violet-600/40 text-violet-200 flex items-center justify-center shrink-0"
            >
              <Share2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleResetCode()}
              title="Reset link (invalidates previous link)"
              aria-label="Reset invite link"
              className="min-w-[34px] min-h-[34px] rounded-lg bg-white/5 hover:bg-white/10 text-zinc-300 flex items-center justify-center shrink-0"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${busy ? 'animate-spin' : ''}`} />
            </button>
          </div>

          <label className="flex items-start justify-between gap-3 cursor-pointer pt-1">
            <span className="flex items-start gap-2 text-xs text-zinc-200 min-w-0">
              <ShieldCheck className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5" />
              <span>
                <span className="font-semibold block">Require Admin Approval</span>
                <span className="text-[11px] text-zinc-400 block mt-0.5">
                  New members via invite link must be approved by an admin before seeing messages.
                </span>
              </span>
            </span>
            <input
              type="checkbox"
              disabled={busy}
              checked={Boolean(config.requireApproval)}
              onChange={(e) => void handleToggleApproval(e.target.checked)}
              className="accent-sky-500 w-4 h-4 shrink-0 mt-0.5"
            />
          </label>
        </div>
      )}

      {/* Pending Join Requests Queue */}
      <div className="pt-2 border-t border-white/5 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-bold text-zinc-300 flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-amber-400 shrink-0" />
            <span>
              Pending Requests
              <span className="text-zinc-500 font-mono-num"> · {requests.length}</span>
            </span>
          </span>
          <button
            type="button"
            onClick={() => void refreshRequests()}
            disabled={loadingRequests}
            className="text-[11px] font-semibold text-zinc-400 hover:text-white flex items-center gap-1"
          >
            {loadingRequests ? (
              <Loader2 className="w-3 h-3 animate-spin" />
            ) : (
              <RefreshCw className="w-3 h-3" />
            )}
            <span>Refresh</span>
          </button>
        </div>

        {requests.length === 0 ? (
          <div className="rounded-xl bg-[#090b10] border border-white/5 px-3 py-2.5 text-[11px] text-zinc-500 flex items-center gap-2">
            <Users className="w-3.5 h-3.5 shrink-0 text-zinc-600" />
            <span>No pending join requests right now.</span>
          </div>
        ) : (
          <div className="space-y-1.5 max-h-48 overflow-y-auto pr-0.5">
            {requests.map((req) => {
              const userProfile = usersById[req.userId];
              const displayName = userProfile?.display_name || req.displayName || 'Member';
              const handle = userProfile?.handle || req.handle || 'user';
              const avatar =
                userProfile?.avatar_url || req.avatarUrl || getUserAvatarFallback(handle);
              const isBusyRow = resolvingUserId === req.userId;

              return (
                <div
                  key={req.userId}
                  className="rounded-xl bg-[#090b10] border border-white/10 p-2.5 flex items-center justify-between gap-2.5"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <img
                      src={avatar}
                      alt={displayName}
                      referrerPolicy="no-referrer"
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-white/10"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-white truncate">{displayName}</div>
                      <div className="text-[11px] text-zinc-400 truncate">@{handle}</div>
                      {req.note && (
                        <div className="text-[11px] text-zinc-300 mt-0.5 line-clamp-2">
                          “{req.note}”
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={isBusyRow}
                      onClick={() => void handleResolve(req.userId, 'approve')}
                      aria-label={`Approve ${displayName}`}
                      className="min-h-[36px] px-2.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-500/40 text-emerald-200 text-[11px] font-bold flex items-center gap-1 disabled:opacity-50"
                    >
                      {isBusyRow ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Check className="w-3.5 h-3.5" />
                      )}
                      <span>Approve</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusyRow}
                      onClick={() => void handleResolve(req.userId, 'decline')}
                      aria-label={`Decline ${displayName}`}
                      className="min-w-[36px] min-h-[36px] rounded-lg bg-white/5 hover:bg-rose-500/20 border border-white/10 hover:border-rose-500/35 text-zinc-300 hover:text-rose-200 flex items-center justify-center disabled:opacity-50"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
