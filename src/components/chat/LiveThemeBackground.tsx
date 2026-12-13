import React, { useEffect, useRef } from 'react';
import { ChatTheme } from '../../types';

interface LiveThemeBackgroundProps {
  liveType: NonNullable<ChatTheme['liveType']>;
}

export function LiveThemeBackground({ liveType }: LiveThemeBackgroundProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let width = (canvas.width = canvas.offsetWidth || 800);
    let height = (canvas.height = canvas.offsetHeight || 600);

    const handleResize = () => {
      if (!canvas) return;
      width = canvas.width = canvas.offsetWidth || 800;
      height = canvas.height = canvas.offsetHeight || 600;
    };
    window.addEventListener('resize', handleResize);

    // Theme-specific particle state
    const particles: any[] = [];
    if (liveType === 'nebula' || liveType === 'abyss' || liveType === 'chroma') {
      for (let i = 0; i < 65; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          r: Math.random() * 2.4 + 0.6,
          vx: (Math.random() - 0.5) * 0.35,
          vy: (Math.random() - 0.5) * 0.35,
          hue: Math.random() * 360,
          alpha: Math.random() * 0.6 + 0.25,
        });
      }
    } else if (liveType === 'sakura') {
      for (let i = 0; i < 36; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          size: Math.random() * 6 + 4,
          vx: Math.random() * 0.8 + 0.3,
          vy: Math.random() * 1.1 + 0.5,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 0.04,
        });
      }
    } else if (liveType === 'fireflies') {
      for (let i = 0; i < 42; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          phase: Math.random() * Math.PI * 2,
          vx: (Math.random() - 0.5) * 0.5,
          vy: (Math.random() - 0.5) * 0.5,
          r: Math.random() * 3 + 1.5,
        });
      }
    } else if (liveType === 'rain') {
      for (let i = 0; i < 90; i++) {
        particles.push({
          x: Math.random() * width,
          y: Math.random() * height,
          len: Math.random() * 18 + 10,
          vy: Math.random() * 7 + 6,
        });
      }
    } else if (liveType === 'matrix') {
      const cols = Math.max(12, Math.floor(width / 18));
      for (let i = 0; i < cols; i++) {
        particles.push(Math.floor(Math.random() * (height / 18)));
      }
    }

    let t = 0;
    const render = () => {
      t += 0.016;

      if (liveType === 'matrix') {
        ctx.fillStyle = 'rgba(3, 11, 5, 0.14)';
        ctx.fillRect(0, 0, width, height);
        ctx.fillStyle = '#22c55e';
        ctx.font = '13px monospace';
        const chars = '01GUPSHUPアイウエオ';
        particles.forEach((yIdx, colIdx) => {
          const char = chars[Math.floor(Math.random() * chars.length)];
          ctx.fillText(char, colIdx * 18, yIdx * 18);
          if (yIdx * 18 > height && Math.random() > 0.975) {
            particles[colIdx] = 0;
          } else {
            particles[colIdx] = yIdx + 1;
          }
        });
      } else if (liveType === 'aurora') {
        ctx.fillStyle = '#040812';
        ctx.fillRect(0, 0, width, height);
        for (let b = 0; b < 3; b++) {
          const grad = ctx.createLinearGradient(0, 0, width, height);
          grad.addColorStop(0, b === 0 ? 'rgba(16,185,129,0.16)' : 'rgba(6,182,212,0.14)');
          grad.addColorStop(1, 'rgba(139,92,246,0.08)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(0, height);
          for (let x = 0; x <= width; x += 40) {
            const y =
              height * (0.35 + b * 0.12) +
              Math.sin(x * 0.005 + t * (0.8 + b * 0.25)) * 55;
            ctx.lineTo(x, y);
          }
          ctx.lineTo(width, height);
          ctx.closePath();
          ctx.fill();
        }
      } else if (liveType === 'synthwave') {
        ctx.fillStyle = '#0b0416';
        ctx.fillRect(0, 0, width, height);
        // Horizon glow
        const sunGrad = ctx.createRadialGradient(
          width / 2,
          height * 0.48,
          10,
          width / 2,
          height * 0.48,
          width * 0.4
        );
        sunGrad.addColorStop(0, 'rgba(217, 70, 239, 0.26)');
        sunGrad.addColorStop(1, 'rgba(11, 4, 22, 0)');
        ctx.fillStyle = sunGrad;
        ctx.fillRect(0, 0, width, height);

        // Retro perspective grid
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.18)';
        ctx.lineWidth = 1;
        const horizonY = height * 0.52;
        for (let i = -8; i <= 8; i++) {
          ctx.beginPath();
          ctx.moveTo(width / 2 + i * 25, horizonY);
          ctx.lineTo(width / 2 + i * 160, height);
          ctx.stroke();
        }
        const offset = (t * 30) % 35;
        for (let y = horizonY; y < height; y += 28) {
          const yy = y + (offset * (y - horizonY)) / (height - horizonY);
          ctx.beginPath();
          ctx.moveTo(0, yy);
          ctx.lineTo(width, yy);
          ctx.stroke();
        }
      } else if (liveType === 'magma') {
        ctx.fillStyle = '#120604';
        ctx.fillRect(0, 0, width, height);
        for (let i = 0; i < 4; i++) {
          const cx = width * (0.2 + i * 0.22) + Math.sin(t * 0.6 + i) * 45;
          const cy = height * (0.4 + Math.cos(t * 0.5 + i) * 0.2);
          const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 190);
          g.addColorStop(0, 'rgba(249, 115, 22, 0.22)');
          g.addColorStop(0.6, 'rgba(220, 38, 38, 0.08)');
          g.addColorStop(1, 'rgba(18, 6, 4, 0)');
          ctx.fillStyle = g;
          ctx.fillRect(0, 0, width, height);
        }
      } else if (liveType === 'rain') {
        ctx.fillStyle = '#060913';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.2;
        particles.forEach((p) => {
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p.x - 2, p.y + p.len);
          ctx.stroke();
          p.y += p.vy;
          p.x -= 0.7;
          if (p.y > height) {
            p.y = -20;
            p.x = Math.random() * width;
          }
        });
      } else if (liveType === 'sakura') {
        ctx.fillStyle = '#120810';
        ctx.fillRect(0, 0, width, height);
        particles.forEach((p) => {
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.fillStyle = 'rgba(244, 114, 182, 0.42)';
          ctx.beginPath();
          ctx.ellipse(0, 0, p.size, p.size * 0.55, 0, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
          p.x += p.vx;
          p.y += p.vy;
          p.rot += p.vrot;
          if (p.y > height + 10) {
            p.y = -10;
            p.x = Math.random() * width;
          }
          if (p.x > width + 10) p.x = -10;
        });
      } else if (liveType === 'fireflies') {
        ctx.fillStyle = '#050d08';
        ctx.fillRect(0, 0, width, height);
        particles.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          p.phase += 0.04;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;
          const glow = 0.25 + 0.55 * (0.5 + 0.5 * Math.sin(p.phase));
          const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 5);
          g.addColorStop(0, `rgba(163, 230, 53, ${glow})`);
          g.addColorStop(1, 'rgba(163, 230, 53, 0)');
          ctx.fillStyle = g;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r * 5, 0, Math.PI * 2);
          ctx.fill();
        });
      } else {
        // nebula, abyss, chroma
        ctx.fillStyle =
          liveType === 'abyss'
            ? '#020914'
            : liveType === 'chroma'
            ? '#090612'
            : '#070412';
        ctx.fillRect(0, 0, width, height);
        particles.forEach((p) => {
          p.x += p.vx;
          p.y += p.vy;
          if (p.x < 0) p.x = width;
          if (p.x > width) p.x = 0;
          if (p.y < 0) p.y = height;
          if (p.y > height) p.y = 0;
          const color =
            liveType === 'abyss'
              ? `rgba(34, 211, 238, ${p.alpha})`
              : liveType === 'chroma'
              ? `hsla(${(p.hue + t * 35) % 360}, 85%, 65%, ${p.alpha})`
              : `rgba(192, 132, 252, ${p.alpha})`;
          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        });
      }

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);

    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', handleResize);
    };
  }, [liveType]);

  return (
    <canvas
      ref={canvasRef}
      className="pointer-events-none absolute inset-0 w-full h-full opacity-90"
    />
  );
}
