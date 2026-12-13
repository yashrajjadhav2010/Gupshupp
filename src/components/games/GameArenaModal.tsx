import React from 'react';
import { Dices, RotateCcw, Trophy, X } from 'lucide-react';
import { GameData, Message, UserProfile } from '../../types';

interface GameArenaModalProps {
  message: Message | null;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  onClose: () => void;
  onUpdateMove: (message: Message, nextGame: GameData) => Promise<void>;
}

function checkXOWinner(board: (string | null)[]): string | 'draw' | null {
  const lines = [
    [0, 1, 2],
    [3, 4, 5],
    [6, 7, 8],
    [0, 3, 6],
    [1, 4, 7],
    [2, 5, 8],
    [0, 4, 8],
    [2, 4, 6],
  ];
  for (const [a, b, c] of lines) {
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return board[a];
    }
  }
  if (board.every((cell) => cell !== null)) return 'draw';
  return null;
}

function checkConnect4Winner(grid: (string | null)[][]): string | 'draw' | null {
  const rows = 6;
  const cols = 7;
  const dirs = [
    [0, 1],
    [1, 0],
    [1, 1],
    [1, -1],
  ];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = grid[r][c];
      if (!p) continue;
      for (const [dr, dc] of dirs) {
        let count = 1;
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] === p) {
            count++;
          }
        }
        if (count === 4) return p;
      }
    }
  }
  if (grid[0].every((cell) => cell !== null)) return 'draw';
  return null;
}

