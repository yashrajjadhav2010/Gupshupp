import React, { useId, useRef, useState } from 'react';
import { Camera, Check, Dices, Loader2, SlidersHorizontal, Sparkles, UserCheck } from 'lucide-react';
import {
  AVATAR_BG_COLORS,
  AVATAR_HAIR_COLORS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_SKIN_TONES,
  AVATAR_STICKER_PRESETS,
  AvatarAccessory,
  AvatarHairStyle,
  AvatarStickerPreset,
  CustomAvatarConfig,
  loadCustomAvatarConfig,
  renderAvatarStickerPngBlob,
  saveCustomAvatarConfig,
} from '../../services/avatarStickerService';

const HAIR_OPTIONS: { id: AvatarHairStyle; label: string }[] = [
  { id: 'short', label: 'Short' },
  { id: 'curly', label: 'Curly' },
  { id: 'bob', label: 'Bob' },
  { id: 'long', label: 'Long' },
  { id: 'spiky', label: 'Spiky' },
  { id: 'bun', label: 'Bun' },
];

const ACCESSORY_OPTIONS: { id: AvatarAccessory; label: string }[] = [
  { id: 'none', label: 'None' },
  { id: 'headphones', label: 'Beats' },
  { id: 'glasses', label: 'Specs' },
  { id: 'shades', label: 'Shades' },
  { id: 'crown', label: 'Crown' },
  { id: 'halo', label: 'Halo' },
];

interface CustomAvatarSvgProps {
  config: CustomAvatarConfig;
  eyeStyle?: AvatarStickerPreset['eyeStyle'];
  mouthStyle?: AvatarStickerPreset['mouthStyle'];
  size?: number;
  className?: string;
}

