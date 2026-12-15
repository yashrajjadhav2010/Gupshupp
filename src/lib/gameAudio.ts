// Lightweight Web Audio API sound effects for GupShup In-Chat Games
// Zero external asset dependencies, immediate <10ms tactile feedback

const MUTE_KEY = 'gupshup_game_sfx_muted';

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedCtx) {
    try {
      sharedCtx = new AudioCtx();
    } catch {
      return null;
    }
  }
  if (sharedCtx.state === 'suspended') {
    void sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

export function isGameSfxMuted(): boolean {
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setGameSfxMuted(muted: boolean): void {
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage failures
  }
}

export type GameSfxKind = 'tap' | 'move' | 'dice' | 'match' | 'score' | 'win' | 'lose';

function playTone(
  ctx: AudioContext,
  freq: number,
  durationSec: number,
  delaySec = 0,
  type: OscillatorType = 'sine',
  gainPeak = 0.08
): void {
  const start = ctx.currentTime + delaySec;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(gainPeak, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + durationSec);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + durationSec + 0.02);
}

export function playGameSfx(kind: GameSfxKind): void {
  if (isGameSfxMuted()) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    switch (kind) {
      case 'tap':
        playTone(ctx, 520, 0.06, 0, 'sine', 0.05);
        break;
      case 'move':
        playTone(ctx, 440, 0.07, 0, 'triangle', 0.07);
        playTone(ctx, 660, 0.08, 0.035, 'sine', 0.05);
        break;
      case 'dice':
        playTone(ctx, 300, 0.04, 0, 'triangle', 0.06);
        playTone(ctx, 420, 0.04, 0.045, 'triangle', 0.06);
        playTone(ctx, 560, 0.06, 0.09, 'triangle', 0.07);
        break;
      case 'match':
        playTone(ctx, 587.33, 0.09, 0, 'sine', 0.08);
        playTone(ctx, 880, 0.14, 0.07, 'sine', 0.08);
        break;
      case 'score':
        playTone(ctx, 523.25, 0.08, 0, 'triangle', 0.07);
        playTone(ctx, 659.25, 0.11, 0.06, 'triangle', 0.08);
        break;
      case 'win':
        playTone(ctx, 523.25, 0.12, 0, 'triangle', 0.09);
        playTone(ctx, 659.25, 0.12, 0.09, 'triangle', 0.09);
        playTone(ctx, 783.99, 0.14, 0.18, 'triangle', 0.09);
        playTone(ctx, 1046.5, 0.28, 0.27, 'sine', 0.1);
        break;
      case 'lose':
        playTone(ctx, 392, 0.12, 0, 'sine', 0.07);
        playTone(ctx, 311.13, 0.22, 0.11, 'sine', 0.07);
        break;
    }
  } catch {
    // ignore audio errors
  }
}
