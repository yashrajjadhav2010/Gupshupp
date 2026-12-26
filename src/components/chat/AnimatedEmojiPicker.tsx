import React, { useMemo, useState } from 'react';
import EmojiPicker, { EmojiClickData, EmojiStyle, Theme } from 'emoji-picker-react';
import {
  Clock,
  Flame,
  Hand,
  Heart,
  Keyboard,
  PartyPopper,
  Search,
  Smile,
  Sparkles,
  X,
} from 'lucide-react';
import {
  ANIMATED_EMOJI_CATALOG,
  AnimatedEmojiEntry,
  EmojiCategoryId,
  loadRecentEmojis,
  recordRecentEmoji,
} from '../../lib/animatedEmojis';
import { useApp } from '../../contexts/AppContext';
import {
  containsRestrictedEmoji,
  getEffectiveRestrictedEmojis,
  getHiddenEmojiUnifiedIds,
  notifyRestrictedEmoji,
} from '../../lib/restrictedEmoji';
import { AnimatedEmoji } from '../common/AnimatedEmoji';

interface AnimatedEmojiPickerProps {
  onSelect: (emoji: string) => void;
  compact?: boolean;
  className?: string;
}

const CATEGORIES: {
  id: EmojiCategoryId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: 'recent', label: 'Recent', icon: Clock },
  { id: 'popular', label: 'Hits', icon: Flame },
  { id: 'smileys', label: 'Faces', icon: Smile },
  { id: 'love', label: 'Love', icon: Heart },
  { id: 'gestures', label: 'Hands', icon: Hand },
  { id: 'vibes', label: 'Vibes', icon: Sparkles },
  { id: 'fun', label: 'Fun', icon: PartyPopper },
];

