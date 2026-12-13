import React from 'react';
import { Gamepad2, Play, Trophy } from 'lucide-react';
import { Message, UserProfile } from '../../types';

interface GameMessageBubbleProps {
  message: Message;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  onOpenArena: (message: Message) => void;
}

const GAME_LABELS: Record<string, { title: string; emoji: string }> = {
  xo: { title: 'Tic-Tac-Toe', emoji: '❌⭕' },
  connect4: { title: 'Connect 4', emoji: '🔴🟡' },
  ludo: { title: 'Ludo Dice Dash', emoji: '🎲' },
  rps: { title: 'Rock Paper Scissors', emoji: '🪨📄✂️' },
};

export function GameMessageBubble({
  message,
  currentUserId,
  usersById,
  onOpenArena,
}: GameMessageBubbleProps) {
  const game = message.game_data;
  if (!game) return null;

  const meta = GAME_LABELS[game.gameType] || { title: 'Mini-Game', emoji: '🎮' };
  const isFinished = game.status === 'finished';
  const isMyTurn = !isFinished && game.turnUserId === currentUserId;
  const winnerName =
    game.winnerId === 'draw'
      ? "It's a Draw!"
      : game.winnerId
      ? `${usersById[game.winnerId]?.display_name || 'Player'} Won!`
      : '';

  return (
    <div className="min-w-[235px] max-w-[290px] rounded-2xl bg-[#11121A]/95 border border-fuchsia-500/30 p-3.5 space-y-3 text-white shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-xl">{meta.emoji}</span>
          <div>
            <div className="text-xs font-bold">{meta.title}</div>
            <div className="text-[10px] text-zinc-400">
              {isFinished ? winnerName : isMyTurn ? 'Your turn!' : 'Waiting for opponent'}
            </div>
          </div>
        </div>
        {isFinished ? (
          <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
        ) : (
          <Gamepad2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
        )}
      </div>

      {game.lastMoveSummary && (
        <div className="text-[11px] text-zinc-300 bg-white/[0.04] rounded-xl px-2.5 py-1.5">
          {game.lastMoveSummary}
        </div>
      )}

      <button
        type="button"
        onClick={() => onOpenArena(message)}
        className={`w-full py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
          isMyTurn
            ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md'
            : 'bg-white/10 hover:bg-white/15 text-zinc-100'
        }`}
      >
        <Play className="w-3.5 h-3.5" />
        <span>{isFinished ? 'View Result' : isMyTurn ? 'Play Move' : 'Open Board'}</span>
      </button>
    </div>
  );
}
