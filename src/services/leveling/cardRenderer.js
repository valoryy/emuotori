// cardRenderer.js — draws the level leaderboard and profile cards as PNG images.

import path from 'path';
import { fileURLToPath } from 'url';
import { createCanvas, loadImage, GlobalFonts } from '@napi-rs/canvas';
import { logger } from '../../utils/logger.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const FONT_DIR = path.join(__dirname, '../../../assets/fonts');

export const DEFAULT_BAR_COLOR = '#ff66bb';

let fontsRegistered = false;
function registerFonts() {
  if (fontsRegistered) return;
  fontsRegistered = true;
  try {
    GlobalFonts.registerFromPath(path.join(FONT_DIR, 'Poppins-Regular.ttf'), 'Poppins');
    GlobalFonts.registerFromPath(path.join(FONT_DIR, 'Poppins-SemiBold.ttf'), 'PoppinsSemi');
    GlobalFonts.registerFromPath(path.join(FONT_DIR, 'Poppins-Bold.ttf'), 'PoppinsBold');
  } catch (error) {
    logger.warn(`Could not register card fonts: ${error.message}`);
  }
}

export function normalizeHexColor(input) {
  if (typeof input !== 'string') return null;
  const text = input.trim();
  const match = text.match(/^#?([0-9a-fA-F]{6})$/);
  if (!match) return null;
  return `#${match[1].toLowerCase()}`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function roundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawCover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  const dw = img.width * scale;
  const dh = img.height * scale;
  ctx.drawImage(img, x + (w - dw) / 2, y + (h - dh) / 2, dw, dh);
}

function truncateText(ctx, text, maxWidth) {
  const value = String(text ?? '');
  if (ctx.measureText(value).width <= maxWidth) return value;
  let out = value;
  while (out.length > 1 && ctx.measureText(`${out}…`).width > maxWidth) {
    out = out.slice(0, -1);
  }
  return `${out}…`;
}

async function loadImageFromSource(source) {
  if (!source || typeof source !== 'string') return null;
  try {
    if (source.startsWith('data:')) {
      const base64 = source.slice(source.indexOf(',') + 1);
      return await loadImage(Buffer.from(base64, 'base64'));
    }
    if (!/^https?:\/\//i.test(source)) return null;
    const res = await fetch(source, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) return null;
    return await loadImage(Buffer.from(await res.arrayBuffer()));
  } catch {
    return null;
  }
}

function drawAvatar(ctx, img, cx, cy, radius, ringColor) {
  ctx.save();
  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.closePath();
  ctx.clip();
  if (img) {
    drawCover(ctx, img, cx - radius, cy - radius, radius * 2, radius * 2);
  } else {
    ctx.fillStyle = '#3a3350';
    ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
  }
  ctx.restore();

  ctx.beginPath();
  ctx.arc(cx, cy, radius, 0, Math.PI * 2);
  ctx.lineWidth = Math.max(3, radius * 0.09);
  ctx.strokeStyle = ringColor || '#ff66bb';
  ctx.stroke();
}

function drawMeter(ctx, x, y, w, h, progress, color) {
  const pct = clamp(Number.isFinite(progress) ? progress : 0, 0, 1);
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.fill();

  if (pct <= 0) return;
  const fillWidth = Math.max(h, w * pct);

  ctx.save();
  roundedRect(ctx, x, y, w, h, h / 2);
  ctx.clip();
  ctx.shadowColor = color;
  ctx.shadowBlur = 14;
  roundedRect(ctx, x, y, fillWidth, h, h / 2);
  ctx.fillStyle = color;
  ctx.fill();
  ctx.restore();
}

function getProgress(xp, xpNeeded) {
  if (!Number.isFinite(xpNeeded) || xpNeeded <= 0) return 0;
  return clamp(xp / xpNeeded, 0, 1);
}

// Downscale + crop an uploaded banner to card size and return a data URL.
export async function prepareBannerImage(buffer) {
  registerFonts();
  const img = await loadImage(buffer);
  const width = 920;
  const height = 300;
  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');
  drawCover(ctx, img, 0, 0, width, height);
  const jpeg = canvas.toBuffer('image/jpeg', 88);
  return `data:image/jpeg;base64,${jpeg.toString('base64')}`;
}

const RANK_COLORS = ['#ffd166', '#d4d4de', '#e08e5a'];

export async function renderLeaderboardImage(entries, guildName = '') {
  registerFonts();
  const width = 920;
  const headerHeight = 130;
  const rowHeight = 88;
  const pad = 30;
  const rowCardHeight = 80;
  const list = (entries || []).slice(0, 10);
  const height = headerHeight + Math.max(list.length, 1) * rowHeight + 24;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  const bg = ctx.createLinearGradient(0, 0, width, height);
  bg.addColorStop(0, '#1c1528');
  bg.addColorStop(1, '#0f0c17');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // soft pink glow in the header
  const glow = ctx.createRadialGradient(width - 120, 10, 10, width - 120, 10, 420);
  glow.addColorStop(0, 'rgba(255, 102, 187, 0.30)');
  glow.addColorStop(1, 'rgba(255, 102, 187, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, height);

  ctx.textBaseline = 'alphabetic';

  ctx.font = '40px PoppinsBold';
  ctx.fillStyle = DEFAULT_BAR_COLOR;
  ctx.textAlign = 'left';
  ctx.fillText('Leaderboard', 40, 66);

  ctx.font = '18px Poppins';
  ctx.fillStyle = '#b9b2cc';
  ctx.fillText(truncateText(ctx, guildName || 'Server rankings', width - 260), 42, 98);

  ctx.font = '16px PoppinsSemi';
  ctx.fillStyle = '#8d86a3';
  ctx.textAlign = 'right';
  ctx.fillText(`Top ${list.length}`, width - 40, 66);
  ctx.textAlign = 'left';

  if (list.length === 0) {
    ctx.font = '20px Poppins';
    ctx.fillStyle = '#8d86a3';
    ctx.fillText('No one is on the leaderboard yet. Start chatting to earn XP!', 42, headerHeight + 40);
    return canvas.toBuffer('image/png');
  }

  const avatars = await Promise.all(list.map((entry) => loadImageFromSource(entry.avatarUrl)));

  list.forEach((entry, index) => {
    const rowTop = headerHeight + index * rowHeight + 8;
    const rowX = pad;
    const rowW = width - pad * 2;

    roundedRect(ctx, rowX, rowTop, rowW, rowCardHeight, 18);
    ctx.fillStyle = '#211c2e';
    ctx.fill();

    roundedRect(ctx, rowX, rowTop, rowW, rowCardHeight, 18);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    ctx.stroke();

    const rankColor = RANK_COLORS[index] || '#8d86a3';
    ctx.font = '24px PoppinsBold';
    ctx.fillStyle = rankColor;
    ctx.textAlign = 'center';
    ctx.fillText(`${index + 1}`, rowX + 38, rowTop + 48);
    ctx.textAlign = 'left';

    drawAvatar(ctx, avatars[index], rowX + 96, rowTop + rowCardHeight / 2, 27, rankColor);

    const textX = rowX + 140;
    const rightX = rowX + rowW - 24;

    ctx.font = '20px PoppinsSemi';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(truncateText(ctx, entry.displayName || 'Unknown', rowW - 140 - 220), textX, rowTop + 32);

    ctx.font = '18px PoppinsSemi';
    ctx.fillStyle = DEFAULT_BAR_COLOR;
    ctx.textAlign = 'right';
    ctx.fillText(`Level ${entry.level ?? 0}`, rightX, rowTop + 32);

    const progress = getProgress(entry.xp ?? 0, entry.xpNeeded ?? 0);
    drawMeter(ctx, textX, rowTop + 43, 430, 12, progress, DEFAULT_BAR_COLOR);

    ctx.font = '14px Poppins';
    ctx.fillStyle = '#9a94ad';
    ctx.textAlign = 'right';
    ctx.fillText(`${entry.xp ?? 0} / ${entry.xpNeeded ?? 0} XP`, rightX, rowTop + 63);
    ctx.textAlign = 'left';
  });

  return canvas.toBuffer('image/png');
}

export async function renderProfileCard({
  displayName = 'Unknown',
  avatarUrl = null,
  bannerUrl = null,
  level = 0,
  rank = 0,
  xp = 0,
  xpNeeded = 0,
  barColor = DEFAULT_BAR_COLOR,
}) {
  registerFonts();
  const width = 920;
  const height = 300;
  const color = normalizeHexColor(barColor) || DEFAULT_BAR_COLOR;

  const canvas = createCanvas(width, height);
  const ctx = canvas.getContext('2d');

  // Base background (rounded card)
  ctx.save();
  roundedRect(ctx, 0, 0, width, height, 26);
  ctx.clip();

  const fallback = ctx.createLinearGradient(0, 0, width, height);
  fallback.addColorStop(0, '#2a1b3d');
  fallback.addColorStop(0.55, '#1a1426');
  fallback.addColorStop(1, '#0f0c17');
  ctx.fillStyle = fallback;
  ctx.fillRect(0, 0, width, height);

  const banner = await loadImageFromSource(bannerUrl);
  if (banner) {
    drawCover(ctx, banner, 0, 0, width, height);
  } else {
    const glow = ctx.createRadialGradient(width - 80, 20, 10, width - 80, 20, 500);
    glow.addColorStop(0, 'rgba(255, 102, 187, 0.32)');
    glow.addColorStop(1, 'rgba(255, 102, 187, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);
  }

  // Readability overlay
  const overlay = ctx.createLinearGradient(0, 0, width, 0);
  overlay.addColorStop(0, 'rgba(12, 9, 20, 0.80)');
  overlay.addColorStop(0.55, 'rgba(12, 9, 20, 0.50)');
  overlay.addColorStop(1, 'rgba(12, 9, 20, 0.70)');
  ctx.fillStyle = overlay;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();

  // Card border
  roundedRect(ctx, 1, 1, width - 2, height - 2, 25);
  ctx.lineWidth = 2;
  ctx.strokeStyle = color;
  ctx.globalAlpha = 0.65;
  ctx.stroke();
  ctx.globalAlpha = 1;

  const avatar = await loadImageFromSource(avatarUrl);
  drawAvatar(ctx, avatar, 128, 150, 62, color);

  ctx.textBaseline = 'alphabetic';

  ctx.font = '34px PoppinsBold';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(truncateText(ctx, displayName || 'Unknown', 600), 226, 108);

  ctx.font = '19px Poppins';
  ctx.fillStyle = '#d9d3e8';
  const rankText = rank > 0 ? `Rank #${rank}  •  ` : '';
  ctx.fillText(`${rankText}Level ${level}`, 226, 144);

  const progress = getProgress(xp, xpNeeded);
  drawMeter(ctx, 226, 176, 520, 20, progress, color);

  ctx.font = '16px Poppins';
  ctx.fillStyle = '#d9d3e8';
  ctx.fillText(`${xp} / ${xpNeeded} XP`, 226, 226);

  ctx.font = '18px PoppinsSemi';
  ctx.fillStyle = color;
  ctx.textAlign = 'right';
  ctx.fillText(`${Math.round(progress * 100)}%`, 746, 193);
  ctx.textAlign = 'left';

  return canvas.toBuffer('image/png');
}
