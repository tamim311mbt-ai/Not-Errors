/**
 * 1080×1920 Commercial Ad-Style Kinetic Typography Canvas Renderer.
 *
 * Layer stack:
 *  1. Background (uploaded loop video, editorial plate, procedural loop, gradient, or solid)
 *     with continuous slow zoom-in (1.0x -> 1.06x) + beat-sync push on scene transitions
 *  2. Soft atmospheric overlay, vignette scrim & subtle dynamic light leak on beat cuts
 *  3. Voice-synced animated highlight shapes (pill, marker brush, rounded box, glow underline)
 *     measured precisely per token with `ctx.measureText()`
 *  4. Multi-Style Kinetic Typography (Anek Bangla, Bengali conjunct safe):
 *       a) mask-slide      — invisible bounding-box clip + smooth shoot-up (`easeOutExpo`)
 *       b) punch-scale     — key word snaps 1.28x -> 1.0x with opacity/blur settle (`easeOutBack`)
 *       c) highlight-sweep — animated pill/marker/box expands left-to-right behind key words
 *       d) split-size      — small supporting words (52px) + oversized bold emphasis (96px+)
 *     Alternates layout alignment across scenes: centered, stack, offset-split
 *  5. Brand watermark (clean unboxed subtle typography)
 */

import { resolveAssetUrl } from './assetUrl.js';
import { clamp01, easeOutBack, easeOutExpo, getEasing, lerp, progressBetween, spring } from './easing.js';
import { getBackgroundById, getThemeById } from './motionThemes.js';
import { findActiveCue } from './textParser.js';

export const CANVAS_WIDTH = 1080;
export const CANVAS_HEIGHT = 1920;
export const CARD_CANVAS_WIDTH = 1080;
export const CARD_CANVAS_HEIGHT = 1080;

/** Uploaded brand logo variants (resolved via import.meta.env.BASE_URL for GitHub Pages safety). */
export const BRAND_LOGO_FOR_LIGHT_BG = 'assets/aistudio/____-01_69e978bd.png';
export const BRAND_LOGO_FOR_DARK_BG = 'assets/aistudio/____-01_697dbc8e.png';

/** Cached tight visible crop rectangle per resolved logo URL. */
const logoCropCache = new Map();

export const KINETIC_PRESETS = [
  'mask-slide',
  'punch-scale',
  'highlight-sweep',
  'split-size',
];

export const LAYOUT_MODES = ['centered', 'stack', 'offset-split'];

/** Image cache keyed by resolved URL to prevent flickering on 60fps redraws. */
const imageCache = new Map();

/** Subscribers notified when an async canvas image finishes loading or fails. */
const assetListeners = new Set();

/**
 * Subscribe to async image load/error events so paused preview redraws cleanly.
 * @param {(event: { type: 'loaded' | 'error', src: string }) => void} listener
 * @returns {() => void}
 */
export function subscribeCanvasAssets(listener) {
  assetListeners.add(listener);
  return () => assetListeners.delete(listener);
}

function notifyAssetListeners(type, src) {
  assetListeners.forEach((fn) => {
    try {
      fn({ type, src });
    } catch {
      // ignore listener errors
    }
  });
}

/**
 * Load and cache an HTMLImageElement cleanly using BASE_URL-safe resolution.
 * @param {string} src
 * @returns {HTMLImageElement | null}
 */
export function getCachedImage(src) {
  const resolved = resolveAssetUrl(src);
  if (!resolved) return null;
  let entry = imageCache.get(resolved);
  if (!entry) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.decoding = 'async';
    entry = { img, loaded: false, error: false };
    img.onload = () => {
      entry.loaded = true;
      entry.error = false;
      notifyAssetListeners('loaded', resolved);
    };
    img.onerror = () => {
      entry.error = true;
      notifyAssetListeners('error', resolved);
    };
    img.src = resolved;
    imageCache.set(resolved, entry);
  }
  return entry.loaded ? entry.img : null;
}

/**
 * Compute and cache a tight visible crop rectangle for a transparent PNG logo
 * (automatically trims empty whitespace and ignores stray 1px specks along the outer edge).
 * @param {HTMLImageElement} img
 * @param {string} srcKey
 * @returns {{ sx: number, sy: number, sw: number, sh: number }}
 */
function getLogoCropRect(img, srcKey) {
  const natW = img.naturalWidth || 0;
  const natH = img.naturalHeight || 0;
  if (!natW || !natH) return { sx: 0, sy: 0, sw: 1, sh: 1 };

  const cached = logoCropCache.get(srcKey);
  if (cached) return cached;

  const fallback = { sx: 0, sy: 0, sw: natW, sh: natH };
  try {
    const sampleSize = 280;
    const scaleX = sampleSize / natW;
    const scaleY = sampleSize / natH;
    const s = Math.min(1, scaleX, scaleY);
    const dw = Math.max(1, Math.round(natW * s));
    const dh = Math.max(1, Math.round(natH * s));
    const off = document.createElement('canvas');
    off.width = dw;
    off.height = dh;
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) {
      logoCropCache.set(srcKey, fallback);
      return fallback;
    }
    octx.drawImage(img, 0, 0, dw, dh);
    const data = octx.getImageData(0, 0, dw, dh).data;

    // Count opaque pixels per column & row (ignoring extreme outer 3% edge specks)
    const minColX = Math.floor(dw * 0.03);
    const maxColX = Math.ceil(dw * 0.96);
    const colCounts = new Int32Array(dw);
    const rowCounts = new Int32Array(dh);
    for (let y = 0; y < dh; y++) {
      for (let x = minColX; x < maxColX; x++) {
        const a = data[(y * dw + x) * 4 + 3];
        if (a > 24) {
          colCounts[x]++;
          rowCounts[y]++;
        }
      }
    }

    let left = dw;
    let right = 0;
    let top = dh;
    let bottom = 0;
    for (let x = minColX; x < maxColX; x++) {
      if (colCounts[x] >= 2) {
        if (x < left) left = x;
        if (x > right) right = x;
      }
    }
    for (let y = 0; y < dh; y++) {
      if (rowCounts[y] >= 2) {
        if (y < top) top = y;
        if (y > bottom) bottom = y;
      }
    }

    if (left < right && top < bottom) {
      const pad = 2;
      const sx = Math.max(0, Math.floor((left - pad) / s));
      const sy = Math.max(0, Math.floor((top - pad) / s));
      const ex = Math.min(natW, Math.ceil((right + pad) / s));
      const ey = Math.min(natH, Math.ceil((bottom + pad) / s));
      const rect = { sx, sy, sw: Math.max(1, ex - sx), sh: Math.max(1, ey - sy) };
      logoCropCache.set(srcKey, rect);
      return rect;
    }
  } catch {
    // Fallback to full image if canvas read is unavailable
  }

  logoCropCache.set(srcKey, fallback);
  return fallback;
}

/**
 * Sample average perceived luminance [0..1] of the rendered canvas pixels
 * behind a rectangle (returns null if canvas is CORS-tainted or empty).
 */
function sampleAreaLuminance(ctx, x, y, w, h, canvasW, canvasH) {
  try {
    const sx = Math.max(0, Math.floor(x));
    const sy = Math.max(0, Math.floor(y));
    const sw = Math.max(1, Math.min(Math.ceil(w), canvasW - sx));
    const sh = Math.max(1, Math.min(Math.ceil(h), canvasH - sy));
    const data = ctx.getImageData(sx, sy, sw, sh).data;
    const stride = Math.max(4, Math.floor((sw * sh) / 220)) * 4;
    let total = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += stride) {
      const a = data[i + 3];
      if (a < 20) continue;
      total += (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) / 255;
      count++;
    }
    return count > 0 ? total / count : null;
  } catch {
    return null;
  }
}

/**
 * Layer 6: Render Not Errors brand logo at the bottom-center with compact balanced
 * scaling and automatic luminance-based contrast switching (dark-text logo on
 * light/white/gold bottom area, gold-text logo on dark/brand-green bottom area).
 */
