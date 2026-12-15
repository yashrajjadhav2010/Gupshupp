import { GameData, GameType, GameVariant, UserProfile } from '../types';

export const BOT_PLAYER_ID = 'gupshup_bot';

export const GAME_CATALOG: {
  id: GameType;
  title: string;
  shortTitle: string;
  category: 'strategy' | 'party' | 'brain';
  desc: string;
  emoji: string;
  accent: string;
  variants?: { id: GameVariant; label: string; hint: string }[];
}[] = [
  {
    id: 'xo',
    title: 'Tic-Tac-Toe Pro',
    shortTitle: 'Tic-Tac-Toe',
    category: 'strategy',
    desc: 'Classic 3×3 or Infinite 3-Piece (oldest piece vanishes on move 4!)',
    emoji: '❌⭕',
    accent: 'from-violet-600/25 to-fuchsia-600/25 border-violet-500/35',
    variants: [
      { id: 'infinite', label: 'Infinite 3-Piece', hint: 'No draws — 4th move vanishes oldest' },
      { id: 'classic', label: 'Classic 3×3', hint: 'Traditional 3-in-a-row' },
    ],
  },
  {
    id: 'connect4',
    title: 'Connect 4 Arena',
    shortTitle: 'Connect 4',
    category: 'strategy',
    desc: 'Drop discs into 7 columns & glow-connect 4 in any direction',
    emoji: '🔴🟡',
    accent: 'from-rose-600/25 to-amber-500/25 border-rose-500/35',
  },
  {
    id: 'dots',
    title: 'Dots & Boxes (4×4)',
    shortTitle: 'Dots & Boxes',
    category: 'strategy',
    desc: 'Claim lines between dots — finish a square to score & move again!',
    emoji: '🟦🟥',
    accent: 'from-indigo-600/25 to-cyan-500/25 border-indigo-500/35',
  },
  {
    id: 'memory',
    title: 'Memory Pairs Duel',
    shortTitle: 'Memory Match',
    category: 'brain',
    desc: 'Flip matching pairs on a 4×4 deck — find a pair to keep your turn',
    emoji: '🧠🃏',
    accent: 'from-fuchsia-600/25 to-pink-500/25 border-fuchsia-500/35',
  },
  {
    id: 'trivia',
    title: 'Speed Trivia (5 Rounds)',
    shortTitle: 'Speed Trivia',
    category: 'brain',
    desc: 'Pop culture, music, movies & tech — both pick, instant reveal!',
    emoji: '⚡❓',
    accent: 'from-amber-500/25 to-orange-600/25 border-amber-500/35',
  },
  {
    id: 'ludo',
    title: 'Ludo Boost Dash',
    shortTitle: 'Ludo Dash',
    category: 'party',
    desc: '20-tile board with 🚀 Boost Pads, 🕳️ Trap Tiles & Roll-6 bonus turns',
    emoji: '🎲',
    accent: 'from-emerald-600/25 to-teal-500/25 border-emerald-500/35',
  },
  {
    id: 'rps',
    title: 'Rock Paper Scissors',
    shortTitle: 'RPS Duel',
    category: 'party',
    desc: 'Secret pick showdown with round log (Best of 3 or Best of 5)',
    emoji: '🪨📄✂️',
    accent: 'from-sky-600/25 to-blue-600/25 border-sky-500/35',
    variants: [
      { id: 'bo3', label: 'Best of 3', hint: 'First to 2 wins' },
      { id: 'bo5', label: 'Best of 5', hint: 'First to 3 wins' },
    ],
  },
];

export interface TriviaQuestion {
  id: string;
  category: string;
  question: string;
  options: [string, string, string, string];
  correctIndex: number;
}

