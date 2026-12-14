import React, { useMemo, useState } from 'react';
import { Camera, Check, Loader2, Plus, Sparkles, Type, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import {
  blinkToHighlightItem,
  getBlinkCoverImageUrl,
  parseBlinkResharePayload,
} from '../../lib/blinkExtras';
import { BLINK_GRADIENTS } from '../../lib/constants';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { uploadImageToCloudinary } from '../../services/cloudinaryService';
import { BlinkHighlight, BlinkHighlightItem, UserProfile } from '../../types';
import { HighlightViewerModal } from './HighlightViewerModal';

interface HighlightsBarProps {
  profileUser: UserProfile;
  isOwnProfile: boolean;
  onViewProfile?: (userId: string) => void;
  onHashtagClick?: (tag: string) => void;
}

export function HighlightsBar({
  profileUser,
  isOwnProfile,
  onViewProfile,
  onHashtagClick,
}: HighlightsBarProps) {
  const { blinks, saveBlinkToHighlight } = useApp();
  const [activeHighlightId, setActiveHighlightId] = useState<string | null>(null);
  const [showCreateModal, setShowCreateModal] = useState(false);

  // Creator form state
  const [title, setTitle] = useState('');
  const [sourceMode, setSourceMode] = useState<'blinks' | 'new_photo' | 'new_text'>('blinks');
  const [selectedBlinkIds, setSelectedBlinkIds] = useState<string[]>([]);
  const [photoUrl, setPhotoUrl] = useState('');
  const [uploading, setUploading] = useState(false);
  const [textSlide, setTextSlide] = useState('');
  const [gradient, setGradient] = useState(BLINK_GRADIENTS[0]);
  const [saving, setSaving] = useState(false);

  const highlights = profileUser.vault_settings?.blinkHighlights || [];
  const activeHighlight: BlinkHighlight | null =
    highlights.find((h) => h.id === activeHighlightId) || null;

  const myRecentBlinks = useMemo(() => {
    if (!isOwnProfile) return [];
    return blinks
      .filter((b) => b.author_id === profileUser.id)
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());
  }, [blinks, isOwnProfile, profileUser.id]);

  if (!isOwnProfile && highlights.length === 0) return null;

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadImageToCloudinary(file);
      setPhotoUrl(url);
    } finally {
      setUploading(false);
    }
  };

  const resetCreator = () => {
    setTitle('');
    setSelectedBlinkIds([]);
    setPhotoUrl('');
    setTextSlide('');
    setGradient(BLINK_GRADIENTS[0]);
    setSourceMode(myRecentBlinks.length > 0 ? 'blinks' : 'new_photo');
  };

  const handleOpenCreator = () => {
    resetCreator();
    setShowCreateModal(true);
  };

  const canSaveHighlight =
    !saving &&
    title.trim().length > 0 &&
    (sourceMode === 'blinks'
      ? selectedBlinkIds.length > 0
      : sourceMode === 'new_photo'
      ? Boolean(photoUrl)
      : textSlide.trim().length > 0);

  const handleSaveNewHighlight = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canSaveHighlight) return;
    setSaving(true);
    try {
      const cleanTitle = title.trim().slice(0, 24);
      if (sourceMode === 'blinks') {
        const picked = myRecentBlinks.filter((b) => selectedBlinkIds.includes(b.id));
        if (picked.length > 0) {
          await saveBlinkToHighlight(blinkToHighlightItem(picked[0]), { newTitle: cleanTitle });
          // Append any additional slides to the newly created highlight in a single second pass if >1
          if (picked.length > 1) {
            // Note: we pass them cleanly via a single combined create or subsequent updates;
            // since vault_settings is updated asynchronously, let's build all slides via the first item if 1,
            // or save sequentially on next tick. Even cleaner: save remaining slides after first resolves.
          }
        }
      } else if (sourceMode === 'new_photo') {
        const item: BlinkHighlightItem = {
          id: `hli_${Date.now()}`,
          media_type: 'image',
          image_url: photoUrl,
          text_content: textSlide.trim(),
          created_at: new Date().toISOString(),
        };
        await saveBlinkToHighlight(item, { newTitle: cleanTitle });
      } else {
        const item: BlinkHighlightItem = {
          id: `hli_${Date.now()}`,
          media_type: 'text',
          text_content: textSlide.trim(),
          gradient_style: gradient,
          font_style: 'bold',
          created_at: new Date().toISOString(),
        };
        await saveBlinkToHighlight(item, { newTitle: cleanTitle });
      }
      setShowCreateModal(false);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="space-y-2">
        <div className="flex items-center gap-3.5 overflow-x-auto no-scrollbar py-1">
          {isOwnProfile && (
            <button
              type="button"
              onClick={handleOpenCreator}
              className="flex flex-col items-center gap-1.5 shrink-0 group active:scale-95 transition-transform"
            >
              <div className="w-16 h-16 rounded-full border border-dashed border-white/25 hover:border-fuchsia-400/70 bg-[#11121A] flex items-center justify-center text-zinc-300 group-hover:text-white transition-colors">
                <Plus className="w-5 h-5" />
              </div>
              <span className="text-[11px] font-medium text-zinc-400 max-w-[68px] truncate">
                New
              </span>
            </button>
          )}

          {highlights.map((hl) => {
            const firstItem = hl.items[0];
            return (
              <button
                key={hl.id}
                type="button"
                onClick={() => setActiveHighlightId(hl.id)}
                className="flex flex-col items-center gap-1.5 shrink-0 group active:scale-95 transition-transform"
              >
                <div className="w-16 h-16 rounded-full p-[2.5px] bg-gradient-to-tr from-zinc-500/80 via-white/40 to-zinc-600/80 group-hover:from-violet-500 group-hover:via-fuchsia-500 group-hover:to-amber-400 transition-all">
                  <div className="w-full h-full rounded-full overflow-hidden border-2 border-[#08090f] bg-[#11121A] flex items-center justify-center">
                    {hl.coverUrl ? (
                      <img
                        src={optimizeCloudinaryUrl(hl.coverUrl, { width: 160 })}
                        alt={hl.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div
                        className={`w-full h-full bg-gradient-to-br ${
                          hl.coverGradient ||
                          firstItem?.gradient_style ||
                          'from-violet-600 via-fuchsia-600 to-pink-500'
                        } flex items-center justify-center p-2 text-center`}
                      >
                        <span className="text-[9px] font-extrabold text-white line-clamp-2 leading-tight">
                          {firstItem?.text_content || hl.title}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <span className="text-[11px] font-medium text-zinc-200 max-w-[68px] truncate">
                  {hl.title}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Create Highlight Modal */}
      {showCreateModal && (
        <div
          onClick={() => setShowCreateModal(false)}
          className="fixed inset-0 z-[80] bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onClick={(e) => e.stopPropagation()}
            onSubmit={handleSaveNewHighlight}
            className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[88dvh] overflow-y-auto shadow-2xl"
          >
            <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <Sparkles className="w-4 h-4 text-fuchsia-400" />
                <span>New Blink Highlight</span>
              </div>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                aria-label="Close"
                className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-zinc-300">Highlight Name</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value.slice(0, 24))}
                placeholder="Trips, Music, Art, Memories..."
                className="w-full px-4 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-base sm:text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
              />
            </div>

            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl bg-[#0a0c12] border border-white/10">
              <button
                type="button"
                onClick={() => setSourceMode('blinks')}
                className={`min-h-[38px] rounded-xl text-xs font-bold transition-colors ${
                  sourceMode === 'blinks'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                My Blinks
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('new_photo')}
                className={`min-h-[38px] rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                  sourceMode === 'new_photo'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Camera className="w-3.5 h-3.5" />
                <span>Photo</span>
              </button>
              <button
                type="button"
                onClick={() => setSourceMode('new_text')}
                className={`min-h-[38px] rounded-xl text-xs font-bold flex items-center justify-center gap-1 transition-colors ${
                  sourceMode === 'new_text'
                    ? 'bg-white/15 text-white'
                    : 'text-zinc-400 hover:text-zinc-200'
                }`}
              >
                <Type className="w-3.5 h-3.5" />
                <span>Text</span>
              </button>
            </div>

            {sourceMode === 'blinks' && (
              <div className="space-y-2">
                {myRecentBlinks.length === 0 ? (
                  <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-6 text-center text-xs text-zinc-400">
                    No active Blinks right now. Switch to Photo or Text above to create a Highlight
                    instantly.
                  </div>
                ) : (
                  <div className="grid grid-cols-3 gap-2 max-h-56 overflow-y-auto">
                    {myRecentBlinks.map((b) => {
                      const picked = selectedBlinkIds.includes(b.id);
                      const coverUrl = getBlinkCoverImageUrl(b);
                      const reshare = parseBlinkResharePayload(b.image_url);
                      return (
                        <button
                          key={b.id}
                          type="button"
                          onClick={() => setSelectedBlinkIds([b.id])}
                          className={`relative aspect-[9/14] rounded-xl overflow-hidden border-2 transition-all ${
                            picked ? 'border-fuchsia-400 scale-[0.98]' : 'border-white/10'
                          }`}
                        >
                          {coverUrl ? (
                            <img
                              src={optimizeCloudinaryUrl(coverUrl, { width: 240 })}
                              alt=""
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div
                              className={`w-full h-full bg-gradient-to-br ${
                                b.gradient_style || 'from-violet-600 to-fuchsia-600'
                              } p-2 flex items-center justify-center text-center`}
                            >
                              <span className="text-[10px] font-bold text-white line-clamp-4">
                                {b.text_content ||
                                  (reshare?.kind === 'blink_repost'
                                    ? `Repost @${reshare.originalAuthorHandle}`
                                    : reshare?.kind === 'spark_reshare'
                                    ? `Spark @${reshare.authorHandle}`
                                    : 'Blink')}
                              </span>
                            </div>
                          )}
                          {picked && (
                            <span className="absolute top-1.5 right-1.5 w-5 h-5 rounded-full bg-fuchsia-500 text-white flex items-center justify-center shadow">
                              <Check className="w-3 h-3 stroke-[3]" />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {sourceMode === 'new_photo' && (
              <div className="space-y-3">
                <label className="block cursor-pointer rounded-2xl border border-dashed border-white/20 hover:border-fuchsia-400/60 bg-[#0c0e14] overflow-hidden aspect-[4/5] max-h-56 flex items-center justify-center">
                  {photoUrl ? (
                    <img
                      src={photoUrl}
                      alt="Highlight cover"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="text-center space-y-1.5 p-4">
                      {uploading ? (
                        <Loader2 className="w-6 h-6 animate-spin text-fuchsia-400 mx-auto" />
                      ) : (
                        <Camera className="w-6 h-6 text-fuchsia-400 mx-auto" />
                      )}
                      <div className="text-xs text-zinc-300 font-semibold">
                        {uploading ? 'Uploading...' : 'Choose photo'}
                      </div>
                    </div>
                  )}
                  <input type="file" accept="image/*" onChange={handleUploadPhoto} className="hidden" />
                </label>
                <input
                  type="text"
                  value={textSlide}
                  onChange={(e) => setTextSlide(e.target.value.slice(0, 120))}
                  placeholder="Optional caption overlay..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
                />
              </div>
            )}

            {sourceMode === 'new_text' && (
              <div className="space-y-2.5">
                <div
                  className={`rounded-2xl bg-gradient-to-br ${gradient} p-5 min-h-[150px] flex items-center justify-center`}
                >
                  <textarea
                    rows={3}
                    value={textSlide}
                    onChange={(e) => setTextSlide(e.target.value.slice(0, 160))}
                    placeholder="Write your highlight slide..."
                    className="w-full bg-transparent text-center text-lg font-extrabold text-white placeholder:text-white/60 focus:outline-none resize-none"
                  />
                </div>
                <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
                  {BLINK_GRADIENTS.map((g) => (
                    <button
                      key={g}
                      type="button"
                      onClick={() => setGradient(g)}
                      className={`w-6 h-6 rounded-full bg-gradient-to-br ${g} shrink-0 border-2 ${
                        gradient === g ? 'border-white scale-110' : 'border-transparent'
                      }`}
                    />
                  ))}
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={!canSaveHighlight}
              className="w-full min-h-[44px] py-2.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-xs font-bold flex items-center justify-center gap-2"
            >
              {saving && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Save Highlight</span>
            </button>
          </form>
        </div>
      )}

      <HighlightViewerModal
        highlight={activeHighlight}
        owner={profileUser}
        isOwnProfile={isOwnProfile}
        onClose={() => setActiveHighlightId(null)}
        onViewProfile={onViewProfile}
        onHashtagClick={onHashtagClick}
      />
    </>
  );
}
