import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Box,
  Camera,
  Check,
  Crosshair,
  Dices,
  Eye,
  Glasses,
  Hand,
  Heart,
  Image as ImageIcon,
  Loader2,
  RotateCcw,
  Scissors,
  Shirt,
  Smile,
  Sparkles,
  Undo2,
  Upload,
  UserCheck,
  UserCircle2,
  Wand2,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import {
  AVATAR_ACCESSORY_OPTIONS,
  AVATAR_BACKDROP_PRESETS,
  AVATAR_BLUSH_OPTIONS,
  AVATAR_EYEBROW_OPTIONS,
  AVATAR_EYEWEAR_OPTIONS,
  AVATAR_EYE_COLORS,
  AVATAR_EYE_MAKEUP_OPTIONS,
  AVATAR_EYE_SHAPE_OPTIONS,
  AVATAR_FACE_DETAIL_OPTIONS,
  AVATAR_FACE_SHAPE_OPTIONS,
  AVATAR_FACIAL_HAIR_OPTIONS,
  AVATAR_HAIR_COLORS,
  AVATAR_HAIR_STYLE_OPTIONS,
  AVATAR_HIGHLIGHT_COLORS,
  AVATAR_LIP_COLORS,
  AVATAR_MOUTH_OPTIONS,
  AVATAR_NOSE_OPTIONS,
  AVATAR_OUTFIT_COLORS,
  AVATAR_OUTFIT_OPTIONS,
  AVATAR_POSE_OPTIONS,
  AVATAR_SKIN_TONES,
  AVATAR_STARTER_PRESETS,
  AVATAR_STUDIO_EXPRESSIONS,
  analyzeSelfiePaletteFromSource,
  generateRandomAvatarConfig,
  getDefaultAvatarConfig,
  loadCustomAvatarConfig,
  normalizeAvatarConfig,
  renderAvatarPortraitPngBlob,
  renderSvgElementToPngBlob,
  saveCustomAvatarConfig,
} from '../../services/avatarStickerService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { CustomAvatarConfig } from '../../types/avatar';
import type { Avatar3DViewportHandle } from './Avatar3DViewport';
import { CustomAvatarSvg } from './CustomAvatarSvg';
import { FeatureThumbCategory, FeatureThumbSvg } from './FeatureThumbSvg';

const Avatar3DViewport = lazy(() =>
  import('./Avatar3DViewport').then((m) => ({ default: m.Avatar3DViewport }))
);

type StudioTabId =
  | 'looks'
  | 'skin'
  | 'hair'
  | 'eyes'
  | 'makeup'
  | 'brows'
  | 'nose'
  | 'face'
  | 'lips'
  | 'beard'
  | 'glasses'
  | 'hat'
  | 'outfit'
  | 'pose'
  | 'backdrop';

const STUDIO_TABS: {
  id: StudioTabId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'looks', label: 'Looks', icon: Sparkles },
  { id: 'skin', label: 'Skin', icon: UserCircle2 },
  { id: 'hair', label: 'Hair', icon: Scissors },
  { id: 'eyes', label: 'Eyes', icon: Eye },
  { id: 'makeup', label: 'Makeup', icon: Sparkles },
  { id: 'brows', label: 'Brows', icon: Wand2 },
  { id: 'nose', label: 'Nose', icon: Heart },
  { id: 'face', label: 'Jaw & Marks', icon: Smile },
  { id: 'lips', label: 'Lips', icon: Smile },
  { id: 'beard', label: 'Beard', icon: UserCheck },
  { id: 'glasses', label: 'Glasses', icon: Glasses },
  { id: 'hat', label: 'Headwear', icon: Sparkles },
  { id: 'outfit', label: 'Outfit', icon: Shirt },
  { id: 'pose', label: 'Pose', icon: Hand },
  { id: 'backdrop', label: 'Studio BG', icon: ImageIcon },
];

interface AvatarCreatorModalProps {
  isOpen: boolean;
  userId: string;
  initialConfig?: CustomAvatarConfig | null;
  onClose: () => void;
  onSaveConfig: (config: CustomAvatarConfig) => Promise<void> | void;
  onSetProfileAvatarUrl?: (avatarUrl: string, config: CustomAvatarConfig) => Promise<void> | void;
}