export const TRIVIA_BANK: TriviaQuestion[] = [
  {
    id: 'tq1',
    category: 'Music',
    question: 'Which album is the best-selling studio album of all time worldwide?',
    options: ['Back in Black', 'Thriller', 'The Dark Side of the Moon', 'Rumours'],
    correctIndex: 1,
  },
  {
    id: 'tq2',
    category: 'Movies',
    question: 'In "Inception", what object does Cobb use as his spinning totem?',
    options: ['A silver coin', 'A brass key', 'A spinning top', 'A loaded die'],
    correctIndex: 2,
  },
  {
    id: 'tq3',
    category: 'Tech',
    question: 'What does "HTTP" stand for on the web?',
    options: [
      'HyperText Transfer Protocol',
      'High Throughput Transmission Path',
      'Hyperlink Transport Terminal Process',
      'Hosted Text Transfer Port',
    ],
    correctIndex: 0,
  },
  {
    id: 'tq4',
    category: 'Geography',
    question: 'Which country has the longest coastline in the world?',
    options: ['Russia', 'Indonesia', 'Canada', 'Australia'],
    correctIndex: 2,
  },
  {
    id: 'tq5',
    category: 'Science',
    question: 'Which planet in our solar system has the most confirmed moons?',
    options: ['Jupiter', 'Saturn', 'Uranus', 'Neptune'],
    correctIndex: 1,
  },
  {
    id: 'tq6',
    category: 'Pop Culture',
    question: 'What fictional city is Batman sworn to protect?',
    options: ['Metropolis', 'Star City', 'Gotham City', 'Central City'],
    correctIndex: 2,
  },
  {
    id: 'tq7',
    category: 'Food',
    question: 'What is the main ingredient in traditional Japanese miso soup?',
    options: ['Fermented soybean paste', 'Seaweed broth', 'Rice vinegar', 'Sesame oil'],
    correctIndex: 0,
  },
  {
    id: 'tq8',
    category: 'Gaming',
    question: 'Which retro video game character was originally named "Jumpman"?',
    options: ['Sonic', 'Mario', 'Pac-Man', 'Link'],
    correctIndex: 1,
  },
  {
    id: 'tq9',
    category: 'Music',
    question: 'How many strings does a standard concert violin have?',
    options: ['4', '5', '6', '8'],
    correctIndex: 0,
  },
  {
    id: 'tq10',
    category: 'Space',
    question: 'What is the closest star to Earth after the Sun?',
    options: ['Sirius', 'Betelgeuse', 'Proxima Centauri', 'Vega'],
    correctIndex: 2,
  },
  {
    id: 'tq11',
    category: 'Movies',
    question: 'Which animated studio created "Spirited Away"?',
    options: ['Pixar', 'Studio Ghibli', 'DreamWorks', 'Kyoto Animation'],
    correctIndex: 1,
  },
  {
    id: 'tq12',
    category: 'Science',
    question: 'What chemical element has the symbol "Au"?',
    options: ['Silver', 'Argon', 'Gold', 'Aluminum'],
    correctIndex: 2,
  },
];

export const LUDO_BOOST_TILES: Record<number, { delta: number; label: string; emoji: string }> = {
  4: { delta: 3, label: 'Turbo Boost +3', emoji: '🚀' },
  9: { delta: -2, label: 'Slip Trap -2', emoji: '🕳️' },
  12: { delta: 3, label: 'Star Jump +3', emoji: '⚡' },
  16: { delta: -3, label: 'Plot Twist -3', emoji: '🌀' },
};

const MEMORY_EMOJIS = ['🎧', '🔥', '🚀', '💎', '🦊', '⚡', '🌙', '🍓'];

export interface MemoryDeckCard {
  id: number;
  emoji: string;
  matchedBy: string | null;
}

export interface MemoryBoardState {
  cards: MemoryDeckCard[];
  flipped: number[];
  seenByBot?: Record<number, string>;
}

export interface DotsBoardState {
  size: number; // 3x3 boxes (4x4 dots) -> fast & crisp on mobile
  hEdges: (string | null)[]; // size * (size + 1)
  vEdges: (string | null)[]; // (size + 1) * size
  boxes: (string | null)[]; // size * size
}

export interface TriviaBoardState {
  round: number;
  questions: TriviaQuestion[];
  picks: Record<string, number | null>;
  history: {
    question: string;
    correctIndex: number;
    picks: Record<string, number>;
  }[];
}

export function getPlayerDisplayName(
  playerId: string,
  usersById: Record<string, UserProfile>
): string {
  if (playerId === BOT_PLAYER_ID) return 'GupShup Bot';
  return usersById[playerId]?.display_name || 'Player';
}

