// Zero-cost G.711 mu-law (16 kHz) Web Audio capture & jitter-buffered playback
// Used for gesture-unlocking browser audio pipelines and as an automatic relay
// fallback whenever direct WebRTC P2P UDP is blocked by symmetric NAT/firewalls.

const SILENT_WAV_DATA_URI =
  'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA';

const TARGET_SAMPLE_RATE = 16000;

function linearToMuLaw(sample: number): number {
  const MAX = 0x7fff;
  const BIAS = 0x84;
  let s = Math.max(-1, Math.min(1, sample)) * MAX;
  const sign = s < 0 ? 0x80 : 0;
  if (s < 0) s = -s;
  s += BIAS;
  if (s > MAX) s = MAX;

  let exponent = 7;
  for (let expMask = 0x4000; (s & expMask) === 0 && exponent > 0; exponent--) {
    expMask >>= 1;
  }
  const mantissa = (s >> (exponent + 3)) & 0x0f;
  return ~(sign | (exponent << 4) | mantissa) & 0xff;
}

const MULAW_DECODE_TABLE = (() => {
  const table = new Float32Array(256);
  for (let i = 0; i < 256; i++) {
    const mu = ~i & 0xff;
    const sign = mu & 0x80;
    const exponent = (mu >> 4) & 0x07;
    const mantissa = mu & 0x0f;
    let magnitude = ((mantissa << 3) + 0x84) << exponent;
    magnitude -= 0x84;
    table[i] = (sign ? -magnitude : magnitude) / 32768;
  }
  return table;
})();

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function unlockCallAudioElements(
  audioEl: HTMLAudioElement | null,
  existingCtx: AudioContext | null
): AudioContext | null {
  if (audioEl && !audioEl.srcObject) {
    try {
      audioEl.muted = false;
      audioEl.volume = 1;
      audioEl.src = SILENT_WAV_DATA_URI;
      audioEl
        .play()
        .then(() => {
          if (!audioEl.srcObject) {
            audioEl.pause();
            audioEl.removeAttribute('src');
          }
        })
        .catch(() => {});
    } catch {
      // Ignore pre-unlock restrictions
    }
  }

  if (typeof window === 'undefined') return existingCtx;
  const Ctx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return existingCtx;

  let ctx = existingCtx;
  if (!ctx || ctx.state === 'closed') {
    ctx = new Ctx();
  }
  if (ctx.state === 'suspended') {
    ctx.resume().catch(() => {});
  }
  return ctx;
}

export class RelayAudioTransport {
  private ctx: AudioContext | null = null;
  private clonedMicTrack: MediaStreamTrack | null = null;
  private sourceNode: MediaStreamAudioSourceNode | null = null;
  private processorNode: ScriptProcessorNode | null = null;
  private silentSinkGain: GainNode | null = null;
  private nextPlayTime = 0;
  private isMuted = false;
  private closed = false;
  private pendingChunks: number[] = [];

  start(
    localStream: MediaStream,
    existingCtx: AudioContext | null,
    onFrame: (base64MuLaw: string, localLevel: number) => void,
    onRemoteLevel: (level: number) => void
  ): AudioContext | null {
    this.stop();
    this.closed = false;

    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return existingCtx;

    const ctx = existingCtx && existingCtx.state !== 'closed' ? existingCtx : new Ctx();
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    this.ctx = ctx;

    const audioTrack = localStream.getAudioTracks()[0];
    if (audioTrack) {
      const cloned = audioTrack.clone();
      cloned.enabled = !this.isMuted;
      this.clonedMicTrack = cloned;
      const clonedStream = new MediaStream([cloned]);

      const source = ctx.createMediaStreamSource(clonedStream);
      // 2048 samples (~42ms at 48kHz), buffered to ~85ms frames before send
      const processor = ctx.createScriptProcessor(2048, 1, 1);
      const zeroGain = ctx.createGain();
      zeroGain.gain.value = 0;

      const inputRate = ctx.sampleRate || 48000;
      const step = inputRate / TARGET_SAMPLE_RATE;

      processor.onaudioprocess = (ev) => {
        if (this.closed || this.isMuted) {
          this.pendingChunks.length = 0;
          return;
        }
        const input = ev.inputBuffer.getChannelData(0);
        let sumSq = 0;
        for (let pos = 0; pos < input.length; pos += step) {
          const idx = Math.min(input.length - 1, Math.floor(pos));
          const s = input[idx];
          sumSq += s * s;
          this.pendingChunks.push(linearToMuLaw(s));
        }

        // Send roughly every 2048 mu-law samples (~128ms at 16kHz -> ~2.7KB base64, ~7.8 msgs/s)
        if (this.pendingChunks.length >= 2048) {
          const bytes = new Uint8Array(this.pendingChunks.splice(0, this.pendingChunks.length));
          const rms = Math.sqrt(sumSq / Math.max(1, input.length / step));
          const level = Math.min(100, Math.round(rms * 380));
          onFrame(bytesToBase64(bytes), level);
        }
      };

      source.connect(processor);
      processor.connect(zeroGain);
      zeroGain.connect(ctx.destination);

      this.sourceNode = source;
      this.processorNode = processor;
      this.silentSinkGain = zeroGain;
    }

    this.nextPlayTime = ctx.currentTime + 0.06;
    this.onRemoteLevelCb = onRemoteLevel;
    return ctx;
  }

  private onRemoteLevelCb: ((level: number) => void) | null = null;

  setMuted(muted: boolean): void {
    this.isMuted = muted;
    if (this.clonedMicTrack) {
      this.clonedMicTrack.enabled = !muted;
    }
  }

  playIncomingFrame(base64MuLaw: string): void {
    const ctx = this.ctx;
    if (this.closed || !ctx || ctx.state === 'closed') return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }

    try {
      const bytes = base64ToBytes(base64MuLaw);
      if (bytes.length === 0) return;
      const buffer = ctx.createBuffer(1, bytes.length, TARGET_SAMPLE_RATE);
      const ch = buffer.getChannelData(0);
      let sumSq = 0;
      for (let i = 0; i < bytes.length; i++) {
        const sample = MULAW_DECODE_TABLE[bytes[i]];
        ch[i] = sample;
        sumSq += sample * sample;
      }

      const rms = Math.sqrt(sumSq / bytes.length);
      this.onRemoteLevelCb?.(Math.min(100, Math.round(rms * 380)));

      const now = ctx.currentTime;
      if (this.nextPlayTime < now + 0.015 || this.nextPlayTime > now + 0.45) {
        this.nextPlayTime = now + 0.05;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.connect(ctx.destination);
      src.start(this.nextPlayTime);
      this.nextPlayTime += buffer.duration;
    } catch {
      // Ignore corrupt frame
    }
  }

  stop(): void {
    this.closed = true;
    this.pendingChunks.length = 0;
    this.onRemoteLevelCb = null;
    try {
      this.processorNode?.disconnect();
    } catch {}
    try {
      this.sourceNode?.disconnect();
    } catch {}
    try {
      this.silentSinkGain?.disconnect();
    } catch {}
    if (this.clonedMicTrack) {
      try {
        this.clonedMicTrack.stop();
      } catch {}
      this.clonedMicTrack = null;
    }
    this.processorNode = null;
    this.sourceNode = null;
    this.silentSinkGain = null;
  }
}
