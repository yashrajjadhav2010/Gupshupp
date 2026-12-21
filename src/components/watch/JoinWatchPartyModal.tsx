import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Play,
  Sliders,
  Ticket,
  Users,
  X,
} from 'lucide-react';
import { useWatchParty } from '../../contexts/WatchPartyContext';
import { extractWatchPartyCodeFromInput } from '../../lib/watchParty';
import { getUserAvatarFallback } from '../../services/avatarService';
import { WatchPartyLookupPreview } from '../../types';
import { VerificationBadge } from '../common/VerificationBadge';

interface JoinWatchPartyModalProps {
  isOpen: boolean;
  initialCode?: string | null;
  onClose: () => void;
}

export function JoinWatchPartyModal({
  isOpen,
  initialCode,
  onClose,
}: JoinWatchPartyModalProps) {
  const { lookupRoom, joinRoom } = useWatchParty();

  const [codeInput, setCodeInput] = useState('');
  const [lookingUp, setLookingUp] = useState(false);
  const [preview, setPreview] = useState<WatchPartyLookupPreview | null>(null);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [joining, setJoining] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  const runLookup = async (rawCode: string) => {
    const clean = extractWatchPartyCodeFromInput(rawCode);
    if (!clean) {
      setPreview(null);
      setLookupError('Enter a valid ticket code (e.g. WP7K9M2X) or invite link.');
      return;
    }

    setLookingUp(true);
    setLookupError(null);
    setJoinError(null);
    setPreview(null);
    try {
      const res = await lookupRoom(clean);
      if (res.preview) {
        setPreview(res.preview);
        if (res.error) {
          setLookupError(res.error);
        }
      } else {
        setLookupError(res.error || 'No open screening hall matches that ticket code.');
      }
    } finally {
      setLookingUp(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    setPassword('');
    setShowPassword(false);
    setJoinError(null);
    setLookupError(null);
    setPreview(null);
    if (initialCode) {
      setCodeInput(initialCode);
      void runLookup(initialCode);
    } else {
      setCodeInput('');
    }
  }, [isOpen, initialCode]);

  if (!isOpen) return null;

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runLookup(codeInput);
  };

  const handleJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!preview || joining || preview.isFull) return;
    if (preview.hasPassword && !preview.alreadyJoined && !password.trim()) {
      setJoinError('Enter the auditorium passcode to take your seat.');
      return;
    }

    setJoining(true);
    setJoinError(null);
    try {
      const res = await joinRoom(preview.code, password.trim());
      if (res.ok) {
        onClose();
      } else {
        setJoinError(res.error);
      }
    } finally {
      setJoining(false);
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
        aria-label="Enter Screening Hall"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#0e0b10] border border-[#D4AF37]/25 rounded-t-3xl sm:rounded-3xl flex flex-col max-h-[90dvh] shadow-2xl overflow-hidden"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto mt-2.5 shrink-0" />

        <header className="px-5 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#7f1d1d]/50 to-[#b45309]/35 border border-[#D4AF37]/35 flex items-center justify-center shrink-0">
              <Ticket className="w-4 h-4 text-[#D4AF37]" />
            </div>
            <div>
              <h2 className="font-editorial text-base font-semibold text-[#f7f3ea]">
                Box Office Admission
              </h2>
              <p className="text-xs text-[#a89f94]">Enter a ticket code or invitation link</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close join modal"
            className="min-w-[38px] min-h-[38px] rounded-xl bg-white/[0.05] hover:bg-white/10 flex items-center justify-center text-[#c8bfb3] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <form onSubmit={handleLookupSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={codeInput}
              onChange={(e) => setCodeInput(e.target.value)}
              placeholder="Ticket code or /watch/ link"
              className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl bg-[#070508] border border-white/10 focus:border-[#D4AF37] text-sm text-[#f7f3ea] placeholder:text-[#6f675e] focus:outline-none uppercase tracking-wider font-mono-num"
            />
            <button
              type="submit"
              disabled={lookingUp || !codeInput.trim()}
              className="min-h-[42px] px-4 rounded-xl bg-white/10 hover:bg-white/15 disabled:opacity-50 text-xs font-semibold text-[#f7f3ea] shrink-0 whitespace-nowrap"
            >
              {lookingUp ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Check'}
            </button>
          </form>

          {lookingUp && (
            <div className="py-8 flex flex-col items-center justify-center gap-2 text-xs text-[#a89f94]">
              <Loader2 className="w-6 h-6 animate-spin text-[#D4AF37]" />
              <span>Checking auditorium availability...</span>
            </div>
          )}

          {lookupError && !lookingUp && (
            <div className="rounded-xl bg-rose-950/60 border border-rose-500/35 p-3.5 flex items-start gap-2.5 text-xs text-rose-200">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{lookupError}</span>
            </div>
          )}

          {/* Ticket Preview Stub */}
          {preview && !lookingUp && (
            <form onSubmit={handleJoin} className="space-y-4">
              <div className="rounded-2xl bg-[#070508] border border-[#D4AF37]/25 p-4 space-y-3.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2 text-xs text-[#a89f94] flex-wrap">
                      <span className="font-mono-num font-semibold text-[#D4AF37]">
                        #{preview.code}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{preview.visibility === 'private' ? 'Private Suite' : 'Public Hall'}</span>
                      {preview.hasPassword && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 text-amber-300">
                            <Lock className="w-3 h-3" />
                            Passcode
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="font-editorial text-xl font-semibold text-[#f7f3ea] truncate">
                      {preview.name}
                    </h3>
                  </div>

                  <div className="text-right shrink-0">
                    <div className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 font-mono-num tabular-nums">
                      <Users className="w-3.5 h-3.5" />
                      <span>
                        {preview.participantCount}/{preview.maxParticipants}
                      </span>
                    </div>
                    <div className="text-[11px] text-[#8f867b]">seated</div>
                  </div>
                </div>

                <div className="flex items-center gap-2.5 pt-2.5 border-t border-white/[0.07]">
                  <img
                    src={preview.host.avatar_url || getUserAvatarFallback(preview.host.handle)}
                    alt={preview.host.display_name}
                    referrerPolicy="no-referrer"
                    className="w-8 h-8 rounded-full object-cover border border-[#D4AF37]/30"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-[#f7f3ea] flex items-center gap-1.5 truncate">
                      <span className="truncate">{preview.host.display_name}</span>
                      {preview.host.is_verified && <VerificationBadge tier="verified" size="xs" />}
                      <span className="text-[11px] font-medium text-[#D4AF37]">· Host</span>
                    </div>
                    <div className="text-[11px] text-[#8f867b] flex items-center gap-1.5">
                      <Sliders className="w-3 h-3" />
                      <span>
                        {preview.allowParticipantControl
                          ? 'Shared projector controls'
                          : 'Host-only playback'}
                      </span>
                    </div>
                  </div>
                </div>

                {preview.participants.length > 0 && (
                  <div className="space-y-2 pt-2.5 border-t border-white/[0.07]">
                    <div className="text-xs text-[#8f867b]">
                      Audience in hall ({preview.participants.length})
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {preview.participants.slice(0, 8).map((p) => (
                        <div
                          key={p.id}
                          className="inline-flex items-center gap-1.5 text-xs text-[#e7dfd3]"
                        >
                          <img
                            src={p.avatar_url || getUserAvatarFallback(p.handle)}
                            alt={p.display_name}
                            referrerPolicy="no-referrer"
                            className="w-5 h-5 rounded-full object-cover border border-white/15"
                          />
                          <span className="truncate max-w-[90px]">{p.display_name.split(' ')[0]}</span>
                        </div>
                      ))}
                      {preview.participants.length > 8 && (
                        <span className="text-xs text-[#8f867b] font-mono-num">
                          +{preview.participants.length - 8} more
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {preview.currentVideo && (
                  <div className="flex items-center gap-2.5 pt-2.5 border-t border-white/[0.07]">
                    <img
                      src={preview.currentVideo.thumbnail}
                      alt={preview.currentVideo.title}
                      referrerPolicy="no-referrer"
                      className="w-16 h-10 rounded-lg object-cover shrink-0 border border-white/10"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-[11px] text-rose-400 font-semibold flex items-center gap-1">
                        <Play className="w-3 h-3" />
                        <span>On Screen Now</span>
                      </div>
                      <div className="text-xs font-semibold text-[#f7f3ea] truncate">
                        {preview.currentVideo.title}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {preview.hasPassword && !preview.alreadyJoined && !preview.isFull && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="wp-join-pass"
                    className="block text-xs font-semibold text-[#f7f3ea]"
                  >
                    Auditorium Passcode
                  </label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-[#6f675e] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      id="wp-join-pass"
                      type={showPassword ? 'text' : 'password'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="Enter passcode to unlock seat"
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
              )}

              {joinError && (
                <div className="rounded-xl bg-rose-950/60 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-200">
                  {joinError}
                </div>
              )}

              <button
                type="submit"
                disabled={joining || preview.isFull}
                className="w-full min-h-[46px] rounded-xl bg-gradient-to-r from-[#d4af37] to-[#b45309] hover:brightness-110 disabled:opacity-50 text-[#090607] text-sm font-bold flex items-center justify-center gap-2 shadow-lg shadow-amber-950/35 active:scale-[0.99] transition-all"
              >
                {joining ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Taking Your Seat...</span>
                  </>
                ) : preview.isFull ? (
                  <span>Auditorium Full</span>
                ) : (
                  <>
                    <span>{preview.alreadyJoined ? 'Return to Seat' : 'Enter Screening Hall'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
