import React from 'react';
import { Bot, Gamepad2, Play, Trophy } from 'lucide-react';
import { GAME_CATALOG, getPlayerDisplayName } from '../../lib/gameEngine';
import { Message, UserProfile } from '../../types';

interface GameMessageBubbleProps {
  message: Message;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  onOpenArena: (message: Message) => void;
}

export function GameMessageBubble({
  message,
  currentUserId,
  usersById,
  onOpenArena,
}: GameMessageBubbleProps) {
  const game = message.game_data;
  if (!game) return null;

  const catalogItem = GAME_CATALOG.find((g) => g.id === game.gameType);
  const title = catalogItem?.shortTitle || 'Mini-Game';
  const emoji = catalogItem?.emoji || '🎮';

  const isFinished = game.status === 'finished';
  const isMyTurn = !isFinished && (game.turnUserId === currentUserId || game.vsBot);
  const [p1, p2] = game.players;
  const p1Series = game.seriesWins?.[p1] || 0;
  const p2Series = game.seriesWins?.[p2] || 0;

  const winnerName =
    game.winnerId === 'draw'
      ? "It's a Draw!"
      : game.winnerId
      ? `${getPlayerDisplayName(game.winnerId, usersById)} Won!`
      : '';

  const variantHint =
    game.gameType === 'xo' && game.variant === 'infinite'
      ? 'Infinite 3-Piece'
      : game.gameType === 'rps' && game.variant === 'bo5'
      ? 'Best of 5'
      : null;

  return (
    <div className="min-w-[240px] max-w-[300px] rounded-2xl bg-[#11121A]/95 border border-fuchsia-500/30 p-3.5 space-y-2.5 text-white shadow-lg">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xl shrink-0">{emoji}</span>
          <div className="min-w-0">
            <div className="text-xs font-bold flex items-center gap-1.5 truncate">
              <span className="truncate">{title}</span>
              {game.vsBot && <Bot className="w-3.5 h-3.5 text-emerald-400 shrink-0" />}
            </div>
            <div className="text-[10px] text-zinc-400 truncate">
              {isFinished
                ? winnerName
                : game.gameType === 'rps' || game.gameType === 'trivia'
                ? 'Both players ready — tap to play'
                : game.turnUserId === currentUserId
                ? 'Your turn!'
                : `Waiting for ${getPlayerDisplayName(game.turnUserId, usersById)}`}
            </div>
          </div>
        </div>
        {isFinished ? (
          <Trophy className="w-4 h-4 text-amber-400 shrink-0" />
        ) : (
          <Gamepad2 className="w-4 h-4 text-fuchsia-400 shrink-0" />
        )}
      </div>

      {(variantHint || (game.matchNumber && game.matchNumber > 1) || p1Series + p2Series > 0) && (
        <div className="flex items-center justify-between gap-2 text-[10px] text-zinc-400 font-mono-num px-1">
          <span>{variantHint || (game.vsBot ? 'vs Bot' : '1v1 Match')}</span>
          <span>
            Match #{game.matchNumber || 1} · {p1Series}–{p2Series}
          </span>
        </div>
      )}

      {game.lastMoveSummary && (
        <div className="text-[11px] text-zinc-300 bg-white/[0.04] rounded-xl px-2.5 py-1.5">
          {game.lastMoveSummary}
        </div>
      )}

      <button
        type="button"
        onClick={() => onOpenArena(message)}
        className={`w-full min-h-[38px] py-2 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 active:scale-[0.98] transition-all ${
          isMyTurn
            ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow-md'
            : 'bg-white/10 hover:bg-white/15 text-zinc-100'
        }`}
      >
        <Play className="w-3.5 h-3.5" />
        <span>{isFinished ? 'View Result / Rematch' : isMyTurn ? 'Play Move' : 'Open Board'}</span>
      </button>
    </div>
  );
}
