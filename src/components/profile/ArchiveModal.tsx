import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArchiveRestore,
  BookmarkPlus,
  Check,
  Clock,
  Heart,
  Loader2,
  MessageCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { blinkToHighlightItem, getBlinkCoverImageUrl } from '../../lib/blinkExtras';
import { formatSparkTweetTime, isSparkAuthorOrCollab } from '../../lib/sparkContent';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { BlinkStory, SparkPost } from '../../types';
import { SparkVisualCard } from '../sparks/SparkVisualCard';

interface ArchiveModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ArchiveModal({ isOpen, onClose }: ArchiveModalProps) {
  const {
    currentUser,
    usersById,
    sparks,
    toggleArchiveSpark,
    deleteSpark,
    deleteBlink,
    loadArchivedBlinks,
    saveBlinkToHighlight,
  } = useApp();

  const [tab, setTab] = useState<'sparks' | 'blinks'>('sparks');
  const [archivedBlinks, setArchivedBlinks] = useState<BlinkStory[]>([]);
  const [loadingBlinks, setLoadingBlinks] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingBlinkId, setDeletingBlinkId] = useState<string | null>(null);
  const [highlightPickerBlink, setHighlightPickerBlink] = useState<BlinkStory | null>(null);
  const [newHighlightTitle, setNewHighlightTitle] = useState('');
  const [savingHighlight, setSavingHighlight] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setLoadingBlinks(true);
    void loadArchivedBlinks()
      .then((list) => {
        if (!cancelled) setArchivedBlinks(list);
      })
      .finally(() => {
        if (!cancelled) setLoadingBlinks(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, loadArchivedBlinks]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        if (highlightPickerBlink) setHighlightPickerBlink(null);
        else onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [highlightPickerBlink, isOpen, onClose]);

  const archivedSparks = useMemo(() => {
    if (!currentUser) return [];
    const archivedSet = new Set(currentUser.vault_settings?.archivedSparkIds || []);
    return sparks.filter(
      (s) => archivedSet.has(s.id) && isSparkAuthorOrCollab(s, currentUser.id)
    );
  }, [currentUser, sparks]);

  if (!isOpen || !currentUser) return null;

  const existingHighlights = currentUser.vault_settings?.blinkHighlights || [];

  const handleAddBlinkToHighlight = async (
    blink: BlinkStory,
    target: { highlightId?: string; newTitle?: string }
  ) => {
    if (savingHighlight) return;
    setSavingHighlight(true);
    try {
      await saveBlinkToHighlight(blinkToHighlightItem(blink), target);
      setHighlightPickerBlink(null);
      setNewHighlightTitle('');
      setSavedToast('Added to Highlights!');
      window.setTimeout(() => setSavedToast(null), 2200);
    } finally {
      setSavingHighlight(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-xl bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl overflow-hidden max-h-[90dvh] flex flex-col shadow-2xl"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
              <Archive className="w-4 h-4 text-amber-300" />
            </div>
            <div className="min-w-0">
              <h2 className="text-sm font-extrabold text-white truncate">Archive</h2>
              <p className="text-[11px] text-zinc-400 truncate">
                Only you can see archived Sparks &amp; expired Blinks
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Archive"
            className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-tabs */}
        <div className="grid grid-cols-2 border-b border-white/10">
          <button
            type="button"
            onClick={() => {
              setTab('sparks');
              setConfirmDeleteId(null);
            }}
            className={`min-h-[44px] text-xs font-bold border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'sparks'
                ? 'border-fuchsia-400 text-white'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Archived Sparks</span>
            <span className="font-mono-num text-[11px] opacity-75">{archivedSparks.length}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setTab('blinks');
              setConfirmDeleteId(null);
            }}
            className={`min-h-[44px] text-xs font-bold border-b-2 transition-colors flex items-center justify-center gap-1.5 ${
              tab === 'blinks'
                ? 'border-fuchsia-400 text-white'
                : 'border-transparent text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <span>Blink Archive</span>
            <span className="font-mono-num text-[11px] opacity-75">{archivedBlinks.length}</span>
          </button>
        </div>

        {savedToast && (
          <div className="mx-4 mt-3 px-3.5 py-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300 flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{savedToast}</span>
          </div>
        )}

        <div className="flex-1 overflow-y-auto p-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {tab === 'sparks' ? (
            archivedSparks.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <Archive className="w-8 h-8 text-zinc-600 mx-auto" />
                <div className="text-xs font-bold text-zinc-200">No archived Sparks</div>
                <p className="text-[11px] text-zinc-400 max-w-xs mx-auto">
                  Archive any Spark from its options menu to hide it from your profile without losing likes or comments.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {archivedSparks.map((s: SparkPost) => (
                  <div
                    key={s.id}
                    className="rounded-2xl bg-[#0c0e14] border border-white/10 p-3 flex items-center gap-3"
                  >
                    <div className="w-20 h-20 rounded-xl overflow-hidden bg-black/40 shrink-0 border border-white/10">
                      <SparkVisualCard
                        spark={s}
                        author={usersById[s.author_id] || currentUser}
                        currentUserId={currentUser.id}
                        variant="tile"
                      />
                    </div>
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="text-xs font-semibold text-white line-clamp-2">
                        {s.caption || 'Archived Spark'}
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-zinc-400 font-mono-num">
                        <span className="inline-flex items-center gap-1">
                          <Heart className="w-3 h-3 text-rose-400" />
                          {s.likes.length}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MessageCircle className="w-3 h-3 text-zinc-400" />
                          {s.comments_count}
                        </span>
                        <span className="truncate font-sans">
                          {formatSparkTweetTime(s.created_at)}
                        </span>
                      </div>
                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => void toggleArchiveSpark(s.id)}
                          className="min-h-[34px] px-3 rounded-xl bg-fuchsia-600/20 hover:bg-fuchsia-600/30 border border-fuchsia-500/35 text-fuchsia-200 text-[11px] font-bold inline-flex items-center gap-1.5"
                        >
                          <ArchiveRestore className="w-3.5 h-3.5" />
                          <span>Restore to Profile</span>
                        </button>
                        {confirmDeleteId === s.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={async () => {
                                await deleteSpark(s.id);
                                setConfirmDeleteId(null);
                              }}
                              className="min-h-[34px] px-2.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold"
                            >
                              Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="min-h-[34px] px-2.5 rounded-xl bg-white/10 text-zinc-300 text-[11px]"
                            >
                              Cancel
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(s.id)}
                            aria-label="Delete archived Spark"
                            className="min-h-[34px] px-2.5 rounded-xl bg-white/[0.06] hover:bg-rose-500/20 text-zinc-300 hover:text-rose-300 text-[11px] font-semibold inline-flex items-center gap-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : loadingBlinks ? (
            <div className="py-12 flex flex-col items-center justify-center gap-2 text-xs text-zinc-400">
              <Loader2 className="w-5 h-5 animate-spin text-fuchsia-400" />
              <span>Loading Blink archive...</span>
            </div>
          ) : archivedBlinks.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <Clock className="w-8 h-8 text-zinc-600 mx-auto" />
              <div className="text-xs font-bold text-zinc-200">No archived Blinks yet</div>
              <p className="text-[11px] text-zinc-400 max-w-xs mx-auto">
                Your expired 24-hour Blinks automatically land here so you can save memories into Profile Highlights.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {archivedBlinks.map((blink) => {
                const coverUrl = getBlinkCoverImageUrl(blink);
                return (
                  <div
                    key={blink.id}
                    className="rounded-2xl overflow-hidden bg-[#0c0e14] border border-white/10 flex flex-col"
                  >
                    <div
                      className={`relative aspect-[4/5] overflow-hidden flex items-center justify-center p-2.5 ${
                        !coverUrl
                          ? blink.gradient_style ||
                            'bg-gradient-to-br from-violet-700 via-fuchsia-700 to-indigo-900'
                          : 'bg-black'
                      }`}
                    >
                      {coverUrl ? (
                        <img
                          src={optimizeCloudinaryUrl(coverUrl, { width: 420 })}
                          alt="Archived Blink"
                          referrerPolicy="no-referrer"
                          className="absolute inset-0 w-full h-full object-cover"
                        />
                      ) : (
                        <p className="text-xs font-bold text-white text-center line-clamp-4">
                          {blink.text_content || 'Blink'}
                        </p>
                      )}
                      <div className="absolute inset-x-0 top-0 p-2 bg-gradient-to-b from-black/70 to-transparent text-[10px] font-semibold text-zinc-200 flex items-center justify-between">
                        <span>
                          {new Date(blink.created_at).toLocaleDateString([], {
                            month: 'short',
                            day: 'numeric',
                          })}
                        </span>
                        <span className="inline-flex items-center gap-0.5 text-rose-300">
                          <Heart className="w-2.5 h-2.5 fill-rose-400 text-rose-400" />
                          {blink.likes.length}
                        </span>
                      </div>
                    </div>

                    {confirmDeleteId === blink.id ? (
                      <div className="min-h-[38px] px-2 py-1.5 bg-white/[0.04] border-t border-white/10 flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={deletingBlinkId === blink.id}
                          onClick={async () => {
                            if (deletingBlinkId === blink.id) return;
                            setDeletingBlinkId(blink.id);
                            try {
                              await deleteBlink(blink.id);
                              setArchivedBlinks((prev) => prev.filter((b) => b.id !== blink.id));
                              setConfirmDeleteId(null);
                              setSavedToast('Blink deleted');
                              window.setTimeout(() => setSavedToast(null), 2200);
                            } finally {
                              setDeletingBlinkId(null);
                            }
                          }}
                          className="flex-1 min-h-[28px] rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-50 text-white text-[11px] font-bold"
                        >
                          {deletingBlinkId === blink.id ? 'Deleting...' : 'Delete'}
                        </button>
                        <button
                          type="button"
                          disabled={deletingBlinkId === blink.id}
                          onClick={() => setConfirmDeleteId(null)}
                          className="flex-1 min-h-[28px] rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-50 text-zinc-300 text-[11px] font-semibold"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <div className="flex items-stretch border-t border-white/10 bg-white/[0.04]">
                        <button
                          type="button"
                          onClick={() => {
                            setHighlightPickerBlink(blink);
                            setNewHighlightTitle('');
                          }}
                          className="flex-1 min-h-[38px] px-2 py-2 hover:bg-fuchsia-500/15 text-[11px] font-bold text-fuchsia-300 flex items-center justify-center gap-1 transition-colors"
                        >
                          <BookmarkPlus className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">Highlight</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(blink.id)}
                          aria-label="Delete archived Blink"
                          title="Delete Blink"
                          className="min-w-[38px] min-h-[38px] px-2.5 border-l border-white/10 hover:bg-rose-500/20 text-zinc-400 hover:text-rose-300 flex items-center justify-center transition-colors shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Add Expired Blink to Highlight Modal */}
      {highlightPickerBlink && (
        <div
          onClick={() => setHighlightPickerBlink(null)}
          className="fixed inset-0 z-[60] bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full sm:max-w-sm bg-[#141521] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <Sparkles className="w-4 h-4 text-fuchsia-400" />
                <span>Add to Highlight</span>
              </div>
              <button
                type="button"
                onClick={() => setHighlightPickerBlink(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {existingHighlights.length > 0 && (
              <div className="space-y-1.5">
                <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                  Existing Highlights
                </div>
                <div className="max-h-40 overflow-y-auto space-y-1.5">
                  {existingHighlights.map((hl) => (
                    <button
                      key={hl.id}
                      type="button"
                      disabled={savingHighlight}
                      onClick={() =>
                        void handleAddBlinkToHighlight(highlightPickerBlink, { highlightId: hl.id })
                      }
                      className="w-full px-3 py-2.5 rounded-xl bg-white/[0.05] hover:bg-fuchsia-500/15 border border-white/10 text-left flex items-center justify-between text-xs font-bold text-white"
                    >
                      <span className="truncate">{hl.title}</span>
                      <span className="text-[11px] text-zinc-400 font-normal">
                        {hl.items.length} slides
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const clean = newHighlightTitle.trim();
                if (!clean) return;
                void handleAddBlinkToHighlight(highlightPickerBlink, { newTitle: clean });
              }}
              className="space-y-2 pt-1 border-t border-white/10"
            >
              <label className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 block">
                Or Create New Highlight
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={newHighlightTitle}
                  onChange={(e) => setNewHighlightTitle(e.target.value.slice(0, 24))}
                  placeholder="Highlight title (e.g. Memories)"
                  className="flex-1 min-w-0 px-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/15 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
                />
                <button
                  type="submit"
                  disabled={!newHighlightTitle.trim() || savingHighlight}
                  className="min-h-[40px] px-4 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-xs font-bold text-white shrink-0"
                >
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
