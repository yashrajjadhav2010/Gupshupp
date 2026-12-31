import React, { useEffect, useRef } from 'react';
import { PartyPopper } from 'lucide-react';

const FESTIVE_PALETTES = [
  ['#fde047', '#f59e0b', '#fef9c3', '#fb923c'], // Champagne Gold
  ['#e879f9', '#a855f7', '#38bdf8', '#fde047'], // Tashaan Midnight
  ['#38bdf8', '#818cf8', '#f472b6', '#ffffff'], // Ice Neon
  ['#34d399', '#fde047', '#a855f7', '#f9a8d4'], // Festive Prism
];

const CONFETTI_COLORS = [
  '#fde047',
  '#f59e0b',
  '#e879f9',
  '#a855f7',
  '#38bdf8',
  '#fb7185',
  '#34d399',
  '#ffffff',
];

const MAX_ACTIVE_PARTICLES = 560;

type BurstKind = 'chrysanthemum' | 'ring' | 'confetti' | 'text2027';

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  palette: string[];
  kind: BurstKind;
  trail: Array<{ x: number; y: number }>;
}

interface SparkParticle {
  kind: 'spark';
  x: number;
  y: number;
  px: number;
  py: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  age: number;
  life: number;
  drag: number;
  gravity: number;
  twinklePhase: number;
}

interface TextSparkParticle {
  kind: 'text';
  x: number;
  y: number;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  color: string;
  size: number;
  age: number;
  arriveAt: number;
  holdUntil: number;
  life: number;
  twinklePhase: number;
}

interface ConfettiParticle {
  kind: 'confetti';
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: string;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  tilt: number;
  vtilt: number;
  shape: 'rect' | 'circle';
  age: number;
  life: number;
  drag: number;
  gravity: number;
}

type Particle = SparkParticle | TextSparkParticle | ConfettiParticle;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/**
 * Samples pixel coordinates for the bold "2027" text so firework bursts
 * expand outward and lock into crisp shimmering numerals before fading.
 */
function sampleText2027Offsets(viewportWidth: number, isCoarse: boolean): Array<{ dx: number; dy: number }> {
  if (typeof document === 'undefined') return [];
  const off = document.createElement('canvas');
  const fontSize = Math.round(Math.max(46, Math.min(96, viewportWidth * (isCoarse ? 0.19 : 0.135))));
  const canvasW = Math.ceil(fontSize * 3.15);
  const canvasH = Math.ceil(fontSize * 1.35);
  off.width = canvasW;
  off.height = canvasH;
  const octx = off.getContext('2d');
  if (!octx) return [];

  octx.clearRect(0, 0, canvasW, canvasH);
  octx.fillStyle = '#ffffff';
  octx.textAlign = 'center';
  octx.textBaseline = 'middle';
  octx.font = `900 ${fontSize}px system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`;
  octx.fillText('2027', canvasW / 2, canvasH / 2);

  const img = octx.getImageData(0, 0, canvasW, canvasH).data;
  const step = Math.max(3, Math.round(fontSize / (isCoarse ? 14 : 16)));
  const points: Array<{ dx: number; dy: number }> = [];
  const cx = canvasW / 2;
  const cy = canvasH / 2;

  for (let y = 0; y < canvasH; y += step) {
    for (let x = 0; x < canvasW; x += step) {
      const alpha = img[(y * canvasW + x) * 4 + 3];
      if (alpha > 140) {
        points.push({
          dx: x - cx + (Math.random() - 0.5) * 1.2,
          dy: y - cy + (Math.random() - 0.5) * 1.2,
        });
      }
    }
  }

  // Cap density so even large desktop screens stay crisp and silky-smooth
  const maxPts = isCoarse ? 165 : 225;
  if (points.length <= maxPts) return points;
  const sampled: Array<{ dx: number; dy: number }> = [];
  const stride = points.length / maxPts;
  for (let i = 0; i < maxPts; i++) {
    sampled.push(points[Math.floor(i * stride)]);
  }
  return sampled;
}

interface NewYear2027ConfettiOverlayProps {
  /** Increment this counter to fire a single celebratory blast volley. */
  blastTrigger: number;
  onActiveChange?: (active: boolean) => void;
}

