import React, { useEffect, useRef, useState } from 'react';
import { Bot, Check, Dices, RotateCcw, Shield, Sparkles, Trophy, Volume2, VolumeX, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { isGameSfxMuted, playGameSfx, setGameSfxMuted } from '../../lib/gameAudio';
import {
  applyConnect4Move,
  applyDotsEdgeMove,
  applyLudoRoll,
  applyMemoryFlipMove,
  applyXOMove,
  BOT_PLAYER_ID,
  chooseBotMove,
  createInitialGameData,
  DotsBoardState,
  GAME_CATALOG,
  getPlayerDisplayName,
  LUDO_BOOST_TILES,
  MemoryBoardState,
  TriviaBoardState,
} from '../../lib/gameEngine';
import { AVATAR_FRAMES, REWARD_BADGES, RewardGrantSummary } from '../../lib/rewards';
import { GameData, Message, UserProfile } from '../../types';
import { RewardsHubModal } from './RewardsHubModal';

interface GameArenaModalProps {
  message: Message | null;
  currentUserId: string;
  usersById: Record<string, UserProfile>;
  onClose: () => void;
  onUpdateMove: (message: Message, nextGame: GameData) => Promise<void>;
}

function resolveRpsMove(
  game: GameData,
  actorId: string,
  choice: 'rock' | 'paper' | 'scissors',
  usersById: Record<string, UserProfile>
): GameData | null {
  if (game.status === 'finished') return null;
  const [p1, p2] = game.players;
  if (game.rpsChoices?.[actorId]) return null;

  const choices = { ...(game.rpsChoices || {}), [actorId]: choice };
  const scores = { ...(game.scores || { [p1]: 0, [p2]: 0 }) };
  const c1 = choices[p1];
  const c2 = choices[p2];

  const actorName = getPlayerDisplayName(actorId, usersById);
  const p1Name = getPlayerDisplayName(p1, usersById);
  const p2Name = getPlayerDisplayName(p2, usersById);

  const prevBoard = (game.board && typeof game.board === 'object' ? game.board : {}) as {
    round?: number;
    history?: { round: number; c1: string; c2: string; winner: string | 'tie' }[];
  };
  let nextRound = Number(prevBoard.round || 1);
  const history = [...(prevBoard.history || [])];
  let summary = `${actorName} locked in a move`;
  let nextChoices: Record<string, 'rock' | 'paper' | 'scissors' | null> = choices;
  let status: GameData['status'] = 'active';
  let winnerId: string | 'draw' | null = null;
  const winTarget = game.variant === 'bo5' ? 3 : 2;
  const nextSeries = { ...(game.seriesWins || { [p1]: 0, [p2]: 0 }) };

  if (c1 && c2) {
    let roundWinner: string | 'tie' = 'tie';
    if (c1 === c2) {
      summary = `Round ${nextRound}: Both picked ${c1} (Tie!)`;
    } else if (
      (c1 === 'rock' && c2 === 'scissors') ||
      (c1 === 'paper' && c2 === 'rock') ||
      (c1 === 'scissors' && c2 === 'paper')
    ) {
      scores[p1] = (scores[p1] || 0) + 1;
      roundWinner = p1;
      summary = `Round ${nextRound}: ${p1Name}'s ${c1} beat ${c2}!`;
    } else {
      scores[p2] = (scores[p2] || 0) + 1;
      roundWinner = p2;
      summary = `Round ${nextRound}: ${p2Name}'s ${c2} beat ${c1}!`;
    }

    history.push({ round: nextRound, c1, c2, winner: roundWinner });
    nextRound += 1;
    nextChoices = { [p1]: null, [p2]: null };

    if ((scores[p1] || 0) >= winTarget || (scores[p2] || 0) >= winTarget) {
      status = 'finished';
      winnerId = (scores[p1] || 0) >= winTarget ? p1 : p2;
      nextSeries[winnerId] = (nextSeries[winnerId] || 0) + 1;
    }
  }

  return {
    ...game,
    board: { round: nextRound, history: history.slice(-6) },
    rpsChoices: nextChoices,
    scores,
    seriesWins: nextSeries,
    status,
    winnerId,
    moveCount: (game.moveCount || 0) + 1,
    lastMoveSummary: summary,
  };
}

function resolveTriviaMove(
  game: GameData,
  actorId: string,
  optionIdx: number,
  usersById: Record<string, UserProfile>
): GameData | null {
  if (game.status === 'finished') return null;
  const board = game.board as TriviaBoardState;
  const q = board.questions[board.round];
  if (!q) return null;
  if (board.picks[actorId] !== null && board.picks[actorId] !== undefined) return null;

  const [p1, p2] = game.players;
  const picks = { ...board.picks, [actorId]: optionIdx };
  const scores = { ...(game.scores || { [p1]: 0, [p2]: 0 }) };
  const actorName = getPlayerDisplayName(actorId, usersById);

  const p1Pick = picks[p1];
  const p2Pick = picks[p2];

  if (p1Pick !== null && p1Pick !== undefined && p2Pick !== null && p2Pick !== undefined) {
    if (p1Pick === q.correctIndex) scores[p1] = (scores[p1] || 0) + 1;
    if (p2Pick === q.correctIndex) scores[p2] = (scores[p2] || 0) + 1;

    const history = [
      ...(board.history || []),
      {
        question: q.question,
        correctIndex: q.correctIndex,
        picks: { [p1]: p1Pick, [p2]: p2Pick },
      },
    ];
    const nextRound = board.round + 1;
    const finished = nextRound >= board.questions.length;
    let winnerId: string | 'draw' | null = null;
    if (finished) {
      if (scores[p1] === scores[p2]) winnerId = 'draw';
      else winnerId = scores[p1] > scores[p2] ? p1 : p2;
    }
    const nextSeries = { ...(game.seriesWins || { [p1]: 0, [p2]: 0 }) };
    if (winnerId && winnerId !== 'draw') {
      nextSeries[winnerId] = (nextSeries[winnerId] || 0) + 1;
    }

    return {
      ...game,
      board: {
        ...board,
        round: nextRound,
        picks: { [p1]: null, [p2]: null },
        history,
      } satisfies TriviaBoardState,
      scores,
      seriesWins: nextSeries,
      status: finished ? 'finished' : 'active',
      winnerId,
      moveCount: (game.moveCount || 0) + 1,
      lastMoveSummary: finished
        ? `Trivia complete! Final score ${scores[p1]}–${scores[p2]}`
        : `Round ${board.round + 1} answered — correct: ${q.options[q.correctIndex]}`,
    };
  }

  return {
    ...game,
    board: {
      ...board,
      picks,
    } satisfies TriviaBoardState,
    moveCount: (game.moveCount || 0) + 1,
    lastMoveSummary: `${actorName} locked in Round ${board.round + 1}`,
  };
}

export function GameArenaModal({
  message,
  currentUserId,
  usersById,
  onClose,
  onUpdateMove,
}: GameArenaModalProps) {
  const { recordGameMatchOutcome } = useApp();
  const [sfxMuted, setSfxMuted] = useState<boolean>(() => isGameSfxMuted());
  const [matchReward, setMatchReward] = useState<RewardGrantSummary | null>(null);
  const [showRewardsHub, setShowRewardsHub] = useState(false);
  const rewardedKeysRef = useRef<Set<string>>(new Set());

  const game = message?.game_data || null;
  const memoryBoard =
    game?.gameType === 'memory' ? (game.board as MemoryBoardState) : null;
  const triviaBoard =
    game?.gameType === 'trivia' ? (game.board as TriviaBoardState) : null;
  const memoryFlippedLen = memoryBoard?.flipped?.length || 0;
  const rpsKey = game?.gameType === 'rps' ? JSON.stringify(game.rpsChoices || {}) : '';
  const triviaKey = game?.gameType === 'trivia' ? JSON.stringify(triviaBoard?.picks || {}) : '';

  useEffect(() => {
    if (!message || !game || game.status !== 'finished') {
      setMatchReward(null);
      return;
    }
    if (!game.players.includes(currentUserId)) return;
    const matchKey = `${message.id}_m${game.matchNumber || 1}`;
    if (rewardedKeysRef.current.has(matchKey)) return;
    rewardedKeysRef.current.add(matchKey);

    const outcome: 'win' | 'loss' | 'draw' =
      game.winnerId === 'draw'
        ? 'draw'
        : game.winnerId === currentUserId
        ? 'win'
        : 'loss';

    void recordGameMatchOutcome({
      matchKey,
      gameType: game.gameType,
      outcome,
      vsBot: Boolean(game.vsBot),
    }).then((summary) => {
      if (summary.grantedXp > 0 || summary.shieldsEarned > 0) {
        setMatchReward(summary);
      }
    });
  }, [currentUserId, game, message, recordGameMatchOutcome]);

  // Auto-clear Memory mismatch after 850ms so both players see the pair briefly
  useEffect(() => {
    if (!message || !game || game.gameType !== 'memory' || game.status === 'finished') return;
    if (memoryFlippedLen !== 2) return;
    const [p1] = game.players;
    const shouldClear = game.vsBot
      ? currentUserId === p1
      : game.turnUserId === currentUserId;
    if (!shouldClear) return;

    const timer = window.setTimeout(() => {
      const board = game.board as MemoryBoardState;
      if (!board || board.flipped.length !== 2) return;
      void onUpdateMove(message, {
        ...game,
        board: { ...board, flipped: [] },
      });
    }, 850);

    return () => window.clearTimeout(timer);
  }, [message, game, memoryFlippedLen, currentUserId, onUpdateMove]);

  // Auto-play GupShup Bot moves cleanly
  useEffect(() => {
    if (!message || !game || !game.vsBot || game.status === 'finished') return;
    const [p1] = game.players;
    if (currentUserId !== p1) return;

    let botShouldAct = false;
    if (game.gameType === 'rps') {
      botShouldAct = !game.rpsChoices?.[BOT_PLAYER_ID];
    } else if (game.gameType === 'trivia') {
      const tb = game.board as TriviaBoardState;
      botShouldAct = tb.picks?.[BOT_PLAYER_ID] === null && tb.round < tb.questions.length;
    } else if (game.gameType === 'memory') {
      botShouldAct = game.turnUserId === BOT_PLAYER_ID && memoryFlippedLen < 2;
    } else {
      botShouldAct = game.turnUserId === BOT_PLAYER_ID;
    }

    if (!botShouldAct) return;

    const timer = window.setTimeout(() => {
      const choice = chooseBotMove(game);
      if (!choice) return;
      const botName = 'GupShup Bot';
      let nextGame: GameData | null = null;

      if (choice.type === 'xo') {
        nextGame = applyXOMove(game, choice.payload as number, BOT_PLAYER_ID, botName);
      } else if (choice.type === 'connect4') {
        nextGame = applyConnect4Move(game, choice.payload as number, BOT_PLAYER_ID, botName);
      } else if (choice.type === 'ludo') {
        nextGame = applyLudoRoll(game, BOT_PLAYER_ID, botName);
      } else if (choice.type === 'dots') {
        const edge = choice.payload as { kind: 'h' | 'v'; index: number };
        nextGame = applyDotsEdgeMove(game, edge.kind, edge.index, BOT_PLAYER_ID, botName);
      } else if (choice.type === 'memory') {
        const res = applyMemoryFlipMove(game, choice.payload as number, BOT_PLAYER_ID, botName);
        nextGame = res?.nextGame || null;
      } else if (choice.type === 'rps') {
        nextGame = resolveRpsMove(
          game,
          BOT_PLAYER_ID,
          choice.payload as 'rock' | 'paper' | 'scissors',
          usersById
        );
      } else if (choice.type === 'trivia') {
        nextGame = resolveTriviaMove(game, BOT_PLAYER_ID, choice.payload as number, usersById);
      }

      if (nextGame) {
        if (nextGame.status === 'finished') {
          playGameSfx(nextGame.winnerId === currentUserId ? 'win' : 'lose');
        } else {
          playGameSfx('move');
        }
        void onUpdateMove(message, nextGame);
      }
    }, 650);

    return () => window.clearTimeout(timer);
  }, [
    message,
    game,
    currentUserId,
    memoryFlippedLen,
    rpsKey,
    triviaKey,
    usersById,
    onUpdateMove,
  ]);

  if (!message || !game) return null;

  const [p1, p2] = game.players;
  const isFinished = game.status === 'finished';
  const isMyTurn = game.turnUserId === currentUserId || (p1 === p2 && !game.vsBot);
  const p1Name = getPlayerDisplayName(p1, usersById);
  const p2Name = getPlayerDisplayName(p2, usersById);
  const myName = getPlayerDisplayName(currentUserId, usersById);
  const catalogMeta = GAME_CATALOG.find((g) => g.id === game.gameType);

  const emitOutcomeSfx = (
    next: GameData,
    fallback: 'tap' | 'move' | 'dice' | 'match' | 'score' = 'move'
  ) => {
    if (next.status === 'finished') {
      playGameSfx(next.winnerId === currentUserId ? 'win' : 'lose');
    } else {
      playGameSfx(fallback);
    }
  };

  const handleToggleMute = () => {
    const next = !sfxMuted;
    setSfxMuted(next);
    setGameSfxMuted(next);
    if (!next) playGameSfx('tap');
  };

  const handleXOMove = async (idx: number) => {
    if (isFinished || !isMyTurn) return;
    const next = applyXOMove(game, idx, currentUserId, myName);
    if (!next) return;
    emitOutcomeSfx(next, 'move');
    await onUpdateMove(message, next);
  };

  const handleConnect4Drop = async (col: number) => {
    if (isFinished || !isMyTurn) return;
    const next = applyConnect4Move(game, col, currentUserId, myName);
    if (!next) return;
    emitOutcomeSfx(next, 'move');
    await onUpdateMove(message, next);
  };

  const handleLudoRoll = async () => {
    if (isFinished || !isMyTurn) return;
    const next = applyLudoRoll(game, currentUserId, myName);
    emitOutcomeSfx(next, 'dice');
    await onUpdateMove(message, next);
  };

  const handleDotsEdge = async (kind: 'h' | 'v', index: number) => {
    if (isFinished || !isMyTurn) return;
    const prevScore = game.scores?.[currentUserId] || 0;
    const next = applyDotsEdgeMove(game, kind, index, currentUserId, myName);
    if (!next) return;
    const gained = (next.scores?.[currentUserId] || 0) > prevScore;
    emitOutcomeSfx(next, gained ? 'score' : 'move');
    await onUpdateMove(message, next);
  };

  const handleMemoryFlip = async (cardIndex: number) => {
    if (isFinished || !isMyTurn || memoryFlippedLen >= 2) return;
    const prevScore = game.scores?.[currentUserId] || 0;
    const res = applyMemoryFlipMove(game, cardIndex, currentUserId, myName);
    if (!res) return;
    const matched = (res.nextGame.scores?.[currentUserId] || 0) > prevScore;
    emitOutcomeSfx(res.nextGame, matched ? 'match' : 'tap');
    await onUpdateMove(message, res.nextGame);
  };

  const handleRPSPick = async (choice: 'rock' | 'paper' | 'scissors') => {
    const next = resolveRpsMove(game, currentUserId, choice, usersById);
    if (!next) return;
    emitOutcomeSfx(next, 'tap');
    await onUpdateMove(message, next);
  };

  const handleTriviaPick = async (optIdx: number) => {
    const next = resolveTriviaMove(game, currentUserId, optIdx, usersById);
    if (!next) return;
    emitOutcomeSfx(next, 'score');
    await onUpdateMove(message, next);
  };

  const handleRematch = async () => {
    playGameSfx('tap');
    const nextGame = createInitialGameData({
      gameType: game.gameType,
      p1,
      p2,
      variant: game.variant,
      vsBot: Boolean(game.vsBot),
      botDifficulty: game.botDifficulty || 'pro',
      matchNumber: (game.matchNumber || 1) + 1,
      seriesWins: game.seriesWins || { [p1]: 0, [p2]: 0 },
    });
    nextGame.turnUserId = currentUserId;
    nextGame.lastMoveSummary = `Rematch #${nextGame.matchNumber} started!`;
    await onUpdateMove(message, nextGame);
  };

  const variantLabel =
    game.gameType === 'xo'
      ? game.variant === 'infinite'
        ? 'Infinite 3-Piece'
        : 'Classic 3×3'
      : game.gameType === 'rps'
      ? game.variant === 'bo5'
        ? 'Best of 5'
        : 'Best of 3'
      : null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/15 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-3.5 shadow-2xl max-h-[92dvh] overflow-y-auto"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto" />

        {/* Header */}
        <div className="flex items-center justify-between pb-3 border-b border-white/10 gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-lg">{catalogMeta?.emoji || '🎮'}</span>
              <h3 className="text-sm font-bold text-white tracking-wide truncate">
                {catalogMeta?.title || 'Mini-Game'}
              </h3>
              {variantLabel && (
                <span className="text-[10px] font-bold text-fuchsia-300 shrink-0">
                  · {variantLabel}
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-400 truncate flex items-center gap-1 mt-0.5">
              <span>{p1Name} vs {p2Name}</span>
              {game.vsBot && (
                <Bot className="w-3.5 h-3.5 text-emerald-400 inline shrink-0" />
              )}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleMute}
              title={sfxMuted ? 'Unmute game sound effects' : 'Mute game sound effects'}
              aria-label={sfxMuted ? 'Unmute game sound effects' : 'Mute game sound effects'}
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-zinc-300 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              {sfxMuted ? (
                <VolumeX className="w-4 h-4 text-zinc-500" />
              ) : (
                <Volume2 className="w-4 h-4 text-fuchsia-400" />
              )}
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close game arena"
              className="min-w-[38px] min-h-[38px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Series Scoreboard */}
        <div className="grid grid-cols-3 items-center px-3 py-2 rounded-2xl bg-[#0a0c12] border border-white/10 text-center">
          <div className="min-w-0">
            <div className="text-[10px] text-zinc-400 truncate">{p1Name}</div>
            <div className="text-base font-extrabold text-fuchsia-400 font-mono-num">
              {game.seriesWins?.[p1] || 0}
            </div>
          </div>
          <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500 font-mono-num">
            Match #{game.matchNumber || 1}
          </div>
          <div className="min-w-0">
            <div className="text-[10px] text-zinc-400 truncate">{p2Name}</div>
            <div className="text-base font-extrabold text-cyan-400 font-mono-num">
              {game.seriesWins?.[p2] || 0}
            </div>
          </div>
        </div>

        {/* Status Banner */}
        <div className="px-3.5 py-2.5 rounded-2xl bg-[#0c0e14] border border-white/10 text-xs flex items-center justify-between gap-2">
          {isFinished ? (
            <span className="font-bold text-amber-300 flex items-center gap-1.5 min-w-0 truncate">
              <Trophy className="w-4 h-4 shrink-0" />
              <span className="truncate">
                {game.winnerId === 'draw'
                  ? 'Match Draw!'
                  : `${getPlayerDisplayName(game.winnerId || '', usersById)} Wins!`}
              </span>
            </span>
          ) : (
            <span className={isMyTurn ? 'text-fuchsia-300 font-bold' : 'text-zinc-400'}>
              {game.gameType === 'rps'
                ? `Round ${game.board?.round || 1} — Pick your move`
                : game.gameType === 'trivia'
                ? `Question ${(triviaBoard?.round || 0) + 1} of ${triviaBoard?.questions.length || 5}`
                : isMyTurn
                ? 'Your Turn'
                : game.turnUserId === BOT_PLAYER_ID
                ? 'GupShup Bot is thinking...'
                : `Waiting for ${getPlayerDisplayName(game.turnUserId, usersById)}...`}
            </span>
          )}
          {isFinished && (
            <button
              type="button"
              onClick={handleRematch}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white font-bold flex items-center gap-1 shrink-0 active:scale-95 transition-all"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Rematch</span>
            </button>
          )}
        </div>

        {/* Post-Match Rewards Card */}
        {isFinished && matchReward && matchReward.grantedXp > 0 && (
          <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-fuchsia-500/15 to-violet-500/15 border border-amber-400/35 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5 font-mono-num">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>+{matchReward.grantedXp} XP Earned</span>
                {matchReward.leveledUpTo && (
                  <span className="text-emerald-300">· Level {matchReward.leveledUpTo}!</span>
                )}
                {matchReward.shieldsEarned > 0 && (
                  <span className="text-sky-300 inline-flex items-center gap-0.5">
                    · <Shield className="w-3 h-3" /> +{matchReward.shieldsEarned} Shield
                  </span>
                )}
              </div>
              {(matchReward.newlyUnlockedBadges.length > 0 ||
                matchReward.newlyUnlockedFrames.length > 0 ||
                matchReward.newlyUnlockedThemes.length > 0) && (
                <div className="text-[11px] text-zinc-200 truncate">
                  Unlocked:{' '}
                  {[
                    ...matchReward.newlyUnlockedBadges.map(
                      (id) => REWARD_BADGES.find((b) => b.id === id)?.name || id
                    ),
                    ...matchReward.newlyUnlockedFrames.map(
                      (id) => AVATAR_FRAMES.find((f) => f.id === id)?.name || id
                    ),
                    ...matchReward.newlyUnlockedThemes.map(() => 'New Chat Theme'),
                  ].join(' · ')}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowRewardsHub(true)}
              className="min-h-[34px] px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white shrink-0"
            >
              Rewards
            </button>
          </div>
        )}

        {/* Post-Match Rewards Card */}
        {isFinished && matchReward && matchReward.grantedXp > 0 && (
          <div className="rounded-2xl bg-gradient-to-r from-amber-500/15 via-fuchsia-500/15 to-violet-500/15 border border-amber-400/35 px-3.5 py-2.5 flex items-center justify-between gap-2">
            <div className="min-w-0 space-y-0.5">
              <div className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5 font-mono-num">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>+{matchReward.grantedXp} XP Earned</span>
                {matchReward.leveledUpTo && (
                  <span className="text-emerald-300">· Level {matchReward.leveledUpTo}!</span>
                )}
                {matchReward.shieldsEarned > 0 && (
                  <span className="text-sky-300 inline-flex items-center gap-0.5">
                    · <Shield className="w-3 h-3" /> +{matchReward.shieldsEarned} Shield
                  </span>
                )}
              </div>
              {(matchReward.newlyUnlockedBadges.length > 0 ||
                matchReward.newlyUnlockedFrames.length > 0 ||
                matchReward.newlyUnlockedThemes.length > 0) && (
                <div className="text-[11px] text-zinc-200 truncate">
                  Unlocked:{' '}
                  {[
                    ...matchReward.newlyUnlockedBadges.map(
                      (id) => REWARD_BADGES.find((b) => b.id === id)?.name || id
                    ),
                    ...matchReward.newlyUnlockedFrames.map(
                      (id) => AVATAR_FRAMES.find((f) => f.id === id)?.name || id
                    ),
                    ...matchReward.newlyUnlockedThemes.map(() => 'New Chat Theme'),
                  ].join(' · ')}
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowRewardsHub(true)}
              className="min-h-[34px] px-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white shrink-0"
            >
              Rewards
            </button>
          </div>
        )}

        {/* 1. XO Board (Classic + Infinite 3-Piece) */}
        {game.gameType === 'xo' &&
          (() => {
            const isInfinite = game.variant === 'infinite' && !Array.isArray(game.board);
            const cells: (string | null)[] = isInfinite
              ? game.board.cells
              : (game.board as (string | null)[]);
            const turnSymbol = game.turnUserId === p1 ? 'X' : 'O';
            const queue = isInfinite ? ((game.board.history?.[turnSymbol] as number[]) || []) : [];
            const nextVanishIdx =
              isInfinite && !isFinished && queue.length >= 3 ? queue[0] : -1;
            const winSet = new Set((game.winningCells || []).map(Number));

            return (
              <div className="space-y-2 py-1">
                <div className="grid grid-cols-3 gap-2.5 max-w-[260px] mx-auto">
                  {cells.map((cell, idx) => {
                    const isWinCell = winSet.has(idx);
                    const willVanish = idx === nextVanishIdx;
                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={Boolean(cell) || isFinished || !isMyTurn}
                        onClick={() => handleXOMove(idx)}
                        className={`aspect-square rounded-2xl border text-3xl font-extrabold flex items-center justify-center transition-all disabled:opacity-95 ${
                          isWinCell
                            ? 'bg-emerald-500/20 border-emerald-400 shadow-[0_0_16px_rgba(52,211,153,0.35)]'
                            : willVanish
                            ? 'bg-amber-500/10 border-amber-400/50 border-dashed opacity-70'
                            : 'bg-[#0c0e14] border-white/10 hover:border-fuchsia-400/50'
                        }`}
                      >
                        <span className={cell === 'X' ? 'text-fuchsia-400' : 'text-cyan-400'}>
                          {cell}
                        </span>
                      </button>
                    );
                  })}
                </div>
                {isInfinite && (
                  <p className="text-center text-[11px] text-zinc-400">
                    {nextVanishIdx !== -1
                      ? 'Dashed piece vanishes on your next move!'
                      : 'Max 3 pieces each — zero draws!'}
                  </p>
                )}
              </div>
            );
          })()}

        {/* 2. Connect 4 Board */}
        {game.gameType === 'connect4' &&
          (() => {
            const winSet = new Set(game.winningCells || []);
            return (
              <div className="space-y-2">
                <div className="grid grid-cols-7 gap-1.5 p-2.5 rounded-2xl bg-[#0c0e14] border border-white/10">
                  {(game.board as (string | null)[][]).map((row, rIdx) =>
                    row.map((cell, cIdx) => {
                      const isWin = winSet.has(`${rIdx}-${cIdx}`);
                      return (
                        <button
                          key={`${rIdx}-${cIdx}`}
                          type="button"
                          disabled={isFinished || !isMyTurn}
                          onClick={() => handleConnect4Drop(cIdx)}
                          className={`aspect-square rounded-full bg-[#1a1d2b] border flex items-center justify-center transition-all ${
                            isWin
                              ? 'border-emerald-400 ring-2 ring-emerald-400/60'
                              : 'border-white/10 hover:border-white/30'
                          }`}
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
                      );
                    })
                  )}
                </div>
              </div>
            );
          })()}

        {/* 3. Dots & Boxes (4x4 dots / 3x3 boxes) */}
        {game.gameType === 'dots' &&
          (() => {
            const board = game.board as DotsBoardState;
            const s = board.size;
            const gridDim = s * 2 + 1;
            const p1Initial = p1Name.slice(0, 1).toUpperCase();
            const p2Initial = p2Name.slice(0, 1).toUpperCase();

            return (
              <div className="space-y-3 py-1">
                <div className="flex items-center justify-between text-xs font-bold px-2">
                  <span className="text-fuchsia-300 font-mono-num">
                    {p1Name}: {game.scores?.[p1] || 0} boxes
                  </span>
                  <span className="text-cyan-300 font-mono-num">
                    {p2Name}: {game.scores?.[p2] || 0} boxes
                  </span>
                </div>

                <div
                  className="mx-auto max-w-[290px] grid items-center justify-items-center"
                  style={{
                    gridTemplateColumns: '16px 1fr 16px 1fr 16px 1fr 16px',
                    gridTemplateRows: '16px 64px 16px 64px 16px 64px 16px',
                  }}
                >
                  {Array.from({ length: gridDim * gridDim }, (_, cellIdx) => {
                    const r = Math.floor(cellIdx / gridDim);
                    const c = cellIdx % gridDim;
                    const evenR = r % 2 === 0;
                    const evenC = c % 2 === 0;

                    if (evenR && evenC) {
                      return (
                        <span
                          key={cellIdx}
                          className="w-3 h-3 rounded-full bg-white/85 shadow-sm"
                        />
                      );
                    }

                    if (evenR && !evenC) {
                      const edgeIdx = (r / 2) * s + (c - 1) / 2;
                      const owner = board.hEdges[edgeIdx];
                      return (
                        <button
                          key={cellIdx}
                          type="button"
                          disabled={Boolean(owner) || isFinished || !isMyTurn}
                          onClick={() => handleDotsEdge('h', edgeIdx)}
                          aria-label={`Horizontal line ${edgeIdx + 1}`}
                          className="w-full h-9 flex items-center justify-center group focus:outline-none"
                        >
                          <span
                            className={`w-full h-2 rounded-full transition-colors ${
                              owner === p1
                                ? 'bg-fuchsia-500 shadow-[0_0_8px_rgba(217,70,239,0.5)]'
                                : owner === p2
                                ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]'
                                : 'bg-white/10 group-hover:bg-white/30'
                            }`}
                          />
                        </button>
                      );
                    }

                    if (!evenR && evenC) {
                      const edgeIdx = ((r - 1) / 2) * (s + 1) + c / 2;
                      const owner = board.vEdges[edgeIdx];
                      return (
                        <button
                          key={cellIdx}
                          type="button"
                          disabled={Boolean(owner) || isFinished || !isMyTurn}
                          onClick={() => handleDotsEdge('v', edgeIdx)}
                          aria-label={`Vertical line ${edgeIdx + 1}`}
                          className="w-9 h-full flex items-center justify-center group focus:outline-none"
                        >
                          <span
                            className={`h-full w-2 rounded-full transition-colors ${
                              owner === p1
                                ? 'bg-fuchsia-500 shadow-[0_0_8px_rgba(217,70,239,0.5)]'
                                : owner === p2
                                ? 'bg-cyan-400 shadow-[0_0_8px_rgba(34,211,238,0.5)]'
                                : 'bg-white/10 group-hover:bg-white/30'
                            }`}
                          />
                        </button>
                      );
                    }

                    const boxIdx = ((r - 1) / 2) * s + (c - 1) / 2;
                    const boxOwner = board.boxes[boxIdx];
                    return (
                      <div
                        key={cellIdx}
                        className={`w-full h-full rounded-xl flex items-center justify-center text-sm font-extrabold transition-all ${
                          boxOwner === p1
                            ? 'bg-fuchsia-500/25 border border-fuchsia-400/40 text-fuchsia-200'
                            : boxOwner === p2
                            ? 'bg-cyan-500/25 border border-cyan-400/40 text-cyan-200'
                            : 'bg-white/[0.02]'
                        }`}
                      >
                        {boxOwner === p1 ? p1Initial : boxOwner === p2 ? p2Initial : ''}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}

        {/* 4. Memory Pairs Duel (4x4) */}
        {game.gameType === 'memory' &&
          memoryBoard && (
            <div className="space-y-3 py-1">
              <div className="flex items-center justify-between text-xs font-bold px-2">
                <span className="text-fuchsia-300 font-mono-num">
                  {p1Name}: {game.scores?.[p1] || 0} pairs
                </span>
                <span className="text-cyan-300 font-mono-num">
                  {p2Name}: {game.scores?.[p2] || 0} pairs
                </span>
              </div>

              <div className="grid grid-cols-4 gap-2 max-w-[296px] mx-auto">
                {memoryBoard.cards.map((card, idx) => {
                  const isFlipped = memoryBoard.flipped.includes(idx);
                  const isMatched = Boolean(card.matchedBy);
                  const revealed = isFlipped || isMatched;
                  return (
                    <button
                      key={card.id}
                      type="button"
                      disabled={revealed || isFinished || !isMyTurn || memoryFlippedLen >= 2}
                      onClick={() => handleMemoryFlip(idx)}
                      className={`aspect-square rounded-2xl border text-2xl font-extrabold flex items-center justify-center transition-all active:scale-95 ${
                        isMatched
                          ? card.matchedBy === p1
                            ? 'bg-fuchsia-500/20 border-fuchsia-400/50'
                            : 'bg-cyan-500/20 border-cyan-400/50'
                          : isFlipped
                          ? 'bg-violet-600/30 border-violet-400'
                          : 'bg-[#0c0e14] border-white/10 hover:border-fuchsia-400/45 text-zinc-500'
                      }`}
                    >
                      {revealed ? card.emoji : '?'}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

        {/* 5. Speed Trivia (5 Rounds) */}
        {game.gameType === 'trivia' &&
          triviaBoard &&
          (() => {
            const currentQ = triviaBoard.questions[triviaBoard.round];
            const myPick = triviaBoard.picks?.[currentUserId];
            const lastHistory = triviaBoard.history?.[triviaBoard.history.length - 1];

            return (
              <div className="space-y-3 py-1">
                <div className="flex items-center justify-between text-xs font-bold px-2">
                  <span className="text-fuchsia-300 font-mono-num">
                    {p1Name}: {game.scores?.[p1] || 0} pts
                  </span>
                  <span className="text-cyan-300 font-mono-num">
                    {p2Name}: {game.scores?.[p2] || 0} pts
                  </span>
                </div>

                {!isFinished && currentQ ? (
                  <div className="rounded-2xl bg-[#0c0e14] border border-white/10 p-4 space-y-3">
                    <div className="flex items-center justify-between text-[11px] font-bold">
                      <span className="text-amber-400 uppercase tracking-wider">
                        {currentQ.category}
                      </span>
                      <span className="text-zinc-400 font-mono-num">
                        {triviaBoard.round + 1}/{triviaBoard.questions.length}
                      </span>
                    </div>
                    <h4 className="text-sm font-bold text-white leading-snug">
                      {currentQ.question}
                    </h4>

                    <div className="space-y-2">
                      {currentQ.options.map((opt, idx) => {
                        const pickedThis = myPick === idx;
                        const locked = myPick !== null && myPick !== undefined;
                        return (
                          <button
                            key={idx}
                            type="button"
                            disabled={locked || isFinished}
                            onClick={() => handleTriviaPick(idx)}
                            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl border text-left text-xs font-semibold flex items-center justify-between gap-2 transition-all active:scale-[0.99] ${
                              pickedThis
                                ? 'bg-violet-600/30 border-violet-400 text-white'
                                : locked
                                ? 'bg-white/[0.02] border-white/5 text-zinc-500'
                                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-zinc-100'
                            }`}
                          >
                            <span>{opt}</span>
                            {pickedThis && <Check className="w-4 h-4 text-fuchsia-300 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>

                    {myPick !== null && myPick !== undefined && (
                      <div className="text-[11px] text-center text-emerald-300 font-semibold">
                        Answer locked! Waiting for opponent...
                      </div>
                    )}
                  </div>
                ) : null}

                {lastHistory && (
                  <div className="rounded-xl bg-white/[0.03] border border-white/10 p-2.5 text-[11px] text-zinc-300 space-y-1">
                    <div className="font-bold text-zinc-400">
                      {isFinished ? 'Round 5 Answer' : 'Previous Round Answer'}
                    </div>
                    <div className="text-white font-semibold truncate">{lastHistory.question}</div>
                    <div className="flex items-center justify-between text-[10px]">
                      <span className="text-emerald-400 font-bold">
                        ✓ {triviaBoard.questions[triviaBoard.history.length - 1]?.options[lastHistory.correctIndex]}
                      </span>
                      <span className="text-zinc-400 font-mono-num">
                        {lastHistory.picks[p1] === lastHistory.correctIndex ? 'P1 ✓' : 'P1 ✕'} ·{' '}
                        {lastHistory.picks[p2] === lastHistory.correctIndex ? 'P2 ✓' : 'P2 ✕'}
                      </span>
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

        {/* 6. Ludo Boost Dash (Visual 20-tile board) */}
        {game.gameType === 'ludo' &&
          (() => {
            const p1Pos = Number(game.board?.[p1] || 0);
            const p2Pos = Number(game.board?.[p2] || 0);
            return (
              <div className="space-y-3.5 py-1">
                <div className="grid grid-cols-5 gap-1.5">
                  {Array.from({ length: 20 }, (_, i) => {
                    const tile = i + 1;
                    const special = LUDO_BOOST_TILES[tile];
                    const hasP1 = p1Pos === tile;
                    const hasP2 = p2Pos === tile;
                    return (
                      <div
                        key={tile}
                        className={`relative min-h-[44px] rounded-xl border p-1 flex flex-col items-center justify-between text-[10px] font-mono-num ${
                          tile === 20
                            ? 'bg-amber-500/20 border-amber-400/50 text-amber-200'
                            : special
                            ? special.delta > 0
                              ? 'bg-emerald-500/15 border-emerald-400/35 text-emerald-200'
                              : 'bg-rose-500/15 border-rose-400/35 text-rose-200'
                            : 'bg-[#0c0e14] border-white/10 text-zinc-500'
                        }`}
                      >
                        <div className="w-full flex items-center justify-between">
                          <span>{tile}</span>
                          {tile === 20 ? (
                            <span>🏁</span>
                          ) : special ? (
                            <span>{special.emoji}</span>
                          ) : null}
                        </div>
                        <div className="flex items-center gap-1 min-h-[14px]">
                          {hasP1 && (
                            <span
                              title={p1Name}
                              className="w-3.5 h-3.5 rounded-full bg-fuchsia-500 border border-white text-[8px] text-white font-bold flex items-center justify-center"
                            >
                              1
                            </span>
                          )}
                          {hasP2 && (
                            <span
                              title={p2Name}
                              className="w-3.5 h-3.5 rounded-full bg-cyan-400 border border-white text-[8px] text-black font-bold flex items-center justify-center"
                            >
                              2
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between text-[11px] font-semibold px-1">
                  <span className="text-fuchsia-300 font-mono-num">
                    ● {p1Name}: {p1Pos}/20
                  </span>
                  <span className="text-cyan-300 font-mono-num">
                    ● {p2Name}: {p2Pos}/20
                  </span>
                </div>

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
            );
          })()}

        {/* 7. Rock Paper Scissors */}
        {game.gameType === 'rps' &&
          (() => {
            const history = (game.board?.history || []) as {
              round: number;
              c1: string;
              c2: string;
              winner: string | 'tie';
            }[];
            const rpsIcon = (m: string) => (m === 'rock' ? '🪨' : m === 'paper' ? '📄' : '✂️');
            return (
              <div className="space-y-4 py-1">
                <div className="flex items-center justify-around p-3 rounded-2xl bg-[#0c0e14] border border-white/10 text-center">
                  <div>
                    <div className="text-xs text-zinc-400">{p1Name}</div>
                    <div className="text-2xl font-extrabold text-fuchsia-400 font-mono-num">
                      {game.scores?.[p1] || 0}
                    </div>
                  </div>
                  <div className="text-xs font-bold text-zinc-500">
                    {game.variant === 'bo5' ? 'BEST OF 5' : 'BEST OF 3'}
                  </div>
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
                        <span className="text-2xl">{rpsIcon(move)}</span>
                        <span className="text-xs font-semibold capitalize text-white">{move}</span>
                      </button>
                    ))}
                  </div>
                )}

                {history.length > 0 && (
                  <div className="space-y-1">
                    <div className="text-[10px] font-bold uppercase tracking-wider text-zinc-500">
                      Round History
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {history.map((h) => (
                        <span
                          key={h.round}
                          className="px-2 py-1 rounded-lg bg-white/[0.04] border border-white/10 text-[11px] font-mono-num text-zinc-300"
                        >
                          R{h.round}: {rpsIcon(h.c1)} vs {rpsIcon(h.c2)}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            );
          })()}

        {game.lastMoveSummary && (
          <div className="text-center text-xs text-zinc-400">{game.lastMoveSummary}</div>
        )}
      </div>

      <RewardsHubModal isOpen={showRewardsHub} onClose={() => setShowRewardsHub(false)} />
    </div>
  );
}
