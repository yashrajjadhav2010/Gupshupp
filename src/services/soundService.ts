let audioCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (Ctx) {
      audioCtx = new Ctx();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playSendChime(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.09);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  } catch {
    // Ignore audio context autoplay restrictions
  }
}

export function playReceiveChime(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const notes = [660, 880];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      const t = now + idx * 0.075;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.07, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.17);
    });
  } catch {
    // Ignore audio restrictions
  }
}

export function playPopSound(enabled = true): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(380, now);
    osc.frequency.exponentialRampToValueAtTime(640, now + 0.05);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  } catch {
    // Ignore
  }
}

export async function requestBrowserNotifications(): Promise<NotificationPermission> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'denied';
  }
  if (Notification.permission === 'default') {
    return Notification.requestPermission();
  }
  return Notification.permission;
}

export function showBrowserNotification(
  title: string,
  body: string,
  masked = false
): void {
  if (
    typeof window === 'undefined' ||
    !('Notification' in window) ||
    Notification.permission !== 'granted' ||
    document.visibilityState === 'visible'
  ) {
    return;
  }
  const finalTitle = masked ? 'Tashaan' : title;
  const finalBody = masked ? 'New message received' : body;
  try {
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.ready
        .then((reg) =>
          reg.showNotification(finalTitle, {
            body: finalBody,
            icon: '/pwa-192x192.png',
            badge: '/pwa-192x192.png',
            tag: 'tashaan-foreground',
          })
        )
        .catch(() => {
          try {
            new Notification(finalTitle, { body: finalBody, silent: false });
          } catch {
            // Ignore browser constructor errors
          }
        });
      return;
    }
    new Notification(finalTitle, {
      body: finalBody,
      silent: false,
    });
  } catch {
    // Ignore browser notification errors
  }
}

let activeRingInterval: number | null = null;
let activeRingTimeout: number | null = null;

export function stopCallTones(): void {
  if (activeRingInterval !== null) {
    window.clearInterval(activeRingInterval);
    activeRingInterval = null;
  }
  if (activeRingTimeout !== null) {
    window.clearTimeout(activeRingTimeout);
    activeRingTimeout = null;
  }
  try {
    if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
      navigator.vibrate(0);
    }
  } catch {
    // Ignore vibration errors
  }
}

export function startOutgoingRingtone(enabled = true): void {
  stopCallTones();
  if (!enabled) return;

  const playBurst = () => {
    const ctx = getAudioContext();
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      [440, 480].forEach((freq) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.035, now + 0.05);
        gain.gain.setValueAtTime(0.035, now + 0.95);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 1.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now);
        osc.stop(now + 1.1);
      });
    } catch {
      // Ignore audio restrictions
    }
  };

  playBurst();
  activeRingInterval = window.setInterval(playBurst, 3000);
}

export function startIncomingRingtone(enabled = true): void {
  stopCallTones();
  if (!enabled) return;

  const playMelody = () => {
    const ctx = getAudioContext();
    try {
      if (typeof navigator !== 'undefined' && 'vibrate' in navigator) {
        navigator.vibrate([220, 120, 220]);
      }
    } catch {
      // Ignore vibration permissions
    }
    if (!ctx) return;
    try {
      const now = ctx.currentTime;
      const pattern = [
        { freq: 587.33, offset: 0, dur: 0.16 },
        { freq: 739.99, offset: 0.16, dur: 0.16 },
        { freq: 880.0, offset: 0.32, dur: 0.24 },
        { freq: 739.99, offset: 0.62, dur: 0.14 },
        { freq: 880.0, offset: 0.78, dur: 0.26 },
      ];
      for (const note of pattern) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'triangle';
        const t = now + note.offset;
        osc.frequency.setValueAtTime(note.freq, t);
        gain.gain.setValueAtTime(0.001, t);
        gain.gain.linearRampToValueAtTime(0.065, t + 0.025);
        gain.gain.exponentialRampToValueAtTime(0.001, t + note.dur);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(t);
        osc.stop(t + note.dur + 0.02);
      }
    } catch {
      // Ignore audio restrictions
    }
  };

  playMelody();
  activeRingInterval = window.setInterval(playMelody, 2300);
}

export function playCallConnectedTone(enabled = true): void {
  stopCallTones();
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [523.25, 783.99].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.08;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.06, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.18);
    });
  } catch {
    // Ignore
  }
}

export function playCallEndedTone(enabled = true): void {
  stopCallTones();
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [480, 340].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      const t = now + idx * 0.11;
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(0.055, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.15);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.16);
    });
  } catch {
    // Ignore
  }
}