export function buildFreshBoard(
  gameType: GameType,
  p1: string,
  p2: string,
  variant?: GameVariant
): { board: any; rpsChoices?: Record<string, 'rock' | 'paper' | 'scissors' | null> } {
  if (gameType === 'xo') {
    if (variant === 'infinite') {
      return {
        board: {
          cells: Array(9).fill(null) as (string | null)[],
          history: { X: [] as number[], O: [] as number[] },
        },
      };
    }
    return { board: Array(9).fill(null) };
  }
  if (gameType === 'connect4') {
    return { board: Array.from({ length: 6 }, () => Array(7).fill(null)) };
  }
  if (gameType === 'ludo') {
    return { board: { [p1]: 0, [p2]: 0, lastRoll: null, lastEvent: null } };
  }
  if (gameType === 'rps') {
    return {
      board: { round: 1, history: [] as { round: number; c1: string; c2: string; winner: string | 'tie' }[] },
      rpsChoices: { [p1]: null, [p2]: null },
    };
  }
  if (gameType === 'memory') {
    const deck = [...MEMORY_EMOJIS, ...MEMORY_EMOJIS]
      .sort(() => Math.random() - 0.5)
      .map((emoji, idx) => ({ id: idx, emoji, matchedBy: null }));
    return {
      board: {
        cards: deck,
        flipped: [],
        seenByBot: {},
      } satisfies MemoryBoardState,
    };
  }
  if (gameType === 'dots') {
    const size = 3; // 3x3 boxes (9 total) — decisive, zero boredom, great on touch screens
    return {
      board: {
        size,
        hEdges: Array(size * (size + 1)).fill(null),
        vEdges: Array((size + 1) * size).fill(null),
        boxes: Array(size * size).fill(null),
      } satisfies DotsBoardState,
    };
  }
  // trivia
  const shuffled = [...TRIVIA_BANK].sort(() => Math.random() - 0.5).slice(0, 5);
  return {
    board: {
      round: 0,
      questions: shuffled,
      picks: { [p1]: null, [p2]: null },
      history: [],
    } satisfies TriviaBoardState,
  };
}

export function createInitialGameData(params: {
  gameType: GameType;
  p1: string;
  p2: string;
  variant?: GameVariant;
  vsBot?: boolean;
  botDifficulty?: 'casual' | 'pro';
  matchNumber?: number;
  seriesWins?: Record<string, number>;
}): GameData {
  const { gameType, p1, p2, variant, vsBot = false, botDifficulty = 'pro' } = params;
  const { board, rpsChoices } = buildFreshBoard(gameType, p1, p2, variant);
  return {
    gameType,
    status: 'active',
    players: [p1, p2],
    turnUserId: p1,
    winnerId: null,
    board,
    rpsChoices,
    scores: { [p1]: 0, [p2]: 0 },
    seriesWins: params.seriesWins || { [p1]: 0, [p2]: 0 },
    matchNumber: params.matchNumber || 1,
    variant: variant || (gameType === 'xo' ? 'infinite' : gameType === 'rps' ? 'bo3' : 'classic'),
    vsBot,
    botDifficulty,
    winningCells: [],
    moveCount: 0,
    lastMoveSummary: vsBot ? 'Solo vs GupShup Bot started!' : 'Match started!',
  };
}

export function checkXOWinnerWithLine(
  cells: (string | null)[]
): { result: string | 'draw' | null; line: number[] } {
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
  for (const line of lines) {
    const [a, b, c] = line;
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
      return { result: cells[a], line };
    }
  }
  if (cells.every((cell) => cell !== null)) return { result: 'draw', line: [] };
  return { result: null, line: [] };
}

export function checkConnect4WinnerWithLine(
  grid: (string | null)[][]
): { result: string | 'draw' | null; line: string[] } {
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
        const coords: string[] = [`${r}-${c}`];
        for (let step = 1; step < 4; step++) {
          const nr = r + dr * step;
          const nc = c + dc * step;
          if (nr >= 0 && nr < rows && nc >= 0 && nc < cols && grid[nr][nc] === p) {
            coords.push(`${nr}-${nc}`);
          }
        }
        if (coords.length === 4) return { result: p, line: coords };
      }
    }
  }
  if (grid[0].every((cell) => cell !== null)) return { result: 'draw', line: [] };
  return { result: null, line: [] };
}

