import React, { useEffect, useRef, useState } from 'react';
import { Camera, Dices, Loader2, Sparkles, UserCheck, Wand2, Zap } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  AVATAR_STICKER_PRESETS,
  AnimatedAvatarStickerMeta,
  AvatarStickerPreset,
  CustomAvatarConfig,
  generateRandomAvatarConfig,
  loadCustomAvatarConfig,
  normalizeAvatarConfig,
  renderAvatarStickerPngBlob,
  saveCustomAvatarConfig,
} from '../../services/avatarStickerService';
import { AnimatedAvatarSticker } from '../avatar/AnimatedAvatarSticker';
import { AvatarCreatorModal } from '../avatar/AvatarCreatorModal';

export { CustomAvatarSvg } from '../avatar/CustomAvatarSvg';

interface AvatarStickerStudioProps {
  userId: string;
  userPhotoUrl?: string | null;
  onSendStickerBlob: (blob: Blob, animatedMeta?: AnimatedAvatarStickerMeta) => Promise<void>;
}

export function AvatarStickerStudio({
  userId,
  userPhotoUrl,
  onSendStickerBlob,
}: AvatarStickerStudioProps) {
  const { currentUser, updateCurrentUser, updateVaultSettings } = useApp();
  const syncedConfig =
    currentUser?.id === userId ? currentUser.vault_settings?.customAvatar : undefined;

  const [config, setConfig] = useState<CustomAvatarConfig>(() =>
    normalizeAvatarConfig(syncedConfig || loadCustomAvatarConfig(userId), userId)
  );
  const [usePhoto, setUsePhoto] = useState(false);
  const [isAnimated, setIsAnimated] = useState(true);
  const [customPhotoDataUrl, setCustomPhotoDataUrl] = useState<string | null>(null);
  const [studioModalOpen, setStudioModalOpen] = useState(false);
  const [customCaption, setCustomCaption] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (syncedConfig) {
      const normalized = normalizeAvatarConfig(syncedConfig, userId);
      setConfig(normalized);
      saveCustomAvatarConfig(userId, normalized);
    }
  }, [syncedConfig, userId]);

  const activePhotoUrl = customPhotoDataUrl || userPhotoUrl || null;

  const randomizeAvatar = () => {
    const next = normalizeAvatarConfig(generateRandomAvatarConfig(), userId);
    setConfig(next);
    saveCustomAvatarConfig(userId, next);
    if (currentUser?.id === userId) {
      void updateVaultSettings({ customAvatar: next });
    }
  };

  const handlePhotoFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setCustomPhotoDataUrl(reader.result);
        setUsePhoto(true);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSendPreset = async (preset: AvatarStickerPreset) => {
    if (sendingId) return;
    setErrorMsg('');
    setSendingId(preset.id);
    try {
      const caption = (customCaption || preset.caption).trim().slice(0, 16) || preset.caption;
      const presetWithCaption: AvatarStickerPreset = { ...preset, caption };
      const blob = await renderAvatarStickerPngBlob({
        config,
        photoUrl: activePhotoUrl,
        usePhoto,
        preset: presetWithCaption,
        customCaption,
      });
      const animatedMeta: AnimatedAvatarStickerMeta | undefined = isAnimated
        ? {
            config: normalizeAvatarConfig(config, userId),
            presetId: preset.id,
            pose: preset.pose,
            motion: preset.motion,
            caption,
            badgeEmoji: preset.badgeEmoji,
            ringGradient: preset.ringGradient,
            eyeStyle: preset.eyeStyle,
            mouthStyle: preset.mouthStyle,
            usePhoto: Boolean(usePhoto && activePhotoUrl),
          }
        : undefined;
      await onSendStickerBlob(blob, animatedMeta);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to create sticker.');
    } finally {
      setSendingId(null);
    }
  };

  return (
    <div className="h-full flex flex-col gap-2.5 overflow-hidden">
      <input
        ref={photoInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoFileChange}
        className="hidden"
      />

      {/* Top Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 shrink-0">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setUsePhoto(false)}
            className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              !usePhoto
                ? 'bg-fuchsia-600 text-white'
                : 'bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>My Avatar</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (!activePhotoUrl) {
                photoInputRef.current?.click();
              } else {
                setUsePhoto(true);
              }
            }}
            className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
              usePhoto
                ? 'bg-fuchsia-600 text-white'
                : 'bg-white/5 text-zinc-400 hover:text-white'
            }`}
          >
            <UserCheck className="w-3.5 h-3.5" />
            <span>Photo Cutout</span>
          </button>

          {usePhoto && (
            <button
              type="button"
              onClick={() => photoInputRef.current?.click()}
              title="Upload custom photo"
              className="min-h-[34px] px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-200 text-xs font-medium flex items-center gap-1 whitespace-nowrap"
            >
              <Camera className="w-3.5 h-3.5 text-fuchsia-400" />
              <span className="hidden sm:inline">Change Photo</span>
            </button>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsAnimated((v) => !v)}
            title={isAnimated ? 'Animated stickers ON' : 'Static PNG stickers'}
            className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-bold flex items-center gap-1 whitespace-nowrap transition-colors border ${
              isAnimated
                ? 'bg-[#FFFC00] border-[#FFFC00] text-zinc-950 shadow-sm'
                : 'bg-white/5 border-white/10 text-zinc-300 hover:text-white'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{isAnimated ? 'Animated' : 'Static'}</span>
          </button>

          {!usePhoto && (
            <>
              <button
                type="button"
                onClick={randomizeAvatar}
                title="Randomize avatar"
                aria-label="Randomize avatar"
                className="min-h-[34px] min-w-[34px] px-2 rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white flex items-center justify-center"
              >
                <Dices className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setStudioModalOpen(true)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-white text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shadow-md"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>3D Studio</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Custom Sticker Caption Input */}
      <div className="flex items-center gap-2 shrink-0">
        <input
          type="text"
          value={customCaption}
          maxLength={16}
          onChange={(e) => setCustomCaption(e.target.value)}
          placeholder="Optional sticker text (e.g. OMGGGG, BRB)..."
          className="flex-1 min-w-0 px-3 py-1.5 rounded-xl bg-[#0c0e14] border border-white/10 focus:border-fuchsia-500 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
        />
        {customCaption && (
          <button
            type="button"
            onClick={() => setCustomCaption('')}
            className="text-[11px] font-semibold text-zinc-400 hover:text-white px-2"
          >
            Reset
          </button>
        )}
      </div>

      {errorMsg && (
        <div className="px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-[11px] text-rose-200 shrink-0">
          {errorMsg}
        </div>
      )}

      {/* Main Scrollable Sticker Pack Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-3">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pb-1">
          {AVATAR_STICKER_PRESETS.map((preset) => {
            const isSending = sendingId === preset.id;
            const captionText = customCaption.trim() || preset.caption;
            const previewMeta: AnimatedAvatarStickerMeta = {
              config,
              presetId: preset.id,
              pose: preset.pose,
              motion: preset.motion,
              caption: captionText,
              badgeEmoji: preset.badgeEmoji,
              ringGradient: preset.ringGradient,
              eyeStyle: preset.eyeStyle,
              mouthStyle: preset.mouthStyle,
              usePhoto: Boolean(usePhoto && activePhotoUrl),
            };
            return (
              <button
                key={preset.id}
                type="button"
                disabled={Boolean(sendingId)}
                onClick={() => handleSendPreset(preset)}
                className="group relative p-2.5 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.06] border border-white/10 hover:border-fuchsia-500/45 flex flex-col items-center justify-center gap-1 active:scale-95 transition-all disabled:opacity-60 overflow-hidden"
              >
                <AnimatedAvatarSticker
                  meta={previewMeta}
                  photoUrl={activePhotoUrl}
                  animated={isAnimated}
                  size="sm"
                />

                {isSending && (
                  <div className="absolute inset-0 rounded-2xl bg-black/65 backdrop-blur-xs flex items-center justify-center z-20">
                    <Loader2 className="w-5 h-5 text-fuchsia-400 animate-spin" />
                  </div>
                )}
              </button>
            );
          })}
        </div>
      </div>

      <AvatarCreatorModal
        isOpen={studioModalOpen}
        userId={userId}
        initialConfig={config}
        onClose={() => setStudioModalOpen(false)}
        onSaveConfig={async (nextCfg) => {
          setConfig(nextCfg);
          saveCustomAvatarConfig(userId, nextCfg);
          if (currentUser?.id === userId) {
            await updateVaultSettings({ customAvatar: nextCfg });
          }
        }}
        onSetProfileAvatarUrl={
          currentUser?.id === userId
            ? async (nextAvatarUrl, nextCfg) => {
                setConfig(nextCfg);
                saveCustomAvatarConfig(userId, nextCfg);
                await updateCurrentUser({
                  avatar_url: nextAvatarUrl,
                  vault_settings: {
                    ...(currentUser.vault_settings || {}),
                    customAvatar: nextCfg,
                  },
                });
              }
            : undefined
        }
      />
    </div>
  );
}
