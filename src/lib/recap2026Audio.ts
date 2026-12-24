import { Recap2026SoundMood } from '../types';

class RecapAmbientAudioEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private loopTimer: number | null = null;
  private activeOscs: OscillatorNode[] = [];
  private playing = false;
  private mood: Recap2026SoundMood = 'midnight_violet';

  public isPlaying(): boolean {
    return this.playing;
  }

  public start(mood: Recap2026SoundMood = 'midnight_violet'): void {
    if (typeof window === 'undefined' || mood === 'silent') {
      this.stop();
      return;
    }
    this.mood = mood;
    if (this.playing) return;

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = this.ctx || new AudioCtx();
      this.ctx = ctx;
      if (ctx.state === 'suspended') {
        void ctx.resume();
      }

      const master = ctx.createGain();
      master.gain.setValueAtTime(0.001, ctx.currentTime);
      master.gain.exponentialRampToValueAtTime(0.11, ctx.currentTime + 1.2);
      master.connect(ctx.destination);
      this.masterGain = master;
      this.playing = true;

      this.scheduleBar(ctx, master, mood);
      this.loopTimer = window.setInterval(() => {
        if (!this.playing || !this.ctx || !this.masterGain) return;
        this.scheduleBar(this.ctx, this.masterGain, this.mood);
      }, 4200);
    } catch {
      this.stop();
    }
  }

  public playTransitionChime(): void {
    if (!this.playing || !this.ctx || !this.masterGain) return;
    try {
      const now = this.ctx.currentTime;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(this.mood === 'aurora_chime' ? 880 : 659.25, now);
      osc.frequency.exponentialRampToValueAtTime(
        this.mood === 'aurora_chime' ? 1174.66 : 783.99,
        now + 0.16
      );
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.05, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.48);
    } catch {
      // ignore Web Audio failure
    }
  }

  private scheduleBar(
    ctx: AudioContext,
    destination: AudioNode,
    mood: Recap2026SoundMood
  ): void {
    const chordSets: Record<Exclude<Recap2026SoundMood, 'silent'>, number[][]> = {
      midnight_violet: [
        [196.0, 246.94, 293.66, 369.99], // Gmaj7 lush ambient
        [164.81, 246.94, 293.66, 392.0], // Em9
      ],
      aurora_chime: [
        [220.0, 261.63, 329.63, 440.0], // Am7
        [174.61, 261.63, 329.63, 392.0], // Fmaj9
      ],
    };
    const key = mood === 'aurora_chime' ? 'aurora_chime' : 'midnight_violet';
    const progression = chordSets[key];
    const now = ctx.currentTime;

    progression.forEach((chord, chordIdx) => {
      const startAt = now + chordIdx * 2.1;
      chord.forEach((freq, noteIdx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(noteIdx === 3 ? 1100 : 620, startAt);

        osc.type = noteIdx === 0 ? 'triangle' : 'sine';
        osc.frequency.setValueAtTime(freq, startAt);

        gain.gain.setValueAtTime(0.0001, startAt);
        gain.gain.linearRampToValueAtTime(noteIdx === 0 ? 0.16 : 0.08, startAt + 0.65);
        gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 2.05);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(destination);
        osc.start(startAt);
        osc.stop(startAt + 2.1);
        this.activeOscs.push(osc);
        osc.onended = () => {
          this.activeOscs = this.activeOscs.filter((o) => o !== osc);
        };
      });
    });
  }

  public stop(): void {
    this.playing = false;
    if (this.loopTimer !== null) {
      window.clearInterval(this.loopTimer);
      this.loopTimer = null;
    }
    this.activeOscs.forEach((osc) => {
      try {
        osc.stop();
      } catch {
        // ignore
      }
    });
    this.activeOscs = [];
    if (this.masterGain && this.ctx) {
      try {
        this.masterGain.gain.cancelScheduledValues(this.ctx.currentTime);
        this.masterGain.gain.setValueAtTime(0.0001, this.ctx.currentTime);
        this.masterGain.disconnect();
      } catch {
        // ignore
      }
    }
    this.masterGain = null;
  }
}

export const recapAudioEngine = new RecapAmbientAudioEngine();

export function createExportSoundtrackTrack(
  mood: Recap2026SoundMood
): { stream: MediaStream; stop: () => void } | null {
  if (typeof window === 'undefined' || mood === 'silent') return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!AudioCtx) return null;

  try {
    const ctx = new AudioCtx();
    const dest = ctx.createMediaStreamDestination();
    const master = ctx.createGain();
    master.gain.value = 0.22;
    master.connect(dest);

    const freqs =
      mood === 'aurora_chime'
        ? [220.0, 261.63, 329.63, 392.0]
        : [196.0, 246.94, 293.66, 369.99];

    const oscs: OscillatorNode[] = [];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 720;
      osc.type = idx === 0 ? 'triangle' : 'sine';
      osc.frequency.value = f;
      gain.gain.value = idx === 0 ? 0.22 : 0.11;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start();
      oscs.push(osc);
    });

    return {
      stream: dest.stream,
      stop: () => {
        oscs.forEach((o) => {
          try {
            o.stop();
          } catch {
            // ignore
          }
        });
        try {
          void ctx.close();
        } catch {
          // ignore
        }
      },
    };
  } catch {
    return null;
  }
}