function drawBottomCenterBrandLogo(ctx, width, height, options, activeBgPreset, isLightBg, scale) {
  const logoMode = options.logoMode || 'auto'; // 'auto' | 'light' | 'dark'
  const isSquareFrame = Math.abs(width - height) <= width * 0.1;

  // Compact bottom-center mark with balanced padding (clears inner rim & progress line)
  const padBottom = Math.round((isSquareFrame ? 50 : 68) * scale);
  const maxW = Math.round((isSquareFrame ? 138 : 142) * scale);
  const maxH = Math.round((isSquareFrame ? 68 : 70) * scale);
  const sampleX = (width - maxW) / 2;
  const sampleY = height - padBottom - maxH;

  // Metadata fallback when pixel sampling is unavailable (e.g. CORS-tainted canvas)
  const hasDarkBottomPreset =
    isLightBg &&
    activeBgPreset?.bottomGlow?.rgb === '37, 67, 54' &&
    activeBgPreset?.bottomGlow?.alpha >= 0.65;
  let useLightBgVariant = isLightBg && !hasDarkBottomPreset;

  if (logoMode === 'light') {
    useLightBgVariant = true;
  } else if (logoMode === 'dark') {
    useLightBgVariant = false;
  } else {
    const lum = sampleAreaLuminance(ctx, sampleX, sampleY, maxW, maxH, width, height);
    if (lum !== null) {
      useLightBgVariant = lum >= 0.54;
    }
  }

  const chosenPath = useLightBgVariant ? BRAND_LOGO_FOR_LIGHT_BG : BRAND_LOGO_FOR_DARK_BG;
  const fallbackPath = useLightBgVariant ? BRAND_LOGO_FOR_DARK_BG : BRAND_LOGO_FOR_LIGHT_BG;
  // Preload alternate logo silently so switching modes/presets never flickers
  getCachedImage(fallbackPath);
  const logoImg = getCachedImage(chosenPath);
  if (!logoImg) return { rendered: false, logoTopY: sampleY, useLightBgVariant };

  const resolvedKey = resolveAssetUrl(chosenPath);
  const crop = getLogoCropRect(logoImg, resolvedKey);
  const aspect = crop.sw / Math.max(1, crop.sh);

  let drawW = maxW;
  let drawH = drawW / aspect;
  if (drawH > maxH) {
    drawH = maxH;
    drawW = drawH * aspect;
  }

  const dx = (width - drawW) / 2;
  const dy = height - padBottom - drawH;

  ctx.save();
  ctx.globalAlpha = 0.96;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(logoImg, crop.sx, crop.sy, crop.sw, crop.sh, dx, dy, drawW, drawH);
  ctx.restore();

  return { rendered: true, logoTopY: dy, useLightBgVariant };
}

/**
 * Draw the Not Errors signature capsule microphone below Video subtitles with
 * radiating dual-side sound waves strictly while audio is playing / cue is speaking.
 */
function drawSpeakingMicrophone(ctx, width, height, time, scale, isLightBg, isSpeakingNow) {
  const cx = width / 2;
  const cy = height * 0.675;
  const micColor = isLightBg ? '#254336' : '#D9D28B';
  const accentColor = isLightBg ? '#D9D28B' : '#F5F2E6';
  const pulse = isSpeakingNow ? 1 + Math.sin(time * 9.5) * 0.032 : 1;

  ctx.save();
  ctx.translate(cx, cy);

  // Soft ambient halo strictly while actively speaking
  if (isSpeakingNow) {
    const haloR = (118 + Math.sin(time * 7) * 14) * scale;
    const halo = ctx.createRadialGradient(0, -14 * scale, 10 * scale, 0, -14 * scale, haloR);
    halo.addColorStop(0, isLightBg ? 'rgba(217, 210, 139, 0.34)' : 'rgba(217, 210, 139, 0.18)');
    halo.addColorStop(0.6, isLightBg ? 'rgba(37, 67, 54, 0.08)' : 'rgba(37, 67, 54, 0.12)');
    halo.addColorStop(1, 'rgba(37, 67, 54, 0)');
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, -14 * scale, haloR, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radiating sound-wave arcs from BOTH sides ONLY while speaking
  const waveCenterY = -18 * scale;
  if (isSpeakingNow) {
    const waveCount = 3;
    for (let i = 0; i < waveCount; i++) {
      const cycle = (((time * 1.38 + i / waveCount) % 1) + 1) % 1;
      const r = (52 + cycle * 110) * scale;
      const alpha = Math.pow(Math.sin(cycle * Math.PI), 1.15) * (isLightBg ? 0.68 : 0.78);
      const span = 0.54 + cycle * 0.12;
      const lw = Math.max(2, (6.5 - cycle * 3.2) * scale);

      ctx.save();
      ctx.strokeStyle = i === 1 ? accentColor : micColor;
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.lineWidth = lw;
      ctx.lineCap = 'round';

      // Right wave arc
      ctx.beginPath();
      ctx.arc(0, waveCenterY, r, -span, span);
      ctx.stroke();

      // Left wave arc
      ctx.beginPath();
      ctx.arc(0, waveCenterY, r, Math.PI - span, Math.PI + span);
      ctx.stroke();
      ctx.restore();
    }
  }

  // Signature Not Errors capsule microphone silhouette
  ctx.scale(pulse, pulse);
  ctx.strokeStyle = micColor;
  ctx.lineWidth = Math.max(3, 9.5 * scale);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const capW = 54 * scale;
  const capH = 114 * scale;
  const capX = -capW / 2;
  const capY = -74 * scale;

  ctx.fillStyle = isSpeakingNow
    ? isLightBg
      ? 'rgba(37, 67, 54, 0.10)'
      : 'rgba(217, 210, 139, 0.16)'
    : isLightBg
    ? 'rgba(37, 67, 54, 0.04)'
    : 'rgba(217, 210, 139, 0.06)';
  roundRectPath(ctx, capX, capY, capW, capH, capW / 2);
  ctx.fill();
  ctx.stroke();

  // Subtle horizontal accent bars inside capsule head when speaking
  if (isSpeakingNow) {
    ctx.save();
    ctx.strokeStyle = isLightBg ? '#254336' : '#D9D28B';
    ctx.globalAlpha = 0.45 + Math.sin(time * 12) * 0.25;
    ctx.lineWidth = Math.max(2, 4 * scale);
    const barW = 18 * scale;
    for (const yOff of [-34, -18, -2]) {
      const wobble = 1 + Math.sin(time * 14 + yOff * 0.2) * 0.35;
      ctx.beginPath();
      ctx.moveTo((-barW / 2) * wobble, yOff * scale);
      ctx.lineTo((barW / 2) * wobble, yOff * scale);
      ctx.stroke();
    }
    ctx.restore();
  }

  // U-shaped cradle hugging lower capsule
  const cradleR = 45 * scale;
  ctx.beginPath();
  ctx.arc(0, 0, cradleR, 0.06 * Math.PI, 0.94 * Math.PI, false);
  ctx.stroke();

  // Vertical stem & rounded foot
  ctx.beginPath();
  ctx.moveTo(0, cradleR);
  ctx.lineTo(0, cradleR + 26 * scale);
  ctx.moveTo(-22 * scale, cradleR + 26 * scale);
  ctx.lineTo(22 * scale, cradleR + 26 * scale);
  ctx.stroke();

  ctx.restore();
}

/**
 * Ensure an image is fully loaded before offline frame export.
 * @param {string} src
 * @returns {Promise<HTMLImageElement | null>}
 */
export function ensureImageLoaded(src) {
  const resolved = resolveAssetUrl(src);
  if (!resolved) return Promise.resolve(null);
  const cached = getCachedImage(resolved);
  if (cached) return Promise.resolve(cached);
  return new Promise((resolve) => {
    const entry = imageCache.get(resolved);
    if (!entry) {
      resolve(null);
      return;
    }
    const done = () => resolve(entry.loaded ? entry.img : null);
    if (entry.error) return done();
    entry.img.addEventListener('load', done, { once: true });
    entry.img.addEventListener('error', done, { once: true });
  });
}

/** Deterministic subtle floating particles for procedural loop backgrounds. */
const DUST_PARTICLES = Array.from({ length: 42 }, (_, i) => {
  const seed = Math.sin(i * 127.1 + 311.7) * 43758.5453;
  const rx = seed - Math.floor(seed);
  const seed2 = Math.sin(i * 269.5 + 183.3) * 43758.5453;
  const ry = seed2 - Math.floor(seed2);
  return {
    x: rx,
    y: ry,
    size: 1.5 + (i % 4) * 1.35,
    speed: 0.008 + (i % 5) * 0.004,
    drift: (i % 2 === 0 ? 1 : -1) * (0.012 + (i % 3) * 0.006),
    alpha: 0.14 + (i % 5) * 0.07,
    phase: i * 0.9,
  };
});

/** Check once whether `ctx.filter` is supported (some older Safari/iOS skip it cleanly). */
let supportsCanvasFilter = null;
function canUseFilter(ctx) {
  if (supportsCanvasFilter !== null) return supportsCanvasFilter;
  try {
    supportsCanvasFilter = typeof ctx.filter === 'string';
  } catch {
    supportsCanvasFilter = false;
  }
  return supportsCanvasFilter;
}

/**
 * Draw a rounded rectangle path.
 */
function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + w - radius, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
  ctx.lineTo(x + w, y + h - radius);
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h);
  ctx.lineTo(x + radius, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}

/**
 * Draw media (image or video) with object-fit: cover, smooth slow zoom-in (1.0 -> 1.06),
 * gentle horizontal/vertical drift, and subtle beat-sync push on scene cuts.
 */
function drawCoverMedia(ctx, media, mediaW, mediaH, width, height, time, zoomScale, panDrift) {
  if (!mediaW || !mediaH) return;
  const scaleFactor = Math.max(width / mediaW, height / mediaH);
  const drawW = mediaW * scaleFactor * zoomScale;
  const drawH = mediaH * scaleFactor * zoomScale;
  const driftX = Math.sin(time * 0.14) * panDrift * (width / CANVAS_WIDTH);
  const driftY = Math.cos(time * 0.11) * (panDrift * 0.7) * (height / CANVAS_HEIGHT);
  const x = (width - drawW) / 2 + driftX;
  const y = (height - drawH) / 2 + driftY;
  ctx.drawImage(media, x, y, drawW, drawH);
}

/**
 * Compute smooth continuous slow zoom (1.0 -> 1.06x) + beat-sync push at cue transitions.
 */
