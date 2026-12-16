import React, { useState } from 'react';
import { Bot, Gamepad2, Shield, Trophy, Users, X } from 'lucide-react';
import { useApp } from '../../contexts/AppContext';
import { GAME_CATALOG } from '../../lib/gameEngine';
import { getLevelProgress } from '../../lib/rewards';
import { GameType, GameVariant } from '../../types';
import { RewardsHubModal } from './RewardsHubModal';

interface ChatGamesModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGame: (
    type: GameType,
    options?: { variant?: GameVariant; vsBot?: boolean; botDifficulty?: 'casual' | 'pro' }
  ) => void;
}

export function ChatGamesModal({ isOpen, onClose, onSelectGame }: ChatGamesModalProps) {
  const { userRewards } = useApp();
  const [category, setCategory] = useState<'all' | 'strategy' | 'brain' | 'party'>('all');
  const [vsBot, setVsBot] = useState(false);
  const [botDifficulty, setBotDifficulty] = useState<'casual' | 'pro'>('pro');
  const [showRewardsHub, setShowRewardsHub] = useState(false);
  const [selectedVariants, setSelectedVariants] = useState<Partial<Record<GameType, GameVariant>>>({
    xo: 'infinite',
    rps: 'bo3',
  });

  if (!isOpen) return null;

  const levelInfo = getLevelProgress(userRewards.xp);
  const filteredGames =
    category === 'all' ? GAME_CATALOG : GAME_CATALOG.filter((g) => g.category === category);

  const handleLaunch = (gameId: GameType, defaultVariant?: GameVariant) => {
    const variant = selectedVariants[gameId] || defaultVariant;
    onSelectGame(gameId, {
      variant,
      vsBot,
      botDifficulty,
    });
    onClose();
  };

  return (
    <>
      <div
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md bg-[#11121A] border border-white/10 rounded-t-3xl sm:rounded-3xl px-4 pt-3 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:p-5 space-y-3.5 shadow-2xl max-h-[88dvh] flex flex-col"
      >
        <div className="sm:hidden w-10 h-1 rounded-full bg-white/20 mx-auto shrink-0" />
        <div className="flex items-center justify-between pb-3 border-b border-white/10 shrink-0">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Gamepad2 className="w-4 h-4 text-fuchsia-400" />
            <span>GupShup Game Lounge</span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setShowRewardsHub(true)}
              className="min-h-[36px] px-2.5 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/35 text-amber-200 text-[11px] font-bold inline-flex items-center gap-1.5 active:scale-95 transition-all"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-400" />
              <span>Rewards</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close games picker"
              className="min-w-[40px] min-h-[40px] flex items-center justify-center rounded-xl text-zinc-400 hover:text-white hover:bg-white/10 active:scale-95 transition-all"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Lounge Rank & Rewards Strip */}
        <button
          type="button"
          onClick={() => setShowRewardsHub(true)}
          className="w-full p-3 rounded-2xl bg-[#0c0e14] hover:bg-white/[0.04] border border-white/10 text-left space-y-2 shrink-0 transition-colors"
        >
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-bold text-white truncate">
              Lv.{levelInfo.level} · {levelInfo.title}
            </span>
            <span className="text-[11px] text-zinc-400 font-mono-num shrink-0 flex items-center gap-2">
              <span>{userRewards.wins}W</span>
              <span>·</span>
              <span className="text-sky-300 inline-flex items-center gap-1">
                <Shield className="w-3 h-3 text-sky-400" />
                {userRewards.streakShields}
              </span>
            </span>
          </div>
          <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-500 to-amber-400 transition-all"
              style={{ width: `${Math.max(5, levelInfo.progressPct)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[10px] text-zinc-400 font-mono-num">
            <span>+40 XP per friend win · +30 XP vs bot</span>
            <span>
              {levelInfo.xpIntoLevel}/{levelInfo.xpNeededForLevel} XP
            </span>
          </div>
        </button>

        {/* Opponent Mode Switcher: Challenge Friend vs Solo Bot */}
        <div className="space-y-2 shrink-0">
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-2xl bg-[#0a0c12] border border-white/10">
            <button
              type="button"
              onClick={() => setVsBot(false)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                !vsBot
                  ? 'bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Challenge Friend</span>
            </button>
            <button
              type="button"
              onClick={() => setVsBot(true)}
              className={`min-h-[40px] px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 transition-all ${
                vsBot
                  ? 'bg-gradient-to-r from-emerald-600 to-cyan-600 text-white shadow'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              <Bot className="w-3.5 h-3.5" />
              <span>Solo vs Bot</span>
            </button>
          </div>

          {vsBot && (
            <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-500/25">
              <span className="text-[11px] font-semibold text-emerald-200">
                Bot Difficulty
              </span>
              <div className="flex items-center gap-1 p-0.5 rounded-lg bg-black/35 border border-white/10">
                {(['casual', 'pro'] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setBotDifficulty(lvl)}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold capitalize transition-colors ${
                      botDifficulty === lvl
                        ? 'bg-emerald-500 text-black'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    {lvl}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Category Filter Tabs */}
        <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-[#0a0c12] border border-white/10 shrink-0">
          {(
            [
              { id: 'all', label: `All (${GAME_CATALOG.length})` },
              { id: 'strategy', label: 'Strategy' },
              { id: 'brain', label: 'Brain' },
              { id: 'party', label: 'Party' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setCategory(tab.id)}
              className={`min-h-[34px] rounded-lg text-[11px] font-bold transition-colors ${
                category === tab.id
                  ? 'bg-white/15 text-white'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Game Cards List */}
        <div className="flex-1 overflow-y-auto space-y-2.5 pr-0.5">
          {filteredGames.map((g) => {
            const activeVariant =
              selectedVariants[g.id] || g.variants?.[0]?.id;

            return (
              <div
                key={g.id}
                className={`p-3.5 rounded-2xl bg-gradient-to-r ${g.accent} border space-y-2.5 transition-all`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="text-2xl sm:text-3xl shrink-0">{g.emoji}</div>
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">{g.title}</div>
                      <div className="text-[11px] text-zinc-300 leading-snug">{g.desc}</div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleLaunch(g.id, g.variants?.[0]?.id)}
                    className="min-h-[40px] px-3.5 py-2 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-xs font-extrabold shrink-0 active:scale-95 transition-all"
                  >
                    Play
                  </button>
                </div>

                {g.variants && g.variants.length > 0 && (
                  <div className="flex items-center gap-1.5 pt-1 border-t border-white/10">
                    {g.variants.map((v) => {
                      const picked = activeVariant === v.id;
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() =>
                            setSelectedVariants((prev) => ({ ...prev, [g.id]: v.id }))
                          }
                          title={v.hint}
                          className={`flex-1 min-h-[32px] px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all ${
                            picked
                              ? 'bg-black/55 border border-white/40 text-white'
                              : 'bg-black/25 border border-white/10 text-zinc-300 hover:text-white'
                          }`}
                        >
                          {v.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
      </div>

      <RewardsHubModal isOpen={showRewardsHub} onClose={() => setShowRewardsHub(false)} />
    </>
  );
}
