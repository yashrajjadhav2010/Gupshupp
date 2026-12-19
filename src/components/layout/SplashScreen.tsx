import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'motion/react';

interface SplashScreenProps {
  /** Signals when initial auth/profile bootstrap is ready to reveal */
  isAppReady?: boolean;
  /** Minimum animation duration in ms so the full typographic intro completes */
  minDurationMs?: number;
  /** Safety cap in ms so slow networks never stall on the splash screen */
  maxDurationMs?: number;
  onComplete?: () => void;
}

const EASE_OUT_EXPO: [number, number, number, number] = [0.22, 1, 0.36, 1];
const EASE_IN_OUT_CUBIC: [number, number, number, number] = [0.65, 0, 0.35, 1];

const WORDMARK_CHARS = [
  { char: 'T', offsetX: -16 },
  { char: 'a', offsetX: -11 },
  { char: 's', offsetX: -5 },
  { char: 'h', offsetX: 0 },
  { char: 'a', offsetX: 5 },
  { char: 'a', offsetX: 11 },
  { char: 'n', offsetX: 16 },
] as const;

export const SplashScreen: React.FC<SplashScreenProps> = ({
  isAppReady = true,
  minDurationMs = 2050,
  maxDurationMs = 3600,
  onComplete,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [minElapsed, setMinElapsed] = useState(false);
  const [maxElapsed, setMaxElapsed] = useState(false);
  const [canEarlyDismiss, setCanEarlyDismiss] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const effectiveMinMs = prefersReducedMotion ? 340 : minDurationMs;
  const effectiveMaxMs = prefersReducedMotion ? 1200 : maxDurationMs;

  useEffect(() => {
    const minTimer = window.setTimeout(() => setMinElapsed(true), effectiveMinMs);
    const earlyTimer = window.setTimeout(() => setCanEarlyDismiss(true), 1250);
    const maxTimer = window.setTimeout(() => setMaxElapsed(true), effectiveMaxMs);

    return () => {
      window.clearTimeout(minTimer);
      window.clearTimeout(earlyTimer);
      window.clearTimeout(maxTimer);
    };
  }, [effectiveMinMs, effectiveMaxMs]);

  const shouldHide = dismissed || maxElapsed || (minElapsed && isAppReady);

  useEffect(() => {
    if (!shouldHide) return;
    const doneTimer = window.setTimeout(() => {
      onComplete?.();
    }, prefersReducedMotion ? 220 : 480);
    return () => window.clearTimeout(doneTimer);
  }, [shouldHide, onComplete, prefersReducedMotion]);

  const handleEarlyDismiss = () => {
    if (canEarlyDismiss && isAppReady) {
      setDismissed(true);
    }
  };

  return (
    <AnimatePresence>
      {!shouldHide && (
        <motion.div
          key="gupshup-splash"
          role="status"
          aria-live="polite"
          aria-label="Loading Tashaan"
          onClick={handleEarlyDismiss}
          initial={{ opacity: 1 }}
          animate={{ opacity: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0.22, ease: 'easeOut' } }
              : {
                  opacity: 0,
                  scale: 1.09,
                  transition: { duration: 0.46, ease: EASE_OUT_EXPO },
                }
          }
          className="fixed inset-0 z-[120] flex flex-col items-center justify-between bg-[#05030A] select-none overflow-hidden pt-safe pb-safe"
        >
          {/* Cinematic ambient aurora timed to bloom with the wordmark */}
          <motion.div
            aria-hidden="true"
            initial={prefersReducedMotion ? { opacity: 0.7 } : { opacity: 0, scale: 0.55 }}
            animate={
              prefersReducedMotion
                ? { opacity: 0.7 }
                : {
                    opacity: [0, 0.5, 0.95, 0.6],
                    scale: [0.55, 0.95, 1.22, 1],
                  }
            }
            transition={{
              duration: 1.5,
              times: [0, 0.35, 0.68, 1],
              ease: EASE_OUT_EXPO,
            }}
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_42%_at_50%_49%,rgba(217,70,239,0.22)_0%,rgba(124,58,237,0.1)_38%,rgba(5,3,10,0)_72%)]"
          />

          {/* Top optical balance spacer */}
          <div className="h-14 sm:h-16 shrink-0" aria-hidden="true" />

          {/* Center Monumental Kinetic Wordmark */}
          <div className="relative z-10 flex flex-col items-center justify-center px-6">
            {/* Animated Tashaan Mascot Emblem */}
            <motion.img
              src="/assets/aistudio/tashan_icon_transparent_47183a69.png"
              alt="Tashaan"
              initial={
                prefersReducedMotion
                  ? { opacity: 1, scale: 1 }
                  : { opacity: 0, scale: 0.6, y: 18 }
              }
              animate={{ opacity: 1, scale: 1, y: 0 }}
              transition={{
                delay: prefersReducedMotion ? 0 : 0.05,
                duration: 0.65,
                ease: EASE_OUT_EXPO,
              }}
              className="mb-4 sm:mb-5 w-16 h-16 sm:w-20 sm:h-20 object-contain drop-shadow-[0_6px_22px_rgba(217,70,239,0.35)]"
            />

            {/* Opening Prismatic Horizon Flare (expands then dissolves as letters rise) */}
            {!prefersReducedMotion && (
              <motion.div
                aria-hidden="true"
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{
                  scaleX: [0, 1.15, 0.2],
                  opacity: [0, 0.95, 0],
                }}
                transition={{
                  duration: 0.85,
                  times: [0, 0.42, 1],
                  ease: EASE_OUT_EXPO,
                }}
                className="pointer-events-none absolute -bottom-1 h-[2px] w-64 sm:w-80 rounded-full bg-gradient-to-r from-transparent via-fuchsia-400 to-transparent blur-[1px]"
              />
            )}

            {/* Main Wordmark Lockup */}
            <motion.div
              initial={prefersReducedMotion ? { scale: 1 } : { scale: 0.94 }}
              animate={{ scale: 1 }}
              transition={{ duration: 1.35, ease: EASE_OUT_EXPO }}
              className="relative"
            >
              {/* Soft backlight bloom directly behind text */}
              {!prefersReducedMotion && (
                <motion.div
                  aria-hidden="true"
                  initial={{ opacity: 0, scale: 0.7 }}
                  animate={{ opacity: [0, 0.75, 0.4], scale: [0.7, 1.08, 1] }}
                  transition={{ delay: 0.42, duration: 1.05, ease: EASE_OUT_EXPO }}
                  className="pointer-events-none absolute inset-x-4 inset-y-1 rounded-full bg-gradient-to-r from-violet-600/40 via-fuchsia-500/40 to-pink-500/35 blur-3xl"
                />
              )}

              {/* Masked Kinetic Typography Row */}
              <div className="relative overflow-hidden px-3 py-3">
                <h1
                  aria-label="Tashaan."
                  className="relative flex items-baseline justify-center whitespace-nowrap text-[50px] sm:text-[68px] md:text-[78px] font-extrabold tracking-[-0.045em] leading-none"
                >
                  {WORDMARK_CHARS.map(({ char, offsetX }, idx) => {
                    const isAccentHalf = idx >= 3;
                    return (
                      <motion.span
                        key={`${char}-${idx}`}
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1, y: 0, x: 0, scale: 1 }
                            : { opacity: 0, y: 54, x: offsetX, scale: 0.86 }
                        }
                        animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
                        transition={{
                          delay: prefersReducedMotion ? 0 : 0.14 + idx * 0.055,
                          duration: 0.62,
                          ease: EASE_OUT_EXPO,
                        }}
                        className={
                          isAccentHalf
                            ? 'inline-block bg-gradient-to-b from-white via-fuchsia-100 to-fuchsia-300 bg-clip-text text-transparent'
                            : 'inline-block text-white'
                        }
                      >
                        {char}
                      </motion.span>
                    );
                  })}

                  {/* Signature Impact Period (.) with Star Glint & Shockwave */}
                  <span className="relative inline-flex items-baseline ml-0.5">
                    {/* Expanding micro-shockwave ring on dot impact */}
                    {!prefersReducedMotion && (
                      <motion.span
                        aria-hidden="true"
                        initial={{ scale: 0.2, opacity: 0 }}
                        animate={{ scale: [0.2, 2.8], opacity: [0, 0.75, 0] }}
                        transition={{
                          delay: 0.72,
                          duration: 0.68,
                          times: [0, 0.25, 1],
                          ease: EASE_OUT_EXPO,
                        }}
                        className="pointer-events-none absolute left-1/2 bottom-[0.14em] -translate-x-1/2 w-[0.28em] h-[0.28em] rounded-full border border-fuchsia-300/80"
                      />
                    )}

                    {/* Crisp 4-point Golden-Pink Star Glint over the dot */}
                    {!prefersReducedMotion && (
                      <motion.svg
                        aria-hidden="true"
                        viewBox="0 0 64 64"
                        initial={{ opacity: 0, scale: 0, rotate: -40 }}
                        animate={{
                          opacity: [0, 1, 0],
                          scale: [0, 1.35, 0.15],
                          rotate: [-40, 18, 65],
                        }}
                        transition={{
                          delay: 0.72,
                          duration: 0.62,
                          times: [0, 0.36, 1],
                          ease: EASE_OUT_EXPO,
                        }}
                        className="pointer-events-none absolute left-1/2 bottom-[0.02em] -translate-x-1/2 w-[0.58em] h-[0.58em]"
                      >
                        <path
                          d="M32 2 L37 27 L62 32 L37 37 L32 62 L27 37 L2 32 L27 27 Z"
                          fill="#fde68a"
                        />
                      </motion.svg>
                    )}

                    {/* The Period Dot itself */}
                    <motion.span
                      initial={
                        prefersReducedMotion
                          ? { opacity: 1, y: 0, scale: 1 }
                          : { opacity: 0, y: -44, scale: 0.25 }
                      }
                      animate={
                        prefersReducedMotion
                          ? { opacity: 1, y: 0, scale: 1 }
                          : {
                              opacity: 1,
                              y: [-44, 4, 0],
                              scale: [0.25, 1.48, 1],
                            }
                      }
                      transition={{
                        delay: prefersReducedMotion ? 0 : 0.64,
                        duration: 0.48,
                        times: [0, 0.56, 1],
                        ease: EASE_OUT_EXPO,
                      }}
                      className="inline-block bg-gradient-to-tr from-violet-400 via-fuchsia-400 to-amber-200 bg-clip-text text-transparent"
                    >
                      .
                    </motion.span>
                  </span>
                </h1>

                {/* Specular Gloss Light Sweep gliding across Tashaan. */}
                {!prefersReducedMotion && (
                  <motion.div
                    aria-hidden="true"
                    initial={{ x: '-140%', opacity: 0 }}
                    animate={{ x: '260%', opacity: [0, 0.65, 0] }}
                    transition={{
                      delay: 0.88,
                      duration: 0.82,
                      ease: EASE_IN_OUT_CUBIC,
                    }}
                    className="pointer-events-none absolute inset-y-0 left-0 w-24 -skew-x-24 bg-gradient-to-r from-transparent via-white/35 to-transparent mix-blend-overlay"
                  />
                )}
              </div>

              {/* Razor-Sharp Prismatic Light Streak beneath Wordmark */}
              {!prefersReducedMotion && (
                <div className="mt-1 flex justify-center">
                  <motion.div
                    aria-hidden="true"
                    initial={{ scaleX: 0, opacity: 0 }}
                    animate={{
                      scaleX: [0, 1, 0.55],
                      opacity: [0, 0.95, 0.45],
                    }}
                    transition={{
                      delay: 0.76,
                      duration: 0.85,
                      times: [0, 0.5, 1],
                      ease: EASE_OUT_EXPO,
                    }}
                    className="h-[2px] w-36 sm:w-48 origin-left rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-amber-200/90"
                  />
                </div>
              )}
            </motion.div>
          </div>

          {/* Instagram-style Bottom Brand Attribution */}
          <motion.footer
            initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{
              delay: prefersReducedMotion ? 0 : 0.92,
              duration: 0.52,
              ease: EASE_OUT_EXPO,
            }}
            className="relative z-10 pb-8 sm:pb-10 flex flex-col items-center gap-1 text-center"
          >
            <span className="text-[10px] font-medium uppercase tracking-[0.24em] text-zinc-500">
              from
            </span>
            <span className="text-xs font-extrabold uppercase tracking-[0.22em] bg-gradient-to-r from-violet-300 via-fuchsia-300 to-pink-300 bg-clip-text text-transparent">
              YASHRAJ JADHAV
            </span>
          </motion.footer>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
