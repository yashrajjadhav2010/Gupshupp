import {
  Recap2026ChapterId,
  Recap2026Payload,
  Recap2026SoundMood,
} from '../types';
import {
  RECAP_2026_CHAPTERS,
  RECAP_2026_THEMES,
  Recap2026ThemeConfig,
  getActiveRecapChapters,
  resolveRecap2026Personality,
} from './recap2026';
import { generateChapterNarrative } from './recap2026Narrator';
import { createExportSoundtrackTrack } from './recap2026Audio';
import { getUserAvatarFallback } from '../services/avatarService';

const TASHAAN_LOGO_PATH = '/assets/aistudio/tashan_icon_transparent_47183a69.png';

function loadImageSafe(src?: string | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    const timeout = window.setTimeout(() => resolve(null), 1800);
    img.onload = () => {
      window.clearTimeout(timeout);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timeout);
      resolve(null);
    };
    img.src = src;
  });
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines = 4
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const lines: string[] = [];
  let current = words[0];

  for (let i = 1; i < words.length; i += 1) {
    const test = `${current} ${words[i]}`;
    if (ctx.measureText(test).width <= maxWidth) {
      current = test;
    } else {
      lines.push(current);
      current = words[i];
      if (lines.length >= maxLines - 1) {
        break;
      }
    }
  }
  lines.push(current);

  if (lines.length > maxLines) {
    lines.length = maxLines;
  }
  if (lines.length === maxLines && words.length > 1) {
    const joined = lines.join(' ');
    if (joined.length < text.trim().length) {
      let last = lines[maxLines - 1];
      while (last.length > 3 && ctx.measureText(`${last}…`).width > maxWidth) {
        last = last.slice(0, -1);
      }
      lines[maxLines - 1] = `${last}…`;
    }
  }
  return lines;
}

function drawBackdrop(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: Recap2026ThemeConfig,
  isLight: boolean,
  accentOverride?: string,
  progressPulse = 0
): void {
  const grad = ctx.createLinearGradient(0, 0, w, h);
  grad.addColorStop(0, theme.canvasStops[0]);
  grad.addColorStop(0.5, theme.canvasStops[1]);
  grad.addColorStop(1, theme.canvasStops[2]);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);

  const glowColor = accentOverride || theme.accentHex;
  const shiftY = Math.sin(progressPulse * Math.PI) * 32;

  const orb1 = ctx.createRadialGradient(w * 0.82, h * 0.16 + shiftY, 10, w * 0.82, h * 0.16 + shiftY, w * 0.55);
  orb1.addColorStop(0, `${glowColor}38`);
  orb1.addColorStop(1, 'transparent');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, w, h);

  const orb2 = ctx.createRadialGradient(w * 0.15, h * 0.82 - shiftY, 10, w * 0.15, h * 0.82 - shiftY, w * 0.55);
  orb2.addColorStop(0, `${theme.secondaryHex}30`);
  orb2.addColorStop(1, 'transparent');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, w, h);

  // Subtle architectural frame
  ctx.strokeStyle = isLight ? 'rgba(28,25,23,0.16)' : 'rgba(255,255,255,0.14)';
  ctx.lineWidth = Math.max(2, Math.round(w * 0.0028));
  const pad = Math.round(w * 0.038);
  ctx.beginPath();
  ctx.roundRect(pad, pad, w - pad * 2, h - pad * 2, Math.round(w * 0.044));
  ctx.stroke();
}