export function CustomAvatarSvg({
  config,
  eyeStyle = 'happy',
  mouthStyle = 'smile',
  size = 64,
  className = '',
}: CustomAvatarSvgProps) {
  const rawId = useId();
  const uid = rawId.replace(/:/g, '');
  const gradId = `av-bg-${uid}`;
  const clipId = `av-clip-${uid}`;

  // Coordinate space: viewBox 0 0 100 100, center (50, 50), radius 48
  const cx = 50;
  const cy = 50;
  const eyeY = cy - 1.5;
  const eyeOffset = 7.7;
  const mouthY = cy + 9;

  return (
    <svg
      viewBox="0 0 100 100"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={gradId} cx="50%" cy="35%" r="65%">
          <stop offset="0%" stopColor={config.bgColor} />
          <stop offset="100%" stopColor="#09090b" />
        </radialGradient>
        <clipPath id={clipId}>
          <circle cx={cx} cy={cy} r={48} />
        </clipPath>
      </defs>

      <g clipPath={`url(#${clipId})`}>
        <rect x="0" y="0" width="100" height="100" fill={`url(#${gradId})`} />

        {config.accessory === 'halo' && (
          <ellipse
            cx={cx}
            cy={cy - 29.5}
            rx={16.5}
            ry={4.3}
            fill="none"
            stroke="#fde047"
            strokeWidth="3.1"
          />
        )}

        {(config.hairStyle === 'long' || config.hairStyle === 'bob') && (
          <ellipse
            cx={cx}
            cy={cy + 2.5}
            rx={25}
            ry={config.hairStyle === 'long' ? 45.5 : 26.5}
            fill={config.hairColor}
          />
        )}

        {/* Hoodie / Shoulders */}
        <path
          d={`M ${cx - 32} ${cy + 44} A 32 23 0 0 1 ${cx + 32} ${cy + 44} L ${cx + 32} ${cy + 52} L ${cx - 32} ${cy + 52} Z`}
          fill={config.outfitColor}
        />

        {/* Neck */}
        <rect x={cx - 6.2} y={cy + 15.5} width={12.4} height={12.5} fill={config.skinTone} />

        {/* Ears */}
        <circle cx={cx - 19.2} cy={cy + 1} r={5.3} fill={config.skinTone} />
        <circle cx={cx + 19.2} cy={cy + 1} r={5.3} fill={config.skinTone} />

        {/* Head */}
        <ellipse cx={cx} cy={cy - 1} rx={18.7} ry={21.1} fill={config.skinTone} />

        {/* Blush */}
        <ellipse cx={cx - 10.6} cy={cy + 4.3} rx={4.3} ry={2.6} fill="rgba(244, 114, 182, 0.28)" />
        <ellipse cx={cx + 10.6} cy={cy + 4.3} rx={4.3} ry={2.6} fill="rgba(244, 114, 182, 0.28)" />

        {/* Front Hair */}
        {config.hairStyle === 'curly' ? (
          <g fill={config.hairColor}>
            <circle cx={cx - 13.4} cy={cy - 16.3} r={8.6} />
            <circle cx={cx - 4.8} cy={cy - 21.1} r={9.6} />
            <circle cx={cx + 5.8} cy={cy - 21.1} r={9.6} />
            <circle cx={cx + 13.9} cy={cy - 15.8} r={8.6} />
            <circle cx={cx - 17.3} cy={cy - 8.6} r={6.7} />
            <circle cx={cx + 17.3} cy={cy - 8.6} r={6.7} />
          </g>
        ) : config.hairStyle === 'spiky' ? (
          <path
            d={`M ${cx - 19.2} ${cy - 8.6} L ${cx - 14.4} ${cy - 25} L ${cx - 5.8} ${cy - 17.3} L ${cx} ${cy - 27.8} L ${cx + 6.7} ${cy - 17.3} L ${cx + 15.4} ${cy - 25} L ${cx + 19.2} ${cy - 8.6} Q ${cx} ${cy - 15.4} ${cx - 19.2} ${cy - 8.6} Z`}
            fill={config.hairColor}
          />
        ) : (
          <g fill={config.hairColor}>
            {config.hairStyle === 'bun' && <circle cx={cx} cy={cy - 25.9} r={9.6} />}
            <path
              d={`M ${cx - 19.7} ${cy - 14.9} A 19.7 11.5 0 0 1 ${cx + 19.7} ${cy - 14.9} Q ${cx + 8.6} ${cy - 7.7} ${cx - 19.7} ${cy - 11.5} Z`}
            />
          </g>
        )}

        {/* Eyes */}
        {eyeStyle === 'heart' ? (
          <g fill="#e11d48">
            {[-1, 1].map((side) => {
              const ex = cx + side * eyeOffset;
              const s = 4.1;
              return (
                <path
                  key={side}
                  d={`M ${ex} ${eyeY + s * 0.7} C ${ex - s * 1.4} ${eyeY - s * 0.3}, ${ex - s * 0.6} ${eyeY - s * 1.3}, ${ex} ${eyeY - s * 0.4} C ${ex + s * 0.6} ${eyeY - s * 1.3}, ${ex + s * 1.4} ${eyeY - s * 0.3}, ${ex} ${eyeY + s * 0.7} Z`}
                />
              );
            })}
          </g>
        ) : eyeStyle === 'laugh' || eyeStyle === 'soft' ? (
          <g stroke="#18181b" strokeWidth="2.1" strokeLinecap="round" fill="none">
            <path d={`M ${cx - eyeOffset - 3.6} ${eyeY + 1} A 3.6 3.6 0 0 1 ${cx - eyeOffset + 3.6} ${eyeY + 1}`} />
            <path d={`M ${cx + eyeOffset - 3.6} ${eyeY + 1} A 3.6 3.6 0 0 1 ${cx + eyeOffset + 3.6} ${eyeY + 1}`} />
          </g>
        ) : eyeStyle === 'sleepy' ? (
          <g stroke="#18181b" strokeWidth="2.1" strokeLinecap="round" fill="none">
            <path d={`M ${cx - eyeOffset - 3.6} ${eyeY} A 3.6 3.6 0 0 0 ${cx - eyeOffset + 3.6} ${eyeY}`} />
            <path d={`M ${cx + eyeOffset - 3.6} ${eyeY} A 3.6 3.6 0 0 0 ${cx + eyeOffset + 3.6} ${eyeY}`} />
          </g>
        ) : eyeStyle === 'wink' ? (
          <g>
            <circle cx={cx - eyeOffset} cy={eyeY} r={2.6} fill="#18181b" />
            <path
              d={`M ${cx + eyeOffset - 3.6} ${eyeY + 1} A 3.6 3.6 0 0 1 ${cx + eyeOffset + 3.6} ${eyeY + 1}`}
              stroke="#18181b"
              strokeWidth="2.1"
              strokeLinecap="round"
              fill="none"
            />
          </g>
        ) : eyeStyle === 'shock' ? (
          <g>
            <circle cx={cx - eyeOffset} cy={eyeY} r={4.1} fill="#ffffff" />
            <circle cx={cx + eyeOffset} cy={eyeY} r={4.1} fill="#ffffff" />
            <circle cx={cx - eyeOffset} cy={eyeY} r={1.8} fill="#18181b" />
            <circle cx={cx + eyeOffset} cy={eyeY} r={1.8} fill="#18181b" />
          </g>
        ) : (
          <g>
            <circle cx={cx - eyeOffset} cy={eyeY} r={2.6} fill="#18181b" />
            <circle cx={cx + eyeOffset} cy={eyeY} r={2.6} fill="#18181b" />
            <circle cx={cx - eyeOffset - 0.9} cy={eyeY - 0.9} r={0.95} fill="#ffffff" />
            <circle cx={cx + eyeOffset - 0.9} cy={eyeY - 0.9} r={0.95} fill="#ffffff" />
          </g>
        )}

        {/* Mouth */}
        {mouthStyle === 'grin' || mouthStyle === 'laugh' ? (
          <g>
            <path
              d={`M ${cx - 6.7} ${mouthY - 1.4} A 6.7 6.7 0 0 0 ${cx + 6.7} ${mouthY - 1.4} Z`}
              fill="#9f1239"
            />
            <rect x={cx - 4.8} y={mouthY - 1.4} width={9.6} height={2.1} fill="#ffffff" />
          </g>
        ) : mouthStyle === 'o' ? (
          <ellipse cx={cx} cy={mouthY + 0.5} rx={2.9} ry={3.8} fill="#be123c" />
        ) : mouthStyle === 'smirk' ? (
          <path
            d={`M ${cx - 3.8} ${mouthY + 1} Q ${cx + 2.9} ${mouthY + 2.4} ${cx + 6.2} ${mouthY - 1.9}`}
            stroke="#18181b"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
        ) : (
          <path
            d={`M ${cx - 4.8} ${mouthY - 0.5} Q ${cx} ${mouthY + 4.8} ${cx + 4.8} ${mouthY - 0.5}`}
            stroke="#18181b"
            strokeWidth="2"
            strokeLinecap="round"
            fill="none"
          />
        )}

        {/* Accessories */}
        {(config.accessory === 'glasses' || config.accessory === 'shades') && (
          <g>
            {[-1, 1].map((side) => (
              <rect
                key={side}
                x={cx + side * eyeOffset - 5.8}
                y={eyeY - 3.8}
                width={11.5}
                height={7.7}
                rx={2.4}
                fill={config.accessory === 'shades' ? 'rgba(9,9,11,0.92)' : 'rgba(255,255,255,0.14)'}
                stroke="#e4e4e7"
                strokeWidth="1.5"
              />
            ))}
            <line
              x1={cx - 2}
              y1={eyeY - 0.5}
              x2={cx + 2}
              y2={eyeY - 0.5}
              stroke="#e4e4e7"
              strokeWidth="1.5"
            />
          </g>
        )}

        {config.accessory === 'headphones' && (
          <g>
            <path
              d={`M ${cx - 21} ${cy - 2} A 21 21 0 0 1 ${cx + 21} ${cy - 2}`}
              stroke="#e879f9"
              strokeWidth="3.6"
              fill="none"
            />
            <rect x={cx - 23.5} y={cy - 5.3} width={5.8} height={11.5} rx={2.4} fill="#c026d3" />
            <rect x={cx + 17.7} y={cy - 5.3} width={5.8} height={11.5} rx={2.4} fill="#c026d3" />
          </g>
        )}

        {config.accessory === 'crown' && (
          <path
            d={`M ${cx - 11.5} ${cy - 21.1} L ${cx - 13} ${cy - 30.7} L ${cx - 4.8} ${cy - 25.9} L ${cx} ${cy - 33.6} L ${cx + 4.8} ${cy - 25.9} L ${cx + 13} ${cy - 30.7} L ${cx + 11.5} ${cy - 21.1} Z`}
            fill="#facc15"
          />
        )}
      </g>
    </svg>
  );
}

