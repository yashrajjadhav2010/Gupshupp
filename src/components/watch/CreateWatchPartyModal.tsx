import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Eye,
  EyeOff,
  Film,
  Globe,
  Loader2,
  Lock,
  Search,
  Sliders,
  Users,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useWatchParty } from '../../contexts/WatchPartyContext';
import { YouTubeLookupResult } from '../../lib/musicJam';
import { getFollowingIdSet } from '../../lib/privacy';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserAvatarFallback } from '../../services/avatarService';
import { WatchPartyVisibility } from '../../types';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';
import { WatchPartyFeaturePicker } from './WatchPartyFeaturePicker';

interface CreateWatchPartyModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function CreateWatchPartyModal({ isOpen, onClose }: CreateWatchPartyModalProps) {
  const { currentUser, users, follows, chats, blockedUsers, isUserOnline } = useApp();
  const { createRoom, createModalPreset } = useWatchParty();

  const [name, setName] = useState('');
  const [visibility, setVisibility] = useState<WatchPartyVisibility>('public');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [allowParticipantControl, setAllowParticipantControl] = useState(false);
  const [videoLookup, setVideoLookup] = useState<YouTubeLookupResult | null>(null);
  const [pickerExpanded, setPickerExpanded] = useState(true);
  const [friendSearch, setFriendSearch] = useState('');
  const [selectedInviteIds, setSelectedInviteIds] = useState<string[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setName(
      createModalPreset?.suggestedName ||
        (currentUser ? `${currentUser.display_name.split(' ')[0]}'s Screening Hall` : '')
    );
    setVisibility('public');
    setPassword('');
    setShowPassword(false);
    setAllowParticipantControl(false);
    setVideoLookup(createModalPreset?.initialVideo || null);
    setPickerExpanded(!createModalPreset?.initialVideo);
    setFriendSearch('');
    setSelectedInviteIds([]);
    setSubmitting(false);
    setError(null);
  }, [isOpen, currentUser?.id, createModalPreset]);

  const blockedSet = useMemo(() => {
    if (!currentUser) return new Set<string>();
    return new Set(
      blockedUsers
        .filter((b) => b.blocker_id === currentUser.id || b.blocked_id === currentUser.id)
        .map((b) => (b.blocker_id === currentUser.id ? b.blocked_id : b.blocker_id))
    );
  }, [blockedUsers, currentUser]);

  const friendCandidates = useMemo(() => {
    if (!currentUser) return [];
    const followingIds = getFollowingIdSet(follows, currentUser.id);
    const dmIds = new Set<string>();
    for (const c of chats) {
      if (!c.is_group && !c.deleted_by?.includes(currentUser.id)) {
        for (const pid of c.participants) {
          if (pid !== currentUser.id) dmIds.add(pid);
        }
      }
    }
    const q = friendSearch.trim().toLowerCase();

    return users
      .filter((u) => {
        if (u.id === currentUser.id || !u.onboarding_completed) return false;
        if (blockedSet.has(u.id)) return false;
        if (!q) return true;
        return (
          u.display_name.toLowerCase().includes(q) || u.handle.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const aFriend = followingIds.has(a.id) || dmIds.has(a.id) ? 1 : 0;
        const bFriend = followingIds.has(b.id) || dmIds.has(b.id) ? 1 : 0;
        if (aFriend !== bFriend) return bFriend - aFriend;
        const aOnline = isUserOnline(a) ? 1 : 0;
        const bOnline = isUserOnline(b) ? 1 : 0;
        return bOnline - aOnline;
      });
  }, [blockedSet, chats, currentUser, follows, friendSearch, isUserOnline, users]);

  if (!isOpen) return null;

  const toggleInvite = (uid: string) => {
    setSelectedInviteIds((prev) =>
      prev.includes(uid) ? prev.filter((id) => id !== uid) : [...prev, uid]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
    const cleanName = name.trim();
    if (containsRestrictedEmoji(cleanName)) {
      setError(RESTRICTED_EMOJI_ERROR);
      notifyRestrictedEmoji();
      return;
    }
    if (cleanName.length < 2) {
      setError('Please enter a screening hall name (at least 2 characters).');
      return;
    }
    if (password.trim() && (password.trim().length < 3 || password.trim().length > 64)) {
      setError('Passcode must be 3–64 characters long, or leave it blank.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await createRoom({
        name: cleanName,
        visibility,
        password: password.trim() || undefined,
        allowParticipantControl,
        initialVideo: videoLookup
          ? {
              videoId: videoLookup.videoId,
              title: videoLookup.title,
              channel: videoLookup.channel,
              thumbnail: videoLookup.thumbnail,
            }
          : null,
        inviteUserIds: selectedInviteIds,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to open screening hall.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Open Screening Hall"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg bg-[#0e0b10] border border-[#D4AF37]/25 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[92dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        <header className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7f1d1d]/50 to-[#b45309]/35 border border-[#D4AF37]/35 flex items-center justify-center shrink-0">
              <Film className="w-4 h-4 text-[#D4AF37]" />
            </div>
            <div className="min-w-0">
              <h2 className="font-editorial text-base font-semibold text-[#f7f3ea] truncate">
                Host a Screening Hall
              </h2>
              <p className="text-xs text-[#a89f94] truncate">
                Reserve an auditorium and watch YouTube together
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-white/10 flex items-center justify-center text-[#c8bfb3] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <form
          onSubmit={handleSubmit}
          className="flex-1 overflow-y-auto px-5 py-4 space-y-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]"
        >
          {error && (
            <div className="rounded-xl bg-rose-950/60 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-200">
              {error}
            </div>
          )}

          {/* Room Name */}
          <div className="space-y-1.5">
            <label htmlFor="wp-room-name" className="block text-xs font-semibold text-[#f7f3ea]">
              Screening Title
            </label>
            <input
              id="wp-room-name"
              type="text"
              value={name}
              onChange={(e) => setName(sanitizeRestrictedInput(e.target.value).value)}
              maxLength={80}
              placeholder="Midnight Cinema, Premieres, Music Reel..."
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#070508] border border-white/10 focus:border-[#D4AF37] text-sm text-[#f7f3ea] placeholder:text-[#6f675e] focus:outline-none"
            />
          </div>

          {/* Public vs Private */}
          <div className="space-y-1.5">
            <div className="text-xs font-semibold text-[#f7f3ea]">Auditorium Access</div>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => setVisibility('public')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  visibility === 'public'
                    ? 'bg-[#D4AF37]/12 border-[#D4AF37]/55 text-[#f7f3ea]'
                    : 'bg-[#070508] border-white/10 text-[#a89f94] hover:text-[#f7f3ea]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Globe className="w-4 h-4 text-[#D4AF37] shrink-0" />
                  <span>Open Premiere</span>
                </div>
                <p className="text-[11px] text-[#8f867b] mt-1">
                  Listed in lobby and notifies opted-in friends
                </p>
              </button>

              <button
                type="button"
                onClick={() => setVisibility('private')}
                className={`p-3 rounded-xl border text-left transition-all ${
                  visibility === 'private'
                    ? 'bg-rose-950/45 border-rose-500/50 text-[#f7f3ea]'
                    : 'bg-[#070508] border-white/10 text-[#a89f94] hover:text-[#f7f3ea]'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold">
                  <Lock className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>Private Suite</span>
                </div>
                <p className="text-[11px] text-[#8f867b] mt-1">
                  Invite link or ticket code only
                </p>
              </button>
            </div>
          </div>

          {/* Optional Password */}
          <div className="space-y-1.5">
            <label htmlFor="wp-room-pass" className="block text-xs font-semibold text-[#f7f3ea]">
              Passcode <span className="text-[#8f867b] font-normal">(optional)</span>
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-[#6f675e] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                id="wp-room-pass"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                maxLength={64}
                autoComplete="new-password"
                placeholder="Leave blank for open ticket entry"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl bg-[#070508] border border-white/10 focus:border-[#D4AF37] text-sm text-[#f7f3ea] placeholder:text-[#6f675e] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((s) => !s)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1.5 text-[#a89f94] hover:text-white"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Playback Control Permission */}
          <label className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-[#070508] border border-white/10 cursor-pointer select-none">
            <div className="flex items-start gap-2.5 min-w-0">
              <Sliders className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
              <div>
                <div className="text-xs font-semibold text-[#f7f3ea]">
                  Shared Projector Controls
                </div>
                <div className="text-[11px] text-[#8f867b] mt-0.5">
                  Allow seated guests to play, pause, seek, or switch videos
                </div>
              </div>
            </div>
            <input
              type="checkbox"
              checked={allowParticipantControl}
              onChange={(e) => setAllowParticipantControl(e.target.checked)}
              className="mt-1 accent-amber-500 w-4 h-4 rounded shrink-0"
            />
          </label>

          {/* Opening Feature Picker: Indian Movies + YouTube Search + Paste Link */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-semibold text-[#f7f3ea]">
                Opening Feature <span className="text-[#8f867b] font-normal">(optional)</span>
              </div>
              <button
                type="button"
                onClick={() => setPickerExpanded((e) => !e)}
                className="text-[11px] font-semibold text-[#D4AF37] hover:text-[#F5D061]"
              >
                {pickerExpanded ? 'Hide Catalog' : 'Browse Movies & Search'}
              </button>
            </div>

            {videoLookup && (
              <div className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#070508] border border-[#D4AF37]/40">
                <img
                  src={videoLookup.thumbnail}
                  alt={videoLookup.title}
                  referrerPolicy="no-referrer"
                  className="w-16 h-10 rounded-lg object-cover shrink-0 border border-white/10"
                />
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-semibold text-[#f7f3ea] truncate">
                    {videoLookup.title}
                  </div>
                  <div className="text-[11px] text-[#8f867b] truncate">{videoLookup.channel}</div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setVideoLookup(null);
                    setPickerExpanded(true);
                  }}
                  aria-label="Clear selected movie"
                  className="min-h-[32px] px-2.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.12] text-[11px] font-semibold text-[#D6CFC4] shrink-0"
                >
                  Change
                </button>
              </div>
            )}

            {pickerExpanded && (
              <WatchPartyFeaturePicker
                mode="create"
                selectedVideoId={videoLookup?.videoId || null}
                onSelectVideo={(video) => {
                  setVideoLookup(video);
                  setPickerExpanded(false);
                }}
                className="rounded-2xl bg-[#141017]/60 border border-white/[0.07] p-2.5"
              />
            )}
          </div>

          {/* Direct TASHAN Friends Invite */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <div>
                <div className="text-xs font-semibold text-[#f7f3ea] flex items-center gap-1.5">
                  <Users className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Send Screening Tickets</span>
                </div>
                <p className="text-[11px] text-[#8f867b] mt-0.5">
                  Invited friends also receive a ticket card in DM chat
                </p>
              </div>
              {selectedInviteIds.length > 0 && (
                <span className="text-[11px] font-semibold text-[#D4AF37] font-mono-num tabular-nums shrink-0">
                  {selectedInviteIds.length} invited
                </span>
              )}
            </div>

            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#6f675e] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={friendSearch}
                onChange={(e) => setFriendSearch(e.target.value)}
                placeholder="Search friends by name or @handle..."
                className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#070508] border border-white/10 text-xs text-[#f7f3ea] placeholder:text-[#6f675e] focus:outline-none focus:border-[#D4AF37]"
              />
            </div>

            <div className="max-h-40 overflow-y-auto space-y-1.5 pr-1">
              {friendCandidates.length === 0 ? (
                <div className="text-[11px] text-[#6f675e] py-3 text-center">
                  No matching friends found — you can share the ticket link anytime.
                </div>
              ) : (
                friendCandidates.slice(0, 25).map((u) => {
                  const selected = selectedInviteIds.includes(u.id);
                  const isOnline = isUserOnline(u);
                  return (
                    <button
                      key={u.id}
                      type="button"
                      onClick={() => toggleInvite(u.id)}
                      className={`w-full flex items-center justify-between gap-2.5 p-2 rounded-xl border text-left transition-colors ${
                        selected
                          ? 'bg-[#D4AF37]/12 border-[#D4AF37]/45'
                          : 'bg-[#070508] border-white/[0.06] hover:bg-white/[0.04]'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="relative shrink-0">
                          <img
                            src={u.avatar_url || getUserAvatarFallback(u.handle)}
                            alt={u.display_name}
                            referrerPolicy="no-referrer"
                            className="w-8 h-8 rounded-full object-cover"
                          />
                          {isOnline && (
                            <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-emerald-400 border-2 border-[#070508]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#f7f3ea] truncate flex items-center gap-1">
                            <span className="truncate">{u.display_name}</span>
                            <VerificationBadge tier={getUserVerificationTier(u)} size="xs" />
                          </div>
                          <div className="text-[11px] text-[#8f867b] truncate">@{u.handle}</div>
                        </div>
                      </div>
                      <span
                        className={`w-5 h-5 rounded-md flex items-center justify-center border shrink-0 ${
                          selected
                            ? 'bg-[#D4AF37] border-[#D4AF37] text-[#090607]'
                            : 'border-white/15 bg-white/[0.03]'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" />}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#d4af37] to-[#b45309] hover:brightness-110 text-[#090607] text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-950/35 disabled:opacity-50 active:scale-[0.99] transition-all"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Opening Screening Hall...</span>
              </>
            ) : (
              <>
                <Film className="w-4 h-4" />
                <span>Open Screening Hall</span>
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