export function countBoxEdges(board: DotsBoardState, boxRow: number, boxCol: number): number {
  const s = board.size;
  const top = board.hEdges[boxRow * s + boxCol];
  const bottom = board.hEdges[(boxRow + 1) * s + boxCol];
  const left = board.vEdges[boxRow * (s + 1) + boxCol];
  const right = board.vEdges[boxRow * (s + 1) + boxCol + 1];
  return [top, bottom, left, right].filter(Boolean).length;
}

export function applyXOMove(
  game: GameData,
  idx: number,
  actorId: string,
  actorName: string
): GameData | null {
  if (game.status === 'finished') return null;
  const [p1, p2] = game.players;
  const otherId = actorId === p1 ? p2 : p1;
  const isInfinite = game.variant === 'infinite' && !Array.isArray(game.board);
  const cells: (string | null)[] = isInfinite
    ? [...(game.board.cells as (string | null)[])]
    : [...(game.board as (string | null)[])];

  if (cells[idx] !== null) return null;

  const symbol = actorId === p1 ? 'X' : 'O';
  let nextBoard: any;
  let vanishedMsg = '';

  if (isInfinite) {
    const prevHist = game.board.history || { X: [], O: [] };
    const myQueue = [...((prevHist[symbol] as number[]) || [])];
    if (myQueue.length >= 3) {
      const removedIdx = myQueue.shift()!;
      cells[removedIdx] = null;
      vanishedMsg = ' (oldest piece vanished)';
    }
    myQueue.push(idx);
    cells[idx] = symbol;
    nextBoard = {
      cells,
      history: { ...prevHist, [symbol]: myQueue },
    };
  } else {
    cells[idx] = symbol;
    nextBoard = cells;
  }

  const { result, line } = checkXOWinnerWithLine(cells);
  const winnerId =
    result === 'draw' ? 'draw' : result === 'X' ? p1 : result === 'O' ? p2 : null;
  const nextSeries = { ...(game.seriesWins || { [p1]: 0, [p2]: 0 }) };
  if (winnerId && winnerId !== 'draw') {
    nextSeries[winnerId] = (nextSeries[winnerId] || 0) + 1;
  }

  return {
    ...game,
    board: nextBoard,
    status: winnerId ? 'finished' : 'active',
    winnerId,
    winningCells: line.map(String),
    seriesWins: nextSeries,
    moveCount: (game.moveCount || 0) + 1,
    turnUserId: winnerId ? actorId : otherId,
    lastMoveSummary: winnerId
      ? winnerId === 'draw'
        ? 'XO ended in a draw!'
        : `${actorName} won Tic-Tac-Toe!`
      : `${actorName} placed ${symbol}${vanishedMsg}`,
  };
}

export function applyConnect4Move(
  game: GameData,
  col: number,
  actorId: string,
  actorName: string
): GameData | null {
  if (game.status === 'finished') return null;
  const [p1, p2] = game.players;
  const otherId = actorId === p1 ? p2 : p1;
  const grid = (game.board as (string | null)[][]).map((row) => [...row]);
  let targetRow = -1;
  for (let r = 5; r >= 0; r--) {
    if (grid[r][col] === null) {
      targetRow = r;
      break;
    }
  }
  if (targetRow === -1) return null;

  const disc = actorId === p1 ? 'R' : 'Y';
  grid[targetRow][col] = disc;
  const { result, line } = checkConnect4WinnerWithLine(grid);
  const winnerId =
    result === 'draw' ? 'draw' : result === 'R' ? p1 : result === 'Y' ? p2 : null;
  const nextSeries = { ...(game.seriesWins || { [p1]: 0, [p2]: 0 }) };
  if (winnerId && winnerId !== 'draw') {
    nextSeries[winnerId] = (nextSeries[winnerId] || 0) + 1;
  }

  return {
    ...game,
    board: grid,
    status: winnerId ? 'finished' : 'active',
    winnerId,
    winningCells: line,
    seriesWins: nextSeries,
    moveCount: (game.moveCount || 0) + 1,
    turnUserId: winnerId ? actorId : otherId,
    lastMoveSummary: winnerId
      ? winnerId === 'draw'
        ? 'Connect 4 Draw!'
        : `${actorName} connected 4!`
      : `${actorName} dropped in column ${col + 1}`,
  };
}

