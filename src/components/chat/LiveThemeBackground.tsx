import React, { useEffect, useRef } from 'react';
import { ChatTheme } from '../../types';

interface LiveThemeBackgroundProps {
  liveType: NonNullable<ChatTheme['liveType']>;
  compact?: boolean;
}

export function LiveThemeBackground({
  liveType,
  compact = false,
}: LiveThemeBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(pointer: coarse)').matches);

    let animId = 0;
    let resizeTimerId = 0;
    let width = canvas.offsetWidth || 800;
    let height = canvas.offsetHeight || 600;
    let dpr =
      compact || isCoarsePointer ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);

    const applySize = () => {
      if (!canvas) return;
      const nextW = Math.max(1, canvas.offsetWidth || 800);
      const nextH = Math.max(1, canvas.offsetHeight || 600);
      const nextDpr =
        compact || isCoarsePointer ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
      const targetCanvasW = Math.round(nextW * nextDpr);
      const targetCanvasH = Math.round(nextH * nextDpr);
      width = nextW;
      height = nextH;
      dpr = nextDpr;
      if (canvas.width !== targetCanvasW || canvas.height !== targetCanvasH) {
        canvas.width = targetCanvasW;
        canvas.height = targetCanvasH;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    const scheduleApplySize = () => {
      window.clearTimeout(resizeTimerId);
      resizeTimerId = window.setTimeout(applySize, 140);
    };

    applySize();

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => scheduleApplySize())
        : null;
    resizeObserver?.observe(canvas);
    window.addEventListener('resize', scheduleApplySize);

    const scale = compact ? 0.45 : isCoarsePointer ? 0.65 : 1;
    const count = (n: number) => Math.max(6, Math.round(n * scale));

    // Pre-generate deterministic-friendly particle pools
    const stars = Array.from({ length: count(75) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 1.5 + 0.4,
      phase: Math.random() * Math.PI * 2,
      speed: 0.02 + Math.random() * 0.04,
      alpha: 0.25 + Math.random() * 0.65,
    }));

    const nodes = Array.from({ length: count(38) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      r: Math.random() * 1.8 + 1.1,
      phase: Math.random() * Math.PI * 2,
    }));

    const meteors = Array.from({ length: count(7) }, () => ({
      x: Math.random() * width * 1.2,
      y: Math.random() * height * 0.5,
      len: 70 + Math.random() * 90,
      speed: 6 + Math.random() * 6,
      alpha: 0.55 + Math.random() * 0.4,
      delay: Math.random() * 180,
    }));

    const petals = Array.from({ length: count(36) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: Math.random() * 6 + 5,
      vx: Math.random() * 0.65 + 0.25,
      vy: Math.random() * 0.95 + 0.45,
      swayPhase: Math.random() * Math.PI * 2,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.035,
      depth: 0.55 + Math.random() * 0.45,
    }));

    const fireflies = Array.from({ length: count(40) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      phase: Math.random() * Math.PI * 2,
      vx: (Math.random() - 0.5) * 0.48,
      vy: (Math.random() - 0.5) * 0.42,
      r: Math.random() * 2.4 + 1.2,
      warm: Math.random() > 0.35,
    }));

    const raindrops = Array.from({ length: count(95) }, () => {
      const depth = 0.4 + Math.random() * 0.8;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        len: (14 + Math.random() * 18) * depth,
        vy: (8 + Math.random() * 6) * depth,
        alpha: 0.14 + depth * 0.2,
      };
    });

    const ripples = Array.from({ length: count(8) }, () => ({
      x: Math.random() * width,
      y: height * (0.72 + Math.random() * 0.25),
      r: Math.random() * 24,
      maxR: 18 + Math.random() * 24,
    }));

    const bokeh = Array.from({ length: count(14) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height * 0.8,
      r: 20 + Math.random() * 48,
      hue: Math.random() > 0.5 ? 200 : 280,
      phase: Math.random() * Math.PI * 2,
    }));

    const snowflakes = Array.from({ length: count(75) }, () => {
      const depth = 0.4 + Math.random() * 0.8;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        r: (1.2 + Math.random() * 2.4) * depth,
        vy: (0.6 + Math.random() * 1.1) * depth,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.28 + depth * 0.45,
      };
    });

    const embers = Array.from({ length: count(48) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.2 + 0.8,
      vy: -(0.35 + Math.random() * 1.15),
      vx: (Math.random() - 0.5) * 0.35,
      phase: Math.random() * Math.PI * 2,
      hue: 15 + Math.random() * 32,
    }));

    const pulses = Array.from({ length: count(14) }, () => ({
      x: Math.floor(Math.random() * 24) * 36,
      y: Math.floor(Math.random() * 18) * 36,
      horizontal: Math.random() > 0.5,
      dir: Math.random() > 0.5 ? 1 : -1,
      speed: 1.6 + Math.random() * 2,
      cyan: Math.random() > 0.4,
      len: 42 + Math.random() * 55,
    }));

    const matrixCols = Math.max(10, Math.floor(width / 18));
    const matrixDrops = Array.from({ length: matrixCols }, () =>
      Math.floor(Math.random() * (height / 18))
    );

    const chromaParticles = Array.from({ length: count(55) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: Math.random() * 2.4 + 0.7,
      vx: (Math.random() - 0.5) * 0.36,
      vy: (Math.random() - 0.5) * 0.36,
      hue: Math.random() * 360,
      alpha: 0.25 + Math.random() * 0.55,
    }));

    const drawStarfield = (t: number, tint = '255, 255, 255', maxYFactor = 1) => {
      stars.forEach((s) => {
        const y = s.y * maxYFactor;
        const twinkle = 0.45 + 0.55 * Math.sin(t * (s.speed * 45) + s.phase);
        ctx.fillStyle = `rgba(${tint}, ${s.alpha * twinkle})`;
        ctx.beginPath();
        ctx.arc(s.x % width, y % height, s.r, 0, Math.PI * 2);
        ctx.fill();
      });
    };

    let t = 0;
    let lastFrameTs = 0;
    const minFrameMs = isCoarsePointer ? 42 : 0;

    const render = (now = 0) => {
      if (document.visibilityState === 'hidden') {
        animId = 0;
        return;
      }

      if (minFrameMs > 0 && lastFrameTs > 0 && now - lastFrameTs < minFrameMs) {
        if (!prefersReducedMotion) {
          animId = requestAnimationFrame(render);
        }
        return;
      }
      lastFrameTs = now;

      if (!prefersReducedMotion) {
        t += isCoarsePointer ? 0.036 : 0.016;
      }

      if (liveType === 'matrix') {
        ctx.fillStyle = 'rgba(2, 10, 5, 0.18)';
        ctx.fillRect(0, 0, width, height);
        ctx.font = '13px monospace';
        const chars = '01TASHAANアイウエオカキクケコ';
        for (let colIdx = 0; colIdx < matrixDrops.length; colIdx++) {
          const yIdx = matrixDrops[colIdx];
          const xPos = colIdx * 18;
          if (xPos > width) continue;
          const char = chars[Math.floor(Math.random() * chars.length)];
          ctx.fillStyle = '#bbf7d0';
          ctx.fillText(char, xPos, yIdx * 18);
          if (yIdx > 1) {
            ctx.fillStyle = 'rgba(34, 197, 94, 0.65)';
            ctx.fillText(chars[(colIdx + yIdx) % chars.length], xPos, (yIdx - 1) * 18);
          }
          if (yIdx * 18 > height && Math.random() > 0.965) {
            matrixDrops[colIdx] = 0;
          } else {
            matrixDrops[colIdx] = yIdx + 1;
          }
        }
      } else if (liveType === 'aurora') {
        const sky = ctx.createLinearGradient(0, 0, 0, height);
        sky.addColorStop(0, '#020611');
        sky.addColorStop(0.6, '#040b18');
        sky.addColorStop(1, '#061321');
        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, width, height);

        drawStarfield(t, '209, 250, 229', 0.72);

        // Luminous aurora ribbons
        for (let b = 0; b < 4; b++) {
          const baseH = height * (0.24 + b * 0.11);
          const grad = ctx.createLinearGradient(0, baseH - 90, 0, baseH + 170);
          if (b % 2 === 0) {
            grad.addColorStop(0, 'rgba(16, 185, 129, 0)');
            grad.addColorStop(0.42, 'rgba(16, 185, 129, 0.24)');
            grad.addColorStop(0.7, 'rgba(6, 182, 212, 0.14)');
            grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
          } else {
            grad.addColorStop(0, 'rgba(56, 189, 248, 0)');
            grad.addColorStop(0.45, 'rgba(34, 211, 238, 0.20)');
            grad.addColorStop(0.75, 'rgba(168, 85, 247, 0.12)');
            grad.addColorStop(1, 'rgba(4, 8, 18, 0)');
          }
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, baseH + 170);
          for (let x = 0; x <= width + 24; x += 24) {
            const wave =
              Math.sin(x * 0.0045 + t * (0.65 + b * 0.18) + b) * 42 +
              Math.cos(x * 0.011 - t * 0.5) * 18;
            ctx.lineTo(x, baseH + wave);
          }
          ctx.lineTo(width, baseH + 170);
          ctx.closePath();
          ctx.fill();
        }
      } else if (liveType === 'nebula') {
        ctx.fillStyle = '#060312';
        ctx.fillRect(0, 0, width, height);

        const clouds = [
          { x: width * 0.28 + Math.sin(t * 0.25) * 40, y: height * 0.34, r: width * 0.45, c: 'rgba(124, 58, 237, 0.22)' },
          { x: width * 0.72 + Math.cos(t * 0.2) * 35, y: height * 0.58, r: width * 0.42, c: 'rgba(236, 72, 153, 0.16)' },
          { x: width * 0.5, y: height * 0.45 + Math.sin(t * 0.3) * 25, r: width * 0.38, c: 'rgba(59, 130, 246, 0.12)' },
        ];
        clouds.forEach((c) => {
          const g = ctx.createRadialGradient(c.x, c.y, 10, c.x, c.y, Math.max(60, c.r));
          g.addColorStop(0, c.c);
          g.addColorStop(1, 'rgba(6, 3, 18, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        });

        drawStarfield(t, '233, 213, 255', 1);

        // Occasional shooting star
        meteors.slice(0, 2).forEach((m) => {
          if (m.delay > 0) {
            m.delay -= 1;
            return;
          }
          const grad = ctx.createLinearGradient(m.x, m.y, m.x - m.len, m.y - m.len * 0.45);
          grad.addColorStop(0, `rgba(245, 208, 254, ${m.alpha})`);
          grad.addColorStop(1, 'rgba(192, 132, 252, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(m.x - m.len, m.y - m.len * 0.45);
          ctx.stroke();
          m.x += m.speed;
          m.y += m.speed * 0.45;
          if (m.x > width + 140 || m.y > height + 100) {
            m.x = Math.random() * width * 0.6;
            m.y = -20;
            m.delay = 90 + Math.random() * 200;
          }
        });
      } else if (liveType === 'constellation') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#030510');
        bg.addColorStop(1, '#070b1c');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        drawStarfield(t, '191, 219, 254', 1);

        const maxDist = compact ? 75 : 135;
        nodes.forEach((n) => {
          n.x += n.vx;
          n.y += n.vy;
          if (n.x < 0 || n.x > width) n.vx *= -1;
          if (n.y < 0 || n.y > height) n.vy *= -1;
        });

        for (let i = 0; i < nodes.length; i++) {
          for (let j = i + 1; j < nodes.length; j++) {
            const dx = nodes[i].x - nodes[j].x;
            const dy = nodes[i].y - nodes[j].y;
            const d = Math.hypot(dx, dy);
            if (d < maxDist) {
              const alpha = (1 - d / maxDist) * 0.34;
              ctx.strokeStyle = `rgba(96, 165, 250, ${alpha})`;
              ctx.lineWidth = 0.9;
              ctx.beginPath();
              ctx.moveTo(nodes[i].x, nodes[i].y);
              ctx.lineTo(nodes[j].x, nodes[j].y);
              ctx.stroke();
            }
          }
        }

        nodes.forEach((n) => {
          const pulse = 0.65 + 0.35 * Math.sin(t * 2.2 + n.phase);
          ctx.fillStyle = `rgba(186, 230, 253, ${0.85 * pulse})`;
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (liveType === 'meteor_shower') {
        const bg = ctx.createLinearGradient(0, 0, width, height);
        bg.addColorStop(0, '#04030d');
        bg.addColorStop(0.55, '#09071a');
        bg.addColorStop(1, '#050816');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        drawStarfield(t, '224, 231, 255', 1);

        meteors.forEach((m) => {
          if (m.delay > 0) {
            m.delay -= 1;
            return;
          }
          const tailX = m.x - m.len;
          const tailY = m.y - m.len * 0.55;
          const grad = ctx.createLinearGradient(m.x, m.y, tailX, tailY);
          grad.addColorStop(0, `rgba(255, 255, 255, ${m.alpha})`);
          grad.addColorStop(0.25, `rgba(125, 211, 252, ${m.alpha * 0.75})`);
          grad.addColorStop(1, 'rgba(139, 92, 246, 0)');
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(m.x, m.y);
          ctx.lineTo(tailX, tailY);
          ctx.stroke();

          ctx.fillStyle = `rgba(255, 255, 255, ${m.alpha})`;
          ctx.beginPath();
          ctx.arc(m.x, m.y, 1.8, 0, Math.PI * 2);
          ctx.fill();

          m.x += m.speed;
          m.y += m.speed * 0.55;
          if (m.x > width + 140 || m.y > height + 120) {
            m.x = Math.random() * width * 0.7 - 80;
            m.y = -30 - Math.random() * 60;
            m.delay = Math.random() * 85;
          }
        });
      } else if (liveType === 'holo_circuit') {
        ctx.fillStyle = '#04070e';
        ctx.fillRect(0, 0, width, height);

        const step = 36;
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.07)';
        ctx.lineWidth = 1;
        for (let x = 0; x < width; x += step) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, height);
          ctx.stroke();
        }
        for (let y = 0; y < height; y += step) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(width, y);
          ctx.stroke();
        }

        // Circuit junction dots
        ctx.fillStyle = 'rgba(56, 189, 248, 0.14)';
        for (let x = step; x < width; x += step * 2) {
          for (let y = step; y < height; y += step * 2) {
            ctx.beginPath();
            ctx.arc(x, y, 1.4, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        // Traveling neon pulses
        pulses.forEach((p) => {
          const color = p.cyan ? '34, 211, 238' : '168, 85, 247';
          const x2 = p.horizontal ? p.x - p.dir * p.len : p.x;
          const y2 = p.horizontal ? p.y : p.y - p.dir * p.len;
          const grad = ctx.createLinearGradient(p.x, p.y, x2, y2);
          grad.addColorStop(0, `rgba(${color}, 0.85)`);
          grad.addColorStop(1, `rgba(${color}, 0)`);
          ctx.strokeStyle = grad;
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(x2, y2);
          ctx.stroke();

          ctx.fillStyle = `rgba(${color}, 0.95)`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, 2.2, 0, Math.PI * 2);
          ctx.fill();

          if (p.horizontal) {
            p.x += p.dir * p.speed;
            if (p.x > width + p.len) p.x = -p.len;
            if (p.x < -p.len) p.x = width + p.len;
          } else {
            p.y += p.dir * p.speed;
            if (p.y > height + p.len) p.y = -p.len;
            if (p.y < -p.len) p.y = height + p.len;
          }
        });
      } else if (liveType === 'synthwave') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#090314');
        bg.addColorStop(0.55, '#19062b');
        bg.addColorStop(1, '#080312');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        drawStarfield(t, '244, 114, 182', 0.48);

        const horizonY = height * 0.52;
        const sunRadius = Math.min(width, height) * 0.2;

        // Glow behind retro sun
        const sunAura = ctx.createRadialGradient(
          width / 2,
          horizonY - sunRadius * 0.25,
          10,
          width / 2,
          horizonY - sunRadius * 0.25,
          sunRadius * 2.2
        );
        sunAura.addColorStop(0, 'rgba(236, 72, 153, 0.35)');
        sunAura.addColorStop(1, 'rgba(11, 4, 22, 0)');
        ctx.fillStyle = sunAura;
        ctx.fillRect(0, 0, width, horizonY);

        // Striped retro sun
        ctx.save();
        ctx.beginPath();
        ctx.arc(width / 2, horizonY - sunRadius * 0.15, sunRadius, Math.PI, 0);
        ctx.clip();
        const sunFill = ctx.createLinearGradient(
          0,
          horizonY - sunRadius * 1.15,
          0,
          horizonY
        );
        sunFill.addColorStop(0, '#fde047');
        sunFill.addColorStop(0.5, '#f97316');
        sunFill.addColorStop(1, '#db2777');
        ctx.fillStyle = sunFill;
        ctx.fillRect(width / 2 - sunRadius, horizonY - sunRadius * 1.2, sunRadius * 2, sunRadius * 1.3);

        ctx.fillStyle = '#120422';
        for (let i = 0; i < 6; i++) {
          const sy = horizonY - (i + 1) * (sunRadius * 0.13);
          ctx.fillRect(width / 2 - sunRadius, sy, sunRadius * 2, 2 + i * 0.5);
        }
        ctx.restore();

        // Retro grid
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.25)';
        ctx.lineWidth = 1;
        for (let i = -10; i <= 10; i++) {
          ctx.beginPath();
          ctx.moveTo(width / 2 + i * 24, horizonY);
          ctx.lineTo(width / 2 + i * 170, height);
          ctx.stroke();
        }
        const offset = (t * 36) % 32;
        for (let y = horizonY; y < height; y += 26) {
          const progress = (y - horizonY) / Math.max(1, height - horizonY);
          const yy = y + offset * progress;
          ctx.beginPath();
          ctx.moveTo(0, yy);
          ctx.lineTo(width, yy);
          ctx.stroke();
        }
      } else if (liveType === 'prism_silk') {
        ctx.fillStyle = '#07040f';
        ctx.fillRect(0, 0, width, height);

        const ribbons = [
          { c1: 'rgba(244, 63, 94, 0.22)', c2: 'rgba(168, 85, 247, 0.14)', y: 0.32, amp: 55, spd: 0.7 },
          { c1: 'rgba(139, 92, 246, 0.20)', c2: 'rgba(56, 189, 248, 0.15)', y: 0.5, amp: 65, spd: 0.55 },
          { c1: 'rgba(34, 211, 238, 0.18)', c2: 'rgba(244, 114, 182, 0.14)', y: 0.68, amp: 48, spd: 0.85 },
        ];
        ribbons.forEach((r, idx) => {
          const grad = ctx.createLinearGradient(0, 0, width, height);
          grad.addColorStop(0, r.c1);
          grad.addColorStop(1, r.c2);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let x = 0; x <= width + 24; x += 24) {
            const y =
              height * r.y +
              Math.sin(x * 0.004 + t * r.spd + idx * 1.4) * r.amp +
              Math.cos(x * 0.009 - t * 0.45) * 20;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fill();
        });
      } else if (liveType === 'sakura') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#130712');
        bg.addColorStop(1, '#1b0b17');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // Soft moon halo
        const moon = ctx.createRadialGradient(
          width * 0.8,
          height * 0.2,
          4,
          width * 0.8,
          height * 0.2,
          140
        );
        moon.addColorStop(0, 'rgba(251, 207, 232, 0.22)');
        moon.addColorStop(1, 'rgba(19, 7, 18, 0)');
        ctx.fillStyle = moon;
        ctx.fillRect(0, 0, width, height);

        petals.forEach((p) => {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = `rgba(249, 168, 212, ${0.32 + p.depth * 0.32})`;
          ctx.beginPath();
          ctx.moveTo(0, -p.size * 0.55);
          ctx.bezierCurveTo(
            p.size * 0.65,
            -p.size * 0.8,
            p.size * 0.9,
            p.size * 0.35,
            0,
            p.size * 0.75
          );
          ctx.bezierCurveTo(
            -p.size * 0.9,
            p.size * 0.35,
            -p.size * 0.65,
            -p.size * 0.8,
            0,
            -p.size * 0.55
          );
          ctx.fill();
          ctx.restore();

          p.x += p.vx + Math.sin(t * 1.4 + p.swayPhase) * 0.35;
          p.y += p.vy * p.depth;
          p.rot += p.vrot;
          if (p.y > height + 16) {
            p.y = -16;
            p.x = Math.random() * width;
          }
          if (p.x > width + 16) p.x = -16;
        });
      } else if (liveType === 'autumn_drift') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#140a04');
        bg.addColorStop(1, '#1d0e06');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        const dusk = ctx.createRadialGradient(width * 0.2, height * 0.15, 10, width * 0.2, height * 0.15, 220);
        dusk.addColorStop(0, 'rgba(245, 158, 11, 0.2)');
        dusk.addColorStop(1, 'rgba(20, 10, 4, 0)');
        ctx.fillStyle = dusk;
        ctx.fillRect(0, 0, width, height);

        petals.forEach((p, idx) => {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle =
            idx % 3 === 0
              ? 'rgba(245, 158, 11, 0.5)'
              : idx % 3 === 1
              ? 'rgba(234, 88, 12, 0.45)'
              : 'rgba(220, 38, 38, 0.4)';
          ctx.beginPath();
          ctx.moveTo(0, -p.size);
          ctx.quadraticCurveTo(p.size * 0.8, 0, 0, p.size);
          ctx.quadraticCurveTo(-p.size * 0.8, 0, 0, -p.size);
          ctx.fill();
          ctx.restore();

          p.x += p.vx * 0.8 + Math.sin(t * 1.2 + p.swayPhase) * 0.55;
          p.y += p.vy * p.depth;
          p.rot += p.vrot * 1.1;
          if (p.y > height + 16) {
            p.y = -16;
            p.x = Math.random() * width;
          }
          if (p.x > width + 16) p.x = -16;
        });
      } else if (liveType === 'fireflies') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#040b07');
        bg.addColorStop(1, '#09160d');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        fireflies.forEach((p) => {
          p.x += p.vx + Math.sin(t + p.phase) * 0.18;
          p.y += p.vy + Math.cos(t * 0.8 + p.phase) * 0.18;
          p.phase += 0.038;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;
          const glow = 0.25 + 0.65 * (0.5 + 0.5 * Math.sin(p.phase));
          const rgb = p.warm ? '190, 242, 100' : '250, 204, 21';
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5.5);
          g.addColorStop(0, `rgba(${rgb}, ${glow})`);
          g.addColorStop(0.35, `rgba(${rgb}, ${glow * 0.4})`);
          g.addColorStop(1, `rgba(${rgb}, 0)`);
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 5.5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (liveType === 'lofi_ember') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#0d0705');
        bg.addColorStop(1, '#1a0e09');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        const hearth = ctx.createRadialGradient(
          width * 0.22,
          height * 0.88,
          12,
          width * 0.22,
          height * 0.88,
          Math.max(width, height) * 0.62
        );
        const flicker = 0.22 + 0.05 * Math.sin(t * 3.8);
        hearth.addColorStop(0, `rgba(245, 158, 11, ${flicker})`);
        hearth.addColorStop(0.5, 'rgba(225, 29, 72, 0.08)');
        hearth.addColorStop(1, 'rgba(13, 7, 5, 0)');
        ctx.fillStyle = hearth;
        ctx.fillRect(0, 0, width, height);

        embers.forEach((e) => {
          e.y += e.vy * 0.65;
          e.x += e.vx + Math.sin(t + e.phase) * 0.22;
          if (e.y < -12) {
            e.y = height + 10;
            e.x = Math.random() * width;
          }
          const alpha = 0.25 + 0.45 * (0.5 + 0.5 * Math.sin(t * 2 + e.phase));
          ctx.fillStyle = `hsla(${e.hue + 14}, 95%, 68%, ${alpha})`;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (liveType === 'rain') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#050812');
        bg.addColorStop(1, '#091121');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // Soft distant city bokeh
        bokeh.forEach((b) => {
          const alpha = 0.04 + 0.03 * Math.sin(t * 1.1 + b.phase);
          const g = ctx.createRadialGradient(b.x, b.y, 2, b.x, b.y, b.r);
          g.addColorStop(0, `hsla(${b.hue}, 80%, 65%, ${alpha})`);
          g.addColorStop(1, 'rgba(5, 8, 18, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
          ctx.fill();
        });

        ctx.lineWidth = 1.15;
        raindrops.forEach((p) => {
          ctx.strokeStyle = `rgba(125, 211, 252, ${p.alpha})`;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 2.6, p.y + p.len);
          ctx.stroke();
          p.y += p.vy;
          p.x -= 1.1;
          if (p.y > height) {
            p.y = -20;
            p.x = Math.random() * (width + 60);
          }
        });

        ripples.forEach((rp) => {
          const alpha = (1 - rp.r / rp.maxR) * 0.28;
          ctx.strokeStyle = `rgba(125, 211, 252, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.ellipse(rp.x, rp.y, rp.r, rp.r * 0.28, 0, 0, Math.PI * 2);
          ctx.stroke();
          rp.r += 0.45;
          if (rp.r >= rp.maxR) {
            rp.r = 1;
            rp.x = Math.random() * width;
            rp.y = height * (0.72 + Math.random() * 0.25);
          }
        });
      } else if (liveType === 'snowfall') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#050c18');
        bg.addColorStop(1, '#0b192b');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        snowflakes.forEach((s) => {
          s.y += s.vy;
          s.x += Math.sin(t * 0.9 + s.phase) * 0.45;
          if (s.y > height + 8) {
            s.y = -8;
            s.x = Math.random() * width;
          }
          if (s.x > width + 8) s.x = -8;
          if (s.x < -8) s.x = width + 8;

          ctx.fillStyle = `rgba(224, 242, 254, ${s.alpha})`;
          ctx.beginPath();
          ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (liveType === 'ocean_waves') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#020813');
        bg.addColorStop(0.55, '#041224');
        bg.addColorStop(1, '#031728');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        drawStarfield(t, '207, 250, 254', 0.55);

        // Luminous moon + glow
        const mx = width * 0.76;
        const my = height * 0.22;
        const moonGlow = ctx.createRadialGradient(mx, my, 8, mx, my, 120);
        moonGlow.addColorStop(0, 'rgba(207, 250, 254, 0.35)');
        moonGlow.addColorStop(1, 'rgba(2, 8, 19, 0)');
        ctx.fillStyle = moonGlow;
        ctx.fillRect(0, 0, width, height);

        // Layered cresting ocean waves
        for (let w = 0; w < 4; w++) {
          const baseY = height * (0.58 + w * 0.1);
          const alpha = 0.14 + w * 0.08;
          ctx.fillStyle =
            w % 2 === 0
              ? `rgba(20, 184, 166, ${alpha})`
              : `rgba(14, 165, 233, ${alpha})`;
          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let x = 0; x <= width + 20; x += 20) {
            const y =
              baseY +
              Math.sin(x * 0.008 + t * (0.9 + w * 0.2) + w) * (14 - w * 1.5);
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fill();
        }
      } else if (liveType === 'magma') {
        ctx.fillStyle = '#100503';
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 4; i++) {
          const cx = width * (0.18 + i * 0.22) + Math.sin(t * 0.55 + i) * 45;
          const cy = height * (0.5 + Math.cos(t * 0.45 + i) * 0.24);
          const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 200);
          g.addColorStop(0, 'rgba(249, 115, 22, 0.24)');
          g.addColorStop(0.55, 'rgba(220, 38, 38, 0.10)');
          g.addColorStop(1, 'rgba(16, 5, 3, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        }
        embers.forEach((e) => {
          e.y += e.vy;
          e.x += e.vx + Math.sin(t * 1.5 + e.phase) * 0.3;
          if (e.y < -10) {
            e.y = height + 10;
            e.x = Math.random() * width;
          }
          ctx.fillStyle = `hsla(${e.hue}, 95%, 60%, 0.72)`;
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        });
      } else if (liveType === 'abyss') {
        const bg = ctx.createLinearGradient(0, 0, 0, height);
        bg.addColorStop(0, '#021226');
        bg.addColorStop(1, '#010710');
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, width, height);

        // Soft underwater caustic rays from surface
        for (let r = 0; r < 4; r++) {
          const rx = width * (0.18 + r * 0.22) + Math.sin(t * 0.4 + r) * 30;
          const g = ctx.createLinearGradient(rx, 0, rx + 50, height * 0.75);
          g.addColorStop(0, 'rgba(34, 211, 238, 0.11)');
          g.addColorStop(1, 'rgba(2, 18, 38, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.moveTo(rx - 25, 0);
          ctx.lineTo(rx + 25, 0);
          ctx.lineTo(rx + 110, height * 0.75);
          ctx.lineTo(rx - 60, height * 0.75);
          ctx.closePath();
          ctx.fill();
        }

        chromaParticles.forEach((p, idx) => {
          p.y -= Math.abs(p.vy) + 0.18;
          p.x += Math.sin(t + idx) * 0.25;
          if (p.y < -12) {
            p.y = height + 12;
            p.x = Math.random() * width;
          }
          const glowR = p.r * 3.5;
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, glowR);
          g.addColorStop(0, `rgba(103, 232, 249, ${p.alpha})`);
          g.addColorStop(1, 'rgba(34, 211, 238, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, glowR, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        // chroma
        ctx.fillStyle = '#070511';
        ctx.fillRect(0, 0, width, height);

        const hueBase = (t * 28) % 360;
        for (let i = 0; i < 3; i++) {
          const cx = width * (0.25 + i * 0.25) + Math.sin(t * 0.5 + i) * 40;
          const cy = height * (0.4 + Math.cos(t * 0.4 + i) * 0.2);
          const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 180);
          g.addColorStop(0, `hsla(${(hueBase + i * 75) % 360}, 85%, 58%, 0.17)`);
          g.addColorStop(1, 'rgba(7, 5, 17, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        }

        chromaParticles.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;
          ctx.fillStyle = `hsla(${(p.hue + t * 35) % 360}, 88%, 68%, ${p.alpha})`;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      if (!prefersReducedMotion) {
        animId = requestAnimationFrame(render);
      } else {
        animId = 0;
      }
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && !prefersReducedMotion && animId === 0) {
        lastFrameTs = 0;
        animId = requestAnimationFrame(render);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    render(0);

    return () => {
      cancelAnimationFrame(animId);
      window.clearTimeout(resizeTimerId);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      resizeObserver?.disconnect();
      window.removeEventListener('resize', scheduleApplySize);
    };
  }, [compact, liveType]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 w-full h-full opacity-95"
    />
  );
}
