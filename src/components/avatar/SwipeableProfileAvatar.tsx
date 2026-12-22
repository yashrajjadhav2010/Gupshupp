import React, { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { Camera, Maximize2, RotateCcw, Sparkles, User, Wand2, X } from 'lucide-react';
import type { CustomAvatarConfig } from '../../types/avatar';
import type { Avatar3DViewportHandle } from './Avatar3DViewport';
import { AVATAR_POSE_OPTIONS, normalizeAvatarConfig } from '../../services/avatarStickerService';
import { CustomAvatarSvg } from './CustomAvatarSvg';

const LazyAvatar3DViewport = lazy(() =>
  import('./Avatar3DViewport').then((m) => ({ default: m.Avatar3DViewport }))
);

export type ProfileAvatarSlide = 'photo' | '3d';

interface SwipeableProfileAvatarProps {
  photoUrl: string;
  avatarConfig: CustomAvatarConfig;
  alt: string;
  /** Size class applied to the circular media frame (e.g. "w-20 h-20 sm:w-24 sm:h-24") */
  sizeClass?: string;
  /** Outer ring/gradient wrapper class around the circular media frame */
  ringWrapperClass?: string;
  /** Inner border class on the circular media viewport */
  innerBorderClass?: string;
  /** Optional profile name/handle shown in full-screen swipe viewer */
  displayName?: string;
  handle?: string;
  isOwnProfile?: boolean;
  /** Start on 'photo' (default, like WhatsApp) or '3d' */
  initialMode?: ProfileAvatarSlide;
  /** Optional click override (e.g. open Blink story when ring is active) */
  onAvatarTap?: () => void;
  /** Optional callback to open 3D Avatar Studio */
  onEditAvatar?: () => void;
  /** Optional callback to open Edit Profile photo */
  onEditPhoto?: () => void;
  /** Optional badge/status overlays anchored outside the overflow-hidden circle */
  children?: React.ReactNode;
  /** Compact toggle/dots bar under the circle */
  showSwitcherControls?: boolean;
}

export function SwipeableProfileAvatar({
  photoUrl,
  avatarConfig,
  alt,
  sizeClass = 'w-20 h-20 sm:w-24 sm:h-24',
  ringWrapperClass = '',
  innerBorderClass = 'border-4 border-[#11121A]',
  displayName,
  handle,
  isOwnProfile = false,
  initialMode = 'photo',
  onAvatarTap,
  onEditAvatar,
  onEditPhoto,
  children,
  showSwitcherControls = true,
}: SwipeableProfileAvatarProps) {
  const normalizedConfig = normalizeAvatarConfig(avatarConfig);
  const [activeIndex, setActiveIndex] = useState<0 | 1>(initialMode === '3d' ? 1 : 0);
  const [dragOffsetPx, setDragOffsetPx] = useState(0);
  const [isDragging, setIsDragging] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const circleRef = useRef<HTMLDivElement | null>(null);
  const dragStateRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    moved: boolean;
    axisLocked: 'none' | 'x' | 'y';
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    moved: false,
    axisLocked: 'none',
  });

  useEffect(() => {
    setActiveIndex(initialMode === '3d' ? 1 : 0);
  }, [initialMode]);

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    dragStateRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      moved: false,
      axisLocked: 'none',
    };
    setIsDragging(false);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;

    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.lastX = e.clientX;

    if (st.axisLocked === 'none') {
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5) return;
      if (Math.abs(dx) >= Math.abs(dy)) {
        st.axisLocked = 'x';
        st.moved = true;
        setIsDragging(true);
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // Ignore pointer capture errors on synthetic events
        }
      } else {
        st.axisLocked = 'y';
        return;
      }
    }

    if (st.axisLocked === 'x') {
      const width = circleRef.current?.clientWidth || 88;
      // Add subtle edge resistance when pulling past Photo (left) or 3D Avatar (right)
      let clamped = dx;
      if (activeIndex === 0 && dx > 0) clamped = dx * 0.28;
      if (activeIndex === 1 && dx < 0) clamped = dx * 0.28;
      clamped = Math.max(-width * 1.15, Math.min(width * 1.15, clamped));
      setDragOffsetPx(clamped);
    }
  };

  const finishDrag = (e: React.PointerEvent<HTMLDivElement>, cancelled = false) => {
    const st = dragStateRef.current;
    if (st.pointerId !== e.pointerId) return;

    const width = circleRef.current?.clientWidth || 88;
    const dx = st.lastX - st.startX;
    const wasHorizontalDrag = st.axisLocked === 'x' && st.moved;

    if (wasHorizontalDrag && !cancelled) {
      const threshold = Math.max(18, width * 0.22);
      if (activeIndex === 0 && dx < -threshold) {
        setActiveIndex(1);
      } else if (activeIndex === 1 && dx > threshold) {
        setActiveIndex(0);
      }
    } else if (!wasHorizontalDrag && !cancelled && Math.abs(dx) < 6) {
      if (onAvatarTap) {
        onAvatarTap();
      } else {
        setLightboxOpen(true);
      }
    }

    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // Ignore
    }
    dragStateRef.current.pointerId = null;
    dragStateRef.current.axisLocked = 'none';
    setIsDragging(false);
    setDragOffsetPx(0);
  };

  const baseTranslatePct = activeIndex === 0 ? 0 : -50;
  const trackTransform = isDragging
    ? `translate3d(calc(${baseTranslatePct}% + ${dragOffsetPx}px), 0, 0)`
    : `translate3d(${baseTranslatePct}%, 0, 0)`;

  const poseMeta =
    AVATAR_POSE_OPTIONS.find((p) => p.id === normalizedConfig.pose) || AVATAR_POSE_OPTIONS[0];

  return (
    <>
      <div className="relative inline-flex flex-col items-center shrink-0">
        {/* Outer visual ring / FloatingNote / Status dots stay unclipped */}
        <div className="relative">
          {children}

          <div
            className={`relative rounded-full ${ringWrapperClass || 'p-0'}`}
          >
            <div
              ref={circleRef}
              onPointerDown={handlePointerDown}
              onPointerMove={handlePointerMove}
              onPointerUp={(e) => finishDrag(e, false)}
              onPointerCancel={(e) => finishDrag(e, true)}
              role="region"
              aria-roledescription="carousel"
              aria-label="Profile photo and 3D avatar — swipe horizontally to switch"
              title={
                activeIndex === 0
                  ? 'Swipe left for 3D Avatar · Tap to view'
                  : 'Swipe right for Photo · Tap to view in 3D'
              }
              style={{ touchAction: 'pan-y' }}
              className={`relative ${sizeClass} rounded-full overflow-hidden select-none cursor-grab active:cursor-grabbing bg-[#0d0e17] shadow-xl ${innerBorderClass}`}
            >
              {/* 2-Slide Horizontal Track (Slide 0 = Photo, Slide 1 = Live 3D Avatar) */}
              <div
                className={`flex w-[200%] h-full ${
                  isDragging ? '' : 'transition-transform duration-300 ease-out'
                }`}
                style={{ transform: trackTransform }}
              >
                {/* Slide 0: Real Profile Photo */}
                <div className="w-1/2 h-full shrink-0 relative bg-[#0c0d14]">
                  <img
                    src={photoUrl}
                    alt={alt}
                    draggable={false}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover pointer-events-none select-none"
                  />
                </div>

                {/* Slide 1: Live 3D Avatar */}
                <div
                  className="w-1/2 h-full shrink-0 relative"
                  style={{
                    background: `radial-gradient(circle at 50% 35%, ${normalizedConfig.bgColor}, ${normalizedConfig.bgGradientEnd})`,
                  }}
                >
                  {!lightboxOpen ? (
                    <Suspense
                      fallback={
                        <div className="w-full h-full flex items-center justify-center">
                          <CustomAvatarSvg config={normalizedConfig} size={96} />
                        </div>
                      }
                    >
                      <LazyAvatar3DViewport
                        config={normalizedConfig}
                        pose={normalizedConfig.pose}
                        compact
                        interactive={false}
                        className="w-full h-full"
                      />
                    </Suspense>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <CustomAvatarSvg config={normalizedConfig} size={96} />
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Quick Full-View icon when custom tap override (like Blink ring) is active */}
          {onAvatarTap && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setLightboxOpen(true);
              }}
              aria-label="Inspect profile photo and 3D avatar"
              title="View Photo & 3D Avatar"
              className="absolute -top-1 -right-1 z-20 w-6 h-6 rounded-full bg-[#151624] border border-white/20 text-zinc-200 hover:text-white hover:bg-violet-600 flex items-center justify-center shadow-lg transition-colors"
            >
              <Maximize2 className="w-3 h-3" />
            </button>
          )}
        </div>

        {/* WhatsApp-style Dots + Quick Photo/3D Pill Switcher */}
        {showSwitcherControls && (
          <div className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-[#0d0e17] border border-white/15 px-1.5 py-0.5 shadow-md">
            <button
              type="button"
              onClick={() => setActiveIndex(0)}
              aria-label="Show profile photo"
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold transition-all inline-flex items-center gap-1 ${
                activeIndex === 0
                  ? 'bg-white text-zinc-950 shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  activeIndex === 0 ? 'bg-fuchsia-600' : 'bg-zinc-600'
                }`}
              />
              <span>Photo</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveIndex(1)}
              aria-label="Show 3D avatar"
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold transition-all inline-flex items-center gap-1 ${
                activeIndex === 1
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  activeIndex === 1 ? 'bg-emerald-300' : 'bg-zinc-600'
                }`}
              />
              <span>3D</span>
            </button>
          </div>
        )}
      </div>

      {/* Full-Screen / Expanded WhatsApp-style Swipe & 360° Interactive Viewer */}
      {lightboxOpen && (
        <SwipeableAvatarLightbox
          photoUrl={photoUrl}
          avatarConfig={normalizedConfig}
          alt={alt}
          displayName={displayName || alt}
          handle={handle}
          poseLabel={poseMeta.label}
          initialIndex={activeIndex}
          isOwnProfile={isOwnProfile}
          onSyncIndex={(idx) => setActiveIndex(idx)}
          onClose={() => setLightboxOpen(false)}
          onEditAvatar={
            onEditAvatar
              ? () => {
                  setLightboxOpen(false);
                  onEditAvatar();
                }
              : undefined
          }
          onEditPhoto={
            onEditPhoto
              ? () => {
                  setLightboxOpen(false);
                  onEditPhoto();
                }
              : undefined
          }
        />
      )}
    </>
  );
}

