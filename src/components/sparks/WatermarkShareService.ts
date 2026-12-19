import { parseSparkContent } from '../../lib/sparkContent';
import { optimizeCloudinaryUrl } from '../../services/cloudinaryService';
import { SparkPost, UserProfile } from '../../types';

function loadImageWithCors(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = async () => {
      try {
        const res = await fetch(src, { mode: 'cors' });
        if (!res.ok) {
          resolve(null);
          return;
        }
        const blob = await res.blob();
        const objUrl = URL.createObjectURL(blob);
        const fallbackImg = new Image();
        fallbackImg.onload = () => {
          URL.revokeObjectURL(objUrl);
          resolve(fallbackImg);
        };
        fallbackImg.onerror = () => {
          URL.revokeObjectURL(objUrl);
          resolve(null);
        };
        fallbackImg.src = objUrl;
      } catch {
        resolve(null);
      }
    };
    img.src = src;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number
): string[] {
  const paragraphs = text.replace(/\r\n/g, '\n').split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      if (lines.length < maxLines) lines.push('');
      continue;
    }
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        if (current) {
          lines.push(current);
          if (lines.length >= maxLines) break;
        }
        current = word;
      }
    }
    if (lines.length < maxLines && current) {
      lines.push(current);
    }
    if (lines.length >= maxLines) break;
  }
  return lines.slice(0, maxLines);
}

