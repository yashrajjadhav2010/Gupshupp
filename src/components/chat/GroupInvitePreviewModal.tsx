import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Link2,
  Loader2,
  Megaphone,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { extractInviteCodeFromInput, PublicGroupInvitePreview } from '../../lib/groupInvites';
import { VerificationBadge } from '../common/VerificationBadge';

interface GroupInvitePreviewModalProps {
  isOpen: boolean;
  initialCode: string | null;
  onClose: () => void;
}

export function GroupInvitePreviewModal({
  isOpen,
  initialCode,
  onClose,
}: GroupInvitePreviewModalProps) {
  const {
    lookupGroupInvite,
    requestOrJoinGroupByInvite,
    setActiveChatId,
    setActiveTab,
  } = useApp();

  const [codeInput, setCodeInput] = useState(initialCode || '');
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [invite, setInvite] = useState<PublicGroupInvitePreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [statusFeedback, setStatusFeedback] = useState<'joined' | 'pending' | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setStatusFeedback(null);
    setNote('');
    setAvatarFailed(false);

    if (initialCode) {
      setCodeInput(initialCode);
      setLoading(true);
      void lookupGroupInvite(initialCode).then((res) => {
        setInvite(res.invite);
        setError(res.error || null);
        setLoading(false);
      });
    } else {
      setCodeInput('');
      setInvite(null);
      setLoading(false);
    }
  }, [initialCode, isOpen, lookupGroupInvite]);

  if (!isOpen) return null;

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const extracted = extractInviteCodeFromInput(codeInput);
    if (!extracted) {
      setError('Paste a valid Tashaan invite link or 6–24 character group code.');
      return;
    }
    setLoading(true);
    setError(null);
    setStatusFeedback(null);
    setAvatarFailed(false);
    const res = await lookupGroupInvite(extracted);
    setInvite(res.invite);
    setError(res.error || null);
    setLoading(false);
  };

  const handleJoinOrRequest = async () => {
    if (!invite) return;
    if (invite.viewerStatus === 'member') {
      setActiveTab('chats');
      setActiveChatId(invite.chatId);
      onClose();
      return;
    }

    setSubmitting(true);
    setError(null);
    const res = await requestOrJoinGroupByInvite(invite.code, note);
    setSubmitting(false);

    if (res.status === 'error') {
      setError(res.error || 'Could not join this group.');
      return;
    }

    if (res.invite) {
      setInvite(res.invite);
    }

    if (res.status === 'joined' || res.status === 'already_member') {
      setStatusFeedback('joined');
      if (res.chatId) {
        setActiveTab('chats');
        setActiveChatId(res.chatId);
      }
      onClose();
    } else if (res.status === 'pending') {
      setStatusFeedback('pending');
      setInvite((prev) => (prev ? { ...prev, viewerStatus: 'pending' } : prev));
    }
  };

  const groupInitials = (invite?.groupName || 'G')
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase() || '')
    .join('');

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Link2 className="w-4 h-4 text-fuchsia-400" />
            <span>Group Invite</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close group invite modal"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {!initialCode && (
          <form onSubmit={handleLookup} className="flex items-center gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Paste invite link or code..."
              className="flex-1 min-w-0 min-h-[44px] px-3.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
            />
            <button
              type="submit"
              disabled={loading || !codeInput.trim()}
              className="min-h-[44px] px-4 rounded-xl bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-xs font-bold text-white shrink-0"
            >
              {loading ? 'Checking...' : 'Lookup'}
            </button>
          </form>
        )}

        {loading && (
          <div className="py-10 flex flex-col items-center justify-center gap-2.5 text-xs text-zinc-400">
            <Loader2 className="w-6 h-6 animate-spin text-fuchsia-400" />
            <span>Loading group invite details...</span>
          </div>
        )}

        {error && !loading && (
          <div className="rounded-2xl bg-rose-500/10 border border-rose-500/30 p-3.5 text-xs text-rose-200 leading-relaxed">
            {error}
          </div>
        )}

        {!loading && invite && (
          <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 space-y-4">
            <div className="flex items-center gap-3.5">
              {invite.groupAvatar && !avatarFailed ? (
                <img
                  src={invite.groupAvatar}
                  alt={invite.groupName}
                  referrerPolicy="no-referrer"
                  onError={() => setAvatarFailed(true)}
                  className="w-14 h-14 rounded-2xl object-cover shrink-0 border border-white/10"
                />
              ) : (
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center text-base font-extrabold text-white shrink-0">
                  {groupInitials || 'G'}
                </div>
              )}

              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex items-center gap-1.5 text-base font-extrabold text-white">
                  <span className="truncate">{invite.groupName}</span>
                  <VerificationBadge tier={invite.verifiedTier} size="sm" />
                </div>
                <div className="text-xs text-zinc-400 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 font-mono-num">
                  <span className="inline-flex items-center gap-1 font-sans">
                    <Users className="w-3.5 h-3.5 text-zinc-500" />
                    <span>{invite.memberCount} members</span>
                  </span>
                  {invite.isBroadcast && (
                    <span className="inline-flex items-center gap-1 font-sans text-emerald-300">
                      · <Megaphone className="w-3 h-3" /> Channel
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 font-sans text-sky-300">
                    · <ShieldCheck className="w-3 h-3" />
                    {invite.requireApproval ? 'Approval required' : 'Instant join'}
                  </span>
                </div>
              </div>
            </div>

            {invite.groupDescription && (
              <p className="text-xs text-zinc-300 leading-relaxed border-t border-white/5 pt-3">
                {invite.groupDescription}
              </p>
            )}

            {invite.requireApproval && invite.viewerStatus === 'eligible' && (
              <div className="space-y-1.5">
                <label className="text-[11px] font-semibold text-zinc-400 block">
                  Add a quick note for group admins (optional)
                </label>
                <input
                  type="text"
                  maxLength={140}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="Hey! Would love to join the chat..."
                  className="w-full min-h-[42px] px-3 rounded-xl bg-[#151721] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                />
              </div>
            )}

            {(invite.viewerStatus === 'pending' || statusFeedback === 'pending') && (
              <div className="rounded-xl bg-amber-500/10 border border-amber-500/30 p-3 flex items-start gap-2.5 text-xs text-amber-200">
                <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-300" />
                <div>
                  <div className="font-bold">Join request sent</div>
                  <div className="text-[11px] text-amber-200/80 mt-0.5">
                    Group admins have been notified. You&apos;ll get access as soon as an admin approves your request.
                  </div>
                </div>
              </div>
            )}

            {invite.viewerStatus === 'member' ? (
              <button
                type="button"
                onClick={() => void handleJoinOrRequest()}
                className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-transform"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>Already a Member · Open Chat</span>
              </button>
            ) : invite.viewerStatus === 'pending' || statusFeedback === 'pending' ? (
              <button
                type="button"
                onClick={onClose}
                className="w-full min-h-[46px] rounded-2xl bg-white/10 hover:bg-white/15 text-white text-xs font-bold"
              >
                Done
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={() => void handleJoinOrRequest()}
                className="w-full min-h-[46px] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:brightness-110 disabled:opacity-60 text-white text-xs font-bold flex items-center justify-center gap-2 active:scale-[0.98] transition-all"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                <span>
                  {invite.requireApproval ? 'Request to Join Group' : 'Join Group Chat'}
                </span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