export function GameArenaModal({
  message,
  currentUserId,
  usersById,
  onClose,
  onUpdateMove,
}: GameArenaModalProps) {
  if (!message || !message.game_data) return null;

  const game = message.game_data;
  const [p1, p2] = game.players;
  const otherId = game.players.find((id) => id !== currentUserId) || currentUserId;
  const isFinished = game.status === 'finished';
  const isMyTurn = game.turnUserId === currentUserId || p1 === p2;

  const p1Name = usersById[p1]?.display_name || 'Player 1';
  const p2Name = usersById[p2]?.display_name || 'Player 2';

  const handleXOMove = async (idx: number) => {
    if (isFinished || !isMyTurn) return;
    const board = [...(game.board as (string | null)[])];
    if (board[idx] !== null) return;
    const symbol = currentUserId === p1 ? 'X' : 'O';
    board[idx] = symbol;

    const result = checkXOWinner(board);
    const winnerId =
      result === 'draw' ? 'draw' : result === 'X' ? p1 : result === 'O' ? p2 : null;

    await onUpdateMove(message, {
      ...game,
      board,
      status: winnerId ? 'finished' : 'active',
      winnerId,
      turnUserId: otherId,
      lastMoveSummary: winnerId
        ? winnerId === 'draw'
          ? 'XO ended in a draw!'
          : `${usersById[winnerId]?.display_name || 'Player'} won XO!`
        : `${usersById[currentUserId]?.display_name || 'Player'} placed ${symbol}`,
    });
  };

  const handleConnect4Drop = async (col: number) => {
    if (isFinished || !isMyTurn) return;
    const grid = (game.board as (string | null)[][]).map((row) => [...row]);
    let targetRow = -1;
    for (let r = 5; r >= 0; r--) {
      if (grid[r][col] === null) {
        targetRow = r;
        break;
      }
    }
    if (targetRow === -1) return;

    const disc = currentUserId === p1 ? 'R' : 'Y';
    grid[targetRow][col] = disc;
    const result = checkConnect4Winner(grid);
    const winnerId =
      result === 'draw' ? 'draw' : result === 'R' ? p1 : result === 'Y' ? p2 : null;

    await onUpdateMove(message, {
      ...game,
      board: grid,
      status: winnerId ? 'finished' : 'active',
      winnerId,
      turnUserId: otherId,
      lastMoveSummary: winnerId
        ? winnerId === 'draw'
          ? 'Connect 4 Draw!'
          : `${usersById[winnerId]?.display_name || 'Player'} connected 4!`
        : `${usersById[currentUserId]?.display_name || 'Player'} dropped in column ${col + 1}`,
    });
  };

  const handleLudoRoll = async () => {
    if (isFinished || !isMyTurn) return;
    const roll = Math.floor(Math.random() * 6) + 1;
    const board = { ...(game.board as Record<string, any>) };
    const prevPos = Number(board[currentUserId] || 0);
    const nextPos = Math.min(20, prevPos + roll);
    board[currentUserId] = nextPos;
    board.lastRoll = roll;

    const won = nextPos >= 20;
    await onUpdateMove(message, {
      ...game,
      board,
      status: won ? 'finished' : 'active',
      winnerId: won ? currentUserId : null,
      turnUserId: roll === 6 && !won ? currentUserId : otherId,
      lastMoveSummary: won
        ? `🏆 ${usersById[currentUserId]?.display_name || 'Player'} rolled a ${roll} and finished!`
        : `🎲 Rolled a ${roll} (tile ${nextPos}/20)`,
    });
  };

  const handleRPSPick = async (choice: 'rock' | 'paper' | 'scissors') => {
    if (isFinished) return;
    const choices = { ...(game.rpsChoices || {}), [currentUserId]: choice };
    const scores = { ...(game.scores || { [p1]: 0, [p2]: 0 }) };
    const c1 = choices[p1];
    const c2 = choices[p2];

    let summary = `${usersById[currentUserId]?.display_name || 'Player'} locked in a move`;
    let nextRound = Number(game.board?.round || 1);
    let nextChoices: Record<string, 'rock' | 'paper' | 'scissors' | null> = choices;
    let status: GameData['status'] = 'active';
    let winnerId: string | 'draw' | null = null;

    if (c1 && c2) {
      if (c1 === c2) {
        summary = `Round ${nextRound}: Both picked ${c1} (Tie!)`;
      } else if (
        (c1 === 'rock' && c2 === 'scissors') ||
        (c1 === 'paper' && c2 === 'rock') ||
        (c1 === 'scissors' && c2 === 'paper')
      ) {
        scores[p1] = (scores[p1] || 0) + 1;
        summary = `Round ${nextRound}: ${p1Name}'s ${c1} beat ${c2}!`;
      } else {
        scores[p2] = (scores[p2] || 0) + 1;
        summary = `Round ${nextRound}: ${p2Name}'s ${c2} beat ${c1}!`;
      }
      nextRound += 1;
      nextChoices = { [p1]: null, [p2]: null };

      if ((scores[p1] || 0) >= 2 || (scores[p2] || 0) >= 2) {
        status = 'finished';
        winnerId = (scores[p1] || 0) >= 2 ? p1 : p2;
      }
    }

    await onUpdateMove(message, {
      ...game,
      board: { round: nextRound },
      rpsChoices: nextChoices,
      scores,
      status,
      winnerId,
      lastMoveSummary: summary,
    });
  };

  const handleRematch = async () => {
    let freshBoard: any = null;
    if (game.gameType === 'xo') freshBoard = Array(9).fill(null);
    else if (game.gameType === 'connect4')
      freshBoard = Array.from({ length: 6 }, () => Array(7).fill(null));
    else if (game.gameType === 'ludo') freshBoard = { [p1]: 0, [p2]: 0, lastRoll: null };
    else freshBoard = { round: 1 };

    await onUpdateMove(message, {
      ...game,
      status: 'active',
      winnerId: null,
      turnUserId: currentUserId,
      board: freshBoard,
      rpsChoices: game.gameType === 'rps' ? { [p1]: null, [p2]: null } : undefined,
      scores: { [p1]: 0, [p2]: 0 },
      lastMoveSummary: 'Rematch started!',
    });
  };

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-4 shadow-2xl max-h-[90dvh] overflow-y-auto"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto" />
        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-white uppercase tracking-wide">
              {game.gameType === 'xo'
                ? 'Tic-Tac-Toe'
                : game.gameType === 'connect4'
                ? 'Connect 4'
                : game.gameType === 'ludo'
                ? 'Ludo Dice Dash'
                : 'Rock Paper Scissors'}
            </h3>
            <p className="text-xs text-zinc-400 truncate">
              {p1Name} vs {p2Name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close game arena"
            className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Status Banner */}
        <div className="px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-xs flex items-center justify-between gap-2">
          {isFinished ? (
            <span className="font-bold text-amber-300 flex items-center gap-1.5 min-w-0 truncate">
              <Trophy className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {game.winnerId === 'draw'
                  ? 'Match Draw!'
                  : `${usersById[game.winnerId || '']?.display_name || 'Winner'} Wins!`}
              </span>
            </span>
          ) : (
            <span className={isMyTurn ? 'text-fuchsia-300 font-bold' : 'text-zinc-400'}>
              {game.gameType === 'rps'
                ? `Round ${game.board?.round || 1} — Pick your move`
                : isMyTurn
                ? 'Your Turn'
                : `Waiting for ${usersById[game.turnUserId]?.display_name || 'opponent'}...`}
            </span>
          )}
          {isFinished && (
            <button
              type="button"
              onClick={handleRematch}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-violet-600 text-white font-bold flex items-center gap-1 shrink-0 active:scale-95 transition-all"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Rematch</span>
            </button>
          )}
        </div>

        {/* XO Board */}
        {game.gameType === 'xo' && (
          <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto py-2">
            {(game.board as (string | null)[]).map((cell, idx) => (
              <button
                key={idx}
                type="button"
                disabled={Boolean(cell) || isFinished || !isMyTurn}
                onClick={() => handleXOMove(idx)}
                className="aspect-square rounded-2xl bg-[#0c0e14] border border-white/10 hover:border-fuchsia-400/50 text-3xl font-extrabold flex items-center justify-center transition-colors disabled:opacity-90"
              >
                <span className={cell === 'X' ? 'text-fuchsia-400' : 'text-cyan-400'}>
                  {cell}
                </span>
              </button>
            ))}
          </div>
        )}

        {/* Connect 4 Board */}
        {game.gameType === 'connect4' && (
          <div className="space-y-2">
            <div className="grid grid-cols-7 gap-1.5 p-2.5 rounded-2xl bg-[#0c0e14] border border-white/10">
              {(game.board as (string | null)[][]).map((row, rIdx) =>
                row.map((cell, cIdx) => (
                  <button
                    key={`${rIdx}-${cIdx}`}
                    type="button"
                    disabled={isFinished || !isMyTurn}
                    onClick={() => handleConnect4Drop(cIdx)}
                    className="aspect-square rounded-full bg-[#1a1d2b] border border-white/10 flex items-center justify-center hover:border-white/30"
                  >
                    {cell && (
                      <span
                        className={`w-4/5 h-4/5 rounded-full ${
                          cell === 'R'
                            ? 'bg-rose-500 shadow-md shadow-rose-500/40'
                            : 'bg-amber-400 shadow-md shadow-amber-400/40'
                        }`}
                      />
                    )}
                  </button>
                ))
              )}
            </div>
          </div>
        )}

        {/* Ludo Dice Dash */}
        {game.gameType === 'ludo' && (
          <div className="space-y-4 py-2">
            {[p1, p2].filter((v, i, a) => a.indexOf(v) === i).map((pid, idx) => {
              const pos = Number(game.board?.[pid] || 0);
              const pct = Math.min(100, (pos / 20) * 100);
              return (
                <div key={pid} className="space-y-1.5">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-white">{usersById[pid]?.display_name || 'Player'}</span>
                    <span className="font-mono-num text-zinc-400">{pos} / 20</span>
                  </div>
                  <div className="h-3 rounded-full bg-[#0c0e14] border border-white/10 overflow-hidden">
                    <div
                      className={`h-full transition-all duration-300 ${
                        idx === 0
                          ? 'bg-gradient-to-r from-violet-500 to-fuchsia-500'
                          : 'bg-gradient-to-r from-emerald-500 to-cyan-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              disabled={isFinished || !isMyTurn}
              onClick={handleLudoRoll}
              className="w-full min-h-[48px] py-3.5 rounded-2xl bg-gradient-to-r from-violet-600 to-fuchsia-600 disabled:opacity-40 text-white text-sm font-bold flex items-center justify-center gap-2 active:scale-[0.99] transition-all"
            >
              <Dices className="w-5 h-5" />
              <span>
                {game.board?.lastRoll
                  ? `Roll Dice (Last: ${game.board.lastRoll})`
                  : 'Roll Dice'}
              </span>
            </button>
          </div>
        )}

        {/* Rock Paper Scissors */}
        {game.gameType === 'rps' && (
          <div className="space-y-4 py-2">
            <div className="flex items-center justify-around p-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-center">
              <div>
                <div className="text-xs text-zinc-400">{p1Name}</div>
                <div className="text-2xl font-extrabold text-fuchsia-400 font-mono-num">
                  {game.scores?.[p1] || 0}
                </div>
              </div>
              <div className="text-xs font-bold text-zinc-500">BEST OF 3</div>
              <div>
                <div className="text-xs text-zinc-400">{p2Name}</div>
                <div className="text-2xl font-extrabold text-cyan-400 font-mono-num">
                  {game.scores?.[p2] || 0}
                </div>
              </div>
            </div>

            {game.rpsChoices?.[currentUserId] ? (
              <div className="text-center text-xs text-emerald-400 font-semibold py-3">
                You picked {game.rpsChoices[currentUserId]} — waiting for opponent!
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2.5">
                {(['rock', 'paper', 'scissors'] as const).map((move) => (
                  <button
                    key={move}
                    type="button"
                    disabled={isFinished}
                    onClick={() => handleRPSPick(move)}
                    className="min-h-[84px] py-4 rounded-2xl bg-[#0c0e14] hover:bg-white/10 active:scale-95 border border-white/10 flex flex-col items-center justify-center gap-1.5 transition-all disabled:opacity-40"
                  >
                    <span className="text-2xl">
                      {move === 'rock' ? '🪨' : move === 'paper' ? '📄' : '✂️'}
                    </span>
                    <span className="text-xs font-semibold capitalize text-white">{move}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {game.lastMoveSummary && (
          <div className="text-center text-xs text-zinc-400">{game.lastMoveSummary}</div>
        )}
      </div>
    </div>
  );
}
