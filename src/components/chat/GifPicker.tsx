import React, { useEffect, useState } from 'react';
import { Loader2, Search, X } from 'lucide-react';
import { fetchGifs, fetchStickers, GiphyItem } from '../../services/giphyService';

interface GifPickerProps {
  mode: 'gifs' | 'stickers';
  onSelect: (item: GiphyItem, kind: 'gif' | 'sticker') => void;
}

export const GifPicker = React.memo(function GifPicker({ mode, onSelect }: GifPickerProps) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<GiphyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
    const delay = query.trim() ? 320 : 0;
    const timer = window.setTimeout(async () => {
      try {
        const res =
          mode === 'gifs' ? await fetchGifs(query) : await fetchStickers(query);
        if (!cancelled) {
          setItems(res);
        }
      } catch {
        if (!cancelled) {
          setError('Could not load GIPHY results');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }, delay);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, mode]);

  return (
    <div className="flex flex-col h-full min-h-0">
      <div className="relative mb-2.5 shrink-0">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={mode === 'gifs' ? 'Search GIPHY GIFs...' : 'Search GIPHY Stickers...'}
          className="w-full min-h-[40px] pl-9 pr-8 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
        />
        {query && (
          <button
            type="button"
            onClick={() => setQuery('')}
            aria-label="Clear search"
            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 rounded-lg text-zinc-400 hover:text-white"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex-1 min-h-0 flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-fuchsia-400" />
        </div>
      ) : error ? (
        <div className="flex-1 min-h-0 flex items-center justify-center py-8 text-xs text-rose-400">
          {error}
        </div>
      ) : items.length === 0 ? (
        <div className="flex-1 min-h-0 flex items-center justify-center py-8 text-xs text-zinc-500">
          No {mode} found
        </div>
      ) : (
        <div className="flex-1 min-h-0 overflow-y-auto pr-1">
          <div
            className={
              mode === 'stickers'
                ? 'grid grid-cols-3 sm:grid-cols-4 gap-2.5 pb-2'
                : 'grid grid-cols-2 sm:grid-cols-3 gap-2.5 pb-2'
            }
          >
            {items.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelect(item, mode === 'gifs' ? 'gif' : 'sticker')}
                title={item.title}
                className={`group relative w-full rounded-xl overflow-hidden border border-white/10 hover:border-fuchsia-500/70 active:scale-95 transition-all flex items-center justify-center ${
                  mode === 'stickers'
                    ? 'aspect-square min-h-[88px] bg-white/[0.04]'
                    : 'aspect-[4/3] min-h-[96px] bg-[#0c0e14]'
                }`}
              >
                <img
                  src={item.previewUrl}
                  alt={item.title}
                  loading="lazy"
                  decoding="async"
                  referrerPolicy="no-referrer"
                  className={`w-full h-full ${
                    mode === 'stickers' ? 'object-contain p-2' : 'object-cover'
                  } group-hover:scale-105 transition-transform duration-200`}
                />
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
});
