import React from 'react';
import { Gamepad2, X } from 'lucide-react';
import { GameType } from '../../types';

interface ChatGamesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGame: (type: GameType) => void;
}

export function ChatGamesModal({ isOpen, onClose, onSelectGame }: ChatGamesModalProps) {
  if (!isOpen) return null;

  const games: { id: GameType; title: string; desc: string; emoji: string; accent: string }[] = [
    {
      id: 'xo',
      title: 'Tic-Tac-Toe (XO)',
      desc: 'Classic 3×3 turn-based showdown',
      emoji: '❌⭕',
      accent: 'from-violet-600/25 to-fuchsia-600/25 border-violet-500/30',
    },
    {
      id: 'connect4',
      title: 'Connect 4',
      desc: 'Drop discs & line up 4 in a row',
      emoji: '🔴🟡',
      accent: 'from-rose-600/25 to-amber-500/25 border-rose-500/30',
    },
    {
      id: 'ludo',
      title: 'Ludo Dice Dash',
      desc: 'Roll the dice & race to tile 20 first',
      emoji: '🎲',
      accent: 'from-emerald-600/25 to-cyan-600/25 border-emerald-500/30',
    },
    {
      id: 'rps',
      title: 'Rock Paper Scissors',
      desc: 'Best of 3 secret pick duel',
      emoji: '🪨📄✂️',
      accent: 'from-sky-600/25 to-indigo-600/25 border-sky-500/30',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-3xl p-5 space-y-4 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Gamepad2 className="w-4 h-4 text-fuchsia-400" />
            <span>Launch In-Chat Mini-Game</span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-zinc-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5">
          {games.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                onSelectGame(g.id);
                onClose();
              }}
              className={`p-4 rounded-2xl bg-gradient-to-r ${g.accent} border hover:scale-[1.01] transition-transform text-left flex items-center gap-4`}
            >
              <div className="text-3xl shrink-0">{g.emoji}</div>
              <div>
                <div className="text-sm font-bold text-white">{g.title}</div>
                <div className="text-xs text-zinc-300 mt-0.5">{g.desc}</div>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
