import React, { useEffect, useState } from 'react';
import { Check, Crop, Loader2, RotateCcw, SlidersHorizontal, Sparkles, X } from 'lucide-react';
import {
  buildCssFilterString,
  DEFAULT_PHOTO_EDIT,
  hasCustomPhotoEdits,
  PHOTO_FILTER_PRESETS,
  PhotoAspectRatio,
  PhotoEditSettings,
  renderEditedPhotoBlob,
} from '../../lib/photoEditor';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';

interface PhotoFilterEditorModalProps {
  isOpen: boolean;
  imageUrl: string;
  onClose: () => void;
  onApply: (editedUrl: string) => void;
}

const ASPECT_OPTIONS: { id: PhotoAspectRatio; label: string; cssClass: string }[] = [
  { id: '4:5', label: '4:5', cssClass: 'aspect-[4/5]' },
  { id: '1:1', label: '1:1', cssClass: 'aspect-square' },
  { id: '16:9', label: '16:9', cssClass: 'aspect-video' },
  { id: 'original', label: 'Orig', cssClass: 'aspect-[4/5]' },
];

export function PhotoFilterEditorModal({
  isOpen,
  imageUrl,
  onClose,
  onApply,
}: PhotoFilterEditorModalProps) {
  const [settings, setSettings] = useState<PhotoEditSettings>({ ...DEFAULT_PHOTO_EDIT });
  const [tab, setTab] = useState<'filters' | 'adjust' | 'crop'>('filters');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setSettings({ ...DEFAULT_PHOTO_EDIT });
      setTab('filters');
      setError('');
    }
  }, [isOpen, imageUrl]);

  if (!isOpen || !imageUrl) return null;

  const activeFilterCss = buildCssFilterString(settings);
  const aspectCss =
    ASPECT_OPTIONS.find((a) => a.id === settings.aspect)?.cssClass || 'aspect-[4/5]';

  const handleApply = async () => {
    if (!hasCustomPhotoEdits(settings)) {
      onApply(imageUrl);
      onClose();
      return;
    }
    setSaving(true);
    setError('');
    try {
      const blob = await renderEditedPhotoBlob(imageUrl, settings);
      const uploaded = await uploadImageToCloudinary(blob);
      onApply(uploaded);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to apply edits');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/90 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl p-4 pb-[max(1rem,env(safe-area-inset-bottom))] space-y-3.5 max-h-[92dvh] overflow-y-auto shadow-2xl"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Sparkles className="w-4 h-4 text-fuchsia-400" />
            <span>Photo Studio</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setSettings({ ...DEFAULT_PHOTO_EDIT })}
              title="Reset adjustments"
              className="px-2.5 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/10 text-[11px] font-semibold text-zinc-300 flex items-center gap-1"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close photo editor"
              className="min-w-[34px] min-h-[34px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Live Edited Preview */}
        <div className="rounded-2xl bg-[#07080d] border border-white/10 p-2 flex items-center justify-center">
          <div
            className={`w-full max-w-[290px] ${aspectCss} max-h-[38dvh] overflow-hidden rounded-xl bg-black flex items-center justify-center`}
          >
            <img
              src={imageUrl}
              alt="Filter preview"
              referrerPolicy="no-referrer"
              style={{ filter: activeFilterCss }}
              className={`w-full h-full ${
                settings.aspect === 'original' ? 'object-contain' : 'object-cover'
              } transition-[filter] duration-150`}
            />
          </div>
        </div>

        {/* Mode Switch */}
        <div className="grid grid-cols-3 gap-1 p-1 rounded-2xl bg-[#0a0c12] border border-white/10">
          {[
            { id: 'filters' as const, label: 'Filters', icon: Sparkles },
            { id: 'adjust' as const, label: 'Adjust', icon: SlidersHorizontal },
            { id: 'crop' as const, label: 'Crop', icon: Crop },
          ].map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`min-h-[36px] rounded-xl text-[11px] font-bold flex items-center justify-center gap-1.5 transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white'
                    : 'text-zinc-400 hover:text-white'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {tab === 'filters' && (
          <div className="flex items-center gap-2.5 overflow-x-auto pb-1 scrollbar-none">
            {PHOTO_FILTER_PRESETS.map((preset) => {
              const active = settings.preset === preset.id;
              const previewCss = buildCssFilterString({
                ...DEFAULT_PHOTO_EDIT,
                preset: preset.id,
              });
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setSettings((prev) => ({ ...prev, preset: preset.id }))}
                  className="shrink-0 flex flex-col items-center gap-1.5"
                >
                  <div
                    className={`w-16 h-16 rounded-2xl overflow-hidden border-2 transition-all ${
                      active
                        ? 'border-fuchsia-400 scale-105 shadow-lg shadow-fuchsia-500/20'
                        : 'border-white/10 opacity-80 hover:opacity-100'
                    }`}
                  >
                    <img
                      src={imageUrl}
                      alt={preset.label}
                      referrerPolicy="no-referrer"
                      style={{ filter: previewCss }}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <span
                    className={`text-[10px] font-bold ${
                      active ? 'text-fuchsia-300' : 'text-zinc-400'
                    }`}
                  >
                    {preset.label}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'adjust' && (
          <div className="space-y-2.5 px-1">
            {[
              {
                key: 'brightness' as const,
                label: 'Brightness',
                min: -40,
                max: 40,
                value: settings.brightness,
              },
              {
                key: 'contrast' as const,
                label: 'Contrast',
                min: -40,
                max: 40,
                value: settings.contrast,
              },
              {
                key: 'saturation' as const,
                label: 'Saturation',
                min: -60,
                max: 60,
                value: settings.saturation,
              },
              {
                key: 'warmth' as const,
                label: 'Warmth',
                min: -30,
                max: 30,
                value: settings.warmth,
              },
            ].map((slider) => (
              <div key={slider.key} className="space-y-1">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-zinc-300">{slider.label}</span>
                  <span className="font-mono-num text-fuchsia-300 font-bold">
                    {slider.value > 0 ? `+${slider.value}` : slider.value}
                  </span>
                </div>
                <input
                  type="range"
                  min={slider.min}
                  max={slider.max}
                  value={slider.value}
                  onChange={(e) =>
                    setSettings((prev) => ({
                      ...prev,
                      [slider.key]: Number(e.target.value),
                    }))
                  }
                  className="w-full accent-fuchsia-500 h-1.5 bg-white/10 rounded-lg cursor-pointer"
                />
              </div>
            ))}
          </div>
        )}

        {tab === 'crop' && (
          <div className="grid grid-cols-4 gap-2">
            {ASPECT_OPTIONS.map((opt) => {
              const active = settings.aspect === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setSettings((prev) => ({ ...prev, aspect: opt.id }))}
                  className={`min-h-[42px] rounded-xl border text-xs font-bold transition-colors ${
                    active
                      ? 'bg-fuchsia-500/20 border-fuchsia-400 text-fuchsia-200'
                      : 'bg-[#0a0c12] border-white/10 text-zinc-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        )}

        {error && (
          <div className="text-xs text-rose-300 bg-rose-500/10 border border-rose-500/25 rounded-xl px-3 py-2">
            {error}
          </div>
        )}

        <button
          type="button"
          onClick={() => void handleApply()}
          disabled={saving}
          className="w-full min-h-[44px] rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-50 text-white text-xs font-bold flex items-center justify-center gap-2"
        >
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
          <span>{saving ? 'Rendering & Uploading...' : 'Apply Edits'}</span>
        </button>
      </div>
    </div>
  );
}