export function NewYear2027ConfettiOverlay({
  blastTrigger,
  onActiveChange,
}: NewYear2027ConfettiOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const triggerBlastRef = useRef<(() => void) | null>(null);
  const lastHandledTriggerRef = useRef<number>(0);
  const onActiveChangeRef = useRef(onActiveChange);

  useEffect(() => {
    onActiveChangeRef.current = onActiveChange;
  }, [onActiveChange]);

  useEffect(() => {
    if (blastTrigger <= 0 || blastTrigger === lastHandledTriggerRef.current) return;
    lastHandledTriggerRef.current = blastTrigger;
    triggerBlastRef.current?.();
  }, [blastTrigger]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isCoarsePointer =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);

    let width = Math.max(1, canvas.offsetWidth || 640);
    let height = Math.max(1, canvas.offsetHeight || 600);
    let dpr = isCoarsePointer ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    let textOffsets: Array<{ dx: number; dy: number }> = [];
    let lastSampledBucket = 0;

    const refreshSize = () => {
      const nextW = Math.max(1, canvas.offsetWidth || 640);
      const nextH = Math.max(1, canvas.offsetHeight || 600);
      const nextDpr = isCoarsePointer ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      const targetW = Math.round(nextW * nextDpr);
      const targetH = Math.round(nextH * nextDpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      const bucket = Math.round(width / 60);
      if (bucket !== lastSampledBucket) {
        lastSampledBucket = bucket;
        textOffsets = sampleText2027Offsets(width, isCoarsePointer);
      }
    };

    refreshSize();

    let resizeTimer = 0;
    const scheduleResize = () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(refreshSize, 120);
    };
    const resizeObserver =
      typeof ResizeObserver !== 'undefined' ? new ResizeObserver(scheduleResize) : null;
    resizeObserver?.observe(canvas);
    window.addEventListener('resize', scheduleResize);

    const rockets: Rocket[] = [];
    const particles: Particle[] = [];

    const trimParticlesIfNeeded = () => {
      const overflow = particles.length - MAX_ACTIVE_PARTICLES;
      if (overflow > 0) {
        particles.splice(0, overflow);
      }
    };

    let burstCounter = 0;
    let lastTextBurstIndex = -99;

    const chooseNextKind = (forced?: BurstKind): BurstKind => {
      if (forced) {
        if (forced === 'text2027') lastTextBurstIndex = burstCounter;
        burstCounter++;
        return forced;
      }
      const index = burstCounter++;
      const cooledDown = index - lastTextBurstIndex >= 3;
      // Only some blasts form "2027" text; remaining blasts stay regular fireworks/confetti
      if (cooledDown && Math.random() < 0.38) {
        lastTextBurstIndex = index;
        return 'text2027';
      }
      const roll = Math.random();
      if (roll < 0.45) return 'chrysanthemum';
      if (roll < 0.72) return 'confetti';
      return 'ring';
    };

    const launchRocket = (forcedKind?: BurstKind) => {
      const kind = chooseNextKind(forcedKind);
      const palette = pick(FESTIVE_PALETTES);
      const isText = kind === 'text2027';
      const xMargin = isText ? Math.min(width * 0.24, 150) : Math.min(width * 0.14, 70);
      const startX = xMargin + Math.random() * Math.max(40, width - xMargin * 2);
      const targetY = isText
        ? height * (0.2 + Math.random() * 0.2)
        : height * (0.14 + Math.random() * 0.34);
      const distance = Math.max(120, height + 10 - targetY);
      const speed = Math.sqrt(distance * 0.22) * (0.94 + Math.random() * 0.12);

      rockets.push({
        x: startX,
        y: height + 8,
        vx: (Math.random() - 0.5) * (isText ? 0.4 : 1.1),
        vy: -speed,
        targetY,
        color: isText ? '#fde047' : palette[0],
        palette,
        kind,
        trail: [],
      });
    };

    const launchCornerConfetti = (side?: 'left' | 'right') => {
      const fromLeft = side ? side === 'left' : Math.random() > 0.5;
      const originX = fromLeft ? -4 : width + 4;
      const originY = height * (0.72 + Math.random() * 0.16);
      const count = isCoarsePointer ? 18 : 28;
      for (let i = 0; i < count; i++) {
        const angle = fromLeft
          ? -Math.PI * (0.18 + Math.random() * 0.28)
          : -Math.PI * (0.54 + Math.random() * 0.28);
        const speed = 5.5 + Math.random() * 5.8;
        particles.push({
          kind: 'confetti',
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: pick(CONFETTI_COLORS),
          w: 6 + Math.random() * 5,
          h: 3.5 + Math.random() * 3,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.24,
          tilt: Math.random() * Math.PI * 2,
          vtilt: 0.08 + Math.random() * 0.12,
          shape: Math.random() > 0.25 ? 'rect' : 'circle',
          age: 0,
          life: 110 + Math.random() * 55,
          drag: 0.975,
          gravity: 0.12,
        });
      }
      trimParticlesIfNeeded();
    };

    const detonateRocket = (rocket: Rocket) => {
      const { x, y, palette, kind } = rocket;

      if (kind === 'text2027' && textOffsets.length > 0) {
        // Subtle inner golden flash sparks behind the 2027 burst
        const coreSparks = isCoarsePointer ? 18 : 28;
        for (let i = 0; i < coreSparks; i++) {
          const angle = (Math.PI * 2 * i) / coreSparks + (Math.random() - 0.5) * 0.12;
          const speed = 1.6 + Math.random() * 2.8;
          particles.push({
            kind: 'spark',
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: i % 2 === 0 ? '#fef9c3' : palette[1 % palette.length],
            size: 1.8 + Math.random() * 1.4,
            age: 0,
            life: 32 + Math.random() * 16,
            drag: 0.93,
            gravity: 0.03,
            twinklePhase: Math.random() * Math.PI * 2,
          });
        }

        // Clamp horizontal center so the full "2027" text always stays inside the chat pane
        const halfTextW = Math.min(width * 0.42, 165);
        const safeCenterX = Math.max(halfTextW, Math.min(width - halfTextW, x));
        const safeCenterY = Math.max(58, Math.min(height * 0.58, y));

        const useDualTone = Math.random() > 0.35;
        for (let i = 0; i < textOffsets.length; i++) {
          const pt = textOffsets[i];
          const color = useDualTone
            ? pt.dx < 0
              ? '#fde047'
              : '#e879f9'
            : i % 3 === 0
            ? '#fef08a'
            : i % 3 === 1
            ? palette[0]
            : '#ffffff';
          particles.push({
            kind: 'text',
            x: safeCenterX,
            y: safeCenterY,
            startX: safeCenterX,
            startY: safeCenterY,
            targetX: safeCenterX + pt.dx,
            targetY: safeCenterY + pt.dy,
            vx: (Math.random() - 0.5) * 0.9,
            vy: 0.25 + Math.random() * 0.55,
            color,
            size: isCoarsePointer ? 2.1 : 2.35,
            age: 0,
            arriveAt: 22 + Math.random() * 10,
            holdUntil: 92 + Math.random() * 18,
            life: 148 + Math.random() * 34,
            twinklePhase: Math.random() * Math.PI * 2,
          });
        }
        trimParticlesIfNeeded();
        return;
      }

      if (kind === 'confetti') {
        const count = isCoarsePointer ? 28 : 44;
        for (let i = 0; i < count; i++) {
          const angle = Math.random() * Math.PI * 2;
          const speed = 1.8 + Math.random() * 5.2;
          particles.push({
            kind: 'confetti',
            x,
            y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1.2,
            color: pick(CONFETTI_COLORS),
            w: 6 + Math.random() * 4.5,
            h: 3.5 + Math.random() * 2.5,
            rot: Math.random() * Math.PI * 2,
            vrot: (Math.random() - 0.5) * 0.22,
            tilt: Math.random() * Math.PI * 2,
            vtilt: 0.08 + Math.random() * 0.12,
            shape: Math.random() > 0.2 ? 'rect' : 'circle',
            age: 0,
            life: 92 + Math.random() * 50,
            drag: 0.96,
            gravity: 0.11,
          });
        }
        trimParticlesIfNeeded();
        return;
      }

      if (kind === 'ring') {
        const outerCount = isCoarsePointer ? 28 : 40;
        for (let i = 0; i < outerCount; i++) {
          const angle = (Math.PI * 2 * i) / outerCount;
          const speed = 3.8 + (Math.random() - 0.5) * 0.45;
          particles.push({
            kind: 'spark',
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: i % 2 === 0 ? palette[0] : palette[1 % palette.length],
            size: 2.3 + Math.random() * 1.1,
            age: 0,
            life: 52 + Math.random() * 22,
            drag: 0.955,
            gravity: 0.055,
            twinklePhase: Math.random() * Math.PI * 2,
          });
        }
        const innerCount = isCoarsePointer ? 12 : 18;
        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount;
          const speed = 1.9 + Math.random() * 0.45;
          particles.push({
            kind: 'spark',
            x,
            y,
            px: x,
            py: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            color: '#ffffff',
            size: 1.7 + Math.random() * 0.8,
            age: 0,
            life: 40 + Math.random() * 18,
            drag: 0.95,
            gravity: 0.05,
            twinklePhase: Math.random() * Math.PI * 2,
          });
        }
        trimParticlesIfNeeded();
        return;
      }

      // Classic radial chrysanthemum fire shot
      const count = isCoarsePointer ? 34 : 52;
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.14;
        const layer = i % 3 === 0 ? 1.0 : i % 3 === 1 ? 0.72 : 0.48;
        const speed = (2.8 + Math.random() * 2.5) * layer;
        particles.push({
          kind: 'spark',
          x,
          y,
          px: x,
          py: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          color: pick(palette),
          size: 1.8 + Math.random() * 1.4,
          age: 0,
          life: 48 + Math.random() * 28,
          drag: 0.955,
          gravity: 0.068,
          twinklePhase: Math.random() * Math.PI * 2,
        });
      }
      trimParticlesIfNeeded();
    };

    let rafId = 0;
    let isRunning = false;
    let lastFrameTime = performance.now();
    let clickCount = 0;
    let volleyTimers: number[] = [];

    const clearVolleyTimers = () => {
      for (const id of volleyTimers) window.clearTimeout(id);
      volleyTimers = [];
    };

    const startLoop = () => {
      if (isRunning || document.hidden) return;
      isRunning = true;
      onActiveChangeRef.current?.(true);
      lastFrameTime = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const stopLoop = () => {
      isRunning = false;
      onActiveChangeRef.current?.(false);
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    const scheduleVolleyTimer = (delayMs: number, fn: () => void) => {
      const id = window.setTimeout(() => {
        volleyTimers = volleyTimers.filter((t) => t !== id);
        if (!document.hidden) {
          fn();
          startLoop();
        }
      }, delayMs);
      volleyTimers.push(id);
    };

    // Fires a single crisp celebratory volley on button click — never loops continuously.
    const fireOneShotBlast = () => {
      if (document.hidden) return;
      clearVolleyTimers();
      clickCount++;

      // First click guarantees a celebratory "2027" + regular combo; after that,
      // only some blasts show "2027" text and the rest stay regular fireworks/confetti.
      const includeTextBurst = clickCount === 1 || clickCount % 3 === 0;

      if (includeTextBurst) {
        launchRocket('chrysanthemum');
        launchCornerConfetti('left');
        launchCornerConfetti('right');
        scheduleVolleyTimer(340, () => launchRocket('text2027'));
      } else {
        launchRocket(Math.random() > 0.45 ? 'chrysanthemum' : 'ring');
        launchCornerConfetti();
        scheduleVolleyTimer(260, () => launchRocket('confetti'));
      }

      startLoop();
    };

    triggerBlastRef.current = fireOneShotBlast;

    const tick = (now: number) => {
      if (!isRunning) return;
      const dt = Math.min(2.2, Math.max(0.5, (now - lastFrameTime) / 16.6667));
      lastFrameTime = now;

      ctx.clearRect(0, 0, width, height);

      // 1. Rising rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 9) r.trail.shift();

        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy *= Math.pow(0.988, dt);

        if (r.trail.length > 1) {
          for (let t = 1; t < r.trail.length; t++) {
            const p0 = r.trail[t - 1];
            const p1 = r.trail[t];
            ctx.save();
            ctx.strokeStyle = r.color;
            ctx.lineWidth = (t / r.trail.length) * 2.6;
            ctx.globalAlpha = (t / r.trail.length) * 0.65;
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(p0.x, p0.y);
            ctx.lineTo(p1.x, p1.y);
            ctx.stroke();
            ctx.restore();
          }
        }

        ctx.save();
        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = 0.92;
        ctx.beginPath();
        ctx.arc(r.x, r.y, r.kind === 'text2027' ? 2.8 : 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        if (r.y <= r.targetY || r.vy >= -0.8) {
          rockets.splice(i, 1);
          detonateRocket(r);
        }
      }

      // 2. Particles (sparks, "2027" text sparks, and confetti)
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.age += dt;
        if (p.age >= p.life) {
          particles.splice(i, 1);
          continue;
        }

        if (p.kind === 'confetti') {
          p.vx *= Math.pow(p.drag, dt);
          p.vy = p.vy * Math.pow(p.drag, dt) + p.gravity * dt;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.rot += p.vrot * dt;
          p.tilt += p.vtilt * dt;

          const progress = p.age / p.life;
          const alpha = progress < 0.72 ? 0.9 : Math.max(0, (1 - progress) / 0.28) * 0.9;

          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.color;
          if (p.shape === 'circle') {
            ctx.beginPath();
            ctx.arc(0, 0, p.h * 0.75, 0, Math.PI * 2);
            ctx.fill();
          } else {
            const w = Math.max(1.2, Math.abs(Math.cos(p.tilt)) * p.w);
            ctx.fillRect(-w / 2, -p.h / 2, w, p.h);
          }
          ctx.restore();
          continue;
        }

        if (p.kind === 'text') {
          let alpha = 1;
          let size = p.size;

          if (p.age < p.arriveAt) {
            const t = p.age / p.arriveAt;
            const eased = 1 - Math.pow(1 - t, 3);
            p.x = p.startX + (p.targetX - p.startX) * eased;
            p.y = p.startY + (p.targetY - p.startY) * eased;
            alpha = 0.45 + 0.55 * eased;
          } else if (p.age < p.holdUntil) {
            const twinkle = 0.78 + 0.22 * Math.sin(p.age * 0.32 + p.twinklePhase);
            p.x = p.targetX + Math.sin(p.age * 0.12 + p.twinklePhase) * 0.35;
            p.y = p.targetY + Math.cos(p.age * 0.12 + p.twinklePhase) * 0.35;
            alpha = twinkle;
            size = p.size * (0.95 + 0.22 * twinkle);
          } else {
            const fallProgress = (p.age - p.holdUntil) / Math.max(1, p.life - p.holdUntil);
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            p.vy += 0.025 * dt;
            alpha = Math.max(0, (1 - fallProgress) * 0.88);
            size = p.size * (1 - fallProgress * 0.35);
          }

          ctx.save();
          ctx.globalAlpha = alpha * 0.34;
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, size * 2.1, 0, Math.PI * 2);
          ctx.fill();

          ctx.globalAlpha = alpha;
          ctx.fillStyle = p.age >= p.arriveAt && p.age < p.holdUntil ? '#ffffff' : p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, size * 0.88, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          continue;
        }

        p.px = p.x;
        p.py = p.y;
        p.vx *= Math.pow(p.drag, dt);
        p.vy = p.vy * Math.pow(p.drag, dt) + p.gravity * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;

        const progress = p.age / p.life;
        const twinkle = 0.78 + 0.22 * Math.sin(p.age * 0.45 + p.twinklePhase);
        const alpha = Math.max(0, (1 - progress) * twinkle * 0.9);

        ctx.save();
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.size;
        ctx.lineCap = 'round';
        ctx.globalAlpha = alpha * 0.85;
        ctx.beginPath();
        ctx.moveTo(p.px, p.py);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();

        ctx.fillStyle = '#ffffff';
        ctx.globalAlpha = alpha * 0.65;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.size * 0.52, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }

      if (rockets.length === 0 && particles.length === 0 && volleyTimers.length === 0) {
        ctx.clearRect(0, 0, width, height);
        stopLoop();
        return;
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibilityChange = () => {
      if (document.hidden) {
        stopLoop();
        clearVolleyTimers();
      } else if (rockets.length > 0 || particles.length > 0) {
        startLoop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Unused helper guard: keep chooseNextKind referenced if future modes need it
    void chooseNextKind;

    return () => {
      triggerBlastRef.current = null;
      clearVolleyTimers();
      stopLoop();
      window.clearTimeout(resizeTimer);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 w-full h-full z-[15]"
    />
  );
}

interface NewYear2027ToggleProps {
  active: boolean;
  onBlast: () => void;
}

export function NewYear2027Toggle({ active, onBlast }: NewYear2027ToggleProps) {
  return (
    <button
      type="button"
      onClick={onBlast}
      title="Tap to fire a New Year 2027 confetti & fireworks blast"
      aria-label="Fire a New Year 2027 confetti blast"
      className={`min-h-[34px] px-3 rounded-full border backdrop-blur-md text-[11px] font-bold flex items-center gap-1.5 active:scale-90 transition-all shadow-lg ${
        active
          ? 'bg-[#1a1326]/92 border-amber-400/60 text-amber-200 shadow-amber-500/25'
          : 'bg-[#12101d]/82 border-white/15 text-zinc-200 hover:text-amber-200 hover:border-amber-400/45 hover:bg-[#191426]/92'
      }`}
    >
      <PartyPopper
        className={`w-3.5 h-3.5 shrink-0 transition-transform ${
          active ? 'text-amber-300 scale-110' : 'text-amber-300/80'
        }`}
      />
      <span className="tracking-wide font-mono-num">2027</span>
    </button>
  );
}
