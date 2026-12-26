import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Cake,
  Camera,
  Check,
  CheckCircle2,
  Loader2,
  Sparkles,
  UserPlus,
  XCircle,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { markBirthdayCompletedLocally, validateBirthDate } from '../../lib/birthdays';
import { INTEREST_OPTIONS, RESERVED_USERNAMES, VIBE_OPTIONS } from '../../lib/constants';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  RESTRICTED_EMOJI_ERROR,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserAvatarFallback } from '../../services/avatarService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { BirthdayVisibility } from '../../types';
import { BirthdatePickerField } from '../common/BirthdatePickerField';

export function OnboardingFlow() {
  const {
    isPreviewMode,
    setPreviewOnboarding,
    currentUser,
    users,
    follows,
    checkUsernameAvailable,
    completeOnboarding,
    followUser,
  } = useApp();

  const [step, setStep] = useState(1);
  const [handle, setHandle] = useState(currentUser?.handle || '');
  const [handleStatus, setHandleStatus] = useState<'idle' | 'checking' | 'available' | 'taken' | 'invalid'>('idle');
  const [displayName, setDisplayName] = useState(currentUser?.display_name || '');
  const [birthdayDate, setBirthdayDate] = useState(currentUser?.vault_settings?.birthday?.date || '');
  const [birthdayVisibility, setBirthdayVisibility] = useState<BirthdayVisibility>(
    currentUser?.vault_settings?.birthday?.visibility || 'friends'
  );
  const [birthdayShowYear, setBirthdayShowYear] = useState(
    Boolean(currentUser?.vault_settings?.birthday?.showYear)
  );
  const [avatarUrl, setAvatarUrl] = useState(currentUser?.avatar_url || '');
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [bio, setBio] = useState(currentUser?.bio || '');
  const [vibe, setVibe] = useState<string>(currentUser?.vibe || VIBE_OPTIONS[8]);
  const [interests, setInterests] = useState<string[]>(
    currentUser?.interests?.length ? currentUser.interests : ['🎵 Music', '💻 Technology']
  );
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  // Debounced real-time username availability check against Supabase
  useEffect(() => {
    const clean = handle.trim().toLowerCase().replace(/^@/, '');
    if (!clean) {
      setHandleStatus('idle');
      return;
    }
    const validFormat = /^[a-z0-9_]{3,20}$/.test(clean);
    if (!validFormat || RESERVED_USERNAMES.has(clean)) {
      setHandleStatus('invalid');
      return;
    }
    setHandleStatus('checking');
    const timer = window.setTimeout(async () => {
      const ok = await checkUsernameAvailable(clean);
      setHandleStatus(ok ? 'available' : 'taken');
    }, 380);
    return () => window.clearTimeout(timer);
  }, [handle, checkUsernameAvailable]);

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadImageToCloudinary(file, { maxWidth: 640, maxHeight: 640 });
      setAvatarUrl(url);
    } catch {
      setErrorMsg('Could not upload photo. Try another image.');
    } finally {
      setUploadingAvatar(false);
    }
  };

  const toggleInterest = (item: string) => {
    setInterests((prev) =>
      prev.includes(item) ? prev.filter((i) => i !== item) : [...prev, item]
    );
  };

  const canProceed = () => {
    if (step === 1) return handleStatus === 'available';
    if (step === 2) return displayName.trim().length >= 2;
    if (step === 3) return Boolean(birthdayDate && validateBirthDate(birthdayDate).ok);
    return true;
  };

  const handleFinish = async () => {
    const birthCheck = validateBirthDate(birthdayDate);
    if (!birthCheck.ok) {
      setErrorMsg(birthCheck.error);
      return;
    }
    if ([displayName, bio, vibe].some((v) => containsRestrictedEmoji(v))) {
      setErrorMsg(RESTRICTED_EMOJI_ERROR);
      notifyRestrictedEmoji();
      return;
    }
    setSubmitting(true);
    setErrorMsg('');
    try {
      const cleanHandle = handle.trim().toLowerCase().replace(/^@/, '');
      await completeOnboarding({
        handle: cleanHandle,
        display_name: displayName.trim() || cleanHandle,
        avatar_url: avatarUrl || getUserAvatarFallback(cleanHandle),
        bio: bio.trim(),
        vibe,
        interests,
        birthday: {
          date: birthdayDate,
          visibility: birthdayVisibility,
          showYear: birthdayShowYear,
          updatedAt: new Date().toISOString(),
        },
      });
      if (currentUser?.id) {
        markBirthdayCompletedLocally(currentUser.id, birthdayDate);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Failed to save profile. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const suggestedUsers = users.filter((u) => u.id !== currentUser?.id && u.onboarding_completed).slice(0, 10);

  return (
    <div className="min-h-[100dvh] w-full bg-[#05030A] text-zinc-100 flex items-center justify-center px-3 sm:px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1.25rem,env(safe-area-inset-bottom))] overflow-y-auto">
      <div className="pointer-events-none fixed inset-0 overflow-hidden">
        <div className="absolute -top-24 left-1/4 w-[400px] h-[400px] rounded-full bg-violet-600/20 blur-[130px]" />
        <div className="absolute bottom-0 right-1/4 w-[350px] h-[350px] rounded-full bg-fuchsia-600/15 blur-[120px]" />
      </div>

      <div className="relative z-10 w-full max-w-lg bg-[#11121A]/90 backdrop-blur-2xl border border-white/10 rounded-3xl sm:rounded-[2.25rem] p-5 sm:p-8 shadow-2xl">
        {/* Progress bar */}
        <div className="flex flex-wrap items-center justify-between mb-6 gap-2">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-violet-600 to-fuchsia-600 flex items-center justify-center font-bold text-white text-sm">
              Y
            </div>
            <span className="text-sm font-semibold text-zinc-300">Step {step} of 8</span>
          </div>
          <div className="flex items-center gap-2.5">
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                <div
                  key={s}
                  className={`h-1.5 rounded-full transition-all duration-200 ${
                    s <= step ? 'w-4 sm:w-5 bg-gradient-to-r from-violet-500 to-fuchsia-500' : 'w-2 bg-white/10'
                  }`}
                />
              ))}
            </div>
            {isPreviewMode && (
              <button
                type="button"
                onClick={() => setPreviewOnboarding(false)}
                className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 text-[11px] font-semibold text-zinc-300"
              >
                Skip
              </button>
            )}
          </div>
        </div>

        {/* Step 1: Username */}
        {step === 1 && (
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Claim your @username</h2>
            <p className="text-sm text-zinc-400">
              3–20 characters using letters, numbers, or underscores.
            </p>
            <div className="relative">
              <span className="absolute left-4 top-1/2 -translate-y-1/2 text-zinc-400 font-semibold">@</span>
              <input
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20))}
                placeholder="yourhandle"
                className="w-full min-h-[48px] pl-9 pr-11 py-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-500"
              />
              <div className="absolute right-3.5 top-1/2 -translate-y-1/2">
                {handleStatus === 'checking' && <Loader2 className="w-4 h-4 animate-spin text-zinc-400" />}
                {handleStatus === 'available' && <CheckCircle2 className="w-5 h-5 text-emerald-400" />}
                {(handleStatus === 'taken' || handleStatus === 'invalid') && (
                  <XCircle className="w-5 h-5 text-rose-400" />
                )}
              </div>
            </div>
            <div className="text-xs min-h-[18px]">
              {handleStatus === 'available' && (
                <span className="text-emerald-400">@{handle.toLowerCase()} is available!</span>
              )}
              {handleStatus === 'taken' && (
                <span className="text-rose-400">That handle is already taken.</span>
              )}
              {handleStatus === 'invalid' && (
                <span className="text-amber-400">
                  Use 3–20 letters, numbers, or underscores (non-reserved).
                </span>
              )}
            </div>
          </div>
        )}

        {/* Step 2: Display Name */}
        {step === 2 && (
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-white">What should friends call you?</h2>
            <p className="text-sm text-zinc-400">Your display name shows up on chats, Blinks, and Sparks.</p>
            <input
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(sanitizeRestrictedInput(e.target.value.slice(0, 40)).value)}
              placeholder="Display Name"
              className="w-full min-h-[48px] px-4 py-3.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-500"
            />
          </div>
        )}

        {/* Step 3: Birthday */}
        {step === 3 && (
          <div className="space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400/20 to-fuchsia-500/25 border border-amber-300/30 flex items-center justify-center shrink-0">
                <Cake className="w-4 h-4 text-amber-300" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-bold text-white">When&apos;s your birthday?</h2>
              </div>
            </div>
            <p className="text-sm text-zinc-400">
              Unlocks your Zodiac badge and lets friends celebrate your birthday. You control who sees it.
            </p>
            <BirthdatePickerField
              value={birthdayDate}
              onChange={setBirthdayDate}
              visibility={birthdayVisibility}
              onVisibilityChange={setBirthdayVisibility}
              showYear={birthdayShowYear}
              onShowYearChange={setBirthdayShowYear}
            />
          </div>
        )}

        {/* Step 4: Profile Photo */}
        {step === 4 && (
          <div className="space-y-5">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Add a profile photo</h2>
            <p className="text-sm text-zinc-400">
              Upload a photo to Cloudinary or keep your generated DiceBear avatar.
            </p>
            <div className="flex flex-col items-center gap-4 py-2">
              <div className="relative w-28 h-28 rounded-full overflow-hidden border-2 border-violet-500/60 bg-[#0c0e14]">
                <img
                  src={avatarUrl || getUserAvatarFallback(handle || 'tashaan')}
                  alt="Avatar preview"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                {uploadingAvatar && (
                  <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                    <Loader2 className="w-6 h-6 animate-spin text-white" />
                  </div>
                )}
              </div>
              <label className="cursor-pointer min-h-[44px] inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 active:scale-95 text-sm font-medium text-white transition-all">
                <Camera className="w-4 h-4 text-fuchsia-400" />
                <span>Upload Photo</span>
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
            </div>
          </div>
        )}

        {/* Step 5: Bio */}
        {step === 5 && (
          <div className="space-y-4">
            <h2 className="text-xl sm:text-2xl font-bold text-white">Write a quick bio</h2>
            <p className="text-sm text-zinc-400">Tell people what you are into or leave a vibe check.</p>
            <textarea
              rows={4}
              value={bio}
              onChange={(e) => setBio(sanitizeRestrictedInput(e.target.value.slice(0, 160)).value)}
              placeholder="Always online for late night chats & vibes..."
              className="w-full px-4 py-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-violet-500 resize-none"
            />
            <div className="text-right text-xs text-zinc-500 font-mono-num">{bio.length}/160</div>
          </div>
        )}

        {/* Step 6: Vibe */}
        {step === 6 && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-white">Pick your current vibe</h2>
            <p className="text-sm text-zinc-400">This displays on your profile and Explore cards.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {VIBE_OPTIONS.map((item) => (
                <button
                  key={item}
                  type="button"
                  onClick={() => setVibe(item)}
                  className={`px-3 py-3 rounded-2xl text-xs font-semibold text-left border transition-all ${
                    vibe === item
                      ? 'bg-gradient-to-r from-violet-600/30 to-fuchsia-600/30 border-fuchsia-400 text-white shadow-md shadow-fuchsia-950/30'
                      : 'bg-[#0c0e14] border-white/10 text-zinc-300 hover:bg-white/5'
                  }`}
                >
                  {item}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Step 7: Interests */}
        {step === 7 && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-white">Select your interests</h2>
            <p className="text-sm text-zinc-400">Helps you connect with friends in Explore.</p>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {INTEREST_OPTIONS.map((item) => {
                const selected = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() => toggleInterest(item)}
                    className={`px-3 py-2.5 rounded-2xl text-xs font-semibold text-left border flex items-center justify-between transition-all ${
                      selected
                        ? 'bg-violet-600/25 border-violet-400 text-white'
                        : 'bg-[#0c0e14] border-white/10 text-zinc-300 hover:bg-white/5'
                    }`}
                  >
                    <span className="truncate">{item}</span>
                    {selected && <Check className="w-3.5 h-3.5 text-fuchsia-400 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Step 8: Discover & Follow real users */}
        {step === 8 && (
          <div className="space-y-4">
            <h2 className="text-2xl font-bold text-white">Discover people on Tashaan</h2>
            <p className="text-sm text-zinc-400">Follow real users to unlock direct chats and Blinks.</p>
            <div className="max-h-64 overflow-y-auto space-y-2.5 pr-1">
              {suggestedUsers.length === 0 ? (
                <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-5 text-center text-sm text-zinc-400">
                  You are one of the first members here! Invite friends to join Tashaan.
                </div>
              ) : (
                suggestedUsers.map((u) => {
                  const isFollowing = follows.some(
                    (f) => f.follower_id === currentUser?.id && f.following_id === u.id
                  );
                  return (
                    <div
                      key={u.id}
                      className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#0c0e14] border border-white/10"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={u.avatar_url || getUserAvatarFallback(u.handle)}
                          alt={u.display_name}
                          referrerPolicy="no-referrer"
                          className="w-10 h-10 rounded-full object-cover shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-sm font-semibold text-white truncate">
                            {u.display_name}
                          </div>
                          <div className="text-xs text-zinc-400 truncate">
                            @{u.handle} · {u.vibe}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => followUser(u.id)}
                        disabled={isFollowing}
                        className={`px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0 flex items-center gap-1.5 transition-colors ${
                          isFollowing
                            ? 'bg-white/10 text-zinc-300'
                            : 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                        }`}
                      >
                        <UserPlus className="w-3.5 h-3.5" />
                        <span>{isFollowing ? 'Following' : 'Follow'}</span>
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}

        {errorMsg && (
          <div className="mt-4 text-xs text-rose-400 bg-rose-500/10 border border-rose-500/20 rounded-xl px-3 py-2">
            {errorMsg}
          </div>
        )}

        {/* Navigation Footer */}
        <div className="mt-7 flex items-center justify-between gap-3">
          {step > 1 ? (
            <button
              type="button"
              onClick={() => setStep((s) => s - 1)}
              className="min-h-[46px] px-4 py-3 rounded-2xl bg-white/5 hover:bg-white/10 active:scale-95 text-sm font-semibold text-zinc-200 flex items-center gap-1.5 transition-all"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Back</span>
            </button>
          ) : (
            <div />
          )}

          {step < 8 ? (
            <button
              type="button"
              disabled={!canProceed()}
              onClick={() => setStep((s) => s + 1)}
              className="min-h-[46px] px-6 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-sm font-semibold text-white flex items-center gap-2 active:scale-[0.99] transition-all"
            >
              <span>Continue</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleFinish}
              className="min-h-[46px] px-6 py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 text-sm font-semibold text-white flex items-center gap-2 hover:opacity-95 active:scale-[0.99] transition-all"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Sparkles className="w-4 h-4" />
              )}
              <span>Enter Tashaan</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
