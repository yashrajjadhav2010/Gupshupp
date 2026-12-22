import * as THREE from 'three';
import { shadeHexColor } from '../../services/avatarStickerService';
import type { CustomAvatarConfig } from '../../types/avatar';

function projectSpherePointToCanvas(
  x: number,
  y: number,
  z: number,
  width: number,
  height: number
): [number, number] {
  const len = Math.hypot(x, y, z) || 1;
  const nx = x / len;
  const ny = Math.max(-1, Math.min(1, y / len));
  const nz = z / len;
  let phi = Math.atan2(nz, -nx);
  if (phi < 0) phi += Math.PI * 2;
  const theta = Math.acos(ny);
  const u = phi / (Math.PI * 2);
  const vTopDown = theta / Math.PI;
  return [u * width, vTopDown * height];
}

export function createStudioFloorShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size / 2);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.32)');
    grad.addColorStop(0.5, 'rgba(15, 23, 42, 0.12)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createIrisTexture(eyeColorHex: string): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const cx = size / 2;
    const cy = size / 2;
    const r = size * 0.48;

    // Base rich iris fill
    const darkRim = shadeHexColor(eyeColorHex, -65);
    const brightMid = shadeHexColor(eyeColorHex, 34);

    const radial = ctx.createRadialGradient(cx, cy, r * 0.25, cx, cy, r);
    radial.addColorStop(0, darkRim);
    radial.addColorStop(0.32, brightMid);
    radial.addColorStop(0.68, eyeColorHex);
    radial.addColorStop(0.92, darkRim);
    radial.addColorStop(1, '#09090b');

    ctx.fillStyle = radial;
    ctx.fillRect(0, 0, size, size);

    // Subtle iris fibers for crisp Bitmoji-style eye clarity
    ctx.save();
    ctx.translate(cx, cy);
    for (let i = 0; i < 64; i++) {
      const ang = (i / 64) * Math.PI * 2;
      ctx.rotate(ang);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(255,255,255,0.14)' : 'rgba(0,0,0,0.16)';
      ctx.lineWidth = i % 3 === 0 ? 3 : 1.5;
      ctx.beginPath();
      ctx.moveTo(r * 0.34, 0);
      ctx.lineTo(r * 0.88, 0);
      ctx.stroke();
      ctx.rotate(-ang);
    }
    ctx.restore();

    // Inner amber/gold collar highlight near pupil
    const innerGlow = ctx.createRadialGradient(cx, cy, r * 0.28, cx, cy, r * 0.52);
    innerGlow.addColorStop(0, 'rgba(255,235,195,0.34)');
    innerGlow.addColorStop(1, 'rgba(255,235,195,0)');
    ctx.fillStyle = innerGlow;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.52, 0, Math.PI * 2);
    ctx.fill();

    // Crisp pupil
    ctx.fillStyle = '#07070a';
    ctx.beginPath();
    ctx.arc(cx, cy, r * 0.38, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createHairStrandTexture(hairColor: string): THREE.CanvasTexture {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    ctx.fillStyle = hairColor;
    ctx.fillRect(0, 0, w, h);

    const lighter = shadeHexColor(hairColor, 12);
    const darker = shadeHexColor(hairColor, -14);

    for (let x = 0; x < w; x += 4) {
      ctx.strokeStyle = x % 8 === 0 ? lighter : darker;
      ctx.globalAlpha = x % 12 === 0 ? 0.14 : 0.1;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.bezierCurveTo(x + 1.5, h * 0.33, x - 1.5, h * 0.66, x, h);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

export function createFaceSkinTexture(config: Required<CustomAvatarConfig>): THREE.CanvasTexture {
  const w = 1024;
  const h = 512;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const base = config.skinTone;
    const warmCheek = shadeHexColor(base, 6);
    const shadowTone = shadeHexColor(base, -16);

    // Base skin coat
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);

    const drawSoftSpot = (
      px: number,
      py: number,
      pz: number,
      rx: number,
      ry: number,
      color: string,
      alpha: number
    ) => {
      const [cx, cy] = projectSpherePointToCanvas(px, py, pz, w, h);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(1, ry / Math.max(1, rx));
      const grad = ctx.createRadialGradient(0, 0, 2, 0, 0, rx);
      grad.addColorStop(0, color);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    };

    // Forehead highlight & soft under-chin shadow
    drawSoftSpot(0, 0.34, 0.5, 64, 38, shadeHexColor(base, 10), 0.28);
    drawSoftSpot(0, -0.58, 0.15, 100, 56, shadowTone, 0.24);

    // Subtle eye socket crease shadow
    drawSoftSpot(-0.195, 0.055, 0.54, 36, 24, shadowTone, 0.28);
    drawSoftSpot(0.195, 0.055, 0.54, 36, 24, shadowTone, 0.28);

    // Subtle nose tip & cheek warmth
    drawSoftSpot(0, -0.04, 0.6, 18, 15, '#f48a7a', 0.1);
    drawSoftSpot(-0.27, -0.09, 0.48, 36, 24, warmCheek, 0.16);
    drawSoftSpot(0.27, -0.09, 0.48, 36, 24, warmCheek, 0.16);

    // Cheek Blush (gentle and natural)
    if (config.blush !== 'none') {
      const blushColor =
        config.blush === 'peach'
          ? '#fb923c'
          : config.blush === 'sunkissed'
          ? '#f97316'
          : config.blush === 'berry'
          ? '#db2777'
          : config.blush === 'sunburn_nose'
          ? '#f43f5e'
          : config.blush === 'bronze_contour'
          ? '#b45309'
          : '#fb7185';
      const blushAlpha =
        config.blush === 'rosy' || config.blush === 'berry'
          ? 0.28
          : config.blush === 'peach' || config.blush === 'sunkissed' || config.blush === 'sunburn_nose'
          ? 0.24
          : config.blush === 'bronze_contour'
          ? 0.22
          : 0.12;
      if (config.blush === 'bronze_contour') {
        drawSoftSpot(-0.34, -0.15, 0.44, 40, 22, blushColor, blushAlpha);
        drawSoftSpot(0.34, -0.15, 0.44, 40, 22, blushColor, blushAlpha);
      } else {
        drawSoftSpot(-0.27, -0.095, 0.49, 34, 21, blushColor, blushAlpha);
        drawSoftSpot(0.27, -0.095, 0.49, 34, 21, blushColor, blushAlpha);
        if (config.blush === 'sunburn_nose') {
          drawSoftSpot(0, -0.055, 0.59, 32, 16, blushColor, 0.25);
        }
      }
    }

    // Eye Makeup Eyeshadow Base (mapped slightly above eye socket crease)
    if (
      config.eyeMakeup === 'smoky' ||
      config.eyeMakeup === 'glam_gold' ||
      config.eyeMakeup === 'rose_tint' ||
      config.eyeMakeup === 'kohl_kajal' ||
      config.eyeMakeup === 'pastel_lilac' ||
      config.eyeMakeup === 'cut_crease'
    ) {
      const shadowCol =
        config.eyeMakeup === 'glam_gold'
          ? '#fbbf24'
          : config.eyeMakeup === 'rose_tint'
          ? '#fb7185'
          : config.eyeMakeup === 'pastel_lilac'
          ? '#c084fc'
          : config.eyeMakeup === 'cut_crease'
          ? '#f472b6'
          : '#18181b';
      const shadowAlpha =
        config.eyeMakeup === 'smoky' || config.eyeMakeup === 'kohl_kajal' ? 0.44 : 0.36;
      drawSoftSpot(-0.195, 0.085, 0.53, 30, 18, shadowCol, shadowAlpha);
      drawSoftSpot(0.195, 0.085, 0.53, 30, 18, shadowCol, shadowAlpha);
    }

    if (config.eyeMakeup === 'glitter_tear') {
      drawSoftSpot(-0.115, 0.028, 0.57, 14, 14, '#fef08a', 0.65);
      drawSoftSpot(0.115, 0.028, 0.57, 14, 14, '#fef08a', 0.65);
    }

    // Stubble shading cleanly mapped on jaw
    if (config.facialHair === 'stubble') {
      const stubbleColor = shadeHexColor(config.hairColor, -10);
      drawSoftSpot(0, -0.34, 0.46, 82, 52, stubbleColor, 0.26);
      drawSoftSpot(-0.24, -0.26, 0.35, 54, 38, stubbleColor, 0.22);
      drawSoftSpot(0.24, -0.26, 0.35, 54, 38, stubbleColor, 0.22);
      drawSoftSpot(0, -0.15, 0.56, 34, 11, stubbleColor, 0.24);
    }

    // Freckles across nose bridge & upper cheeks
    if (config.faceDetail === 'freckles') {
      const freckleColor = shadeHexColor(base, -54);
      const pts: [number, number, number][] = [
        [-0.22, -0.05, 0.54],
        [-0.27, -0.08, 0.51],
        [-0.31, -0.06, 0.48],
        [-0.24, -0.11, 0.53],
        [-0.17, -0.07, 0.57],
        [0.22, -0.05, 0.54],
        [0.27, -0.08, 0.51],
        [0.31, -0.06, 0.48],
        [0.24, -0.11, 0.53],
        [0.17, -0.07, 0.57],
        [-0.04, -0.03, 0.6],
        [0.04, -0.04, 0.6],
      ];
      ctx.fillStyle = freckleColor;
      ctx.globalAlpha = 0.65;
      pts.forEach(([fx, fy, fz]) => {
        const [cx, cy] = projectSpherePointToCanvas(fx, fy, fz, w, h);
        ctx.beginPath();
        ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
        ctx.fill();
      });
      ctx.globalAlpha = 1;
    }

    // Beauty mark
    if (config.faceDetail === 'beauty_mark') {
      const [mx, my] = projectSpherePointToCanvas(0.22, -0.15, 0.54, w, h);
      ctx.fillStyle = '#291712';
      ctx.beginPath();
      ctx.arc(mx, my, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Cheek Hearts
    if (config.faceDetail === 'hearts') {
      [-0.26, 0.26].forEach((sideX) => {
        const [hx, hy] = projectSpherePointToCanvas(sideX, -0.09, 0.5, w, h);
        ctx.fillStyle = '#f43f5e';
        ctx.beginPath();
        ctx.moveTo(hx, hy + 6);
        ctx.bezierCurveTo(hx - 8, hy - 1, hx - 4, hy - 8, hx, hy - 2.5);
        ctx.bezierCurveTo(hx + 4, hy - 8, hx + 8, hy - 1, hx, hy + 6);
        ctx.fill();
      });
    }

    // Bolt Mark
    if (config.faceDetail === 'lightning') {
      const [lx, ly] = projectSpherePointToCanvas(0.26, -0.09, 0.5, w, h);
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.moveTo(lx + 2, ly - 8);
      ctx.lineTo(lx - 4, ly);
      ctx.lineTo(lx + 1, ly);
      ctx.lineTo(lx - 3, ly + 9);
      ctx.lineTo(lx + 6, ly - 1);
      ctx.lineTo(lx, ly - 1);
      ctx.closePath();
      ctx.fill();
    }

    // Anime Blush Lines
    if (config.faceDetail === 'anime_blush') {
      ctx.strokeStyle = '#fb7185';
      ctx.lineWidth = 2.6;
      ctx.lineCap = 'round';
      [-0.27, 0.27].forEach((sideX) => {
        const [ax, ay] = projectSpherePointToCanvas(sideX, -0.095, 0.49, w, h);
        [-7, 0, 7].forEach((dx) => {
          ctx.beginPath();
          ctx.moveTo(ax + dx, ay - 5);
          ctx.lineTo(ax + dx - 3, ay + 5);
          ctx.stroke();
        });
      });
    }

    // Eyebrow Scar
    if (config.faceDetail === 'scar') {
      const [sx1, sy1] = projectSpherePointToCanvas(-0.23, 0.22, 0.52, w, h);
      const [sx2, sy2] = projectSpherePointToCanvas(-0.17, 0.1, 0.54, w, h);
      ctx.strokeStyle = shadeHexColor(base, -48);
      ctx.lineWidth = 3.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(sx1, sy1);
      ctx.lineTo(sx2, sy2);
      ctx.stroke();
    }

    // Cheek Dimples
    if (config.faceDetail === 'dimples') {
      ctx.strokeStyle = shadeHexColor(base, -40);
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      [-0.24, 0.24].forEach((sideX) => {
        const [dx, dy] = projectSpherePointToCanvas(sideX, -0.2, 0.51, w, h);
        ctx.beginPath();
        ctx.arc(dx, dy, 6, sideX < 0 ? -0.9 : 2.2, sideX < 0 ? 0.9 : 4.0);
        ctx.stroke();
      });
    }

    // Cheek Stars
    if (config.faceDetail === 'stars') {
      [-0.26, 0.26].forEach((sideX) => {
        const [sx, sy] = projectSpherePointToCanvas(sideX, -0.09, 0.5, w, h);
        ctx.fillStyle = '#facc15';
        ctx.beginPath();
        for (let i = 0; i < 8; i++) {
          const ang = (i * Math.PI) / 4;
          const r = i % 2 === 0 ? 8 : 3.2;
          const px = sx + Math.cos(ang) * r;
          const py = sy + Math.sin(ang) * r;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.closePath();
        ctx.fill();
      });
    }

    // Tear Drop
    if (config.faceDetail === 'tear_drop') {
      const [tx, ty] = projectSpherePointToCanvas(0.2, -0.04, 0.53, w, h);
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath();
      ctx.moveTo(tx, ty - 7);
      ctx.quadraticCurveTo(tx + 6, ty + 4, tx, ty + 6);
      ctx.quadraticCurveTo(tx - 6, ty + 4, tx, ty - 7);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createOutfitFabricTexture(
  outfitStyle: CustomAvatarConfig['outfitStyle'],
  outfitColor: string
): THREE.CanvasTexture {
  const size = 512;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  if (ctx) {
    const dark = shadeHexColor(outfitColor, -30);
    const deeper = shadeHexColor(outfitColor, -48);
    const light = shadeHexColor(outfitColor, 20);
    const highlight = shadeHexColor(outfitColor, 42);

    ctx.fillStyle = outfitColor;
    ctx.fillRect(0, 0, size, size);

    if (outfitStyle === 'flannel') {
      // Woven tartan check pattern
      ctx.fillStyle = deeper;
      ctx.globalAlpha = 0.45;
      for (let i = 0; i < size; i += 64) {
        ctx.fillRect(i, 0, 26, size);
        ctx.fillRect(0, i, size, 26);
      }
      ctx.fillStyle = '#09090b';
      ctx.globalAlpha = 0.34;
      for (let i = 32; i < size; i += 64) {
        ctx.fillRect(i, 0, 12, size);
        ctx.fillRect(0, i, size, 12);
      }
      ctx.fillStyle = '#f8fafc';
      ctx.globalAlpha = 0.22;
      for (let i = 20; i < size; i += 64) {
        ctx.fillRect(i, 0, 3, size);
        ctx.fillRect(0, i, size, 3);
      }
      ctx.globalAlpha = 1;
    } else if (outfitStyle === 'jacket' || outfitStyle === 'trench') {
      // Diagonal denim / gabardine twill weave
      ctx.strokeStyle = light;
      ctx.globalAlpha = 0.14;
      ctx.lineWidth = 2;
      for (let i = -size; i < size * 2; i += 7) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + size, size);
        ctx.stroke();
      }
      ctx.strokeStyle = dark;
      ctx.globalAlpha = 0.12;
      for (let i = -size; i < size * 2; i += 14) {
        ctx.beginPath();
        ctx.moveTo(i + 3, 0);
        ctx.lineTo(i + size + 3, size);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (outfitStyle === 'leather_jacket') {
      // Subtle pebbled leather grain
      for (let y = 0; y < size; y += 8) {
        for (let x = 0; x < size; x += 8) {
          ctx.fillStyle = (x + y) % 16 === 0 ? light : dark;
          ctx.globalAlpha = 0.08;
          ctx.beginPath();
          ctx.arc(x + ((y * 3) % 5), y, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    } else if (outfitStyle === 'turtleneck' || outfitStyle === 'sweater' || outfitStyle === 'tank') {
      // Ribbed / cable-knit texture
      for (let x = 0; x < size; x += 12) {
        ctx.fillStyle = dark;
        ctx.globalAlpha = 0.22;
        ctx.fillRect(x, 0, 5, size);
        ctx.fillStyle = light;
        ctx.globalAlpha = 0.14;
        ctx.fillRect(x + 5, 0, 3, size);
      }
      if (outfitStyle === 'sweater') {
        ctx.strokeStyle = highlight;
        ctx.globalAlpha = 0.16;
        ctx.lineWidth = 3;
        for (let y = 24; y < size; y += 44) {
          for (let x = 18; x < size; x += 48) {
            ctx.beginPath();
            ctx.moveTo(x, y - 14);
            ctx.lineTo(x + 16, y);
            ctx.lineTo(x, y + 14);
            ctx.lineTo(x - 16, y);
            ctx.closePath();
            ctx.stroke();
          }
        }
      }
      ctx.globalAlpha = 1;
    } else if (outfitStyle === 'blazer') {
      // Fine tailored suiting pinstripes
      ctx.strokeStyle = light;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 1.6;
      for (let x = 0; x < size; x += 18) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, size);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    } else if (
      outfitStyle === 'kurta' ||
      outfitStyle === 'nehru_vest' ||
      outfitStyle === 'sherwani' ||
      outfitStyle === 'saree_drape'
    ) {
      // Royal woven silk brocade pattern
      ctx.strokeStyle = '#fbbf24';
      ctx.fillStyle = '#fbbf24';
      const motifAlpha = outfitStyle === 'sherwani' ? 0.28 : 0.16;
      for (let y = 28; y < size; y += 56) {
        for (let x = (y / 56) % 2 === 0 ? 28 : 56; x < size; x += 56) {
          ctx.globalAlpha = motifAlpha;
          ctx.beginPath();
          ctx.moveTo(x, y - 10);
          ctx.lineTo(x + 8, y);
          ctx.lineTo(x, y + 10);
          ctx.lineTo(x - 8, y);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = motifAlpha * 0.6;
          ctx.beginPath();
          ctx.arc(x, y, 14, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
    } else if (outfitStyle === 'jersey') {
      // Athletic micro-mesh + bold front chest number (u=0.5 is exact +Z center chest)
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.12;
      for (let y = 0; y < size; y += 8) {
        for (let x = (y % 16 === 0 ? 0 : 4); x < size; x += 8) {
          ctx.fillRect(x, y, 3, 3);
        }
      }
      ctx.globalAlpha = 1;
      // Athletic band + number at exact front chest (x = size/2, y = size * 0.42)
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, size * 0.56, size, 28);
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = deeper;
      ctx.lineWidth = 4;
      ctx.font = '900 72px system-ui, -apple-system, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.strokeText('10', size * 0.5, size * 0.4);
      ctx.fillText('10', size * 0.5, size * 0.4);
    } else if (outfitStyle === 'tee') {
      // Streetwear chest graphic emblem centered at front (+Z)
      ctx.fillStyle = '#f8fafc';
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.arc(size * 0.5, size * 0.38, 34, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = dark;
      ctx.beginPath();
      ctx.moveTo(size * 0.5, size * 0.38 - 22);
      ctx.lineTo(size * 0.5 + 16, size * 0.38 + 14);
      ctx.lineTo(size * 0.5 - 16, size * 0.38 + 14);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 1;
    } else if (outfitStyle === 'varsity') {
      // Wool texture + varsity left-chest letter crest
      ctx.fillStyle = '#f8fafc';
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(size * 0.6 - 18, size * 0.34, 36, 38, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = outfitColor;
      ctx.font = '900 24px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('T', size * 0.6, size * 0.34 + 20);
    } else {
      // Soft cotton fleece weave
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.06;
      for (let y = 0; y < size; y += 6) {
        ctx.fillRect(0, y, size, 1.5);
      }
      ctx.globalAlpha = 1;
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
