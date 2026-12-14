import React, { useEffect, useState } from 'react';
import { Music2, Trash2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { useMusicPlayer } from '../../contexts/MusicPlayerContext';
import { getUserAvatarFallback } from '../../services/avatarService';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { BlinkHighlight, UserProfile } from '../../types';
import { MentionText } from '../common/MentionAutocomplete';
import { getUserVerificationTier, VerificationBadge } from '../common/VerificationBadge';

interface HighlightViewerModalProps {
  highlight: BlinkHighlight | null;
  owner: UserProfile | null;
  isOwnProfile: boolean;
  onClose: () => void;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

export function HighlightViewerModal({
  highlight,
  owner,
  isOwnProfile,
  onClose,
  onViewProfile,
  onHashtagClick,
}: HighlightViewerModalProps) {
  const { removeHighlightItem, deleteHighlight } = useApp();
  const { playTrack, pause } = useMusicPlayer();
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  const items = highlight?.items || [];
  const current = items[index] || items[0] || null;

  useEffect(() => {
    setIndex(0);
  }, [highlight?.id]);

  useEffect(() => {
    if (!current) return;
    if (current.music_track?.previewUrl) {
      playTrack(current.music_track);
    }
    return () => {
      pause();
    };
  }, [current?.id, playTrack, pause]);

  useEffect(() => {
    if (!highlight || !current || paused) return;
    const timer = window.setTimeout(() => {
      if (index < items.length - 1) {
        setIndex((i) => i + 1);
      } else {
        onClose();
      }
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [highlight?.id, current?.id, index, items.length, paused, onClose]);

  if (!highlight || !current || !owner) return null;

  const fontClass =
    current.font_style === 'serif'
      ? 'font-editorial italic'
      : current.font_style === 'mono'
      ? 'font-mono-num'
      : current.font_style === 'bold'
      ? 'font-extrabold tracking-tight'
      : 'font-medium';

  return (
    <div className="fixed inset-0 z-[85] bg-black/95 flex items-center justify-center p-0 sm:p-4">
      <div
        onPointerDown={() => setPaused(true)}
        onPointerUp={() => setPaused(false)}
        className={`relative w-full max-w-md h-full sm:h-[88dvh] sm:rounded-3xl overflow-hidden flex flex-col justify-between ${
          current.media_type === 'text'
            ? `bg-gradient-to-br ${current.gradient_style || 'from-violet-600 to-fuchsia-600'}`
            : 'bg-black'
        }`}
      >
        {current.media_type === 'image' && current.image_url && (
          <img
            src={optimizeCloudinaryUrl(current.image_url, { width: 1080 })}
            alt={highlight.title}
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-black/65 via-transparent to-black/75" />

        {/* Progress + Header */}
        <div className="relative z-20 p-4 space-y-3">
          <div className="flex gap-1">
            {items.map((item, idx) => (
              <div key={item.id} className="flex-1 h-1 rounded-full bg-white/25 overflow-hidden">
                <div
                  className={`h-full bg-white transition-all duration-300 ${
                    idx < index ? 'w-full' : idx === index ? 'w-full opacity-95' : 'w-0'
                  }`}
                />
              </div>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2.5 min-w-0">
              <img
                src={owner.avatar_url || getUserAvatarFallback(owner.handle)}
                alt={owner.display_name}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-full object-cover border border-white/30 shrink-0"
              />
              <div className="min-w-0">
                <div className="text-xs font-bold text-white flex items-center gap-1 truncate">
                  <span className="truncate">{highlight.title}</span>
                  <VerificationBadge tier={getUserVerificationTier(owner)} size="xs" />
                </div>
                <div className="text-[11px] text-white/70 truncate">
                  @{owner.handle} ·{' '}
                  {new Date(current.created_at).toLocaleDateString([], {
                    month: 'short',
                    day: 'numeric',
                  })}
                  {current.mood_tag ? ` · ${current.mood_tag}` : ''}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {isOwnProfile && (
                <button
                  type="button"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={async (e) => {
                    e.stopPropagation();
                    if (items.length <= 1) {
                      await deleteHighlight(highlight.id);
                      onClose();
                    } else {
                      await removeHighlightItem(highlight.id, current.id);
                      setIndex((i) => Math.max(0, i - 1));
                    }
                  }}
                  title={items.length <= 1 ? 'Delete Highlight' : 'Remove slide'}
                  aria-label={items.length <= 1 ? 'Delete Highlight' : 'Remove slide'}
                  className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-black/45 text-rose-300 hover:bg-rose-500/30"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              )}
              <button
                type="button"
                onPointerDown={(e) => e.stopPropagation()}
                onClick={onClose}
                aria-label="Close Highlight"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-full bg-black/45 text-white hover:bg-black/65"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {current.music_track && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-black/45 backdrop-blur-md text-xs text-fuchsia-200 max-w-full">
              <Music2 className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">
                {current.music_track.title} · {current.music_track.artist}
              </span>
            </div>
          )}
        </div>

        {/* Tap Zones */}
        <div className="absolute inset-y-20 inset-x-0 z-10 flex">
          <div
            onClick={() => (index > 0 ? setIndex((i) => i - 1) : null)}
            className="w-1/3 h-full cursor-pointer"
          />
          <div className="w-1/3 h-full" />
          <div
            onClick={() => (index < items.length - 1 ? setIndex((i) => i + 1) : onClose())}
            className="w-1/3 h-full cursor-pointer"
          />
        </div>

        {/* Center Text */}
        {current.text_content && (
          <div className="relative z-20 px-6 text-center pointer-events-none">
            <p className={`text-2xl text-white drop-shadow-lg pointer-events-auto ${fontClass}`}>
              <MentionText
                text={current.text_content}
                onMentionClick={
                  onViewProfile
                    ? (uid) => {
                        onClose();
                        onViewProfile(uid);
                      }
                    : undefined
                }
                onHashtagClick={
                  onHashtagClick
                    ? (tag) => {
                        onClose();
                        onHashtagClick(tag);
                      }
                    : undefined
                }
                mentionClassName="text-fuchsia-200 underline decoration-2 underline-offset-2 hover:text-white font-extrabold"
                hashtagClassName="text-sky-200 underline decoration-1 underline-offset-2 hover:text-white"
              />
            </p>
          </div>
        )}

        <div className="relative z-20 p-4 flex items-center justify-between text-[11px] text-white/75">
          <span>
            Slide <span className="font-mono-num">{index + 1}</span> of{' '}
            <span className="font-mono-num">{items.length}</span>
          </span>
          {isOwnProfile && (
            <button
              type="button"
              onPointerDown={(e) => e.stopPropagation()}
              onClick={async (e) => {
                e.stopPropagation();
                await deleteHighlight(highlight.id);
                onClose();
              }}
              className="text-rose-300 hover:text-rose-200 font-semibold"
            >
              Delete Collection
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