interface SwipeableAvatarLightboxProps {
  photoUrl: string;
  avatarConfig: CustomAvatarConfig;
  alt: string;
  displayName: string;
  handle?: string;
  poseLabel: string;
  initialIndex: 0 | 1;
  isOwnProfile: boolean;
  onSyncIndex: (idx: 0 | 1) => void;
  onClose: () => void;
  onEditAvatar?: () => void;
  onEditPhoto?: () => void;
}

function SwipeableAvatarLightbox({
  photoUrl,
  avatarConfig,
  alt,
  displayName,
  handle,
  poseLabel,
  initialIndex,
  isOwnProfile,
  onSyncIndex,
  onClose,
  onEditAvatar,
  onEditPhoto,
}: SwipeableAvatarLightboxProps) {
  const [slide, setSlide] = useState<0 | 1>(initialIndex);
  const [dragPx, setDragPx] = useState(0);
  const [dragging, setDragging] = useState(false);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const viewportRef = useRef<Avatar3DViewportHandle | null>(null);
  const dragRef = useRef<{
    pointerId: number | null;
    startX: number;
    startY: number;
    lastX: number;
    axis: 'none' | 'x' | 'y';
  }>({
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    axis: 'none',
  });

  useEffect(() => {
    const onKeyDown = (ev: KeyboardEvent) => {
      if (ev.key === 'Escape') onClose();
      if (ev.key === 'ArrowRight') {
        setSlide(1);
        onSyncIndex(1);
      }
      if (ev.key === 'ArrowLeft') {
        setSlide(0);
        onSyncIndex(0);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose, onSyncIndex]);

  const setActiveSlide = (next: 0 | 1) => {
    setSlide(next);
    onSyncIndex(next);
  };

  // Horizontal swipe gesture only on Photo slide (on 3D slide, user drags to rotate 360°!)
  const onPhotoPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (slide !== 0) return;
    dragRef.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      axis: 'none',
    };
  };

  const onPhotoPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (st.pointerId !== e.pointerId || slide !== 0) return;
    const dx = e.clientX - st.startX;
    const dy = e.clientY - st.startY;
    st.lastX = e.clientX;
    if (st.axis === 'none') {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      st.axis = Math.abs(dx) >= Math.abs(dy) ? 'x' : 'y';
      if (st.axis === 'x') setDragging(true);
    }
    if (st.axis === 'x') {
      const clamped = dx > 0 ? dx * 0.25 : Math.max(-240, dx);
      setDragPx(clamped);
    }
  };

  const onPhotoPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const st = dragRef.current;
    if (st.pointerId !== e.pointerId) return;
    const dx = st.lastX - st.startX;
    if (st.axis === 'x' && dx < -55) {
      setActiveSlide(1);
    }
    dragRef.current.pointerId = null;
    dragRef.current.axis = 'none';
    setDragging(false);
    setDragPx(0);
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[110] bg-black/90 flex flex-col items-center justify-center p-4 sm:p-6"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-3xl overflow-hidden shadow-2xl flex flex-col"
      >
        {/* Top Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-white/10">
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-white truncate">{displayName}</h3>
            <p className="text-[11px] text-zinc-400 truncate">
              {handle ? `@${handle} · ` : ''}
              {slide === 0 ? 'Profile Photo' : `3D Avatar · ${poseLabel} Pose`}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close viewer"
            className="min-w-[36px] min-h-[36px] rounded-xl bg-white/5 hover:bg-white/10 text-zinc-300 hover:text-white flex items-center justify-center"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Segmented Photo ↔ 3D Avatar Switcher */}
        <div className="px-4 pt-3">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#090a10] border border-white/10">
            <button
              type="button"
              onClick={() => setActiveSlide(0)}
              className={`min-h-[38px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                slide === 0
                  ? 'bg-white text-zinc-950 shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <User className="w-3.5 h-3.5" />
              <span>Profile Photo</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveSlide(1)}
              className={`min-h-[38px] rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                slide === 1
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow'
                  : 'text-zinc-400 hover:text-white'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>3D Avatar</span>
            </button>
          </div>
        </div>

        {/* Swipeable Media Stage (Square aspect, isolated WebGL) */}
        <div className="p-4">
          <div
            ref={stageRef}
            className="relative w-full aspect-square rounded-2xl overflow-hidden border border-white/10 bg-[#0b0c12]"
          >
            <div
              className={`flex w-[200%] h-full ${
                dragging ? '' : 'transition-transform duration-300 ease-out'
              }`}
              style={{
                transform: dragging
                  ? `translate3d(${dragPx}px, 0, 0)`
                  : `translate3d(${slide === 0 ? '0%' : '-50%'}, 0, 0)`,
              }}
            >
              {/* Slide 0: Photo */}
              <div
                onPointerDown={onPhotoPointerDown}
                onPointerMove={onPhotoPointerMove}
                onPointerUp={onPhotoPointerUp}
                onPointerCancel={onPhotoPointerUp}
                style={{ touchAction: 'pan-y' }}
                className="w-1/2 h-full shrink-0 relative cursor-grab active:cursor-grabbing select-none"
              >
                <img
                  src={photoUrl}
                  alt={alt}
                  draggable={false}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/75 border border-white/15 text-[11px] font-semibold text-zinc-100 pointer-events-none">
                  Swipe left for 3D Avatar →
                </div>
              </div>

              {/* Slide 1: Interactive 360° 3D Avatar */}
              <div
                className="w-1/2 h-full shrink-0 relative"
                style={{
                  background: `radial-gradient(circle at 50% 35%, ${avatarConfig.bgColor}, ${avatarConfig.bgGradientEnd})`,
                }}
              >
                <Suspense
                  fallback={
                    <div className="w-full h-full flex items-center justify-center">
                      <CustomAvatarSvg config={avatarConfig} size={260} />
                    </div>
                  }
                >
                  <LazyAvatar3DViewport
                    ref={viewportRef}
                    config={avatarConfig}
                    pose={avatarConfig.pose}
                    interactive
                    className="w-full h-full"
                  />
                </Suspense>
                <button
                  type="button"
                  onClick={() => viewportRef.current?.resetCamera()}
                  title="Reset 3D camera"
                  className="absolute top-3 right-3 px-2.5 py-1.5 rounded-xl bg-black/70 hover:bg-black/85 border border-white/15 text-[11px] font-semibold text-white inline-flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
                <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-full bg-black/75 border border-white/15 text-[11px] font-semibold text-zinc-100 pointer-events-none whitespace-nowrap">
                  Drag to spin 360°
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        {isOwnProfile && (onEditPhoto || onEditAvatar) && (
          <div className="px-4 pb-4 grid grid-cols-2 gap-2">
            {onEditPhoto && (
              <button
                type="button"
                onClick={onEditPhoto}
                className="min-h-[42px] px-3 py-2 rounded-2xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-xs font-bold text-zinc-100 flex items-center justify-center gap-1.5"
              >
                <Camera className="w-3.5 h-3.5 text-fuchsia-400" />
                <span>Change Photo</span>
              </button>
            )}
            {onEditAvatar && (
              <button
                type="button"
                onClick={onEditAvatar}
                className="min-h-[42px] px-3 py-2 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 hover:opacity-95 text-xs font-bold text-white flex items-center justify-center gap-1.5"
              >
                <Wand2 className="w-3.5 h-3.5" />
                <span>Edit 3D Avatar</span>
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