export function applyLudoRoll(game: GameData, actorId: string, actorName: string): GameData {
  const [p1, p2] = game.players;
  const otherId = actorId === p1 ? p2 : p1;
  const roll = Math.floor(Math.random() * 6) + 1;
  const board = { ...(game.board as Record<string, any>) };
  const prevPos = Number(board[actorId] || 0);
  let nextPos = Math.min(20, prevPos + roll);
  let eventLabel: string | null = null;

  const special = LUDO_BOOST_TILES[nextPos];
  if (special && nextPos < 20) {
    nextPos = Math.max(0, Math.min(20, nextPos + special.delta));
    eventLabel = `${special.emoji} ${special.label}`;
  }

  board[actorId] = nextPos;
  board.lastRoll = roll;
  board.lastEvent = eventLabel;

  const won = nextPos >= 20;
  const nextSeries = { ...(game.seriesWins || { [p1]: 0, [p2]: 0 }) };
  if (won) {
    nextSeries[actorId] = (nextSeries[actorId] || 0) + 1;
  }

  return {
    ...game,
    board,
    status: won ? 'finished' : 'active',
    winnerId: won ? actorId : null,
    seriesWins: nextSeries,
    moveCount: (game.moveCount || 0) + 1,
    turnUserId: roll === 6 && !won ? actorId : otherId,
    lastMoveSummary: won
      ? `${actorName} rolled ${roll} and reached tile 20!`
      : eventLabel
      ? `${actorName} rolled ${roll} · ${eventLabel} (tile ${nextPos}/20)`
      : roll === 6
      ? `${actorName} rolled a 6! Bonus turn (tile ${nextPos}/20)`
      : `${actorName} rolled ${roll} (tile ${nextPos}/20)`,
  };
}

export function applyDotsEdgeMove(
  game: GameData,
  kind: 'h' | 'v',
  edgeIndex: number,
  actorId: string,
  actorName: string
): GameData | null {
  if (game.status === 'finished') return null;
  const [p1, p2] = game.players;
  const otherId = actorId === p1 ? p2 : p1;
  const board = game.board as DotsBoardState;
  const hEdges = [...board.hEdges];
  const vEdges = [...board.vEdges];
  const boxes = [...board.boxes];

  if (kind === 'h') {
    if (hEdges[edgeIndex]) return null;
    hEdges[edgeIndex] = actorId;
  } else {
    if (vEdges[edgeIndex]) return null;
    vEdges[edgeIndex] = actorId;
  }

  const nextState: DotsBoardState = {
    size: board.size,
    hEdges,
    vEdges,
    boxes,
  };

  let claimedCount = 0;
  for (let r = 0; r < board.size; r++) {
    for (let c = 0; c < board.size; c++) {
      const boxIdx = r * board.size + c;
      if (!boxes[boxIdx] && countBoxEdges(nextState, r, c) === 4) {
        boxes[boxIdx] = actorId;
        claimedCount++;
      }
    }
  }

  const scores = { [p1]: 0, [p2]: 0 };
  for (const owner of boxes) {
    if (owner === p1) scores[p1]++;
    else if (owner === p2) scores[p2]++;
  }

  const allDone = boxes.every((b) => b !== null);
  let winnerId: string | 'draw' | null = null;
  if (allDone) {
    if (scores[p1] === scores[p2]) winnerId = 'draw';
    else winnerId = scores[p1] > scores[p2] ? p1 : p2;
  }

  const nextSeries = { ...(game.seriesWins || { [p1]: 0, [p2]: 0 }) };
  if (winnerId && winnerId !== 'draw') {
    nextSeries[winnerId] = (nextSeries[winnerId] || 0) + 1;
  }

  return {
    ...game,
    board: nextState,
    scores,
    status: allDone ? 'finished' : 'active',
    winnerId,
    seriesWins: nextSeries,
    moveCount: (game.moveCount || 0) + 1,
    turnUserId: allDone ? actorId : claimedCount > 0 ? actorId : otherId,
    lastMoveSummary: allDone
      ? `${actorName} finished the grid (${scores[p1]}–${scores[p2]})!`
      : claimedCount > 0
      ? `${actorName} claimed ${claimedCount} ${claimedCount === 1 ? 'box' : 'boxes'} — bonus turn!`
      : `${actorName} drew a line`,
  };
}