function computeCameraZoom(time, totalDuration, localTime, hasActiveCue, motionIntensity, isStaticCard) {
  if (isStaticCard) return 1.02;
  const dur = Math.max(6, totalDuration || 20);
  // Continuous gentle zoom-in cycle (1.0 -> 1.06) scaled cleanly across the reel
  const cycleP = clamp01(time / dur);
  const slowZoom = 1.0 + 0.06 * cycleP * Math.min(1.4, Math.max(0.25, motionIntensity));
  // Subtle beat-sync push only when an active cue actually starts
  const beatPush = hasActiveCue
    ? (1 - easeOutExpo(clamp01(localTime / 0.42))) * 0.028 * motionIntensity
    : 0;
  return slowZoom + beatPush;
}

/**
 * Layer 1: Background with smooth camera micro-motion.
 */
function drawBackground(ctx, width, height, time, options, theme, cameraZoom) {
  const { bgId, customVideoEl, customImageUrl, motionIntensity = 1 } = options;
  const mode = options.isStaticCard ? 'card' : 'video';
  const panDrift = theme.panDrift * motionIntensity;

  // Custom uploaded video loop takes priority when active (Video mode)
  if (bgId === 'custom-video') {
    if (customVideoEl && customVideoEl.readyState >= 2) {
      drawCoverMedia(
        ctx,
        customVideoEl,
        customVideoEl.videoWidth,
        customVideoEl.videoHeight,
        width,
        height,
        time,
        cameraZoom,
        panDrift * 0.35
      );
      return;
    }
    ctx.fillStyle = '#254336';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // Custom uploaded image (fallback safely to #254336 while loading or on failure)
  if (bgId === 'custom-image') {
    if (customImageUrl) {
      const img = getCachedImage(customImageUrl);
      if (img) {
        drawCoverMedia(ctx, img, img.naturalWidth, img.naturalHeight, width, height, time, cameraZoom, panDrift);
        return;
      }
    }
    ctx.fillStyle = '#254336';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // Custom solid background color override
  if (bgId === 'custom-color' && options.bgColor) {
    ctx.save();
    ctx.fillStyle = options.bgColor;
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
    return;
  }

  const preset = getBackgroundById(bgId || theme.defaultBgId, mode);

  if (preset.type === 'image' && preset.src) {
    const img = getCachedImage(preset.src);
    if (img) {
      drawCoverMedia(ctx, img, img.naturalWidth, img.naturalHeight, width, height, time, cameraZoom, panDrift);
      return;
    }
    // Crisp #254336 fallback when a preset media asset fails or is still loading
    ctx.fillStyle = '#254336';
    ctx.fillRect(0, 0, width, height);
    return;
  }

  // Apply camera zoom transform to non-image backgrounds as well for cohesive micro-motion
  ctx.save();
  ctx.translate(width / 2, height / 2);
  ctx.scale(cameraZoom, cameraZoom);
  ctx.translate(-width / 2, -height / 2);

  if (preset.type === 'video-brand-white') {
    const scale = width / CANVAS_WIDTH;

    // 1. Crisp pure white canvas (#FFFFFF)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-40, -40, width + 80, height + 80);

    // 2. Ultra-subtle editorial #254336 square grid across upper/center white area
    const step = Math.round(72 * scale);
    ctx.save();
    ctx.strokeStyle = 'rgba(37, 67, 54, 0.05)';
    ctx.lineWidth = Math.max(1, 1.2 * scale);
    ctx.beginPath();
    for (let x = 0; x <= width; x += step) {
      const px = Math.round(x) + 0.5;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, height);
    }
    for (let y = 0; y <= height; y += step) {
      const py = Math.round(y) + 0.5;
      ctx.moveTo(0, py);
      ctx.lineTo(width, py);
    }
    ctx.stroke();
    ctx.restore();

    // 3. Soft ambient top edge whisper glow (#254336)
    ctx.save();
    ctx.translate(width * 0.5, -height * 0.04);
    ctx.scale(1.35, 0.42);
    const topR = width * 0.72;
    const topGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, topR);
    topGlow.addColorStop(0, 'rgba(37, 67, 54, 0.22)');
    topGlow.addColorStop(0.45, 'rgba(37, 67, 54, 0.08)');
    topGlow.addColorStop(1, 'rgba(37, 67, 54, 0)');
    ctx.fillStyle = topGlow;
    ctx.fillRect(-topR, -topR, topR * 2, topR * 2);
    ctx.restore();

    // 4. Premium bottom brand-color glow + solid curved #254336 band with #D9D28B accent
    const glowGrad = ctx.createLinearGradient(0, height * 0.72, 0, height);
    glowGrad.addColorStop(0, 'rgba(37, 67, 54, 0)');
    glowGrad.addColorStop(0.45, 'rgba(37, 67, 54, 0.14)');
    glowGrad.addColorStop(1, 'rgba(37, 67, 54, 0.94)');
    ctx.fillStyle = glowGrad;
    ctx.fillRect(-40, height * 0.72, width + 80, height * 0.28 + 40);

    // Subtle curved gold accent wave along the top rim of the bottom brand band
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-40, height * 0.878);
    ctx.quadraticCurveTo(width * 0.5, height * 0.835, width + 40, height * 0.878);
    ctx.lineTo(width + 40, height + 40);
    ctx.lineTo(-40, height + 40);
    ctx.closePath();
    ctx.fillStyle = '#254336';
    ctx.fill();

    // Delicate #D9D28B luminous accent curve on band horizon
    ctx.beginPath();
    ctx.moveTo(-40, height * 0.878);
    ctx.quadraticCurveTo(width * 0.5, height * 0.835, width + 40, height * 0.878);
    ctx.strokeStyle = 'rgba(217, 210, 139, 0.78)';
    ctx.lineWidth = Math.max(2, 5 * scale);
    ctx.stroke();

    // Soft warm gold glow peeking gently from bottom center
    const goldBloom = ctx.createRadialGradient(
      width * 0.5,
      height * 0.98,
      10 * scale,
      width * 0.5,
      height * 0.94,
      width * 0.6
    );
    goldBloom.addColorStop(0, 'rgba(217, 210, 139, 0.28)');
    goldBloom.addColorStop(0.55, 'rgba(217, 210, 139, 0.08)');
    goldBloom.addColorStop(1, 'rgba(217, 210, 139, 0)');
    ctx.fillStyle = goldBloom;
    ctx.fillRect(-40, height * 0.78, width + 80, height * 0.26 + 40);
    ctx.restore();

    ctx.restore();
    return;
  }

  if (preset.type === 'ambient-white') {
    const scale = width / CANVAS_WIDTH;

    // 1. Pure crisp white center base (#FFFFFF)
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(-40, -40, width + 80, height + 80);

    // 2. Subtle editorial low-opacity pattern directly on canvas (4%–8% #254336)
    const patternType = preset.pattern || 'square-grid';
    const patternAlpha = typeof preset.patternAlpha === 'number' ? preset.patternAlpha : 0.06;
    const strokeRgba = `rgba(37, 67, 54, ${patternAlpha.toFixed(3)})`;

    ctx.save();
    if (patternType === 'square-grid' || patternType === 'fine-grid') {
      const step = Math.round((patternType === 'fine-grid' ? 44 : 72) * scale);
      ctx.strokeStyle = strokeRgba;
      ctx.lineWidth = Math.max(1, (patternType === 'fine-grid' ? 1 : 1.35) * scale);
      ctx.beginPath();
      for (let x = 0; x <= width; x += step) {
        const px = Math.round(x) + 0.5;
        ctx.moveTo(px, 0);
        ctx.lineTo(px, height);
      }
      for (let y = 0; y <= height; y += step) {
        const py = Math.round(y) + 0.5;
        ctx.moveTo(0, py);
        ctx.lineTo(width, py);
      }
      ctx.stroke();
    } else if (patternType === 'dot-grid') {
      const step = Math.round(38 * scale);
      const radius = Math.max(1.2, 2.3 * scale);
      ctx.fillStyle = strokeRgba;
      ctx.beginPath();
      for (let y = Math.round(step / 2); y <= height; y += step) {
        for (let x = Math.round(step / 2); x <= width; x += step) {
          ctx.moveTo(x + radius, y);
          ctx.arc(x, y, radius, 0, Math.PI * 2);
        }
      }
      ctx.fill();
    } else if (patternType === 'diagonal-lines') {
      const step = Math.round(44 * scale);
      ctx.strokeStyle = strokeRgba;
      ctx.lineWidth = Math.max(1, 1.2 * scale);
      ctx.beginPath();
      for (let offset = -height; offset <= width + height; offset += step) {
        ctx.moveTo(offset, height);
        ctx.lineTo(offset + height, 0);
      }
      ctx.stroke();
    } else if (patternType === 'crosshatch') {
      const step = Math.round(54 * scale);
      ctx.strokeStyle = strokeRgba;
      ctx.lineWidth = Math.max(1, 1.15 * scale);
      ctx.beginPath();
      for (let offset = -height; offset <= width + height; offset += step) {
        ctx.moveTo(offset, 0);
        ctx.lineTo(offset + height, height);
        ctx.moveTo(offset, height);
        ctx.lineTo(offset + height, 0);
      }
      ctx.stroke();
    }
    ctx.restore();

    // 3. Soft heavily-blurred ambient radial brand glows constrained to top, bottom & optional sides
    const drawEdgeGlow = (cx, cy, cfg) => {
      if (!cfg) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(cfg.scaleX || 1.45, cfg.scaleY || 0.62);
      const radius = width * (cfg.radiusRatio || 0.6);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
      grad.addColorStop(0, `rgba(${cfg.rgb}, ${cfg.alpha.toFixed(3)})`);
      grad.addColorStop(0.32, `rgba(${cfg.rgb}, ${(cfg.alpha * 0.62).toFixed(3)})`);
      grad.addColorStop(0.64, `rgba(${cfg.rgb}, ${(cfg.alpha * 0.22).toFixed(3)})`);
      grad.addColorStop(1, `rgba(${cfg.rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
      ctx.restore();
    };

    const isSquare = Math.abs(width - height) <= width * 0.1;
    const topAnchorY = isSquare ? -height * 0.06 : -height * 0.02;
    const bottomAnchorY = isSquare ? height * 1.06 : height * 1.02;

    if (preset.sideGlow) {
      drawEdgeGlow(-width * 0.08, height * 0.5, {
        rgb: preset.sideGlow.rgb,
        alpha: preset.sideGlow.alpha,
        scaleX: 0.44,
        scaleY: 1.38,
        radiusRatio: 0.56,
      });
      drawEdgeGlow(width * 1.08, height * 0.5, {
        rgb: preset.sideGlow.rgb,
        alpha: preset.sideGlow.alpha,
        scaleX: 0.44,
        scaleY: 1.38,
        radiusRatio: 0.56,
      });
    }

    drawEdgeGlow(
      width * 0.5,
      topAnchorY,
      preset.topGlow || { rgb: '37, 67, 54', alpha: 0.4, scaleX: 1.42, scaleY: 0.58, radiusRatio: 0.56 }
    );
    drawEdgeGlow(
      width * 0.5,
      bottomAnchorY,
      preset.bottomGlow || { rgb: '217, 210, 139', alpha: 0.5, scaleX: 1.44, scaleY: 0.6, radiusRatio: 0.58 }
    );

    // 4. Optional delicate brand-gold inner rim frame (Ultra Deep Emerald)
    if (preset.innerRim) {
      const pad = Math.round(28 * scale);
      ctx.save();
      ctx.strokeStyle = `rgba(${preset.innerRim.rgb}, ${preset.innerRim.alpha.toFixed(3)})`;
      ctx.lineWidth = Math.max(1.5, 2.5 * scale);
      roundRectPath(ctx, pad, pad, width - pad * 2, height - pad * 2, Math.round(24 * scale));
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    return;
  }

  if (preset.type === 'solid') {
    ctx.fillStyle = options.bgColor || preset.color || '#254336';
    ctx.fillRect(-40, -40, width + 80, height + 80);
    ctx.restore();
    return;
  }

  if (preset.type === 'texture') {
    const baseColor = preset.color || '#254336';
    ctx.fillStyle = baseColor;
    ctx.fillRect(-40, -40, width + 80, height + 80);

    if (preset.variant === 'grain') {
      // Deterministic subtle paper/editorial speckle texture
      for (let i = 0; i < 420; i++) {
        const rx = ((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1;
        const ry = ((Math.sin(i * 78.233) * 43758.5453) % 1 + 1) % 1;
        const size = (1 + (i % 3)) * (width / CANVAS_WIDTH);
        ctx.fillStyle = i % 2 === 0 ? 'rgba(217, 210, 139, 0.055)' : 'rgba(255, 255, 255, 0.035)';
        ctx.fillRect(rx * width, ry * height, size, size);
      }
      const softGlow = ctx.createRadialGradient(width * 0.5, height * 0.35, width * 0.05, width * 0.5, height * 0.5, height * 0.72);
      softGlow.addColorStop(0, 'rgba(217, 210, 139, 0.08)');
      softGlow.addColorStop(1, 'rgba(18, 34, 27, 0.25)');
      ctx.fillStyle = softGlow;
      ctx.fillRect(0, 0, width, height);
    } else if (preset.variant === 'grid') {
      // Subtle editorial architectural grid lines
      const step = Math.round(72 * (width / CANVAS_WIDTH));
      ctx.strokeStyle = 'rgba(217, 210, 139, 0.085)';
      ctx.lineWidth = Math.max(1, 1.2 * (width / CANVAS_WIDTH));
      ctx.beginPath();
      for (let x = 0; x <= width; x += step) {
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
      }
      for (let y = 0; y <= height; y += step) {
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
      }
      ctx.stroke();
    } else if (preset.variant === 'frame') {
      // Refined editorial card border frame
      const pad = Math.round(58 * (width / CANVAS_WIDTH));
      ctx.strokeStyle = 'rgba(217, 210, 139, 0.34)';
      ctx.lineWidth = Math.max(1.5, 3 * (width / CANVAS_WIDTH));
      roundRectPath(ctx, pad, pad, width - pad * 2, height - pad * 2, 24 * (width / CANVAS_WIDTH));
      ctx.stroke();

      const innerPad = Math.round(76 * (width / CANVAS_WIDTH));
      ctx.strokeStyle = 'rgba(217, 210, 139, 0.14)';
      ctx.lineWidth = Math.max(1, 1.5 * (width / CANVAS_WIDTH));
      roundRectPath(ctx, innerPad, innerPad, width - innerPad * 2, height - innerPad * 2, 16 * (width / CANVAS_WIDTH));
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  if (preset.type === 'gradient') {
    const angleShift = Math.sin(time * 0.16) * width * 0.14;
    const grad = ctx.createLinearGradient(angleShift, 0, width - angleShift, height);
    const cols = preset.colors || ['#2e5243', '#254336', '#162920'];
    grad.addColorStop(0, cols[0]);
    grad.addColorStop(0.55, cols[1]);
    grad.addColorStop(1, cols[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(-40, -40, width + 80, height + 80);
    ctx.restore();
    return;
  }

  if (preset.type === 'procedural') {
    if (preset.variant === 'clouds') {
      const sky = ctx.createLinearGradient(0, 0, 0, height);
      sky.addColorStop(0, '#0f172a');
      sky.addColorStop(0.58, '#1e293b');
      sky.addColorStop(0.86, '#2e2b33');
      sky.addColorStop(1, '#433528');
      ctx.fillStyle = sky;
      ctx.fillRect(-40, -40, width + 80, height + 80);

      for (let i = 0; i < 6; i++) {
        const cx = ((time * (14 + i * 5) * motionIntensity + i * 260) % (width + 700)) - 350;
        const cy = height * (0.18 + i * 0.12) + Math.sin(time * 0.2 + i) * 18;
        const rw = width * (0.48 + (i % 3) * 0.14);
        const rh = height * 0.1;
        const cloudGrad = ctx.createRadialGradient(cx, cy, rw * 0.08, cx, cy, rw);
        cloudGrad.addColorStop(0, i >= 4 ? 'rgba(245, 188, 120, 0.15)' : 'rgba(203, 213, 225, 0.12)');
        cloudGrad.addColorStop(1, 'rgba(203, 213, 225, 0)');
        ctx.fillStyle = cloudGrad;
        ctx.beginPath();
        ctx.ellipse(cx, cy, rw, rh, 0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (preset.variant === 'aurora') {
      // Smooth drifting emerald & warm cream cinema light ribbons
      const night = ctx.createLinearGradient(0, 0, 0, height);
      night.addColorStop(0, '#0f1f1a');
      night.addColorStop(0.52, '#1b352c');
      night.addColorStop(1, '#0e1915');
      ctx.fillStyle = night;
      ctx.fillRect(-40, -40, width + 80, height + 80);

      for (let i = 0; i < 3; i++) {
        const ax = width * (0.28 + i * 0.22) + Math.sin(time * (0.22 + i * 0.08) + i * 1.9) * width * 0.16;
        const ay = height * (0.28 + i * 0.2) + Math.cos(time * 0.18 + i) * height * 0.06;
        const radius = width * (0.55 + i * 0.08);
        const glow = ctx.createRadialGradient(ax, ay, radius * 0.08, ax, ay, radius);
        glow.addColorStop(
          0,
          i === 1 ? 'rgba(217, 210, 139, 0.24)' : 'rgba(72, 165, 128, 0.22)'
        );
        glow.addColorStop(1, 'rgba(18, 34, 27, 0)');
        ctx.fillStyle = glow;
        ctx.beginPath();
        ctx.ellipse(ax, ay, radius, radius * 0.62, Math.sin(time * 0.12 + i) * 0.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      return;
    }

    if (preset.variant === 'rain') {
      // Subtle atmospheric night rain streaks over deep cinema forest
      const backdrop = ctx.createLinearGradient(0, 0, 0, height);
      backdrop.addColorStop(0, '#101d19');
      backdrop.addColorStop(0.6, '#1a2f28');
      backdrop.addColorStop(1, '#0d1814');
      ctx.fillStyle = backdrop;
      ctx.fillRect(-40, -40, width + 80, height + 80);

      const scale = width / CANVAS_WIDTH;
      ctx.strokeStyle = 'rgba(217, 210, 139, 0.16)';
      ctx.lineWidth = Math.max(1, 1.5 * scale);
      ctx.beginPath();
      for (let i = 0; i < 64; i++) {
        const seedX = ((Math.sin(i * 45.23) * 43758.5453) % 1 + 1) % 1;
        const speed = 0.55 + (i % 5) * 0.18;
        const yNorm = (((i * 0.17 + time * speed * Math.max(0.25, motionIntensity)) % 1) + 1) % 1;
        const x = seedX * (width + 120 * scale) - 60 * scale;
        const y = yNorm * (height + 120 * scale) - 60 * scale;
        const len = (36 + (i % 4) * 18) * scale;
        ctx.moveTo(x, y);
        ctx.lineTo(x - len * 0.18, y + len);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    // Quiet Dust atmospheric loop
    const base = ctx.createRadialGradient(
      width * 0.5 + Math.sin(time * 0.2) * width * 0.08,
      height * 0.42,
      width * 0.05,
      width * 0.5,
      height * 0.5,
      height * 0.72
    );
    base.addColorStop(0, '#2d5142');
    base.addColorStop(0.55, '#254336');
    base.addColorStop(1, '#162820');
    ctx.fillStyle = base;
    ctx.fillRect(-40, -40, width + 80, height + 80);

    for (const p of DUST_PARTICLES) {
      const px = ((p.x + Math.sin(time * 0.25 + p.phase) * p.drift + 1) % 1) * width;
      const py = (((p.y - time * p.speed * motionIntensity) % 1) + 1) % 1 * height;
      const twinkle = 0.65 + Math.sin(time * 1.4 + p.phase) * 0.35;
      ctx.fillStyle = `rgba(248, 240, 216, ${(p.alpha * twinkle).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, p.size * (width / CANVAS_WIDTH), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  ctx.fillStyle = '#254336';
  ctx.fillRect(-40, -40, width + 80, height + 80);
  ctx.restore();
}

/**
 * Layer 2: Soft atmospheric overlay, vignette scrim, and ultra-subtle beat-cut luminance flash.
 */
function drawOverlayAndVignette(ctx, width, height, theme, vignetteOverride, localTime, motionIntensity, isStaticCard, isLightBg = false) {
  if (isLightBg) return;
  ctx.fillStyle = theme.overlayTint || 'rgba(37, 67, 54, 0.56)';
  ctx.fillRect(0, 0, width, height);

  const vigRgb = theme.vignetteColor || '14, 26, 21';
  const strength = typeof vignetteOverride === 'number' ? vignetteOverride : theme.vignetteStrength;
  const vignette = ctx.createRadialGradient(
    width * 0.5,
    height * 0.48,
    width * 0.16,
    width * 0.5,
    height * 0.5,
    height * 0.68
  );
  vignette.addColorStop(0, `rgba(${vigRgb}, 0)`);
  vignette.addColorStop(0.65, `rgba(${vigRgb}, ${(strength * 0.36).toFixed(3)})`);
  vignette.addColorStop(1, `rgba(${vigRgb}, ${(strength * 0.86).toFixed(3)})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);

  // Subtle top/bottom vertical scrim for ultra-clean contrast
  const verticalScrim = ctx.createLinearGradient(0, 0, 0, height);
  verticalScrim.addColorStop(0, `rgba(${vigRgb}, 0.28)`);
  verticalScrim.addColorStop(0.24, `rgba(${vigRgb}, 0.05)`);
  verticalScrim.addColorStop(0.75, `rgba(${vigRgb}, 0.1)`);
  verticalScrim.addColorStop(1, `rgba(${vigRgb}, 0.46)`);
  ctx.fillStyle = verticalScrim;
  ctx.fillRect(0, 0, width, height);

  // Subtle warm atmospheric pulse on active scene transitions (commercial ad energy)
  if (!isStaticCard && localTime !== null && localTime < 0.28 && motionIntensity > 0.1) {
    const flashAlpha = (1 - easeOutExpo(localTime / 0.28)) * 0.08 * Math.min(1.2, motionIntensity);
    ctx.fillStyle = `rgba(217, 210, 139, ${flashAlpha.toFixed(4)})`;
    ctx.fillRect(0, 0, width, height);
  }
}

/**
 * Compute readable foreground ink (#254336 or #F7F5E8) for any hex highlight color.
 */
function pickContrastInk(hex) {
  if (!hex || typeof hex !== 'string') return '#254336';
  const clean = hex.replace('#', '').trim();
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return '#254336';
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.56 ? '#162920' : '#F5F2E6';
}

/**
 * Helper to build the font string cleanly for Anek Bangla (intact Bengali conjuncts).
 */
function makeFont(weight, px, fontFamily = 'Anek Bangla') {
  const family = (fontFamily || 'Anek Bangla').replace(/["']/g, '').trim() || 'Anek Bangla';
  return `${weight} ${Math.round(px)}px "${family}", "Anek Bangla", system-ui, sans-serif`;
}

/**
 * Layer 3: Draw aligned 0deg highlight shape behind active Bangla word(s).
 * Coordinates come directly from the exact token `x`, `y`, `width`, and `rowHeight`
 * clamped cleanly inside the row so neighboring lines never overlap.
 */
function drawHighlightShape(ctx, style, rect, progress, theme, scale) {
  const p = clamp01(progress);
  if (p <= 0.001) return;

  const { x, y, w, h, rowTop, rowBottom, fontSize } = rect;
  const padX = Math.max(11 * scale, (fontSize || h) * 0.18);
  const padY = Math.max(4 * scale, (fontSize || h) * 0.085);

  const bx = x - padX;
  const bw = w + padX * 2;
  const rawTop = y - padY;
  const rawBottom = y + h + padY;
  const safeGap = Math.max(4 * scale, 5 * scale);
  const by = typeof rowTop === 'number' ? Math.max(rowTop + safeGap, rawTop) : rawTop;
  const bottom =
    typeof rowBottom === 'number' ? Math.min(rowBottom - safeGap, rawBottom) : rawBottom;
  const bh = Math.max(h * 0.86, bottom - by);
  const radius = Math.min(bh / 2, 11 * scale);

  ctx.save();

  if (style === 'pill') {
    const animW = Math.max(radius * 2, bw * p);
    ctx.fillStyle = theme.accent;
    roundRectPath(ctx, bx, by, animW, bh, Math.min(bh / 2, 12 * scale));
    ctx.fill();
  } else if (style === 'box') {
    const animW = Math.max(radius * 2, bw * p);
    ctx.fillStyle = theme.accent;
    ctx.shadowColor = theme.isLightBg ? 'rgba(22, 41, 32, 0.14)' : 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = (theme.isLightBg ? 10 : 16) * scale;
    ctx.shadowOffsetY = (theme.isLightBg ? 3 : 5) * scale;
    roundRectPath(ctx, bx, by, animW, bh, radius);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = theme.isLightBg ? 'rgba(22, 41, 32, 0.08)' : 'rgba(22, 41, 32, 0.16)';
    ctx.lineWidth = Math.max(1, 1.5 * scale);
    ctx.stroke();
  } else if (style === 'marker') {
    // Crisp 0deg rounded rectangle (subtle 8px corners) directly behind active Bangla word(s)
    const sweepW = Math.max(radius * 2, bw * p);
    ctx.fillStyle = theme.accent;
    ctx.globalAlpha = 0.96;
    roundRectPath(ctx, bx, by, sweepW, bh, radius);
    ctx.fill();
  } else {
    // Clean glow underline positioned neatly below Bangla descenders without hitting next row
    const lineY = Math.min(
      typeof rowBottom === 'number' ? rowBottom - 8 * scale : y + h + 6 * scale,
      y + h + 5 * scale
    );
    const lineH = Math.max(4 * scale, 7 * scale);
    const animW = Math.max(lineH, bw * p);
    ctx.fillStyle = theme.accent;
    ctx.shadowColor = theme.isLightBg
      ? 'rgba(37, 67, 54, 0.28)'
      : theme.accent === '#F7F5E8'
      ? 'rgba(217, 210, 139, 0.85)'
      : theme.accent;
    ctx.shadowBlur = (theme.isLightBg ? 10 : 18) * scale;
    roundRectPath(ctx, bx, lineY, animW, lineH, lineH / 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Measure and lay out cue tokens into kinetic visual rows.
 * Supports Split-Size Hierarchy (smaller supporting words + oversized hero words)
 * and alternating commercial layout modes (`centered`, `stack`, `offset-split`).
 */
function layoutKineticRows(ctx, tokens, options) {
  const {
    width,
    scale,
    fontScale,
    theme,
    preset,
    layoutMode,
  } = options;

  const isSplitSize = preset === 'split-size';
  // Split-size hierarchy: normal ~52px, emphasis ~94px–104px scaled responsively
  const normalSize = isSplitSize
    ? 52 * fontScale * scale
    : Math.min(84, theme.fontSizeBase) * fontScale * scale;
  const emphasisSize = isSplitSize
    ? Math.min(108, 96 * fontScale) * scale
    : theme.fontSizeBase * 1.12 * fontScale * scale;

  const normalWeight = isSplitSize ? 600 : theme.fontWeight;
  const emphasisWeight = 800;
  const maxLineWidth = width * (layoutMode === 'offset-split' ? 0.78 : 0.85);

  const measuredTokens = tokens.map((tk) => {
    const isEmph = tk.highlight && (isSplitSize || preset === 'punch-scale' || preset === 'highlight-sweep');
    const size = tk.highlight ? (isSplitSize ? emphasisSize : normalSize * 1.04) : normalSize;
    const weight = tk.highlight ? emphasisWeight : normalWeight;
    ctx.font = makeFont(weight, size, theme.fontFamily);
    ctx.textBaseline = 'alphabetic';
    const metrics = ctx.measureText(tk.text);
    const w = metrics.width;
    // Measure actual Bangla ascenders (ি ী ঁ র্ matra) & descenders (ু ূ ৃ) with balanced optical floors
    const measuredAsc =
      Number.isFinite(metrics.actualBoundingBoxAscent) && metrics.actualBoundingBoxAscent > 0
        ? metrics.actualBoundingBoxAscent
        : 0;
    const measuredDesc =
      Number.isFinite(metrics.actualBoundingBoxDescent) && metrics.actualBoundingBoxDescent > 0
        ? metrics.actualBoundingBoxDescent
        : 0;
    const ascent = Math.max(measuredAsc, size * 0.72);
    const descent = Math.max(measuredDesc, size * 0.24);
    const visualH = ascent + descent;
    const spaceAfter = ctx.measureText(' ').width * 1.12;
    return {
      ...tk,
      fontSize: size,
      fontWeight: weight,
      width: w,
      spaceAfter,
      ascent,
      descent,
      visualH,
      isBig: isEmph && isSplitSize,
    };
  });

  // Ensure explicit horizontal clearance whenever a highlight pill starts or ends next to plain words
  const clearanceBetween = (prevTk, nextTk) => {
    const baseGap = prevTk.spaceAfter;
    if (prevTk.highlight === nextTk.highlight) return baseGap;
    const hlSize = prevTk.highlight ? prevTk.fontSize : nextTk.fontSize;
    const pillPadX = Math.max(11 * scale, hlSize * 0.18);
    return baseGap + pillPadX + 10 * scale;
  };

  const computeRowHeight = (rowTokens) => {
    const maxFont = Math.max(...rowTokens.map((c) => c.fontSize));
    const maxVisual = Math.max(...rowTokens.map((c) => c.visualH));
    const hasHl = rowTokens.some((c) => c.highlight);
    const baseRatio = isSplitSize ? 1.38 : Math.max(theme.lineHeightRatio, hasHl ? 1.54 : 1.44);
    return Math.max(maxFont * baseRatio, maxVisual + maxFont * (hasHl ? 0.5 : 0.36));
  };

  /** @type {Array<{ tokens: typeof measuredTokens, lineWidth: number, rowHeight: number, align: 'left' | 'center' | 'right' }>} */
  const rows = [];

  if (layoutMode === 'stack' && tokens.some((t) => t.highlight) && tokens.length >= 3) {
    // Stacked commercial hierarchy: group non-highlighted & highlighted chunks into punchy rows
    let current = [];
    let currentW = 0;
    let prevHighlight = measuredTokens[0].highlight;

    for (const tk of measuredTokens) {
      const breakForSwitch = tk.highlight !== prevHighlight && current.length > 0;
      const gap = current.length === 0 ? 0 : clearanceBetween(current[current.length - 1], tk);
      const needed = gap + tk.width;
      if (breakForSwitch || (current.length > 0 && currentW + needed > maxLineWidth)) {
        rows.push({ tokens: current, lineWidth: currentW, rowHeight: computeRowHeight(current), align: 'center' });
        current = [{ ...tk }];
        currentW = tk.width;
      } else {
        if (current.length > 0) current[current.length - 1].spaceAfter = gap;
        current.push({ ...tk });
        currentW += needed;
      }
      prevHighlight = tk.highlight;
    }
    if (current.length) {
      rows.push({ tokens: current, lineWidth: currentW, rowHeight: computeRowHeight(current), align: 'center' });
    }
  } else {
    // Standard smart wrap with optional offset-split alternating row alignment
    let current = [];
    let currentW = 0;

    for (const tk of measuredTokens) {
      const gap = current.length === 0 ? 0 : clearanceBetween(current[current.length - 1], tk);
      const needed = gap + tk.width;
      if (current.length > 0 && currentW + needed > maxLineWidth) {
        rows.push({ tokens: current, lineWidth: currentW, rowHeight: computeRowHeight(current), align: 'center' });
        current = [{ ...tk }];
        currentW = tk.width;
      } else {
        if (current.length > 0) current[current.length - 1].spaceAfter = gap;
        current.push({ ...tk });
        currentW += needed;
      }
    }
    if (current.length) {
      rows.push({ tokens: current, lineWidth: currentW, rowHeight: computeRowHeight(current), align: 'center' });
    }

    // Offset Split alignment when there are multiple lines
    if (layoutMode === 'offset-split' && rows.length >= 2) {
      rows.forEach((row, idx) => {
        row.align = idx % 2 === 0 ? 'left' : 'right';
      });
    }
  }

  return rows;
}

/**
 * Group contiguous highlighted tokens on a row so multi-word phrases get one clean 0deg box.
 */
function buildHighlightRuns(positionedTokens) {
  const runs = [];
  let active = null;
  for (const item of positionedTokens) {
    if (item.highlight) {
      if (!active) {
        active = {
          startX: item.x,
          endX: item.x + item.width,
          y: item.boxTop,
          bottomY: item.boxBottom,
          h: item.boxBottom - item.boxTop,
          fontSize: item.fontSize,
          firstIdx: item.index,
          tokens: [item],
        };
      } else {
        active.endX = item.x + item.width;
        active.y = Math.min(active.y, item.boxTop);
        active.bottomY = Math.max(active.bottomY, item.boxBottom);
        active.h = active.bottomY - active.y;
        active.fontSize = Math.max(active.fontSize, item.fontSize);
        active.tokens.push(item);
      }
    } else if (active) {
      runs.push(active);
      active = null;
    }
  }
  if (active) runs.push(active);
  return runs;
}

/**
 * Draw full frame onto any canvas context (1080×1920 export or scaled preview).
 */
export function renderFrame(ctx, width, height, time, options) {
  const scale = width / CANVAS_WIDTH;
  const baseTheme = getThemeById(options.themeId || 'documentary');
  const activeBgPreset =
    options.bgId !== 'custom-video' &&
    options.bgId !== 'custom-image' &&
    options.bgId !== 'custom-color'
      ? getBackgroundById(
          options.bgId || baseTheme.defaultBgId,
          options.isStaticCard ? 'card' : 'video'
        )
      : null;
  const isLightBg = Boolean(activeBgPreset?.isLight);
  const fontFamily = (options.fontFamily || 'Anek Bangla').trim() || 'Anek Bangla';
  const customAccent = options.accentColor || (isLightBg ? activeBgPreset?.defaultAccentColor || '#254336' : null);
  const customText = options.textColor || (isLightBg ? activeBgPreset?.defaultTextColor || '#162920' : null);
  const theme = {
    ...baseTheme,
    isLightBg,
    fontFamily,
    accent: customAccent || baseTheme.accent,
    textColor: customText || baseTheme.textColor,
    mutedTextColor: isLightBg ? 'rgba(22, 41, 32, 0.72)' : baseTheme.mutedTextColor,
    highlightTextColor: customAccent ? pickContrastInk(customAccent) : baseTheme.highlightTextColor,
    ruleColor: customAccent || baseTheme.ruleColor,
  };
  const highlightStyle = options.highlightStyle || theme.defaultHighlightStyle;
  const fontScale = options.fontScale || 1;
  const motionIntensity = options.motionIntensity ?? 1;
  const kineticMode = options.kineticMode || 'auto'; // 'auto' | 'mask-slide' | 'punch-scale' | 'highlight-sweep' | 'split-size'

  ctx.save();
  ctx.clearRect(0, 0, width, height);

  // Strictly locate active cue where `time >= cue.start && time < cue.end`
  const matched = findActiveCue(options.cues, time);
  const hasStrictMatch = Boolean(
    matched.cue &&
      typeof matched.cue.start === 'number' &&
      typeof matched.cue.end === 'number' &&
      Number.isFinite(matched.cue.start) &&
      Number.isFinite(matched.cue.end) &&
      matched.cue.end > matched.cue.start &&
      time >= matched.cue.start &&
      time < matched.cue.end
  );

  // Video mode NEVER falls back to untimed cues.
  // Static Card mode may render its own single untimed card text when no timestamps exist yet.
  const useStaticFallback = Boolean(
    options.isStaticCard && !hasStrictMatch && options.fallbackStaticCue && options.fallbackStaticCue.tokens?.length
  );
  const cue = hasStrictMatch ? matched.cue : useStaticFallback ? options.fallbackStaticCue : null;
  const cueIndex = hasStrictMatch ? matched.index : 0;
  const localTime = hasStrictMatch ? matched.localTime : 1;
  const duration = hasStrictMatch ? matched.duration : 4;
  const hasStrictActiveCue = Boolean(hasStrictMatch || useStaticFallback);

  // Smooth continuous slow zoom (1.0 -> 1.06x) + beat-sync push on active scene cuts
  const cameraZoom = computeCameraZoom(
    time,
    options.totalDuration,
    hasStrictMatch ? localTime : 0,
    hasStrictMatch,
    motionIntensity,
    options.isStaticCard
  );

  // Layer 1: Background
  drawBackground(ctx, width, height, time, options, theme, cameraZoom);

  // Layer 2: Soft Overlay, Vignette & subtle beat flash (skipped on crisp pure-white card preset)
  drawOverlayAndVignette(
    ctx,
    width,
    height,
    theme,
    options.vignetteStrength,
    hasStrictMatch ? localTime : null,
    motionIntensity,
    options.isStaticCard,
    isLightBg
  );

  // Video mode renders text ONLY on strict timestamp match
  if (hasStrictActiveCue && cue) {
    // Auto-rotate through all 4 kinetic typography presets per line/beat!
    const activePreset =
      kineticMode === 'auto'
        ? KINETIC_PRESETS[cueIndex % KINETIC_PRESETS.length]
        : kineticMode;

    // Alternate subtle layout alignment across scenes so 1–2 min reels feel freshly edited
    const activeLayout =
      kineticMode === 'auto'
        ? LAYOUT_MODES[cueIndex % LAYOUT_MODES.length]
        : activePreset === 'split-size'
        ? 'stack'
        : 'centered';

    const enterDuration =
      activePreset === 'punch-scale'
        ? 0.44
        : activePreset === 'highlight-sweep'
        ? 0.5
        : activePreset === 'split-size'
        ? 0.58
        : 0.6;

    const exitDuration = Math.min(0.32, Math.max(0.18, duration * 0.16));
    const exitStart = Math.max(enterDuration + 0.18, duration - exitDuration);
    const exitP = options.isStaticCard
      ? 0
      : cueIndex === options.cues.length - 1
      ? 0
      : clamp01((localTime - exitStart) / Math.max(0.18, exitDuration));

    const cueMasterAlpha = options.isStaticCard ? 1 : 1 - exitP * 0.94;

    // Gentle scene camera push on the typography group itself (after-effects null layer zoom)
    const cueTextZoom = options.isStaticCard
      ? 1
      : lerp(1.0, 1.0 + 0.036 * motionIntensity, clamp01(localTime / duration));

    // Layout rows measured accurately with `ctx.measureText()`
    const rows = layoutKineticRows(ctx, cue.tokens, {
      width,
      scale,
      fontScale,
      theme,
      preset: activePreset,
      layoutMode: activeLayout,
    });

    const totalBlockHeight = rows.reduce((sum, r) => sum + r.rowHeight, 0);
    const isSquareFrame = Math.abs(width - height) <= width * 0.1;
    // Keep Video subtitle text cleanly in upper/center area above speaking microphone
    const blockTop = height * (isSquareFrame ? 0.5 : 0.39) - totalBlockHeight / 2;

    // Optional quiet editorial kicker label above cue
    if (options.kickerText && options.kickerText.trim()) {
      const kickerEnter = options.isStaticCard ? 1 : easeOutExpo(progressBetween(localTime, 0, 0.42));
      ctx.save();
      ctx.globalAlpha = cueMasterAlpha * kickerEnter * 0.84;
      const kickerSize = Math.round(28 * scale);
      ctx.font = makeFont(600, kickerSize, theme.fontFamily);
      ctx.textAlign = 'center';
      ctx.textBaseline = 'bottom';
      ctx.fillStyle = theme.accent === '#F7F5E8' ? '#D9D28B' : theme.accent;
      const kickerX =
        activeLayout === 'offset-split' ? width * 0.11 : width / 2;
      if (activeLayout === 'offset-split') ctx.textAlign = 'left';
      ctx.fillText(options.kickerText.trim(), kickerX, blockTop - 44 * scale - (1 - kickerEnter) * 14 * scale);
      ctx.restore();
    }

    // Dynamic animated accent hairline above text block
    if (theme.id === 'documentary' || theme.id === 'cinematic' || activeLayout === 'offset-split') {
      const ruleP = options.isStaticCard ? 1 : easeOutExpo(progressBetween(localTime, 0, 0.5));
      ctx.save();
      const ruleW = 92 * scale * ruleP;
      ctx.globalAlpha = cueMasterAlpha * 0.9;
      ctx.fillStyle = theme.ruleColor;
      const ruleX =
        activeLayout === 'offset-split' ? width * 0.11 : (width - ruleW) / 2;
      roundRectPath(ctx, ruleX, blockTop - 26 * scale, Math.max(4 * scale, ruleW), 5 * scale, 3 * scale);
      ctx.fill();
      ctx.restore();
    }

    // Apply group null-layer zoom & optional subtle tracking expansion (conjunct safe!)
    ctx.save();
    const trackScaleX =
      theme.trackingExpand > 0 && !options.isStaticCard
        ? 1 + theme.trackingExpand * (localTime / Math.max(0.5, duration)) * motionIntensity
        : 1;
    ctx.translate(width / 2, blockTop + totalBlockHeight / 2);
    ctx.scale(cueTextZoom * trackScaleX, cueTextZoom);
    ctx.translate(-width / 2, -(blockTop + totalBlockHeight / 2));

    let runningY = blockTop;
    const sideMargin = width * 0.11;

    rows.forEach((row, rowIdx) => {
      const rowDelay = rowIdx * 0.1;
      const rowExitShift = exitP * -22 * scale;
      const rowY = runningY + rowExitShift;
      runningY += row.rowHeight;

      // Horizontal alignment per scene layout mode
      let lineStartX = (width - row.lineWidth) / 2;
      if (row.align === 'left') lineStartX = sideMargin;
      if (row.align === 'right') lineStartX = width - sideMargin - row.lineWidth;

      // Compute exact shared alphabetic baseline & token bounding boxes centered cleanly inside `row.rowHeight`
      const maxAscent = Math.max(...row.tokens.map((t) => t.ascent));
      const maxDescent = Math.max(...row.tokens.map((t) => t.descent));
      const opticalHeight = maxAscent + maxDescent;
      const baselineY = rowY + (row.rowHeight - opticalHeight) / 2 + maxAscent;

      let cursorX = lineStartX;
      const positioned = row.tokens.map((tk, tkIndex) => {
        const boxTop = baselineY - tk.ascent;
        const boxBottom = baselineY + tk.descent;
        const item = {
          ...tk,
          rowIdx: tkIndex,
          x: cursorX,
          y: baselineY,
          baselineY,
          boxTop,
          boxBottom,
        };
        cursorX += tk.width + tk.spaceAfter;
        return item;
      });

      const lineEnterRaw = progressBetween(localTime, rowDelay, rowDelay + enterDuration);
      const lineSlideP = options.isStaticCard ? 1 : easeOutExpo(lineEnterRaw);
      const lineAlpha = options.isStaticCard
        ? 1
        : clamp01(progressBetween(localTime, rowDelay, rowDelay + enterDuration * 0.5)) * cueMasterAlpha;

      // Compute per-token motion transform upfront so highlight boxes lock strictly behind moving words
      const tokenTransforms = positioned.map((tk, tkIdx) => {
        const tokenDelay = rowDelay + tkIdx * 0.045;
        const tkRaw = options.isStaticCard
          ? 1
          : progressBetween(localTime, tokenDelay, tokenDelay + enterDuration);

        let tx = 0;
        let ty = 0;
        let s = 1;
        let tkAlpha = 1;
        let blurPx = 0;

        if (!options.isStaticCard) {
          if (activePreset === 'mask-slide') {
            ty = (1 - lineSlideP) * (row.rowHeight * 0.92);
          } else if (activePreset === 'punch-scale') {
            if (tk.highlight) {
              const punchP = easeOutBack(clamp01(tkRaw * 1.12));
              s = lerp(1.18, 1.0, punchP);
              tkAlpha = clamp01(tkRaw * 2.2);
              blurPx = (1 - easeOutExpo(tkRaw)) * 5 * scale;
            } else {
              const normP = easeOutExpo(tkRaw);
              ty = (1 - normP) * 20 * scale;
              tkAlpha = clamp01(tkRaw * 1.8);
            }
          } else if (activePreset === 'highlight-sweep') {
            const normP = spring(tkRaw, 0.72, 10);
            ty = (1 - normP) * 24 * scale;
            s = lerp(0.95, 1.0, normP);
          } else if (activePreset === 'split-size') {
            if (tk.highlight) {
              const popP = spring(tkRaw, 0.62, 11);
              s = lerp(1.2, 1.0, popP);
              ty = (1 - popP) * 18 * scale;
              blurPx = (1 - easeOutExpo(tkRaw)) * 5 * scale;
            } else {
              const softP = easeOutExpo(tkRaw);
              ty = (1 - softP) * 22 * scale;
              tkAlpha = lerp(0.0, 0.9, softP);
            }
          }
        }

        return { tx, ty, s, tkAlpha, blurPx };
      });

      ctx.save();
      ctx.globalAlpha = lineAlpha;

      // Preset A: Masked Slide-Up (clip inside invisible bounding box + smooth shoot-up)
      if (activePreset === 'mask-slide' && !options.isStaticCard) {
        ctx.beginPath();
        ctx.rect(0, rowY - 8 * scale, width, row.rowHeight + 16 * scale);
        ctx.clip();
      }

      // Layer 3: Aligned 0deg highlight rectangles drawn strictly behind active Bangla word(s)
      const runs = buildHighlightRuns(positioned);
      const drawFilledBehind =
        activePreset === 'highlight-sweep' ||
        ((activePreset === 'mask-slide' || activePreset === 'punch-scale') &&
          (highlightStyle === 'pill' || highlightStyle === 'box' || highlightStyle === 'marker'));

      const shapeToUse =
        activePreset === 'highlight-sweep'
          ? highlightStyle === 'underline'
            ? 'pill'
            : highlightStyle
          : activePreset === 'split-size'
          ? 'underline'
          : highlightStyle;

      // Map each token index inside a highlight run to the run's lead transform so text & box stay perfectly locked
      /** @type {Record<number, { tx: number, ty: number, s: number, tkAlpha: number, blurPx: number, cx: number, cy: number }>} */
      const runTransformByTokenIdx = {};
      runs.forEach((run, runIdx) => {
        const hlStart =
          rowDelay + (activePreset === 'highlight-sweep' ? 0.14 : 0.22) + runIdx * 0.14;
        const hlDur = activePreset === 'highlight-sweep' ? 0.38 : 0.42;
        const hlRaw = options.isStaticCard ? 1 : progressBetween(localTime, hlStart, hlStart + hlDur);
        const hlEaseP = options.isStaticCard
          ? 1
          : activePreset === 'highlight-sweep'
          ? getEasing('aeSmooth')(hlRaw)
          : easeOutExpo(hlRaw);

        // Lock highlight run vertically & in scale to the exact transform of its lead word
        const leadToken = run.tokens[0];
        const leadTf = tokenTransforms[leadToken.rowIdx] || { tx: 0, ty: 0, s: 1, tkAlpha: 1, blurPx: 0 };
        const runW = run.endX - run.startX;
        const runCx = run.startX + runW / 2;
        const runCy = run.y + run.h / 2;

        run.tokens.forEach((rt) => {
          runTransformByTokenIdx[rt.rowIdx] = { ...leadTf, cx: runCx, cy: runCy };
        });

        ctx.save();
        if (leadTf.tx !== 0 || leadTf.ty !== 0 || leadTf.s !== 1) {
          ctx.translate(runCx + leadTf.tx, runCy + leadTf.ty);
          ctx.scale(leadTf.s, leadTf.s);
          ctx.translate(-runCx, -runCy);
        }

        drawHighlightShape(
          ctx,
          shapeToUse,
          {
            x: run.startX,
            y: run.y,
            w: runW,
            h: run.h,
            fontSize: run.fontSize,
            rowTop: rowY + leadTf.ty,
            rowBottom: rowY + row.rowHeight + leadTf.ty,
          },
          hlEaseP,
          theme,
          scale
        );
        ctx.restore();
      });

      // Layer 4: Render each Bangla token using the exact same baseline & horizontal coordinates
      positioned.forEach((tk, tkIdx) => {
        const tf = tokenTransforms[tkIdx];
        const runTf = tk.highlight ? runTransformByTokenIdx[tkIdx] : null;
        const drawTx = runTf ? runTf.tx : tf.tx;
        const drawTy = runTf ? runTf.ty : tf.ty;
        const drawS = runTf ? runTf.s : tf.s;
        const drawAlpha = runTf ? runTf.tkAlpha : tf.tkAlpha;
        const drawBlur = runTf ? runTf.blurPx : tf.blurPx;

        ctx.save();
        ctx.font = makeFont(tk.fontWeight, tk.fontSize, theme.fontFamily);
        ctx.textBaseline = 'alphabetic';
        ctx.textAlign = 'left';
        ctx.globalAlpha = lineAlpha * drawAlpha;

        const cx = runTf ? runTf.cx : tk.x + tk.width / 2;
        const cy = runTf ? runTf.cy : (tk.boxTop + tk.boxBottom) / 2;
        if (drawTx !== 0 || drawTy !== 0 || drawS !== 1) {
          ctx.translate(cx + drawTx, cy + drawTy);
          ctx.scale(drawS, drawS);
          ctx.translate(-cx, -cy);
        }

        // Subtle blur settle on Punch Scale-In / Split-Size (gracefully skipped if unsupported)
        if (drawBlur > 0.35 && canUseFilter(ctx)) {
          ctx.filter = `blur(${drawBlur.toFixed(1)}px)`;
        }

        if (tk.highlight) {
          if (drawFilledBehind && shapeToUse !== 'underline') {
            // Ultra-crisp contrast ink over highlight box (#162920 on #D9D28B, #F7F5E8 on #254336)
            ctx.fillStyle = theme.highlightTextColor || '#162920';
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;
          } else if (activePreset === 'split-size') {
            ctx.fillStyle = theme.accent;
            if (isLightBg) {
              ctx.shadowBlur = 0;
              ctx.shadowOffsetY = 0;
            } else {
              ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
              ctx.shadowBlur = 24 * scale;
              ctx.shadowOffsetY = 8 * scale;
            }
          } else {
            ctx.fillStyle = theme.textColor;
            if (isLightBg) {
              ctx.shadowBlur = 0;
              ctx.shadowOffsetY = 0;
            } else {
              ctx.shadowColor = theme.glowBlur > 0 ? theme.glowColor : 'rgba(0,0,0,0.6)';
              ctx.shadowBlur = (theme.glowBlur > 0 ? theme.glowBlur : 20) * scale;
            }
          }
        } else {
          ctx.fillStyle = activePreset === 'split-size' ? theme.mutedTextColor : theme.textColor;
          if (isLightBg) {
            ctx.shadowBlur = 0;
            ctx.shadowOffsetY = 0;
          } else if (theme.glowBlur > 0) {
            ctx.shadowColor = theme.glowColor;
            ctx.shadowBlur = theme.glowBlur * 0.72 * scale;
          } else {
            ctx.shadowColor = 'rgba(0, 0, 0, 0.58)';
            ctx.shadowBlur = 16 * scale;
            ctx.shadowOffsetY = 4 * scale;
          }
        }

        ctx.fillText(tk.text, tk.x, tk.baselineY);
        if (canUseFilter(ctx)) ctx.filter = 'none';
        ctx.restore();
      });

      ctx.restore();
    });

    ctx.restore();
  }

  // Layer 4.5: Speaking microphone + synced dual-side sound-wave arcs (Video mode only)
  if (!options.isStaticCard) {
    const isSpeakingNow =
      hasStrictMatch && (Boolean(options.isPlaying) || Boolean(options.isExporting));
    drawSpeakingMicrophone(ctx, width, height, time, scale, isLightBg, isSpeakingNow);
  }

  // Subtle slim editorial progress bar near bottom safe area
  if (options.showProgressLine !== false && options.totalDuration > 0 && !options.isStaticCard) {
    const overallP = clamp01(time / options.totalDuration);
    const barW = width * 0.28;
    const barH = Math.max(3, 5 * scale);
    const barX = (width - barW) / 2;
    const barY = height - 156 * scale;

    ctx.save();
    ctx.fillStyle = isLightBg ? 'rgba(245, 242, 230, 0.28)' : 'rgba(255, 255, 255, 0.16)';
    roundRectPath(ctx, barX, barY, barW, barH, barH / 2);
    ctx.fill();

    ctx.fillStyle = isLightBg ? '#D9D28B' : theme.accent;
    roundRectPath(ctx, barX, barY, Math.max(barH, barW * overallP), barH, barH / 2);
    ctx.fill();
    ctx.restore();
  }

  // Layer 5: Automatic bottom-center brand logo (both 1:1 Card & 9:16 Video modes)
  const logoResult = drawBottomCenterBrandLogo(
    ctx,
    width,
    height,
    options,
    activeBgPreset,
    isLightBg,
    scale
  );

  // Layer 6: Optional custom credit/watermark (suppresses duplicate "Not Errors" text when logo is drawn)
  const watermark = (options.watermarkText || '').trim();
  const isDefaultBrandName = watermark.toLowerCase() === 'not errors';
  if (watermark && !(logoResult.rendered && isDefaultBrandName)) {
    const isSquareFrame = Math.abs(width - height) <= width * 0.1;
    const useLightBottomInk = !logoResult.useLightBgVariant;
    const watermarkY = logoResult.rendered
      ? isSquareFrame
        ? logoResult.logoTopY - 26 * scale
        : options.showProgressLine !== false && options.totalDuration > 0 && !options.isStaticCard
        ? height - 188 * scale
        : logoResult.logoTopY - 28 * scale
      : height - (isSquareFrame ? 74 : 108) * scale;

    ctx.save();
    ctx.globalAlpha = useLightBottomInk ? 0.92 : 0.85;
    ctx.font = makeFont(600, (logoResult.rendered ? 23 : isSquareFrame ? 28 : 30) * scale, theme.fontFamily);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = useLightBottomInk
      ? '#D9D28B'
      : options.accentColor || (isLightBg ? '#254336' : '#D9D28B');
    if (isLightBg) {
      ctx.shadowBlur = 0;
      ctx.shadowOffsetY = 0;
    } else {
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 12 * scale;
    }
    ctx.fillText(watermark, width / 2, watermarkY);
    ctx.restore();
  }

  ctx.restore();
}