export async function generateWatermarkedSparkCard(
  spark: SparkPost,
  author?: UserProfile | null,
  slideIdx = 0
): Promise<{ dataUrl: string; filename: string }> {
  const width = 1080;
  const height = 1350;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas unavailable');

  // Deep obsidian backdrop with subtle violet-fuchsia glow
  ctx.fillStyle = '#08090f';
  ctx.fillRect(0, 0, width, height);

  const glow = ctx.createRadialGradient(width * 0.85, height * 0.12, 40, width * 0.85, height * 0.12, 680);
  glow.addColorStop(0, 'rgba(217, 70, 239, 0.22)');
  glow.addColorStop(1, 'rgba(8, 9, 15, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  const glow2 = ctx.createRadialGradient(width * 0.15, height * 0.88, 40, width * 0.15, height * 0.88, 620);
  glow2.addColorStop(0, 'rgba(139, 92, 246, 0.22)');
  glow2.addColorStop(1, 'rgba(8, 9, 15, 0)');
  ctx.fillStyle = glow2;
  ctx.fillRect(0, 0, width, height);

  const parsed = parseSparkContent(spark.image_url);
  const handle = author?.handle || 'creator';
  const displayName = author?.display_name || 'Tashaan Creator';

  // Inner card container
  const pad = 54;
  const cardX = pad;
  const cardY = pad;
  const cardW = width - pad * 2;
  const cardH = height - pad * 2;

  ctx.save();
  drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 44);
  ctx.fillStyle = '#11121A';
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)';
  ctx.stroke();
  ctx.restore();

  // Header row (Author)
  const headerY = cardY + 42;
  const avatarR = 34;
  const avatarCx = cardX + 44 + avatarR;
  const avatarCy = headerY + avatarR;

  const avatarImg = author?.avatar_url ? await loadImageWithCors(author.avatar_url) : null;
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(avatarImg, avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
  } else {
    const grad = ctx.createLinearGradient(avatarCx - avatarR, avatarCy - avatarR, avatarCx + avatarR, avatarCy + avatarR);
    grad.addColorStop(0, '#7c3aed');
    grad.addColorStop(1, '#d946ef');
    ctx.fillStyle = grad;
    ctx.fillRect(avatarCx - avatarR, avatarCy - avatarR, avatarR * 2, avatarR * 2);
  }
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 32px system-ui, -apple-system, sans-serif';
  ctx.fillText(displayName, avatarCx + avatarR + 22, headerY + 30, cardW - 260);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 24px system-ui, -apple-system, sans-serif';
  ctx.fillText(`@${handle}`, avatarCx + avatarR + 22, headerY + 62, cardW - 260);

  // Audience or Kind pill on top right
  if (parsed.audience === 'close_friends') {
    ctx.save();
    drawRoundedRect(ctx, cardX + cardW - 250, headerY + 12, 210, 44, 22);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.18)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(52, 211, 153, 0.45)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '700 21px system-ui, -apple-system, sans-serif';
    ctx.fillText('★ Close Friends', cardX + cardW - 226, headerY + 41);
    ctx.restore();
  }

  // Body area
  const bodyX = cardX + 40;
  const bodyY = headerY + 104;
  const bodyW = cardW - 80;
  const bodyH = cardH - 280;

  let photoUrl: string | null = null;
  if (parsed.kind === 'photo') photoUrl = parsed.imageUrl;
  else if (parsed.kind === 'carousel') {
    photoUrl = parsed.slides[Math.max(0, Math.min(slideIdx, parsed.slides.length - 1))]?.imageUrl || parsed.slides[0]?.imageUrl || null;
  } else if (parsed.kind === 'thread') {
    photoUrl = parsed.items.find((i) => i.imageUrl)?.imageUrl || null;
  }

  if (photoUrl) {
    const img = await loadImageWithCors(optimizeCloudinaryUrl(photoUrl, { width: 1080 }));
    const mediaH = spark.caption ? bodyH - 135 : bodyH;
    ctx.save();
    drawRoundedRect(ctx, bodyX, bodyY, bodyW, mediaH, 28);
    ctx.clip();
    if (img) {
      const scale = Math.max(bodyW / img.width, mediaH / img.height);
      const drawW = img.width * scale;
      const drawH = img.height * scale;
      ctx.drawImage(img, bodyX + (bodyW - drawW) / 2, bodyY + (mediaH - drawH) / 2, drawW, drawH);
    } else {
      const fallbackGrad = ctx.createLinearGradient(bodyX, bodyY, bodyX + bodyW, bodyY + mediaH);
      fallbackGrad.addColorStop(0, '#1e1b4b');
      fallbackGrad.addColorStop(1, '#4a044e');
      ctx.fillStyle = fallbackGrad;
      ctx.fillRect(bodyX, bodyY, bodyW, mediaH);
      ctx.fillStyle = 'rgba(255,255,255,0.7)';
      ctx.font = '600 26px system-ui, -apple-system, sans-serif';
      ctx.fillText('Shared Spark on Tashaan', bodyX + 40, bodyY + mediaH / 2);
    }
    ctx.restore();

    if (spark.caption) {
      ctx.fillStyle = '#e4e4e7';
      ctx.font = '500 27px system-ui, -apple-system, sans-serif';
      const capLines = wrapTextLines(ctx, spark.caption, bodyW - 12, 3);
      capLines.forEach((line, idx) => {
        ctx.fillText(line, bodyX + 6, bodyY + mediaH + 46 + idx * 38);
      });
    }
  } else {
    // Text / Poll / Thread / Repost graphic card
    ctx.save();
    drawRoundedRect(ctx, bodyX, bodyY, bodyW, bodyH, 30);
    const panelGrad = ctx.createLinearGradient(bodyX, bodyY, bodyX + bodyW, bodyY + bodyH);
    panelGrad.addColorStop(0, '#18142c');
    panelGrad.addColorStop(1, '#1e1227');
    ctx.fillStyle = panelGrad;
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 2;
    ctx.stroke();

    const textBlock =
      parsed.kind === 'text'
        ? parsed.text
        : parsed.kind === 'poll'
        ? `Poll: ${parsed.poll.question}\n\n${parsed.poll.options.map((o) => `• ${o.text}`).join('\n')}`
        : parsed.kind === 'thread'
        ? parsed.items.map((it, i) => `${i + 1}. ${it.text}`).join('\n\n')
        : parsed.kind === 'repost'
        ? parsed.quoteText || parsed.repost.originalCaption || 'Reposted on Tashaan'
        : spark.caption || 'Spark';

    ctx.fillStyle = '#ffffff';
    ctx.font = '600 34px system-ui, -apple-system, sans-serif';
    const lines = wrapTextLines(ctx, textBlock, bodyW - 88, 12);
    const startY = bodyY + 96;
    lines.forEach((line, i) => {
      ctx.fillText(line, bodyX + 44, startY + i * 50);
    });
    ctx.restore();
  }

  // Footer Watermark Bar
  const footerY = cardY + cardH - 110;
  ctx.strokeStyle = 'rgba(255,255,255,0.1)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cardX + 40, footerY);
  ctx.lineTo(cardX + cardW - 40, footerY);
  ctx.stroke();

  // Brand emblem dot
  const emblemGrad = ctx.createLinearGradient(cardX + 44, footerY + 28, cardX + 92, footerY + 76);
  emblemGrad.addColorStop(0, '#8b5cf6');
  emblemGrad.addColorStop(1, '#ec4899');
  ctx.save();
  drawRoundedRect(ctx, cardX + 44, footerY + 28, 46, 46, 14);
  ctx.fillStyle = emblemGrad;
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 26px system-ui, -apple-system, sans-serif';
  ctx.fillText('T', cardX + 58, footerY + 60);
  ctx.restore();

  ctx.fillStyle = '#ffffff';
  ctx.font = '800 28px system-ui, -apple-system, sans-serif';
  ctx.fillText('Tashaan', cardX + 106, footerY + 52);

  ctx.fillStyle = '#e879f9';
  ctx.font = '600 22px system-ui, -apple-system, sans-serif';
  ctx.fillText(`@${handle}${spark.location ? ` · ${spark.location}` : ''}`, cardX + 106, footerY + 80, cardW - 280);

  ctx.fillStyle = '#71717a';
  ctx.font = '600 21px ui-monospace, monospace';
  ctx.textAlign = 'right';
  ctx.fillText('tashaan.app', cardX + cardW - 44, footerY + 62);
  ctx.textAlign = 'left';

  const dataUrl = canvas.toDataURL('image/png');
  return {
    dataUrl,
    filename: `tashaan-${handle}-${spark.id.slice(-6)}.png`,
  };
}

export async function downloadCleanSparkPhoto(imageUrl: string, filename: string): Promise<boolean> {
  try {
    const res = await fetch(imageUrl, { mode: 'cors' });
    if (res.ok) {
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(objUrl);
      return true;
    }
  } catch {
    // Fallback below
  }
  const a = document.createElement('a');
  a.href = imageUrl;
  a.download = filename;
  a.target = '_blank';
  a.rel = 'noopener noreferrer';
  document.body.appendChild(a);
  a.click();
  a.remove();
  return true;
}