export function applyMemoryFlipMove(
  game: GameData,
  cardIndex: number,
  actorId: string,
  actorName: string
): { nextGame: GameData; mismatchToClear?: boolean } | null {
  if (game.status === 'finished') return null;
  const board = game.board as MemoryBoardState;
  const cards = board.cards.map((c) => ({ ...c }));
  const card = cards[cardIndex];
  if (!card || card.matchedBy) return null;
  if (board.flipped.includes(cardIndex)) return null;
  if (board.flipped.length >= 2) return null;

  const seenByBot = { ...(board.seenByBot || {}), [cardIndex]: card.emoji };
  const flipped = [...board.flipped, cardIndex];
  const [p1, p2] = game.players;
  const otherId = actorId === p1 ? p2 : p1;
  const scores = { ...(game.scores || { [p1]: 0, [p2]: 0 }) };

  if (flipped.length === 1) {
    return {
      nextGame: {
        ...game,
        board: { cards, flipped, seenByBot },
        moveCount: (game.moveCount || 0) + 1,
        lastMoveSummary: `${actorName} flipped a card...`,
      },
    };
  }

  const [firstIdx, secondIdx] = flipped;
  const isMatch = cards[firstIdx].emoji === cards[secondIdx].emoji;
  if (isMatch) {
    cards[firstIdx].matchedBy = actorId;
    cards[secondIdx].matchedBy = actorId;
    scores[actorId] = (scores[actorId] || 0) + 1;
    const allMatched = cards.every((c) => Boolean(c.matchedBy));
    let winnerId: string | 'draw' | null = null;
    if (allMatched) {
      if (scores[p1] === scores[p2]) winnerId = 'draw';
      else winnerId = scores[p1] > scores[p2] ? p1 : p2;
    }
    const nextSeries = { ...(game.seriesWins || { [p1]: 0, [p2]: 0 }) };
    if (winnerId && winnerId !== 'draw') {
      nextSeries[winnerId] = (nextSeries[winnerId] || 0) + 1;
    }

    return {
      nextGame: {
        ...game,
        board: { cards, flipped: [], seenByBot },
        scores,
        status: allMatched ? 'finished' : 'active',
        winnerId,
        seriesWins: nextSeries,
        turnUserId: actorId, // keep turn on match!
        moveCount: (game.moveCount || 0) + 1,
        lastMoveSummary: allMatched
          ? `All pairs found! Final score ${scores[p1]}–${scores[p2]}`
          : `${actorName} matched ${cards[firstIdx].emoji}! Go again`,
      },
    };
  }

  // Mismatch: temporarily show both flipped cards, then caller clears flipped -> [] & passes turn
  return {
    mismatchToClear: true,
    nextGame: {
      ...game,
      board: { cards, flipped, seenByBot },
      turnUserId: otherId,
      moveCount: (game.moveCount || 0) + 1,
      lastMoveSummary: `${actorName} missed — turn passes`,
    },
  };
}

