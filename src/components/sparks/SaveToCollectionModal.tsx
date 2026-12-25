import React, { useState } from 'react';
import { Bookmark, Check, FolderPlus, Layers, Trash2, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { getSparkSummaryText } from '../../lib/sparkContent';
import {
  containsRestrictedEmoji,
  notifyRestrictedEmoji,
  sanitizeRestrictedInput,
} from '../../lib/restrictedEmoji';
import { SparkPost } from '../../types';

interface SaveToCollectionModalProps {
  spark: SparkPost | null;
  onClose: () => void;
}

export function SaveToCollectionModal({ spark, onClose }: SaveToCollectionModalProps) {
  const {
    savedSparkIds,
    savedCollections,
    toggleSaveSpark,
    createSparkCollection,
    toggleSparkInCollection,
    deleteSparkCollection,
  } = useApp();
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);

  if (!spark) return null;

  const isSaved = savedSparkIds.includes(spark.id);
  const summary = getSparkSummaryText(spark);

  const handleCreateCollection = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newName.trim();
    if (!clean || creating) return;
    if (containsRestrictedEmoji(clean)) {
      notifyRestrictedEmoji();
      return;
    }
    setCreating(true);
    try {
      await createSparkCollection(clean, spark.id);
      setNewName('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-[70] bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full sm:max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 max-h-[85dvh] flex flex-col shadow-2xl"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto -mt-1" />

        <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 min-w-0">
            <Bookmark className="w-4 h-4 text-amber-400 fill-amber-400 shrink-0" />
            <div className="min-w-0">
              <div className="text-sm font-bold text-white">Save to Collection</div>
              <div className="text-[11px] text-zinc-400 truncate">{summary}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="min-w-[36px] min-h-[36px] rounded-xl flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Create New Collection Form */}
        <form onSubmit={handleCreateCollection} className="flex items-center gap-2">
          <div className="relative flex-1 min-w-0">
            <FolderPlus className="w-4 h-4 text-fuchsia-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(sanitizeRestrictedInput(e.target.value.slice(0, 32)).value)}
              placeholder="New private collection (e.g. Inspo, Music)..."
              className="w-full pl-9 pr-3 py-2.5 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-fuchsia-500"
            />
          </div>
          <button
            type="submit"
            disabled={!newName.trim() || creating}
            className="min-h-[40px] px-3.5 rounded-xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-xs font-bold text-white shrink-0"
          >
            Create
          </button>
        </form>

        {/* Collections List */}
        <div className="flex-1 overflow-y-auto space-y-2 pr-0.5">
          <button
            type="button"
            onClick={() => void toggleSaveSpark(spark.id)}
            className={`w-full px-3.5 py-3 rounded-2xl border flex items-center justify-between gap-3 transition-colors text-left ${
              isSaved
                ? 'bg-amber-500/15 border-amber-400/40'
                : 'bg-[#0c0e14] border-white/10 hover:bg-white/[0.04]'
            }`}
          >
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-500/30 flex items-center justify-center shrink-0">
                <Bookmark
                  className={`w-4 h-4 text-amber-400 ${isSaved ? 'fill-amber-400' : ''}`}
                />
              </div>
              <div className="min-w-0">
                <div className="text-xs font-bold text-white">All Saved Sparks</div>
                <div className="text-[11px] text-zinc-400 font-mono-num">
                  {savedSparkIds.length} saved
                </div>
              </div>
            </div>
            <span
              className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                isSaved
                  ? 'bg-amber-400 border-amber-400 text-zinc-950'
                  : 'border-white/25 text-transparent'
              }`}
            >
              <Check className="w-3.5 h-3.5 stroke-[3]" />
            </span>
          </button>

          {savedCollections.length === 0 ? (
            <div className="py-5 text-center text-xs text-zinc-500">
              Create your first folder above to organize saved Sparks privately.
            </div>
          ) : (
            savedCollections.map((col) => {
              const inCol = col.sparkIds.includes(spark.id);
              return (
                <div
                  key={col.id}
                  className={`rounded-2xl border flex items-center justify-between gap-2 pr-2 transition-colors ${
                    inCol
                      ? 'bg-fuchsia-500/15 border-fuchsia-400/40'
                      : 'bg-[#0c0e14] border-white/10 hover:bg-white/[0.04]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => void toggleSparkInCollection(col.id, spark.id)}
                    className="flex-1 min-w-0 px-3.5 py-3 flex items-center justify-between gap-3 text-left"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-violet-500/15 border border-violet-500/30 flex items-center justify-center shrink-0">
                        <Layers className="w-4 h-4 text-fuchsia-300" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">{col.name}</div>
                        <div className="text-[11px] text-zinc-400 font-mono-num">
                          {col.sparkIds.length}{' '}
                          {col.sparkIds.length === 1 ? 'Spark' : 'Sparks'}
                        </div>
                      </div>
                    </div>
                    <span
                      className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 ${
                        inCol
                          ? 'bg-fuchsia-500 border-fuchsia-400 text-white'
                          : 'border-white/25 text-transparent'
                      }`}
                    >
                      <Check className="w-3.5 h-3.5 stroke-[3]" />
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => void deleteSparkCollection(col.id)}
                    title={`Delete ${col.name}`}
                    aria-label={`Delete ${col.name}`}
                    className="p-2 rounded-xl text-zinc-500 hover:text-rose-400 hover:bg-rose-500/10 shrink-0 transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              );
            })
          )}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-[44px] py-2.5 rounded-2xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
        >
          Done
        </button>
      </div>
    </div>
  );
}
