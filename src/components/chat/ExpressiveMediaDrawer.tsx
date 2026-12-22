import React, { useEffect, useState } from 'react';
import EmojiPicker, { EmojiClickData, EmojiStyle, Theme } from 'emoji-picker-react';
import { Gamepad2, Music2, Smile, Sparkles, Sticker, X } from 'lucide-react';
import { GameType, MusicTrack } from '../../types';
import type { AnimatedAvatarStickerMeta } from '../../types/avatar';
import { GiphyItem } from '../../services/giphyService';
import { AvatarStickerStudio } from './AvatarStickerStudio';
import { GifPicker } from './GifPicker';
import { MusicPickerContent } from './MusicPickerModal';

export type ExpressiveDrawerTab = 'emoji' | 'avatar' | 'gifs' | 'music' | 'games';

interface ExpressiveMediaDrawerProps {
  isOpen: boolean;
  initialTab?: ExpressiveDrawerTab;
  currentUserId: string;
  currentUserAvatarUrl?: string | null;
  onClose: () => void;
  onSelectEmoji: (emoji: string) => void;
  onSelectGif: (item: GiphyItem, kind: 'gif' | 'sticker') => void;
  onSendCustomSticker: (blob: Blob, animatedMeta?: AnimatedAvatarStickerMeta) => Promise<void>;
  onSelectMusic: (track: MusicTrack) => void;
  onStartGame: (gameType: GameType) => void;
}

export function ExpressiveMediaDrawer({
  isOpen,
  initialTab = 'emoji',
  currentUserId,
  currentUserAvatarUrl,
  onClose,
  onSelectEmoji,
  onSelectGif,
  onSendCustomSticker,
  onSelectMusic,
  onStartGame,
}: ExpressiveMediaDrawerProps) {
  const [tab, setTab] = useState<ExpressiveDrawerTab>(initialTab);
  const [gifSubMode, setGifSubMode] = useState<'gifs' | 'stickers'>('gifs');

  useEffect(() => {
    if (isOpen) setTab(initialTab);
  }, [isOpen, initialTab]);

  if (!isOpen) return null;

  const gameOptions: { id: GameType; title: string; desc: string; emoji: string }[] = [
    { id: 'xo', title: 'Tic-Tac-Toe', desc: 'Classic 3×3 turn-based duel', emoji: '❌⭕' },
    { id: 'connect4', title: 'Connect 4', desc: 'Drop discs & connect 4 in a row', emoji: '🔴🟡' },
    { id: 'ludo', title: 'Mini Ludo Race', desc: 'Roll dice & race to 20', emoji: '🎲' },
    { id: 'rps', title: 'Rock Paper Scissors', desc: 'Best-of-3 secret pick showdown', emoji: '🪨📄✂️' },
  ];

  return (
    <div className="border-t border-white/10 bg-[#11121A]/95 backdrop-blur-2xl h-[54dvh] min-h-[320px] max-h-[420px] sm:h-[380px] flex flex-col">
      {/* Drawer Tab Header */}
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar min-w-0">
          <button
            type="button"
            onClick={() => setTab('emoji')}
            className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'emoji' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Smile className="w-3.5 h-3.5" />
            <span>Emojis</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('avatar')}
            className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'avatar' ? 'bg-fuchsia-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Avatar</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('gifs')}
            className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'gifs' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Sticker className="w-3.5 h-3.5" />
            <span>GIFs</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('music')}
            className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'music' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Music2 className="w-3.5 h-3.5" />
            <span>Music</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('games')}
            className={`min-h-[36px] px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 transition-colors ${
              tab === 'games' ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-white'
            }`}
          >
            <Gamepad2 className="w-3.5 h-3.5" />
            <span>Games</span>
          </button>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Close media drawer"
          className="min-w-[36px] min-h-[36px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 shrink-0"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Tab Content */}
      <div className="flex-1 min-h-0 p-3 overflow-hidden">
        {tab === 'emoji' && (
          <div className="h-full w-full overflow-hidden rounded-2xl">
            <EmojiPicker
              theme={Theme.DARK}
              emojiStyle={EmojiStyle.NATIVE}
              previewConfig={{ showPreview: false }}
              searchPlaceholder="Search emojis..."
              width="100%"
              height="100%"
              onEmojiClick={(data: EmojiClickData) => onSelectEmoji(data.emoji)}
            />
          </div>
        )}

        {tab === 'avatar' && (
          <AvatarStickerStudio
            userId={currentUserId}
            userPhotoUrl={currentUserAvatarUrl}
            onSendStickerBlob={async (blob, animatedMeta) => {
              await onSendCustomSticker(blob, animatedMeta);
              onClose();
            }}
          />
        )}

        {tab === 'gifs' && (
          <div className="h-full flex flex-col gap-2">
            <div className="flex items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setGifSubMode('gifs')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${
                    gifSubMode === 'gifs'
                      ? 'bg-fuchsia-600 text-white'
                      : 'bg-white/5 text-zinc-400 hover:text-white'
                  }`}
                >
                  GIFs
                </button>
                <button
                  type="button"
                  onClick={() => setGifSubMode('stickers')}
                  className={`px-3 py-1 rounded-lg text-[11px] font-semibold ${
                    gifSubMode === 'stickers'
                      ? 'bg-fuchsia-600 text-white'
                      : 'bg-white/5 text-zinc-400 hover:text-white'
                  }`}
                >
                  Stickers
                </button>
              </div>
              <button
                type="button"
                onClick={() => setTab('avatar')}
                className="px-2.5 py-1 rounded-lg bg-fuchsia-500/15 hover:bg-fuchsia-500/25 border border-fuchsia-500/30 text-[11px] font-semibold text-fuchsia-300 flex items-center gap-1 whitespace-nowrap"
              >
                <Sparkles className="w-3 h-3" />
                <span>Custom Avatar Stickers</span>
              </button>
            </div>
            <div className="flex-1 min-h-0">
              <GifPicker
                mode={gifSubMode}
                onSelect={(item, kind) => {
                  onSelectGif(item, kind);
                  onClose();
                }}
              />
            </div>
          </div>
        )}

        {tab === 'music' && (
          <MusicPickerContent
            variant="drawer"
            onSelect={(track) => {
              onSelectMusic(track);
              onClose();
            }}
          />
        )}

        {tab === 'games' && (
          <div className="grid grid-cols-2 gap-2.5 h-full overflow-y-auto">
            {gameOptions.map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => {
                  onStartGame(g.id);
                  onClose();
                }}
                className="p-3.5 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.06] border border-white/10 hover:border-fuchsia-500/40 text-left flex flex-col justify-between transition-all"
              >
                <div className="text-2xl mb-1">{g.emoji}</div>
                <div>
                  <div className="text-xs font-bold text-white">{g.title}</div>
                  <div className="text-[11px] text-zinc-400 mt-0.5">{g.desc}</div>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
