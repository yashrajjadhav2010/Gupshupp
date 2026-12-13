import React, { useEffect, useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { fetchGifs, fetchStickers, GiphyItem } from '../../services/giphyService';

interface GifPickerProps {
  mode: 'gifs' | 'stickers';
  onSelect: (item: GiphyItem, kind: 'gif' | 'sticker') => void;
}

export function GifPicker({ mode, onSelect }: GifPickerProps) {
  const [query, setQuery] = useState('');
  const [items, setItems] = useState<GiphyItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError('');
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
    }, 500);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [query, mode]);

  return (
    <div className="flex flex-col h-full">
      <div className="relative mb-3">
        <Search className="w-4 h-4 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={mode === 'gifs' ? 'Search GIPHY GIFs...' : 'Search GIPHY Stickers...'}
          className="w-full min-h-[42px] pl-9 pr-3 py-2 rounded-xl bg-[#0c0e14] border border-white/10 text-base sm:text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-violet-500"
        />
      </div>

      {loading ? (
        <div className="flex-1 flex items-center justify-center py-8">
          <Loader2 className="w-5 h-5 animate-spin text-fuchsia-400" />
        </div>
      ) : error ? (
        <div className="flex-1 flex items-center justify-center py-8 text-xs text-rose-400">
          {error}
        </div>
      ) : items.length === 0 ? (
        <div className="flex-1 flex items-center justify-center py-8 text-xs text-zinc-500">
          No {mode} found
        </div>
      ) : (
        <div className="flex-1 overflow-y-auto grid grid-cols-2 gap-2 pr-1">
          {items.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelect(item, mode === 'gifs' ? 'gif' : 'sticker')}
              className="group relative rounded-xl overflow-hidden bg-[#0c0e14] border border-white/10 hover:border-fuchsia-500/60 active:scale-95 transition-all aspect-video flex items-center justify-center"
            >
              <img
                src={item.previewUrl}
                alt={item.title}
                loading="lazy"
                referrerPolicy="no-referrer"
                className={`w-full h-full ${
                  mode === 'stickers' ? 'object-contain p-1.5' : 'object-cover'
                } group-hover:scale-105 transition-transform`}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
