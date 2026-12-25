import React, { useEffect, useState } from 'react';
import { Cake, Camera, CheckCircle2, Loader2, Music2, Wand2, X, XCircle } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { validateBirthDate } from '../../lib/birthdays';
import { INTEREST_OPTIONS, RESERVED_USERNAMES, VIBE_OPTIONS } from '../../lib/constants';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { getUserAvatarFallback } from '../../services/avatarService';
import { loadCustomAvatarConfig, saveCustomAvatarConfig } from '../../services/avatarStickerService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { BirthdayVisibility, MusicTrack } from '../../types';
import { AvatarCreatorModal } from '../avatar/AvatarCreatorModal';
import { MusicPickerModal } from '../chat/MusicPickerModal';
import { BirthdatePickerField } from '../common/BirthdatePickerField';

interface EditProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function EditProfileModal({ isOpen, onClose }: EditProfileModalProps) {
  const { currentUser, checkUsernameAvailable, updateCurrentUser, updateVaultSettings } = useApp();

  const [handle, setHandle] = useState('');
  const [handleValid, setHandleValid] = useState<'same' | 'checking' | 'ok' | 'bad'>('same');
  const [displayName, setDisplayName] = useState('');
  const [avatarUrl, setAvatarUrl] = useState('');
  const [bio, setBio] = useState('');
  const [vibe, setVibe] = useState<string>(VIBE_OPTIONS[8]);
  const [interests, setInterests] = useState<string[]>([]);
  const [linksText, setLinksText] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [profileSong, setProfileSong] = useState<MusicTrack | null>(null);
  const [musicModalOpen, setMusicModalOpen] = useState(false);
  const [avatarStudioOpen, setAvatarStudioOpen] = useState(false);
  const [birthdayDate, setBirthdayDate] = useState('');
  const [birthdayVisibility, setBirthdayVisibility] = useState<BirthdayVisibility>('friends');
  const [birthdayShowYear, setBirthdayShowYear] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !currentUser) return;
    setHandle(currentUser.handle);
    setHandleValid('same');
    setDisplayName(currentUser.display_name);
    setAvatarUrl(currentUser.avatar_url);
    setBio(currentUser.bio);
    setVibe(currentUser.vibe || VIBE_OPTIONS[8]);
    setInterests(currentUser.interests || []);
    setLinksText((currentUser.links || []).join(', '));
    setIsPrivate(currentUser.is_private);
    setProfileSong(currentUser.profile_song || null);
    setBirthdayDate(currentUser.vault_settings?.birthday?.date || '');
    setBirthdayVisibility(currentUser.vault_settings?.birthday?.visibility || 'friends');
    setBirthdayShowYear(Boolean(currentUser.vault_settings?.birthday?.showYear));
  }, [isOpen, currentUser]);

  useEffect(() => {
    if (!currentUser || !isOpen) return;
    const clean = handle.trim().toLowerCase().replace(/^@/, '');
    if (clean === currentUser.handle) {
      setHandleValid('same');
      return;
    }
    if (!/^[a-z0-9_]{3,20}$/.test(clean) || RESERVED_USERNAMES.has(clean)) {
      setHandleValid('bad');
      return;
    }
    setHandleValid('checking');
    const timer = window.setTimeout(async () => {
      const ok = await checkUsernameAvailable(clean);
      setHandleValid(ok ? 'ok' : 'bad');
    }, 350);
    return () => window.clearTimeout(timer);
  }, [handle, currentUser, isOpen, checkUsernameAvailable]);

  if (!isOpen || !currentUser) return null;

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageToCloudinary(file, { maxWidth: 640, maxHeight: 640 });
      setAvatarUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const birthdayInvalid = Boolean(birthdayDate && !validateBirthDate(birthdayDate).ok);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (handleValid === 'bad' || handleValid === 'checking' || birthdayInvalid || saving) return;
    if ([displayName, bio, linksText, vibe].some((v) => containsRestrictedEmoji(v))) {
      notifyRestrictedEmoji();
      return;
    }
    setSaving(true);
    try {
      const links = linksText
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
      const nextVaultSettings = { ...(currentUser.vault_settings || {}) };
      if (birthdayDate) {
        nextVaultSettings.birthday = {
          date: birthdayDate,
          visibility: birthdayVisibility,
          showYear: birthdayShowYear,
          updatedAt: new Date().toISOString(),
        };
      } else {
        delete nextVaultSettings.birthday;
      }
      await updateCurrentUser({
        handle: handle.trim().toLowerCase().replace(/^@/, ''),
        display_name: displayName.trim() || currentUser.display_name,
        avatar_url: avatarUrl,
        bio: bio.trim(),
        vibe,
        interests,
        links,
        is_private: isPrivate,
        profile_song: profileSong,
        vault_settings: nextVaultSettings,
      });
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <form
        onClick={(e) => e.stopPropagation()}
        onSubmit={handleSave}
        className="w-full sm:max-w-lg bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] flex flex-col max-h-[90dvh] shadow-2xl space-y-4"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <span className="text-sm font-bold text-white">Edit Profile</span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 pr-1">
          {/* Avatar */}
          <div className="flex items-center gap-4">
            <div className="relative w-16 h-16 rounded-full overflow-hidden bg-[#0c0e14] border border-white/15 shrink-0">
              <img
                src={avatarUrl || getUserAvatarFallback(handle)}
                alt="Avatar"
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              {uploading && (
                <div className="absolute inset-0 bg-black/60 flex items-center justify-center">
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                </div>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="cursor-pointer min-h-[40px] px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white inline-flex items-center gap-1.5">
                <Camera className="w-4 h-4 text-fuchsia-400" />
                <span>Change Photo</span>
                <input type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
              </label>
              <button
                type="button"
                onClick={() => setAvatarStudioOpen(true)}
                className="min-h-[40px] px-3.5 py-2 rounded-xl bg-gradient-to-r from-violet-600/30 to-fuchsia-600/30 hover:from-violet-600/45 hover:to-fuchsia-600/45 border border-fuchsia-400/40 text-xs font-bold text-fuchsia-100 inline-flex items-center gap-1.5"
              >
                <Wand2 className="w-4 h-4 text-fuchsia-300" />
                <span>Create / Edit Avatar</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">@username</label>
              <div className="relative">
                <input
                  type="text"
                  value={handle}
                  onChange={(e) =>
                    setHandle(e.target.value.replace(/[^a-zA-Z0-9_]/g, '').slice(0, 20))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
                />
                <div className="absolute right-2.5 top-1/2 -translate-y-1/2">
                  {handleValid === 'checking' && <Loader2 className="w-3.5 h-3.5 animate-spin text-zinc-400" />}
                  {handleValid === 'ok' && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
                  {handleValid === 'bad' && <XCircle className="w-4 h-4 text-rose-400" />}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
                Display Name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(sanitizeRestrictedInput(e.target.value.slice(0, 40)).value)}
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">Bio</label>
            <textarea
              rows={2}
              value={bio}
              onChange={(e) => setBio(sanitizeRestrictedInput(e.target.value.slice(0, 160)).value)}
              className="w-full px-3.5 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500 resize-none"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1">
              Links (comma-separated)
            </label>
            <input
              type="text"
              value={linksText}
              onChange={(e) => setLinksText(sanitizeRestrictedInput(e.target.value).value)}
              placeholder="instagram.com/you, github.com/you"
              className="w-full px-3.5 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-xs text-white focus:outline-none focus:border-violet-500"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1.5">Vibe</label>
            <div className="flex flex-wrap gap-1.5">
              {VIBE_OPTIONS.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => setVibe(v)}
                  className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border ${
                    vibe === v
                      ? 'bg-violet-600/30 border-fuchsia-400 text-white'
                      : 'bg-[#0c0e14] border-white/10 text-zinc-300'
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-zinc-400 mb-1.5">Interests</label>
            <div className="flex flex-wrap gap-1.5">
              {INTEREST_OPTIONS.map((item) => {
                const active = interests.includes(item);
                return (
                  <button
                    key={item}
                    type="button"
                    onClick={() =>
                      setInterests((prev) =>
                        active ? prev.filter((x) => x !== item) : [...prev, item]
                      )
                    }
                    className={`px-2.5 py-1.5 rounded-xl text-[11px] font-semibold border ${
                      active
                        ? 'bg-fuchsia-600/25 border-fuchsia-400 text-white'
                        : 'bg-[#0c0e14] border-white/10 text-zinc-300'
                    }`}
                  >
                    {item}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Profile Song */}
          <div className="flex items-center justify-between gap-2 p-3 rounded-2xl bg-[#0c0e14] border border-white/10">
            <div className="min-w-0">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Music2 className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Profile Song</span>
              </div>
              <div className="text-[11px] text-zinc-400 truncate">
                {profileSong ? `${profileSong.title} — ${profileSong.artist}` : 'None selected'}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              {profileSong && (
                <button
                  type="button"
                  onClick={() => setProfileSong(null)}
                  className="px-2.5 py-1.5 rounded-xl bg-white/5 text-xs text-zinc-400"
                >
                  Remove
                </button>
              )}
              <button
                type="button"
                onClick={() => setMusicModalOpen(true)}
                className="px-3 py-1.5 rounded-xl bg-violet-600 text-xs font-bold text-white"
              >
                Pick Song
              </button>
            </div>
          </div>

          {/* Birthday & Zodiac */}
          <div className="p-3.5 rounded-2xl bg-[#0c0e14]/70 border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold text-white flex items-center gap-1.5">
                <Cake className="w-3.5 h-3.5 text-amber-300" />
                <span>Birthday &amp; Zodiac</span>
              </div>
              {birthdayDate && (
                <button
                  type="button"
                  onClick={() => setBirthdayDate('')}
                  className="text-[11px] font-semibold text-zinc-400 hover:text-rose-400 transition-colors"
                >
                  Clear
                </button>
              )}
            </div>
            <BirthdatePickerField
              value={birthdayDate}
              onChange={setBirthdayDate}
              visibility={birthdayVisibility}
              onVisibilityChange={setBirthdayVisibility}
              showYear={birthdayShowYear}
              onShowYearChange={setBirthdayShowYear}
              compact
            />
          </div>

          {/* Private Account Toggle */}
          <label className="flex items-center justify-between p-3 rounded-2xl bg-[#0c0e14] border border-white/10 cursor-pointer">
            <div>
              <div className="text-xs font-bold text-white">Private Account</div>
              <div className="text-[11px] text-zinc-400">
                Require follow & message request approval
              </div>
            </div>
            <input
              type="checkbox"
              checked={isPrivate}
              onChange={(e) => setIsPrivate(e.target.checked)}
              className="accent-fuchsia-500 w-4 h-4"
            />
          </label>
        </div>

        <button
          type="submit"
          disabled={saving || handleValid === 'bad' || handleValid === 'checking' || birthdayInvalid}
          className="w-full py-3 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2"
        >
          {saving && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>Save Profile</span>
        </button>
      </form>

      <MusicPickerModal
        isOpen={musicModalOpen}
        onClose={() => setMusicModalOpen(false)}
        onSelect={(track) => setProfileSong(track)}
        selectedTrackId={profileSong?.id}
      />

      <AvatarCreatorModal
        isOpen={avatarStudioOpen}
        userId={currentUser.id}
        initialConfig={currentUser.vault_settings?.customAvatar || loadCustomAvatarConfig(currentUser.id)}
        onClose={() => setAvatarStudioOpen(false)}
        onSaveConfig={async (cfg) => {
          saveCustomAvatarConfig(currentUser.id, cfg);
          await updateVaultSettings({ customAvatar: cfg });
        }}
        onSetProfileAvatarUrl={async (nextUrl, cfg) => {
          saveCustomAvatarConfig(currentUser.id, cfg);
          setAvatarUrl(nextUrl);
          await updateVaultSettings({ customAvatar: cfg });
        }}
      />
    </div>
  );
}