interface AvatarStickerStudioProps {
  userId: string;
  userPhotoUrl?: string | null;
  onSendStickerBlob: (blob: Blob) => Promise<void>;
}

export function AvatarStickerStudio({
  userId,
  userPhotoUrl,
  onSendStickerBlob,
}: AvatarStickerStudioProps) {
  const [config, setConfig] = useState<CustomAvatarConfig>(() => loadCustomAvatarConfig(userId));
  const [usePhoto, setUsePhoto] = useState(false);
  const [customPhotoDataUrl, setCustomPhotoDataUrl] = useState<string | null>(null);
  const [showCustomize, setShowCustomize] = useState(false);
  const [customCaption, setCustomCaption] = useState('');
  const [sendingId, setSendingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const photoInputRef = useRef<HTMLInputElement | null>(null);

  const activePhotoUrl = customPhotoDataUrl || userPhotoUrl || null;

  const updateConfig = (patch: Partial<CustomAvatarConfig>) => {
    setConfig((prev) => {
      const next = { ...prev, ...patch };
      saveCustomAvatarConfig(userId, next);
      return next;
    });
  };

  const randomizeAvatar = () => {
    const pick = <T,>(arr: T[]) => arr[Math.floor(Math.random() * arr.length)];
    const next: CustomAvatarConfig = {
      skinTone: pick(AVATAR_SKIN_TONES),
      hairStyle: pick(HAIR_OPTIONS).id,
      hairColor: pick(AVATAR_HAIR_COLORS),
      accessory: pick(ACCESSORY_OPTIONS).id,
      outfitColor: pick(AVATAR_OUTFIT_COLORS),
      bgColor: pick(AVATAR_BG_COLORS),
    };
    setConfig(next);
    saveCustomAvatarConfig(userId, next);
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
      const blob = await renderAvatarStickerPngBlob({
        config,
        photoUrl: activePhotoUrl,
        usePhoto,
        preset,
        customCaption,
      });
      await onSendStickerBlob(blob);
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
                onClick={() => setShowCustomize((s) => !s)}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap transition-colors ${
                  showCustomize
                    ? 'bg-violet-600 text-white'
                    : 'bg-white/5 text-zinc-300 hover:text-white hover:bg-white/10'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                <span>Customize</span>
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

      {/* Main Scrollable Content: Customizer or Sticker Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto pr-0.5 space-y-3">
        {showCustomize && !usePhoto ? (
          <div className="p-3 rounded-2xl bg-[#0c0e14] border border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="p-1 rounded-full bg-white shadow-lg">
                  <div className="rounded-full p-0.5 bg-gradient-to-tr from-fuchsia-500 to-violet-500">
                    <CustomAvatarSvg config={config} size={56} className="rounded-full" />
                  </div>
                </div>
                <div>
                  <div className="text-xs font-bold text-white">Avatar Studio</div>
                  <div className="text-[11px] text-zinc-400">
                    Saved automatically for stickers & reactions
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowCustomize(false)}
                className="min-h-[34px] px-3 py-1 rounded-xl bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold flex items-center gap-1"
              >
                <Check className="w-3.5 h-3.5" />
                <span>Done</span>
              </button>
            </div>

            {/* Hair Style */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-zinc-400">Hairstyle</div>
              <div className="flex flex-wrap gap-1.5">
                {HAIR_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateConfig({ hairStyle: opt.id })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      config.hairStyle === opt.id
                        ? 'bg-fuchsia-600 text-white'
                        : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Accessory */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-semibold text-zinc-400">Accessory</div>
              <div className="flex flex-wrap gap-1.5">
                {ACCESSORY_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => updateConfig({ accessory: opt.id })}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold transition-colors ${
                      config.accessory === opt.id
                        ? 'bg-violet-600 text-white'
                        : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Swatches Grid */}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-zinc-400">Skin Tone</div>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_SKIN_TONES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateConfig({ skinTone: hex })}
                      aria-label={`Skin tone ${hex}`}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        config.skinTone === hex
                          ? 'border-white scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-zinc-400">Hair Color</div>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_HAIR_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateConfig({ hairColor: hex })}
                      aria-label={`Hair color ${hex}`}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        config.hairColor === hex
                          ? 'border-white scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-zinc-400">Outfit</div>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_OUTFIT_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateConfig({ outfitColor: hex })}
                      aria-label={`Outfit color ${hex}`}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        config.outfitColor === hex
                          ? 'border-white scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <div className="text-[11px] font-semibold text-zinc-400">Backdrop</div>
                <div className="flex flex-wrap gap-1.5">
                  {AVATAR_BG_COLORS.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => updateConfig({ bgColor: hex })}
                      aria-label={`Backdrop color ${hex}`}
                      className={`w-6 h-6 rounded-full border-2 transition-transform ${
                        config.bgColor === hex
                          ? 'border-white scale-110'
                          : 'border-white/20 hover:scale-105'
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pb-1">
            {AVATAR_STICKER_PRESETS.map((preset) => {
              const isSending = sendingId === preset.id;
              const captionText = customCaption.trim() || preset.caption;
              return (
                <button
                  key={preset.id}
                  type="button"
                  disabled={Boolean(sendingId)}
                  onClick={() => handleSendPreset(preset)}
                  className="group relative p-2.5 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.06] border border-white/10 hover:border-fuchsia-500/45 flex flex-col items-center justify-center gap-1.5 active:scale-95 transition-all disabled:opacity-60"
                >
                  {/* Die-cut sticker visual preview */}
                  <div className="relative">
                    <div className="p-[3px] rounded-full bg-white shadow-[0_6px_14px_rgba(0,0,0,0.45)] group-hover:scale-105 transition-transform">
                      <div
                        className="p-[2px] rounded-full"
                        style={{
                          background: `linear-gradient(135deg, ${preset.ringGradient[0]}, ${preset.ringGradient[1]})`,
                        }}
                      >
                        {usePhoto && activePhotoUrl ? (
                          <img
                            src={activePhotoUrl}
                            alt={preset.label}
                            referrerPolicy="no-referrer"
                            className="w-14 h-14 rounded-full object-cover bg-zinc-900"
                          />
                        ) : (
                          <CustomAvatarSvg
                            config={config}
                            eyeStyle={preset.eyeStyle}
                            mouthStyle={preset.mouthStyle}
                            size={56}
                            className="rounded-full"
                          />
                        )}
                      </div>
                    </div>

                    {/* Floating mood emoji badge */}
                    <span className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-zinc-900 border-2 border-white flex items-center justify-center text-xs shadow-md">
                      {preset.badgeEmoji}
                    </span>
                  </div>

                  {/* Die-cut caption ribbon */}
                  <span
                    className="-mt-3 relative z-10 px-2.5 py-0.5 rounded-full border-2 border-white text-[10px] font-black tracking-wide text-white shadow-md truncate max-w-full"
                    style={{
                      background: `linear-gradient(90deg, ${preset.ringGradient[0]}, ${preset.ringGradient[1]})`,
                    }}
                  >
                    {captionText}
                  </span>

                  {isSending && (
                    <div className="absolute inset-0 rounded-2xl bg-black/65 backdrop-blur-xs flex items-center justify-center z-20">
                      <Loader2 className="w-5 h-5 text-fuchsia-400 animate-spin" />
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