export function AvatarCreatorModal({
  isOpen,
  userId,
  initialConfig,
  onClose,
  onSaveConfig,
  onSetProfileAvatarUrl,
}: AvatarCreatorModalProps) {
  const [config, setConfig] = useState<Required<CustomAvatarConfig>>(() =>
    normalizeAvatarConfig(initialConfig || loadCustomAvatarConfig(userId), userId)
  );
  const [history, setHistory] = useState<Required<CustomAvatarConfig>[]>([]);
  const [activeTab, setActiveTab] = useState<StudioTabId>('looks');
  const [stageMode, setStageMode] = useState<'3d' | '2d'>('3d');
  const [previewMoodId, setPreviewMoodId] = useState<string>('chill');
  const [zoomMode, setZoomMode] = useState<'portrait' | 'face'>('portrait');
  const [saving, setSaving] = useState<'save' | 'profile' | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [successNote, setSuccessNote] = useState('');

  // Mirror / Selfie reference state
  const [mirrorMode, setMirrorMode] = useState<'off' | 'camera' | 'photo'>('off');
  const [mirrorPhotoUrl, setMirrorPhotoUrl] = useState<string | null>(null);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const viewport3DRef = useRef<Avatar3DViewportHandle | null>(null);
  const bitmojiSvgRef = useRef<SVGSVGElement | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setConfig(normalizeAvatarConfig(initialConfig || loadCustomAvatarConfig(userId), userId));
    setHistory([]);
    setErrorMsg('');
    setSuccessNote('');
    setPreviewMoodId('chill');
  }, [isOpen, userId, initialConfig]);

  // Snapchat-style automatic Face / Upper-Body camera framing per category
  useEffect(() => {
    if (
      activeTab === 'skin' ||
      activeTab === 'eyes' ||
      activeTab === 'makeup' ||
      activeTab === 'brows' ||
      activeTab === 'nose' ||
      activeTab === 'face' ||
      activeTab === 'lips' ||
      activeTab === 'beard' ||
      activeTab === 'glasses'
    ) {
      setZoomMode('face');
    } else if (
      activeTab === 'looks' ||
      activeTab === 'outfit' ||
      activeTab === 'pose' ||
      activeTab === 'backdrop'
    ) {
      setZoomMode('portrait');
    }
  }, [activeTab]);

  useEffect(() => {
    if (videoRef.current && cameraStream) {
      videoRef.current.srcObject = cameraStream;
    }
  }, [cameraStream, mirrorMode]);

  useEffect(() => {
    if (!isOpen && cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
      setMirrorMode('off');
    }
  }, [isOpen, cameraStream]);

  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach((t) => t.stop());
      }
    };
  }, [cameraStream]);

  if (!isOpen) return null;

  const stopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach((t) => t.stop());
      setCameraStream(null);
    }
  };

  const applyPatch = (patch: Partial<CustomAvatarConfig>) => {
    setConfig((prev) => {
      setHistory((h) => [...h.slice(-24), prev]);
      return normalizeAvatarConfig({ ...prev, ...patch }, userId);
    });
  };

  const handleUndo = () => {
    if (history.length === 0) return;
    const prev = history[history.length - 1];
    setHistory((h) => h.slice(0, -1));
    setConfig(prev);
  };

  const handleRandomize = () => {
    setHistory((h) => [...h.slice(-24), config]);
    setConfig(normalizeAvatarConfig(generateRandomAvatarConfig(), userId));
  };

  const handleReset = () => {
    setHistory((h) => [...h.slice(-24), config]);
    setConfig(normalizeAvatarConfig(getDefaultAvatarConfig(userId), userId));
  };

  const startLiveMirror = async () => {
    setErrorMsg('');
    if (!navigator.mediaDevices?.getUserMedia) {
      fileInputRef.current?.click();
      return;
    }
    try {
      stopCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: 480 }, height: { ideal: 480 } },
        audio: false,
      });
      setCameraStream(stream);
      setMirrorMode('camera');
    } catch {
      setErrorMsg('Camera unavailable — upload a selfie photo to auto-match skin & hair tones.');
      fileInputRef.current?.click();
    }
  };

  const handleSelfieUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    stopCamera();
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        const dataUrl = reader.result;
        setMirrorPhotoUrl(dataUrl);
        setMirrorMode('photo');
        const img = new Image();
        img.onload = () => {
          const matched = analyzeSelfiePaletteFromSource(img);
          applyPatch(matched);
          setSuccessNote('Matched tones from your selfie!');
          window.setTimeout(() => setSuccessNote(''), 2800);
        };
        img.src = dataUrl;
      }
    };
    reader.readAsDataURL(file);
  };

  const handleMatchFromLiveMirror = () => {
    if (!videoRef.current) return;
    const matched = analyzeSelfiePaletteFromSource(videoRef.current);
    applyPatch(matched);
    setSuccessNote('Matched skin, hair & outfit tones!');
    window.setTimeout(() => setSuccessNote(''), 2800);
  };

  const handleSaveOnly = async () => {
    if (saving) return;
    setSaving('save');
    setErrorMsg('');
    try {
      saveCustomAvatarConfig(userId, config);
      await onSaveConfig(config);
      stopCamera();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to save avatar');
    } finally {
      setSaving(null);
    }
  };

  const handleSetAsProfilePic = async () => {
    if (saving || !onSetProfileAvatarUrl) return;
    setSaving('profile');
    setErrorMsg('');
    try {
      saveCustomAvatarConfig(userId, config);
      let blob: Blob;
      if (stageMode === '3d' && viewport3DRef.current) {
        blob = await viewport3DRef.current.captureSnapshotBlob(640);
      } else if (bitmojiSvgRef.current) {
        try {
          blob = await renderSvgElementToPngBlob(bitmojiSvgRef.current, 640);
        } catch {
          blob = await renderAvatarPortraitPngBlob(config, 640);
        }
      } else {
        blob = await renderAvatarPortraitPngBlob(config, 640);
      }
      const url = await uploadImageToCloudinary(blob, { maxWidth: 640, maxHeight: 640 });
      await onSetProfileAvatarUrl(url, config);
      stopCamera();
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Could not update profile picture');
    } finally {
      setSaving(null);
    }
  };

  const activeMood =
    AVATAR_STUDIO_EXPRESSIONS.find((m) => m.id === previewMoodId) || AVATAR_STUDIO_EXPRESSIONS[0];
  const activeStagePose = activeMood.id !== 'chill' ? activeMood.pose : config.pose;

  const renderSwatchRow = (
    title: string,
    colors: string[],
    current: string,
    onPick: (hex: string) => void
  ) => (
    <div className="space-y-2.5">
      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">{title}</div>
      <div className="flex flex-wrap gap-2.5">
        {colors.map((hex) => {
          const isNone = hex === 'none';
          const selected = current === hex;
          return (
            <button
              key={hex}
              type="button"
              onClick={() => onPick(hex)}
              aria-label={`${title} ${hex}`}
              className={`w-11 h-11 rounded-full border-2 flex items-center justify-center transition-transform active:scale-90 ${
                selected
                  ? 'border-white scale-110 ring-2 ring-[#FFFC00] shadow-lg'
                  : 'border-white/20 hover:scale-105'
              }`}
              style={isNone ? { backgroundColor: '#18181b' } : { backgroundColor: hex }}
            >
              {isNone ? (
                <X className="w-4 h-4 text-zinc-400" />
              ) : selected ? (
                <Check className="w-4 h-4 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.85)]" />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );

  const renderFeatureGrid = <T extends string>(
    title: string,
    category: FeatureThumbCategory,
    options: { id: T; label: string }[],
    current: T,
    onPick: (id: T) => void
  ) => (
    <div className="space-y-2.5">
      <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">{title}</div>
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5">
        {options.map((opt) => {
          const active = current === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => onPick(opt.id)}
              className={`group p-2 rounded-2xl border flex flex-col items-center gap-1.5 transition-all active:scale-95 min-h-[44px] ${
                active
                  ? 'bg-violet-600/20 border-[#FFFC00] shadow-[0_0_18px_rgba(255,252,0,0.18)]'
                  : 'bg-[#151722] border-white/10 hover:border-white/25 hover:bg-[#1b1e2c]'
              }`}
            >
              <div className="w-16 h-16 rounded-xl bg-[#0e1018] border border-white/10 flex items-center justify-center overflow-hidden">
                <FeatureThumbSvg category={category} optionId={opt.id} config={config} size={60} />
              </div>
              <span
                className={`text-[11px] font-semibold truncate max-w-full ${
                  active ? 'text-[#FFFC00]' : 'text-zinc-300'
                }`}
              >
                {opt.label}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="fixed inset-0 z-[95] w-screen h-[100dvh] bg-[#0e1018] flex flex-col md:flex-row overflow-hidden">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleSelfieUpload}
        className="hidden"
      />

      {/* STAGE: True Full-Bleed Snapchat-style Interactive 3D / Vector Viewport */}
      <div className="relative w-full h-[48dvh] min-h-[290px] md:h-full md:w-[50%] bg-[#0c0d16] shrink-0 overflow-hidden">
        {stageMode === '3d' ? (
          <Suspense
            fallback={
              <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-zinc-300 text-xs">
                <Loader2 className="w-7 h-7 animate-spin text-[#FFFC00]" />
                <span>Loading 3D Avatar Studio...</span>
              </div>
            }
          >
            <Avatar3DViewport
              ref={viewport3DRef}
              config={config}
              eyeStyle={activeMood.eyeStyle}
              mouthStyle={activeMood.mouthStyle}
              pose={activeStagePose}
              zoomMode={zoomMode}
            />
          </Suspense>
        ) : (
          <div
            className="w-full h-full flex items-end md:items-center justify-center overflow-hidden"
            style={{
              background: `radial-gradient(circle at 50% 34%, ${config.bgColor}, ${
                config.bgGradientEnd || '#cbd5e1'
              })`,
            }}
          >
            <CustomAvatarSvg
              svgRef={bitmojiSvgRef}
              config={config}
              eyeStyle={activeMood.eyeStyle}
              mouthStyle={activeMood.mouthStyle}
              pose={activeStagePose}
              zoomMode={zoomMode}
              rounded="none"
              transparentBg
              size={440}
              className="w-full h-full max-w-[440px] max-h-[440px]"
            />
          </div>
        )}

        {/* Top Floating Full-Screen Action Bar (Solid dark pills — NO backdrop-blur over WebGL) */}
        <div className="absolute top-[max(0.75rem,env(safe-area-inset-top))] inset-x-3 flex items-center justify-between gap-2 pointer-events-none z-10">
          <div className="flex items-center gap-1.5 pointer-events-auto">
            <button
              type="button"
              onClick={() => {
                stopCamera();
                onClose();
              }}
              aria-label="Back"
              className="h-10 px-3 rounded-full bg-[#121420]/90 hover:bg-[#1b1e2e] border border-white/15 text-white text-xs font-bold flex items-center gap-1.5 shadow-lg"
            >
              <ArrowLeft className="w-4 h-4" />
              <span className="hidden sm:inline">Back</span>
            </button>

            <button
              type="button"
              onClick={handleUndo}
              disabled={history.length === 0}
              aria-label="Undo"
              title="Undo"
              className="w-10 h-10 rounded-full bg-[#121420]/90 hover:bg-[#1b1e2e] disabled:opacity-40 border border-white/15 text-white flex items-center justify-center shadow-lg"
            >
              <Undo2 className="w-4 h-4" />
            </button>

              <button
                type="button"
                onClick={
                  mirrorMode === 'camera'
                    ? () => {
                        stopCamera();
                        setMirrorMode('off');
                      }
                    : startLiveMirror
                }
                className={`h-10 px-3 rounded-full border text-xs font-bold flex items-center gap-1.5 shadow-lg transition-colors ${
                  mirrorMode === 'camera'
                    ? 'bg-emerald-500 border-emerald-300 text-zinc-950'
                    : 'bg-[#121420]/90 hover:bg-[#1b1e2e] border-white/15 text-white'
                }`}
              >
                <Camera className="w-3.5 h-3.5 text-[#FFFC00]" />
                <span>{mirrorMode === 'camera' ? 'Close' : 'Selfie'}</span>
              </button>
            </div>

            <div className="flex items-center gap-1.5 pointer-events-auto">
              <button
                type="button"
                onClick={handleRandomize}
                aria-label="Surprise me"
                title="Randomize look"
                className="w-10 h-10 rounded-full bg-[#121420]/90 hover:bg-[#1b1e2e] border border-white/15 text-white flex items-center justify-center shadow-lg"
              >
                <Dices className="w-4 h-4 text-fuchsia-400" />
              </button>

              <button
                type="button"
                onClick={handleReset}
                aria-label="Reset avatar"
                title="Reset"
                className="w-10 h-10 rounded-full bg-[#121420]/90 hover:bg-[#1b1e2e] border border-white/15 text-white flex items-center justify-center shadow-lg"
              >
                <RotateCcw className="w-4 h-4" />
              </button>

              {/* Signature Snapchat Save Pill */}
              <button
                type="button"
                disabled={Boolean(saving)}
                onClick={handleSaveOnly}
                className="h-10 px-4 rounded-full bg-[#FFFC00] hover:bg-[#facc15] text-zinc-950 text-xs font-black flex items-center gap-1.5 shadow-lg disabled:opacity-50"
              >
                {saving === 'save' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                )}
                <span>Save</span>
              </button>
            </div>
          </div>

          {/* Selfie Mirror / Reference PiP */}
          {mirrorMode !== 'off' && (
            <div className="absolute top-16 left-3 flex flex-col items-center gap-1.5 bg-[#121420]/95 border border-white/20 rounded-2xl p-1.5 shadow-2xl z-10">
              {mirrorMode === 'camera' ? (
                <video
                  ref={videoRef}
                  autoPlay
                  playsInline
                  muted
                  className="w-20 h-24 rounded-xl object-cover scale-x-[-1]"
                />
              ) : mirrorPhotoUrl ? (
                <img
                  src={mirrorPhotoUrl}
                  alt="Selfie reference"
                  className="w-20 h-24 rounded-xl object-cover"
                />
              ) : null}

              {mirrorMode === 'camera' ? (
                <button
                  type="button"
                  onClick={handleMatchFromLiveMirror}
                  className="w-full py-1 px-2 rounded-lg bg-[#FFFC00] text-zinc-950 text-[10px] font-black"
                >
                  Match Tone
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setMirrorMode('off')}
                  className="w-full py-0.5 px-2 rounded-lg bg-white/10 text-[10px] font-semibold text-zinc-300"
                >
                  Hide
                </button>
              )}
            </div>
          )}

          {/* Bottom Stage Floating Strip: Mood Preview + Camera Controls */}
          <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none z-10">
            {/* Expression quick strip */}
            <div className="flex items-center gap-1 bg-[#121420]/90 border border-white/15 rounded-full p-1 max-w-[60%] overflow-x-auto no-scrollbar pointer-events-auto shadow-lg">
              {AVATAR_STUDIO_EXPRESSIONS.map((expr) => (
                <button
                  key={expr.id}
                  type="button"
                  onClick={() => setPreviewMoodId(expr.id)}
                  title={expr.label}
                  className={`h-7 px-2 rounded-full text-xs font-bold flex items-center gap-1 shrink-0 transition-colors ${
                    previewMoodId === expr.id
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <span>{expr.badgeEmoji}</span>
                </button>
              ))}
            </div>

            {/* 3D / 2D Vector + Recenter + Face/Body Zoom */}
            <div className="flex items-center gap-1.5 pointer-events-auto">
              <div className="flex items-center rounded-full bg-[#121420]/90 border border-white/15 p-0.5 shadow-lg">
                <button
                  type="button"
                  onClick={() => setStageMode('3d')}
                  className={`h-7 px-2.5 rounded-full text-[11px] font-black flex items-center gap-1 transition-colors ${
                    stageMode === '3d' ? 'bg-[#FFFC00] text-zinc-950' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <Box className="w-3 h-3" />
                  <span>3D</span>
                </button>
                <button
                  type="button"
                  onClick={() => setStageMode('2d')}
                  className={`h-7 px-2.5 rounded-full text-[11px] font-black flex items-center gap-1 transition-colors ${
                    stageMode === '2d' ? 'bg-violet-500 text-white' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  <span>2D</span>
                </button>
              </div>

              {stageMode === '3d' && (
                <button
                  type="button"
                  onClick={() => viewport3DRef.current?.resetCamera()}
                  title="Recenter 3D camera"
                  aria-label="Recenter 3D camera"
                  className="w-8 h-8 rounded-full bg-[#121420]/90 border border-white/15 text-white flex items-center justify-center shadow-lg"
                >
                  <Crosshair className="w-3.5 h-3.5" />
                </button>
              )}

              <button
                type="button"
                onClick={() => setZoomMode((z) => (z === 'portrait' ? 'face' : 'portrait'))}
                className="h-8 px-2.5 rounded-full bg-[#121420]/90 border border-white/15 text-white text-[11px] font-bold flex items-center gap-1 shadow-lg"
              >
                {zoomMode === 'face' ? (
                  <>
                    <ZoomOut className="w-3.5 h-3.5 text-[#FFFC00]" />
                    <span>Body</span>
                  </>
                ) : (
                  <>
                    <ZoomIn className="w-3.5 h-3.5 text-[#FFFC00]" />
                    <span>Face</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {successNote && (
            <div className="absolute top-16 right-3 px-3 py-1.5 rounded-full bg-emerald-500 text-zinc-950 text-[11px] font-bold shadow-lg z-10">
              {successNote}
            </div>
          )}
        </div>

        {/* RIGHT / BOTTOM WORKBENCH: Snapchat Category Icon Rail + Clean Visual Grid */}
        <div className="flex-1 min-h-0 flex flex-col bg-[#0e1018] border-t md:border-t-0 md:border-l border-white/10">
          {/* Category Icon Rail (Multi-row wrap so every category is visible at a glance) */}
          <div className="flex flex-wrap items-center gap-1.5 px-3 py-2.5 bg-[#121420] border-b border-white/10 shrink-0">
            {STUDIO_TABS.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[36px] px-2.5 py-1 rounded-xl text-[11px] font-bold flex items-center gap-1.5 whitespace-nowrap transition-all ${
                    active
                      ? 'bg-[#FFFC00] text-zinc-950 shadow-md'
                      : 'bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Active Option Drawer */}
          <div className="flex-1 min-h-0 overflow-y-auto p-3.5 sm:p-5 space-y-5">
            {activeTab === 'looks' && (
              <>
                {/* Selfie Match Hero Banner */}
                <div className="p-3.5 rounded-2xl bg-gradient-to-r from-violet-900/40 via-fuchsia-900/30 to-amber-900/20 border border-white/15 flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-sm font-extrabold text-white flex items-center gap-1.5">
                      <Camera className="w-4 h-4 text-[#FFFC00]" />
                      <span>Start Like Snapchat — Selfie Match</span>
                    </div>
                    <p className="text-xs text-zinc-300 mt-0.5">
                      Open live mirror or upload a selfie to match your skin, hair &amp; vibe tones automatically.
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={startLiveMirror}
                      className="min-h-[40px] px-3.5 rounded-xl bg-[#FFFC00] hover:bg-[#facc15] text-zinc-950 text-xs font-black flex items-center gap-1.5"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      <span>Mirror</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      className="min-h-[40px] px-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white text-xs font-bold flex items-center gap-1.5"
                    >
                      <Upload className="w-3.5 h-3.5" />
                      <span>Upload</span>
                    </button>
                  </div>
                </div>

                {/* Curated Bitmoji Starter Looks */}
                <div className="space-y-2.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Choose a Base Vibe to Customize ({AVATAR_STARTER_PRESETS.length} Looks)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {AVATAR_STARTER_PRESETS.map((preset) => {
                      const presetCfg = normalizeAvatarConfig(preset.config, userId);
                      const isActive =
                        config.hairStyle === presetCfg.hairStyle &&
                        config.outfitStyle === presetCfg.outfitStyle &&
                        config.skinTone === presetCfg.skinTone &&
                        config.eyewear === presetCfg.eyewear &&
                        config.accessory === presetCfg.accessory;
                      return (
                        <button
                          key={preset.id}
                          type="button"
                          onClick={() => {
                            applyPatch(preset.config);
                            setSuccessNote(`Loaded ${preset.label} base!`);
                            window.setTimeout(() => setSuccessNote(''), 2000);
                          }}
                          className={`p-2.5 rounded-2xl border text-left flex items-center gap-3 transition-all active:scale-95 ${
                            isActive
                              ? 'bg-violet-600/20 border-[#FFFC00] shadow-[0_0_18px_rgba(255,252,0,0.16)]'
                              : 'bg-[#151722] hover:bg-[#1b1e2e] border-white/10 hover:border-[#FFFC00]/60'
                          }`}
                        >
                          <CustomAvatarSvg
                            config={presetCfg}
                            size={64}
                            rounded="rounded"
                            className="w-16 h-16 rounded-2xl shrink-0 border border-white/15"
                          />
                          <div className="min-w-0 flex-1 flex flex-col gap-1">
                            <span className="text-xs font-extrabold text-white truncate">
                              {preset.label}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white/10 text-zinc-200 w-fit">
                              {preset.tag}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'skin' && (
              <>
                {renderSwatchRow(
                  `Skin Tone (${AVATAR_SKIN_TONES.length})`,
                  AVATAR_SKIN_TONES,
                  config.skinTone,
                  (skinTone) => applyPatch({ skinTone })
                )}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Cheek Blush &amp; Warmth ({AVATAR_BLUSH_OPTIONS.length})
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {AVATAR_BLUSH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyPatch({ blush: opt.id })}
                        className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors ${
                          config.blush === opt.id
                            ? 'bg-violet-600/25 border-[#FFFC00] text-[#FFFC00]'
                            : 'bg-[#151722] border-white/10 text-zinc-300 hover:bg-white/5'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            {activeTab === 'hair' && (
              <>
                {renderSwatchRow(
                  `Hair Color (${AVATAR_HAIR_COLORS.length})`,
                  AVATAR_HAIR_COLORS,
                  config.hairColor,
                  (hairColor) => applyPatch({ hairColor })
                )}
                {renderSwatchRow(
                  `Highlight Streak (${AVATAR_HIGHLIGHT_COLORS.length})`,
                  AVATAR_HIGHLIGHT_COLORS,
                  config.hairHighlight,
                  (hairHighlight) => applyPatch({ hairHighlight })
                )}
                {renderFeatureGrid(
                  `Hairstyle (${AVATAR_HAIR_STYLE_OPTIONS.length} Looks)`,
                  'hair',
                  AVATAR_HAIR_STYLE_OPTIONS,
                  config.hairStyle,
                  (hairStyle) => applyPatch({ hairStyle })
                )}
              </>
            )}

            {activeTab === 'eyes' && (
              <>
                {renderSwatchRow(
                  `Eye Color (${AVATAR_EYE_COLORS.length})`,
                  AVATAR_EYE_COLORS,
                  config.eyeColor,
                  (eyeColor) => applyPatch({ eyeColor })
                )}
                {renderFeatureGrid(
                  `Eye Shape & Lashes (${AVATAR_EYE_SHAPE_OPTIONS.length})`,
                  'eye',
                  AVATAR_EYE_SHAPE_OPTIONS,
                  config.eyeShape,
                  (eyeShape) => applyPatch({ eyeShape })
                )}
              </>
            )}

            {activeTab === 'makeup' && (
              <>
                {renderFeatureGrid(
                  `Eye Makeup & Liner (${AVATAR_EYE_MAKEUP_OPTIONS.length})`,
                  'eyeMakeup',
                  AVATAR_EYE_MAKEUP_OPTIONS,
                  config.eyeMakeup,
                  (eyeMakeup) => applyPatch({ eyeMakeup })
                )}
                <div className="space-y-2">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                    Cheek Blush &amp; Glow ({AVATAR_BLUSH_OPTIONS.length})
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {AVATAR_BLUSH_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => applyPatch({ blush: opt.id })}
                        className={`min-h-[44px] rounded-xl text-xs font-bold border transition-colors ${
                          config.blush === opt.id
                            ? 'bg-violet-600/25 border-[#FFFC00] text-[#FFFC00]'
                            : 'bg-[#151722] border-white/10 text-zinc-300 hover:bg-white/5'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
                {renderFeatureGrid(
                  `Face Gems, Bindi & Art (${AVATAR_FACE_DETAIL_OPTIONS.length})`,
                  'faceDetail',
                  AVATAR_FACE_DETAIL_OPTIONS,
                  config.faceDetail,
                  (faceDetail) => applyPatch({ faceDetail })
                )}
              </>
            )}

            {activeTab === 'brows' &&
              renderFeatureGrid(
                `Eyebrow Style (${AVATAR_EYEBROW_OPTIONS.length})`,
                'eyebrow',
                AVATAR_EYEBROW_OPTIONS,
                config.eyebrowStyle,
                (eyebrowStyle) => applyPatch({ eyebrowStyle })
              )}

            {activeTab === 'nose' &&
              renderFeatureGrid(
                `Nose Shape (${AVATAR_NOSE_OPTIONS.length})`,
                'nose',
                AVATAR_NOSE_OPTIONS,
                config.noseStyle,
                (noseStyle) => applyPatch({ noseStyle })
              )}

            {activeTab === 'face' && (
              <>
                {renderFeatureGrid(
                  `Jawline & Face Shape (${AVATAR_FACE_SHAPE_OPTIONS.length})`,
                  'faceShape',
                  AVATAR_FACE_SHAPE_OPTIONS,
                  config.faceShape,
                  (faceShape) => applyPatch({ faceShape })
                )}
                {renderFeatureGrid(
                  `Freckles, Bindi & Marks (${AVATAR_FACE_DETAIL_OPTIONS.length})`,
                  'faceDetail',
                  AVATAR_FACE_DETAIL_OPTIONS,
                  config.faceDetail,
                  (faceDetail) => applyPatch({ faceDetail })
                )}
              </>
            )}

            {activeTab === 'lips' && (
              <>
                {renderSwatchRow(
                  `Lip Shade (${AVATAR_LIP_COLORS.length})`,
                  AVATAR_LIP_COLORS,
                  config.lipColor,
                  (lipColor) => applyPatch({ lipColor })
                )}
                {renderFeatureGrid(
                  `Mouth & Smile (${AVATAR_MOUTH_OPTIONS.length})`,
                  'mouth',
                  AVATAR_MOUTH_OPTIONS,
                  config.mouthDefault,
                  (mouthDefault) => {
                    setPreviewMoodId('chill');
                    applyPatch({ mouthDefault });
                  }
                )}
              </>
            )}

            {activeTab === 'beard' &&
              renderFeatureGrid(
                `Facial Hair (${AVATAR_FACIAL_HAIR_OPTIONS.length})`,
                'facialHair',
                AVATAR_FACIAL_HAIR_OPTIONS,
                config.facialHair,
                (facialHair) => applyPatch({ facialHair })
              )}

            {activeTab === 'glasses' &&
              renderFeatureGrid(
                `Glasses & Shades (${AVATAR_EYEWEAR_OPTIONS.length})`,
                'eyewear',
                AVATAR_EYEWEAR_OPTIONS,
                config.eyewear,
                (eyewear) => applyPatch({ eyewear })
              )}

            {activeTab === 'hat' &&
              renderFeatureGrid(
                `Headwear, Audio & Jewels (${AVATAR_ACCESSORY_OPTIONS.length})`,
                'accessory',
                AVATAR_ACCESSORY_OPTIONS,
                config.accessory,
                (accessory) => applyPatch({ accessory })
              )}

            {activeTab === 'outfit' && (
              <>
                {renderSwatchRow(
                  `Outfit Color (${AVATAR_OUTFIT_COLORS.length})`,
                  AVATAR_OUTFIT_COLORS,
                  config.outfitColor,
                  (outfitColor) => applyPatch({ outfitColor })
                )}
                {renderFeatureGrid(
                  `Outfit Style (${AVATAR_OUTFIT_OPTIONS.length})`,
                  'outfit',
                  AVATAR_OUTFIT_OPTIONS,
                  config.outfitStyle,
                  (outfitStyle) => applyPatch({ outfitStyle })
                )}
              </>
            )}

            {activeTab === 'pose' &&
              renderFeatureGrid(
                `Snapchat Avatar Pose (${AVATAR_POSE_OPTIONS.length} Poses)`,
                'pose',
                AVATAR_POSE_OPTIONS,
                config.pose,
                (pose) => {
                  setPreviewMoodId('chill');
                  applyPatch({ pose });
                }
              )}

            {activeTab === 'backdrop' && (
              <div className="space-y-2.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Studio Backdrop ({AVATAR_BACKDROP_PRESETS.length} Themes)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {AVATAR_BACKDROP_PRESETS.map((bg) => {
                    const active = config.bgColor === bg.start && config.bgGradientEnd === bg.end;
                    return (
                      <button
                        key={bg.id}
                        type="button"
                        onClick={() => applyPatch({ bgColor: bg.start, bgGradientEnd: bg.end })}
                        className={`p-2.5 rounded-2xl border flex flex-col items-center gap-2 transition-all min-h-[44px] ${
                          active
                            ? 'border-[#FFFC00] bg-violet-600/20'
                            : 'border-white/10 bg-[#151722] hover:border-white/25'
                        }`}
                      >
                        <div
                          className="w-full h-12 rounded-xl border border-white/15"
                          style={{
                            background: `radial-gradient(circle at 50% 35%, ${bg.start}, ${bg.end})`,
                          }}
                        />
                        <span className="text-xs font-semibold text-white">{bg.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Bottom Action Footer */}
          <div className="px-4 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] border-t border-white/10 bg-[#121420] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 shrink-0">
            {errorMsg ? (
              <div className="text-xs text-rose-300 bg-rose-500/15 border border-rose-500/30 px-3 py-1.5 rounded-xl">
                {errorMsg}
              </div>
            ) : (
              <div className="text-[11px] text-zinc-400 hidden sm:block">
                Syncs across Profile, Stickers &amp; Reactions
              </div>
            )}

            <div className="flex items-center gap-2 sm:ml-auto">
              <button
                type="button"
                disabled={Boolean(saving)}
                onClick={handleSaveOnly}
                className="flex-1 sm:flex-initial min-h-[44px] px-4 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/10 text-xs font-bold text-white flex items-center justify-center gap-1.5 disabled:opacity-50"
              >
                {saving === 'save' ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Check className="w-4 h-4 text-emerald-400" />
                )}
                <span>Save Avatar</span>
              </button>

              {onSetProfileAvatarUrl && (
                <button
                  type="button"
                  disabled={Boolean(saving)}
                  onClick={handleSetAsProfilePic}
                  className="flex-1 sm:flex-initial min-h-[44px] px-5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-xs font-extrabold text-white shadow-lg flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  {saving === 'profile' ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <UserCheck className="w-4 h-4" />
                  )}
                  <span>Use as Profile Pic</span>
                </button>
              )}
            </div>
          </div>
        </div>
    </div>
  );
}