export function chooseBotMove(game: GameData): {
  type: 'xo' | 'connect4' | 'ludo' | 'rps' | 'dots' | 'memory' | 'trivia';
  payload: any;
} | null {
  if (game.status === 'finished') return null;
  const [p1, botId] = game.players;
  const pro = game.botDifficulty !== 'casual';

  if (game.gameType === 'xo') {
    const isInfinite = game.variant === 'infinite' && !Array.isArray(game.board);
    const cells: (string | null)[] = isInfinite
      ? (game.board.cells as (string | null)[])
      : (game.board as (string | null)[]);
    const empty = cells
      .map((v, idx) => (v === null ? idx : -1))
      .filter((idx) => idx !== -1);
    if (empty.length === 0) return null;

    if (pro) {
      // Win if possible
      for (const idx of empty) {
        const test = [...cells];
        test[idx] = 'O';
        if (checkXOWinnerWithLine(test).result === 'O') return { type: 'xo', payload: idx };
      }
      // Block player win
      for (const idx of empty) {
        const test = [...cells];
        test[idx] = 'X';
        if (checkXOWinnerWithLine(test).result === 'X') return { type: 'xo', payload: idx };
      }
      if (cells[4] === null) return { type: 'xo', payload: 4 };
    }
    return { type: 'xo', payload: empty[Math.floor(Math.random() * empty.length)] };
  }

  if (game.gameType === 'connect4') {
    const grid = game.board as (string | null)[][];
    const validCols = [0, 1, 2, 3, 4, 5, 6].filter((c) => grid[0][c] === null);
    if (validCols.length === 0) return null;

    const dropRow = (c: number) => {
      for (let r = 5; r >= 0; r--) if (grid[r][c] === null) return r;
      return -1;
    };

    if (pro) {
      for (const c of validCols) {
        const r = dropRow(c);
        const test = grid.map((row) => [...row]);
        test[r][c] = 'Y';
        if (checkConnect4WinnerWithLine(test).result === 'Y') return { type: 'connect4', payload: c };
      }
      for (const c of validCols) {
        const r = dropRow(c);
        const test = grid.map((row) => [...row]);
        test[r][c] = 'R';
        if (checkConnect4WinnerWithLine(test).result === 'R') return { type: 'connect4', payload: c };
      }
      if (validCols.includes(3) && Math.random() < 0.55) return { type: 'connect4', payload: 3 };
    }
    return { type: 'connect4', payload: validCols[Math.floor(Math.random() * validCols.length)] };
  }

  if (game.gameType === 'ludo') {
    return { type: 'ludo', payload: null };
  }

  if (game.gameType === 'rps') {
    const picks = ['rock', 'paper', 'scissors'] as const;
    return { type: 'rps', payload: picks[Math.floor(Math.random() * picks.length)] };
  }

  if (game.gameType === 'dots') {
    const board = game.board as DotsBoardState;
    const candidates: { kind: 'h' | 'v'; index: number }[] = [];
    board.hEdges.forEach((v, idx) => {
      if (!v) candidates.push({ kind: 'h', index: idx });
    });
    board.vEdges.forEach((v, idx) => {
      if (!v) candidates.push({ kind: 'v', index: idx });
    });
    if (candidates.length === 0) return null;

    if (pro) {
      for (const cand of candidates) {
        const sim = applyDotsEdgeMove(game, cand.kind, cand.index, botId, 'Bot');
        if (sim && (sim.scores?.[botId] || 0) > (game.scores?.[botId] || 0)) {
          return { type: 'dots', payload: cand };
        }
      }
    }
    return { type: 'dots', payload: candidates[Math.floor(Math.random() * candidates.length)] };
  }

  if (game.gameType === 'memory') {
    const board = game.board as MemoryBoardState;
    const unmatched = board.cards
      .map((c, idx) => (!c.matchedBy && !board.flipped.includes(idx) ? idx : -1))
      .filter((idx) => idx !== -1);
    if (unmatched.length === 0) return null;

    if (pro && board.seenByBot) {
      if (board.flipped.length === 1) {
        const firstIdx = board.flipped[0];
        const targetEmoji = board.cards[firstIdx].emoji;
        const knownMatch = unmatched.find((idx) => board.seenByBot?.[idx] === targetEmoji);
        if (knownMatch !== undefined) return { type: 'memory', payload: knownMatch };
      } else {
        // Look for any known pair in seenByBot
        const byEmoji: Record<string, number[]> = {};
        for (const idx of unmatched) {
          const seenEmoji = board.seenByBot[idx];
          if (seenEmoji) {
            if (!byEmoji[seenEmoji]) byEmoji[seenEmoji] = [];
            byEmoji[seenEmoji].push(idx);
            if (byEmoji[seenEmoji].length >= 2) {
              return { type: 'memory', payload: byEmoji[seenEmoji][0] };
            }
          }
        }
      }
    }
    return { type: 'memory', payload: unmatched[Math.floor(Math.random() * unmatched.length)] };
  }

  if (game.gameType === 'trivia') {
    const board = game.board as TriviaBoardState;
    const q = board.questions[board.round];
    if (!q) return null;
    if (pro && Math.random() < 0.72) {
      return { type: 'trivia', payload: q.correctIndex };
    }
    return { type: 'trivia', payload: Math.floor(Math.random() * 4) };
  }

  void p1;
  return null;
}