function drawFooterBrand(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  theme: Recap2026ThemeConfig,
  logoImg: HTMLImageElement | null,
  includeBranding: boolean,
  rightLabel = 'YOUR YEAR. YOUR PEOPLE. YOUR STORY.'
): void {
  const scale = w / 1080;
  const leftX = 84 * scale;
  const baseY = h - 102 * scale;

  if (includeBranding) {
    if (logoImg) {
      const logoSize = 52 * scale;
      ctx.drawImage(logoImg, leftX, baseY - 38 * scale, logoSize, logoSize);
      ctx.fillStyle = theme.textHex;
      ctx.font = `800 ${Math.round(38 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText('TASHAAN 2026', leftX + logoSize + 16 * scale, baseY);
    } else {
      ctx.fillStyle = theme.textHex;
      ctx.font = `800 ${Math.round(38 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.fillText('TASHAAN 2026', leftX, baseY);
    }
  } else {
    ctx.fillStyle = theme.textHex;
    ctx.font = `800 ${Math.round(36 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText('MY 2026 RECAP', leftX, baseY);
  }

  ctx.fillStyle = theme.mutedHex;
  ctx.font = `600 ${Math.round(20 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.textAlign = 'right';
  ctx.fillText(rightLabel, w - leftX, baseY - 4 * scale);
  ctx.textAlign = 'left';
}

function buildChapterRows(
  chapterId: Recap2026ChapterId,
  recap: Recap2026Payload
): { label: string; value: string }[] {
  const rows: { label: string; value: string }[] = [];
  switch (chapterId) {
    case 'frame':
      if (recap.wordOfYear) rows.push({ label: 'Word of 2026', value: recap.wordOfYear });
      if (recap.eraTagline) rows.push({ label: 'Theme', value: recap.eraTagline });
      if (recap.frameHighlights?.length) {
        rows.push({ label: 'Key Highlights', value: recap.frameHighlights.join(' · ') });
      }
      if (recap.biggestWin) rows.push({ label: 'Headline Win', value: recap.biggestWin });
      break;
    case 'wins':
      if (recap.biggestWin) rows.push({ label: 'Biggest Win', value: recap.biggestWin });
      if (recap.wins?.projectsBuilt?.length) {
        rows.push({ label: 'Projects Built', value: recap.wins.projectsBuilt.join(' · ') });
      }
      if (recap.wins?.certifications?.length) {
        rows.push({ label: 'Certifications & Exams', value: recap.wins.certifications.join(' · ') });
      }
      if (recap.wins?.competitionsWon?.length) {
        rows.push({ label: 'Competitions Won', value: recap.wins.competitionsWon.join(' · ') });
      }
      if (recap.wins?.milestones?.length) {
        rows.push({ label: 'Milestones', value: recap.wins.milestones.join(' · ') });
      }
      break;
    case 'growth':
      if (recap.growth?.thingsLearned?.length) {
        rows.push({ label: 'New Things Learned', value: recap.growth.thingsLearned.join(' · ') });
      }
      if (recap.growth?.skillsDeveloped?.length) {
        rows.push({ label: 'Skills Developed', value: recap.growth.skillsDeveloped.join(' · ') });
      }
      if (recap.growth?.booksCompleted?.length) {
        rows.push({ label: 'Books Completed', value: recap.growth.booksCompleted.join(' · ') });
      }
      if (recap.growth?.experimentsCompleted?.length) {
        rows.push({ label: 'Experiments', value: recap.growth.experimentsCompleted.join(' · ') });
      }
      if (rows.length === 0 && recap.favorites.bookOrHobby) {
        rows.push({ label: 'Focus & Craft', value: recap.favorites.bookOrHobby });
      }
      break;
    case 'people':
      recap.shoutouts.slice(0, 4).forEach((s) => {
        rows.push({
          label: s.handle ? `${s.name} (@${s.handle})` : s.name,
          value: s.note || 'Part of my 2026 story',
        });
      });
      if (recap.peopleMeta?.celebrations) {
        rows.push({ label: 'Celebrations', value: recap.peopleMeta.celebrations });
      }
      break;
    case 'adventures':
      if (recap.places.length > 0) {
        rows.push({ label: 'Places Visited', value: recap.places.join(' · ') });
      }
      if (recap.adventures?.trips?.length) {
        rows.push({ label: 'Trips & Celebrations', value: recap.adventures.trips.join(' · ') });
      }
      if (recap.adventures?.eventsAttended?.length) {
        rows.push({ label: 'Events Attended', value: recap.adventures.eventsAttended.join(' · ') });
      }
      if (recap.adventures?.firstTimes?.length) {
        rows.push({ label: 'First-Time Experiences', value: recap.adventures.firstTimes.join(' · ') });
      }
      break;
    case 'creative':
      if (recap.creative?.codingProjects) {
        rows.push({ label: 'Coding & Apps Built', value: recap.creative.codingProjects });
      }
      if (recap.creative?.websitesBuilt) {
        rows.push({ label: 'Websites & Digital', value: recap.creative.websitesBuilt });
      }
      if (recap.creative?.photography || recap.creative?.art) {
        rows.push({
          label: 'Photography & Art',
          value: [recap.creative.photography, recap.creative.art].filter(Boolean).join(' · '),
        });
      }
      if (recap.creative?.musicAndWriting || recap.creative?.contentCreation) {
        rows.push({
          label: 'Writing, Music & Content',
          value: [recap.creative.musicAndWriting, recap.creative.contentCreation]
            .filter(Boolean)
            .join(' · '),
        });
      }
      if (recap.favorites.song) {
        rows.push({ label: 'Soundtrack on Repeat', value: recap.favorites.song });
      }
      break;
    case 'moments':
      if (recap.unforgettable?.favoriteDay) {
        rows.push({ label: 'Favourite Day', value: recap.unforgettable.favoriteDay });
      }
      if (recap.unforgettable?.proudestMoment) {
        rows.push({ label: 'Proudest Moment', value: recap.unforgettable.proudestMoment });
      }
      if (recap.unforgettable?.funniestMemory) {
        rows.push({ label: 'Funniest Memory', value: recap.unforgettable.funniestMemory });
      }
      recap.moments.slice(0, 2).forEach((m) => {
        rows.push({
          label: `${m.category}${m.month ? ` · ${m.month}` : ''}`,
          value: m.story ? `${m.title} — ${m.story}` : m.title,
        });
      });
      break;
    case 'hidden_wins':
      if (recap.hiddenWins?.smallAchievements?.length) {
        rows.push({ label: 'Small Wins', value: recap.hiddenWins.smallAchievements.join(' · ') });
      }
      if (recap.hiddenWins?.difficultGoalsCompleted?.length) {
        rows.push({
          label: 'Hard Goals Completed',
          value: recap.hiddenWins.difficultGoalsCompleted.join(' · '),
        });
      }
      if (recap.hiddenWins?.challengesOvercome?.length) {
        rows.push({
          label: 'Challenges Overcome',
          value: recap.hiddenWins.challengesOvercome.join(' · '),
        });
      }
      if (recap.lessonLearned) {
        rows.push({ label: 'Lesson Carried Forward', value: recap.lessonLearned });
      }
      break;
    case 'digital':
      if (recap.appStats) {
        const s = recap.appStats;
        rows.push({
          label: 'Conversations & Connections',
          value: `${s.messagesCount.toLocaleString()} messages · ${s.activeChatsCount} active chats · ${s.groupsCount ?? 0} groups`,
        });
        rows.push({
          label: 'Sparks, Blinks & Jams',
          value: `${s.sparksCount} Sparks (${s.sparkLikes} likes) · ${s.blinksCount} Blinks · ${s.jamPlaylistsCount ?? 0} Jam playlists`,
        });
        rows.push({
          label: 'Streaks, Games & Vault',
          value: `${s.bestStreak}d peak streak · ${s.gamesWon} wins · ${s.savedMemoriesCount ?? 0} saved memories`,
        });
        if (s.topBuddyName) {
          rows.push({ label: '#1 Chat Buddy', value: s.topBuddyName });
        }
      }
      break;
    case 'next_chapter':
      if (recap.nextYearGoal) rows.push({ label: '2027 North Star', value: recap.nextYearGoal });
      if (recap.nextChapter?.goals2027?.length) {
        rows.push({ label: '2027 Goals', value: recap.nextChapter.goals2027.join(' · ') });
      }
      if (recap.nextChapter?.thingsToLearn?.length) {
        rows.push({ label: 'To Learn in 2027', value: recap.nextChapter.thingsToLearn.join(' · ') });
      }
      if (recap.nextChapter?.closingMessage) {
        rows.push({ label: 'Closing Note', value: recap.nextChapter.closingMessage });
      }
      break;
  }
  return rows.slice(0, 4);
}

function drawChapterCanvasFrame(params: {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  recap: Recap2026Payload;
  chapterId: Recap2026ChapterId;
  theme: Recap2026ThemeConfig;
  logoImg: HTMLImageElement | null;
  photoImg: HTMLImageElement | null;
  alpha?: number;
  pulse?: number;
}): void {
  const { ctx, w, h, recap, chapterId, theme, logoImg, photoImg, alpha = 1, pulse = 0 } = params;
  const isLight = Boolean(theme.isLight);
  const scale = w / 1080;
  const chapterMeta =
    RECAP_2026_CHAPTERS.find((c) => c.id === chapterId) || RECAP_2026_CHAPTERS[0];
  const narrative = generateChapterNarrative(chapterId, recap);
  const rows = buildChapterRows(chapterId, recap);

  drawBackdrop(ctx, w, h, theme, isLight, chapterMeta.accentHex, pulse);

  ctx.save();
  ctx.globalAlpha = alpha;

  const padX = 84 * scale;
  let y = 132 * scale;

  ctx.fillStyle = chapterMeta.accentHex;
  ctx.font = `700 ${Math.round(24 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText(`${chapterMeta.kicker} · ${narrative.eyebrow}`, padX, y);
  y += 72 * scale;

  ctx.fillStyle = theme.textHex;
  ctx.font = `800 ${Math.round(64 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  const headlineLines = wrapTextLines(ctx, chapterMeta.title, w - padX * 2, 2);
  headlineLines.forEach((line) => {
    ctx.fillText(line, padX, y);
    y += 74 * scale;
  });

  y += 10 * scale;
  ctx.fillStyle = theme.mutedHex;
  ctx.font = `italic 500 ${Math.round(32 * scale)}px "Playfair Display", Georgia, serif`;
  const proseLines = wrapTextLines(ctx, narrative.prose, w - padX * 2, 3);
  proseLines.forEach((line) => {
    ctx.fillText(line, padX, y);
    y += 44 * scale;
  });

  y += 30 * scale;

  if (photoImg && (chapterId === 'moments' || chapterId === 'frame')) {
    const imgH = 420 * scale;
    const imgW = w - padX * 2;
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(padX, y, imgW, imgH, 28 * scale);
    ctx.clip();
    const imgAspect = photoImg.width / Math.max(1, photoImg.height);
    const boxAspect = imgW / imgH;
    let drawW = imgW;
    let drawH = imgH;
    let drawX = padX;
    let drawY = y;
    if (imgAspect > boxAspect) {
      drawW = imgH * imgAspect;
      drawX = padX - (drawW - imgW) / 2;
    } else {
      drawH = imgW / imgAspect;
      drawY = y - (drawH - imgH) / 2;
    }
    ctx.drawImage(photoImg, drawX, drawY, drawW, drawH);
    ctx.restore();
    ctx.strokeStyle = isLight ? 'rgba(28,25,23,0.16)' : 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(padX, y, imgW, imgH, 28 * scale);
    ctx.stroke();
    y += imgH + 30 * scale;
  }

  for (const row of rows) {
    if (y > h - 250 * scale) break;
    ctx.font = `700 ${Math.round(30 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const valLines = wrapTextLines(ctx, row.value, w - padX * 2 - 64 * scale, 3);
    const cardH = (76 + valLines.length * 40) * scale;
    if (y + cardH > h - 160 * scale) break;

    ctx.fillStyle = isLight ? 'rgba(28,25,23,0.06)' : 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.roundRect(padX, y, w - padX * 2, cardH, 26 * scale);
    ctx.fill();
    ctx.strokeStyle = isLight ? 'rgba(28,25,23,0.12)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = chapterMeta.accentHex;
    ctx.font = `700 ${Math.round(21 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(row.label.toUpperCase(), padX + 32 * scale, y + 44 * scale);

    ctx.fillStyle = theme.textHex;
    ctx.font = `700 ${Math.round(30 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    valLines.forEach((vl, idx) => {
      ctx.fillText(vl, padX + 32 * scale, y + (88 + idx * 40) * scale);
    });

    y += cardH + 22 * scale;
  }

  ctx.restore();

  drawFooterBrand(
    ctx,
    w,
    h,
    theme,
    logoImg,
    recap.includeBranding !== false,
    `@${recap.authorHandle}`
  );
}

function drawIdentityPosterFrame(params: {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  recap: Recap2026Payload;
  theme: Recap2026ThemeConfig;
  logoImg: HTMLImageElement | null;
  avatarImg: HTMLImageElement | null;
  alpha?: number;
  pulse?: number;
}): void {
  const { ctx, w, h, recap, theme, logoImg, avatarImg, alpha = 1, pulse = 0 } = params;
  const isLight = Boolean(theme.isLight);
  const scale = w / 1080;
  const personality = resolveRecap2026Personality(recap);
  const padX = 84 * scale;

  drawBackdrop(ctx, w, h, theme, isLight, theme.accentHex, pulse);

  ctx.save();
  ctx.globalAlpha = alpha;

  ctx.fillStyle = theme.accentHex;
  ctx.font = `700 ${Math.round(24 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText('MY 2026 RECAP · IDENTITY POSTER', padX, 130 * scale);

  // Avatar + Name
  const avSize = 112 * scale;
  const avY = 186 * scale;
  ctx.save();
  ctx.beginPath();
  ctx.arc(padX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
  ctx.clip();
  if (avatarImg) {
    ctx.drawImage(avatarImg, padX, avY, avSize, avSize);
  } else {
    ctx.fillStyle = `${theme.accentHex}33`;
    ctx.fillRect(padX, avY, avSize, avSize);
  }
  ctx.restore();

  ctx.strokeStyle = theme.accentHex;
  ctx.lineWidth = 3 * scale;
  ctx.beginPath();
  ctx.arc(padX + avSize / 2, avY + avSize / 2, avSize / 2 + 4 * scale, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = theme.textHex;
  ctx.font = `800 ${Math.round(44 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(recap.authorName.slice(0, 24), padX + avSize + 28 * scale, avY + 52 * scale);

  ctx.fillStyle = theme.mutedHex;
  ctx.font = `600 ${Math.round(26 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(
    `@${recap.authorHandle} · Word of 2026: ${recap.wordOfYear}`,
    padX + avSize + 28 * scale,
    avY + 94 * scale
  );

  // Personality Banner
  let y = 374 * scale;
  ctx.fillStyle = isLight ? 'rgba(109,40,217,0.1)' : 'rgba(139,92,246,0.16)';
  ctx.beginPath();
  ctx.roundRect(padX, y, w - padX * 2, 232 * scale, 30 * scale);
  ctx.fill();
  ctx.strokeStyle = theme.accentHex;
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = theme.accentHex;
  ctx.font = `700 ${Math.round(22 * scale)}px "JetBrains Mono", monospace`;
  ctx.fillText('YOUR 2026 PERSONALITY', padX + 34 * scale, y + 52 * scale);

  ctx.fillStyle = theme.textHex;
  ctx.font = `800 ${Math.round(62 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
  ctx.fillText(personality.meta.title, padX + 34 * scale, y + 128 * scale);

  ctx.fillStyle = theme.mutedHex;
  ctx.font = `italic 500 ${Math.round(26 * scale)}px "Playfair Display", Georgia, serif`;
  const tagLines = wrapTextLines(ctx, personality.meta.tagline, w - padX * 2 - 68 * scale, 2);
  tagLines.forEach((line, idx) => {
    ctx.fillText(line, padX + 34 * scale, y + (174 + idx * 32) * scale);
  });

  y += 270 * scale;

  const posterRows: { label: string; value: string }[] = [];
  if (recap.biggestWin.trim()) {
    posterRows.push({ label: 'Biggest Achievement', value: recap.biggestWin.trim() });
  } else if (recap.wins?.projectsBuilt?.[0]) {
    posterRows.push({ label: 'Biggest Achievement', value: recap.wins.projectsBuilt[0] });
  }

  const favMem =
    recap.unforgettable?.favoriteDay?.trim() ||
    recap.unforgettable?.mostMemorableExperience?.trim() ||
    recap.moments[0]?.title ||
    '';
  if (favMem) {
    posterRows.push({ label: 'Favourite 2026 Memory', value: favMem });
  }

  if (recap.places.length > 0) {
    posterRows.push({ label: 'Places Explored', value: recap.places.slice(0, 4).join(' · ') });
  }

  if (recap.includeAppStats && recap.appStats) {
    const s = recap.appStats;
    const statsParts: string[] = [];
    if (s.messagesCount > 0) statsParts.push(`${s.messagesCount.toLocaleString()} msgs`);
    if (s.sparksCount > 0) statsParts.push(`${s.sparksCount} Sparks`);
    if (s.bestStreak > 0) statsParts.push(`${s.bestStreak}d streak`);
    if (s.gamesWon > 0) statsParts.push(`${s.gamesWon} game wins`);
    if (statsParts.length > 0) {
      posterRows.push({ label: 'Tashaan 2026 Stats', value: statsParts.join(' · ') });
    }
  }

  if (recap.nextYearGoal.trim()) {
    posterRows.push({ label: '2027 Next Chapter', value: recap.nextYearGoal.trim() });
  }

  for (const row of posterRows.slice(0, 4)) {
    ctx.font = `700 ${Math.round(29 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    const lines = wrapTextLines(ctx, row.value, w - padX * 2 - 64 * scale, 2);
    const cardH = (76 + lines.length * 38) * scale;
    if (y + cardH > h - 165 * scale) break;

    ctx.fillStyle = isLight ? 'rgba(28,25,23,0.06)' : 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.roundRect(padX, y, w - padX * 2, cardH, 24 * scale);
    ctx.fill();
    ctx.strokeStyle = isLight ? 'rgba(28,25,23,0.12)' : 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = theme.accentHex;
    ctx.font = `700 ${Math.round(20 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    ctx.fillText(row.label.toUpperCase(), padX + 30 * scale, y + 42 * scale);

    ctx.fillStyle = theme.textHex;
    ctx.font = `700 ${Math.round(29 * scale)}px "Plus Jakarta Sans", system-ui, sans-serif`;
    lines.forEach((line, idx) => {
      ctx.fillText(line, padX + 30 * scale, y + (84 + idx * 38) * scale);
    });

    y += cardH + 20 * scale;
  }

  ctx.restore();

  drawFooterBrand(ctx, w, h, theme, logoImg, recap.includeBranding !== false, 'MY 2026 RECAP');
}

export async function exportRecapChapterPng(
  recap: Recap2026Payload,
  chapterId: Recap2026ChapterId
): Promise<void> {
  const theme = RECAP_2026_THEMES[recap.themeId] || RECAP_2026_THEMES.violet_prism;
  const photoUrl =
    recap.unforgettable?.favoritePhotoUrl || recap.moments.find((m) => Boolean(m.photoUrl))?.photoUrl;
  const [logoImg, photoImg] = await Promise.all([
    loadImageSafe(TASHAAN_LOGO_PATH),
    loadImageSafe(photoUrl),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  drawChapterCanvasFrame({
    ctx,
    w: 1080,
    h: 1920,
    recap,
    chapterId,
    theme,
    logoImg,
    photoImg,
  });

  const link = document.createElement('a');
  link.download = `tashaan-2026-${chapterId}-${recap.authorHandle}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function exportRecapIdentityPosterPng(
  recap: Recap2026Payload
): Promise<void> {
  const theme = RECAP_2026_THEMES[recap.themeId] || RECAP_2026_THEMES.violet_prism;
  const [logoImg, avatarImg] = await Promise.all([
    loadImageSafe(TASHAAN_LOGO_PATH),
    loadImageSafe(recap.authorAvatar || getUserAvatarFallback(recap.authorHandle)),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = 1080;
  canvas.height = 1920;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  drawIdentityPosterFrame({
    ctx,
    w: 1080,
    h: 1920,
    recap,
    theme,
    logoImg,
    avatarImg,
  });

  const link = document.createElement('a');
  link.download = `tashaan-my-2026-recap-${recap.authorHandle}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
}

export async function exportRecapVerticalVideo(params: {
  recap: Recap2026Payload;
  soundMood: Recap2026SoundMood;
  onProgress?: (pct: number, label: string) => void;
  signal?: AbortSignal;
}): Promise<{ ok: true; filename: string } | { ok: false; error: string }> {
  const { recap, soundMood, onProgress, signal } = params;

  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') {
    return {
      ok: false,
      error: 'Video export is not supported on this browser. You can save crisp 1080×1920 PNG posters instead.',
    };
  }

  const canvas = document.createElement('canvas');
  canvas.width = 720;
  canvas.height = 1280;
  const ctx = canvas.getContext('2d');
  if (!ctx || typeof canvas.captureStream !== 'function') {
    return {
      ok: false,
      error: 'Canvas video capture is unavailable on this browser.',
    };
  }

  const mimeCandidates = [
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
  if (!mimeType) {
    return {
      ok: false,
      error: 'WebM video encoding is unavailable on this device. Save PNG posters instead.',
    };
  }

  const theme = RECAP_2026_THEMES[recap.themeId] || RECAP_2026_THEMES.violet_prism;
  const activeChapters = getActiveRecapChapters(recap);
  const photoUrl =
    recap.unforgettable?.favoritePhotoUrl || recap.moments.find((m) => Boolean(m.photoUrl))?.photoUrl;
  const [logoImg, avatarImg, photoImg] = await Promise.all([
    loadImageSafe(TASHAAN_LOGO_PATH),
    loadImageSafe(recap.authorAvatar || getUserAvatarFallback(recap.authorHandle)),
    loadImageSafe(photoUrl),
  ]);

  const canvasStream = canvas.captureStream(24);
  const audioBundle = soundMood !== 'silent' ? createExportSoundtrackTrack(soundMood) : null;
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...(audioBundle ? audioBundle.stream.getAudioTracks() : []),
  ]);

  const chunks: BlobPart[] = [];
  const recorder = new MediaRecorder(combinedStream, {
    mimeType,
    videoBitsPerSecond: 2_600_000,
  });

  recorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) chunks.push(e.data);
  };

  const segments: Array<
    | { kind: 'intro'; durationMs: number; label: string }
    | { kind: 'chapter'; chapterId: Recap2026ChapterId; durationMs: number; label: string }
    | { kind: 'poster'; durationMs: number; label: string }
  > = [
    { kind: 'intro', durationMs: 2200, label: 'Opening Portal' },
    ...activeChapters.map((c) => ({
      kind: 'chapter' as const,
      chapterId: c.id,
      durationMs: 2300,
      label: `${c.kicker} · ${c.shortLabel}`,
    })),
    { kind: 'poster', durationMs: 2800, label: '2026 Identity Poster' },
  ];

  const totalDurationMs = segments.reduce((acc, s) => acc + s.durationMs, 0);

  return new Promise((resolve) => {
    let cancelled = false;
    const cleanup = () => {
      audioBundle?.stop();
    };

    const onAbort = () => {
      cancelled = true;
      if (recorder.state !== 'inactive') {
        try {
          recorder.stop();
        } catch {
          // ignore
        }
      }
      cleanup();
      resolve({ ok: false, error: 'Video export cancelled.' });
    };

    if (signal?.aborted) {
      cleanup();
      resolve({ ok: false, error: 'Video export cancelled.' });
      return;
    }
    signal?.addEventListener('abort', onAbort, { once: true });

    recorder.onstop = () => {
      signal?.removeEventListener('abort', onAbort);
      cleanup();
      if (cancelled) return;
      const blob = new Blob(chunks, { type: mimeType });
      const url = URL.createObjectURL(blob);
      const filename = `tashaan-2026-recap-${recap.authorHandle}.webm`;
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 4000);
      resolve({ ok: true, filename });
    };

    recorder.start(250);

    const frameStepMs = 42;
    let elapsedMs = 0;

    const renderTick = () => {
      if (cancelled || signal?.aborted) return;

      let cursor = 0;
      let currentSeg = segments[segments.length - 1];
      let segLocalPct = 1;

      for (const seg of segments) {
        if (elapsedMs < cursor + seg.durationMs) {
          currentSeg = seg;
          segLocalPct = (elapsedMs - cursor) / seg.durationMs;
          break;
        }
        cursor += seg.durationMs;
      }

      const fadeAlpha =
        segLocalPct < 0.14
          ? segLocalPct / 0.14
          : segLocalPct > 0.88
          ? (1 - segLocalPct) / 0.12
          : 1;

      if (currentSeg.kind === 'intro') {
        const w = canvas.width;
        const h = canvas.height;
        drawBackdrop(ctx, w, h, theme, Boolean(theme.isLight), theme.accentHex, segLocalPct);
        ctx.save();
        ctx.globalAlpha = Math.max(0.1, fadeAlpha);

        const portalR = 90 + Math.sin(segLocalPct * Math.PI) * 28;
        ctx.strokeStyle = theme.accentHex;
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(w / 2, h * 0.38, portalR, 0, Math.PI * 2);
        ctx.stroke();

        if (logoImg) {
          ctx.drawImage(logoImg, w / 2 - 44, h * 0.38 - 44, 88, 88);
        }

        ctx.fillStyle = theme.accentHex;
        ctx.font = '700 18px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText('TASHAAN 2026 RECAP', w / 2, h * 0.54);

        ctx.fillStyle = theme.textHex;
        ctx.font = '800 58px "Plus Jakarta Sans", system-ui, sans-serif';
        ctx.fillText('YOUR 2026', w / 2, h * 0.61);

        ctx.fillStyle = theme.mutedHex;
        ctx.font = 'italic 500 24px "Playfair Display", Georgia, serif';
        ctx.fillText('Your Year. Your People. Your Story.', w / 2, h * 0.67);
        ctx.textAlign = 'left';
        ctx.restore();
      } else if (currentSeg.kind === 'chapter') {
        drawChapterCanvasFrame({
          ctx,
          w: canvas.width,
          h: canvas.height,
          recap,
          chapterId: currentSeg.chapterId,
          theme,
          logoImg,
          photoImg,
          alpha: Math.max(0.15, fadeAlpha),
          pulse: segLocalPct,
        });
      } else {
        drawIdentityPosterFrame({
          ctx,
          w: canvas.width,
          h: canvas.height,
          recap,
          theme,
          logoImg,
          avatarImg,
          alpha: Math.max(0.15, fadeAlpha),
          pulse: segLocalPct,
        });
      }

      const pct = Math.min(99, Math.round((elapsedMs / totalDurationMs) * 100));
      onProgress?.(pct, currentSeg.label);

      elapsedMs += frameStepMs;
      if (elapsedMs >= totalDurationMs) {
        onProgress?.(100, 'Finalizing video…');
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
        return;
      }
      window.setTimeout(renderTick, frameStepMs);
    };

    renderTick();
  });
}