export function AnimatedEmojiPicker({
  onSelect,
  compact = false,
  className = '',
}: AnimatedEmojiPickerProps) {
  const { currentUser } = useApp();
  const restrictedEmojis = useMemo(
    () => getEffectiveRestrictedEmojis(currentUser?.vault_settings),
    [currentUser?.vault_settings]
  );
  const hiddenEmojiIds = useMemo(
    () => getHiddenEmojiUnifiedIds(restrictedEmojis),
    [restrictedEmojis]
  );

  const [category, setCategory] = useState<EmojiCategoryId>('popular');
  const [query, setQuery] = useState('');
  const [showFullKeyboard, setShowFullKeyboard] = useState(false);
  const [recents, setRecents] = useState<string[]>(() =>
    loadRecentEmojis().filter((em) => !containsRestrictedEmoji(em, { restrictedEmojis }))
  );

  const entryByEmoji = useMemo(() => {
    const map = new Map<string, AnimatedEmojiEntry>();
    for (const item of ANIMATED_EMOJI_CATALOG) {
      map.set(item.emoji, item);
    }
    return map;
  }, []);

  const visibleItems = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q) {
      return ANIMATED_EMOJI_CATALOG.filter(
        (item) =>
          !containsRestrictedEmoji(item.emoji, { restrictedEmojis }) &&
          (item.name.toLowerCase().includes(q) ||
            item.keywords.toLowerCase().includes(q) ||
            item.emoji === q)
      );
    }

    if (category === 'recent') {
      return recents
        .filter((emoji) => !containsRestrictedEmoji(emoji, { restrictedEmojis }))
        .map((emoji) => {
          const found = entryByEmoji.get(emoji);
          if (found) return found;
          return {
            emoji,
            name: 'Recent Emoji',
            keywords: '',
            category: 'smileys' as const,
            motion: 'pop' as const,
          };
        });
    }

    if (category === 'popular') {
      return ANIMATED_EMOJI_CATALOG.filter(
        (item) => item.popular && !containsRestrictedEmoji(item.emoji, { restrictedEmojis })
      );
    }

    return ANIMATED_EMOJI_CATALOG.filter(
      (item) =>
        item.category === category && !containsRestrictedEmoji(item.emoji, { restrictedEmojis })
    );
  }, [category, entryByEmoji, query, recents, restrictedEmojis]);

  const handlePick = (emoji: string) => {
    if (containsRestrictedEmoji(emoji, { restrictedEmojis })) {
      notifyRestrictedEmoji();
      return;
    }
    const nextRecents = recordRecentEmoji(emoji).filter(
      (em) => !containsRestrictedEmoji(em, { restrictedEmojis })
    );
    setRecents(nextRecents);
    onSelect(emoji);
  };

  if (showFullKeyboard) {
    return (
      <div className={`h-full w-full flex flex-col bg-[#0c0e14] rounded-2xl overflow-hidden border border-white/10 ${className}`}>
        <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 bg-[#141622] shrink-0">
          <span className="text-xs font-bold text-zinc-200 flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5 text-fuchsia-400" />
            <span>Full Emoji Keyboard</span>
          </span>
          <button
            type="button"
            onClick={() => setShowFullKeyboard(false)}
            className="min-h-[32px] px-2.5 py-1 rounded-lg bg-violet-600/25 hover:bg-violet-600/40 border border-violet-400/35 text-[11px] font-semibold text-violet-200 flex items-center gap-1"
          >
            <Sparkles className="w-3 h-3" />
            <span>Animated Kit</span>
          </button>
        </div>
        <div className="flex-1 min-h-0">
          <EmojiPicker
            theme={Theme.DARK}
            emojiStyle={EmojiStyle.NATIVE}
            previewConfig={{ showPreview: false }}
            hiddenEmojis={hiddenEmojiIds}
            searchPlaceholder="Search all emojis..."
            width="100%"
            height="100%"
            onEmojiClick={(data: EmojiClickData) => handlePick(data.emoji)}
          />
        </div>
      </div>
    );
  }

  return (
    <div
      className={`h-full w-full flex flex-col bg-[#0c0e14] rounded-2xl overflow-hidden border border-white/10 ${className}`}
    >
      {/* Search + All Emojis Toggle */}
      <div className="flex items-center gap-2 px-2.5 pt-2.5 pb-2 border-b border-white/[0.07] shrink-0">
        <div className="relative flex-1 min-w-0">
          <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search animated emojis..."
            aria-label="Search animated emojis"
            className="w-full min-h-[38px] pl-8 pr-8 py-1.5 rounded-xl bg-white/[0.06] border border-white/10 focus:border-fuchsia-500/70 text-xs text-white placeholder:text-zinc-500 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              aria-label="Clear emoji search"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 w-7 h-7 rounded-lg flex items-center justify-center text-zinc-400 hover:text-white hover:bg-white/10"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        <button
          type="button"
          onClick={() => setShowFullKeyboard(true)}
          title="Browse full Unicode emoji keyboard"
          className="min-h-[38px] px-2.5 rounded-xl bg-white/[0.06] hover:bg-white/10 border border-white/10 text-[11px] font-semibold text-zinc-300 hover:text-white flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors"
        >
          <Keyboard className="w-3.5 h-3.5 text-zinc-400" />
          {!compact && <span>All</span>}
        </button>
      </div>

      {/* Category Tabs */}
      {!query && (
        <div className="flex items-center gap-1 px-2 py-1.5 border-b border-white/[0.06] overflow-x-auto no-scrollbar shrink-0">
          {CATEGORIES.map((cat) => {
            const Icon = cat.icon;
            const active = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory(cat.id)}
                className={`min-h-[34px] px-2.5 py-1 rounded-xl text-[11px] font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-sm'
                    : 'text-zinc-400 hover:text-white hover:bg-white/[0.06]'
                }`}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{cat.label}</span>
              </button>
            );
          })}
        </div>
      )}

      {/* Animated Emoji Grid */}
      <div className="flex-1 min-h-0 overflow-y-auto p-2.5">
        {visibleItems.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center py-6 space-y-2.5">
            <AnimatedEmoji emoji="🫣" size="xl" />
            <p className="text-xs text-zinc-400">
              No animated match for “{query}”
            </p>
            <button
              type="button"
              onClick={() => setShowFullKeyboard(true)}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
            >
              Search full emoji keyboard
            </button>
          </div>
        ) : (
          <div
            className={`grid gap-1.5 ${
              compact
                ? 'grid-cols-6'
                : 'grid-cols-6 sm:grid-cols-8'
            }`}
          >
            {visibleItems.map((item, idx) => (
              <button
                key={`${category}-${item.emoji}`}
                type="button"
                title={item.name}
                aria-label={item.name}
                onClick={() => handlePick(item.emoji)}
                className="group min-w-[44px] min-h-[44px] rounded-2xl bg-white/[0.02] hover:bg-white/[0.09] active:scale-90 border border-transparent hover:border-white/10 flex items-center justify-center transition-all"
              >
                <AnimatedEmoji
                  emoji={item.emoji}
                  size={compact ? 'md' : 'lg'}
                  animate="always"
                  delayMs={(idx % 6) * 140}
                  className="group-hover:scale-125 transition-transform duration-150"
                />
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
