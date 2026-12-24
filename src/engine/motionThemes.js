/**
 * After Effects-inspired motion themes, highlight styles, and background presets.
 * Generated editorial background plates are imported via ES modules so Vite
 * bundles them with relative paths under `base: './'` for GitHub Pages hosting.
 */

import bgDuskClouds from '../assets/images/bg_dusk_clouds_1798094691694.jpg';
import bgMistyNature from '../assets/images/bg_misty_nature_1798094690845.jpg';
import bgCinematicBokeh from '../assets/images/bg_cinematic_bokeh_1798094692472.jpg';
import { resolveAssetUrl } from './assetUrl.js';

/** @type {Record<string, any>} */
export const MOTION_THEMES = {
  documentary: {
    id: 'documentary',
    name: 'Not Errors মিনিমাল',
    subtitle: 'ফরেস্ট ডার্ক · উষ্ণ ক্রিম হাইলাইট · ধীর জুম',
    accent: '#D9D28B',
    accentSoft: 'rgba(217, 210, 139, 0.24)',
    textColor: '#F7F5E8',
    highlightTextColor: '#162920',
    mutedTextColor: 'rgba(247, 245, 232, 0.78)',
    defaultHighlightStyle: 'marker',
    fontWeight: 700,
    fontSizeBase: 76,
    lineHeightRatio: 1.44,
    enterEasing: 'easeOutExpo',
    highlightEasing: 'aeSmooth',
    enterDuration: 0.62,
    exitDuration: 0.34,
    revealMode: 'mask-up',
    zoomSpeed: 0.045,
    panDrift: 18,
    vignetteStrength: 0.58,
    overlayTint: 'rgba(37, 67, 54, 0.56)',
    vignetteColor: '18, 34, 27',
    glowBlur: 0,
    glowColor: 'rgba(217, 210, 139, 0)',
    trackingExpand: 0.008,
    defaultBgId: 'dusk-clouds',
    watermarkOpacity: 0.72,
    ruleColor: 'rgba(217, 210, 139, 0.85)',
  },
  podcast: {
    id: 'podcast',
    name: 'বোল্ড পডকাস্ট মোশন',
    subtitle: 'স্প্রিং বাউন্স · পিল/বক্স হাইলাইট · হাই কনট্রাস্ট',
    accent: '#D9D28B',
    accentSoft: 'rgba(217, 210, 139, 0.3)',
    textColor: '#F7F5E8',
    highlightTextColor: '#162920',
    mutedTextColor: 'rgba(247, 245, 232, 0.78)',
    defaultHighlightStyle: 'pill',
    fontWeight: 800,
    fontSizeBase: 82,
    lineHeightRatio: 1.38,
    enterEasing: 'spring',
    highlightEasing: 'aePop',
    enterDuration: 0.48,
    exitDuration: 0.24,
    revealMode: 'spring-pop',
    zoomSpeed: 0.025,
    panDrift: 10,
    vignetteStrength: 0.54,
    overlayTint: 'rgba(27, 49, 40, 0.6)',
    vignetteColor: '14, 26, 21',
    glowBlur: 12,
    glowColor: 'rgba(0, 0, 0, 0.45)',
    trackingExpand: 0.0,
    defaultBgId: 'loop-particles',
    watermarkOpacity: 0.78,
    ruleColor: 'rgba(217, 210, 139, 0.92)',
  },
  cinematic: {
    id: 'cinematic',
    name: 'সিনেমাটিক গ্লো',
    subtitle: 'নরম ছায়া · প্রশস্ত ট্র্যাকিং · মসৃণ ফেড',
    accent: '#F7F5E8',
    accentSoft: 'rgba(217, 210, 139, 0.22)',
    textColor: '#F7F5E8',
    highlightTextColor: '#162920',
    mutedTextColor: 'rgba(247, 245, 232, 0.72)',
    defaultHighlightStyle: 'underline',
    fontWeight: 600,
    fontSizeBase: 74,
    lineHeightRatio: 1.5,
    enterEasing: 'aeSmooth',
    highlightEasing: 'easeOutExpo',
    enterDuration: 0.85,
    exitDuration: 0.48,
    revealMode: 'fade-track',
    zoomSpeed: 0.055,
    panDrift: 22,
    vignetteStrength: 0.72,
    overlayTint: 'rgba(22, 41, 33, 0.54)',
    vignetteColor: '12, 23, 18',
    glowBlur: 34,
    glowColor: 'rgba(217, 210, 139, 0.48)',
    trackingExpand: 0.036,
    defaultBgId: 'cinematic-bokeh',
    watermarkOpacity: 0.62,
    ruleColor: 'rgba(217, 210, 139, 0.85)',
  },
};

export const HIGHLIGHT_STYLES = [
  { id: 'pill', name: 'পিল' },
  { id: 'marker', name: 'মার্কার' },
  { id: 'box', name: 'বক্স' },
  { id: 'underline', name: 'গ্লো লাইন' },
];

/** Bangla font options available independently in both Card (1:1) and Video (9:16) modes. */
export const FONT_OPTIONS = [
  {
    id: 'Ador Noirrit',
    label: 'Ador Noirrit',
    sample: 'আদর নৈঋত',
    cssFamily: '"Li Ador Noirrit", "Ador Noirrit", "Anek Bangla", system-ui, sans-serif',
  },
  {
    id: 'Hind Siliguri',
    label: 'Hind Siliguri',
    sample: 'হিন্দ শিলিগুড়ি',
    cssFamily: '"Hind Siliguri", "Anek Bangla", system-ui, sans-serif',
  },
  {
    id: 'Anek Bangla',
    label: 'Anek Bangla',
    sample: 'অনেক বাংলা',
    cssFamily: '"Anek Bangla", system-ui, sans-serif',
  },
];

/** Strictly Card backgrounds (1:1 square): pure white center + subtle pattern + high-visibility #254336 & #D9D28B edge glows. */
export const CARD_BACKGROUND_PRESETS = [
  {
    id: 'card-soft-grid',
    mode: 'card',
    name: 'সফট গ্রিড',
    type: 'ambient-white',
    isLight: true,
    pattern: 'square-grid',
    patternAlpha: 0.06,
    topGlow: { rgb: '37, 67, 54', alpha: 0.4, scaleX: 1.42, scaleY: 0.58, radiusRatio: 0.56 },
    bottomGlow: { rgb: '217, 210, 139', alpha: 0.5, scaleX: 1.44, scaleY: 0.6, radiusRatio: 0.58 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'card-medium-dot',
    mode: 'card',
    name: 'মিডিয়াম ডট',
    type: 'ambient-white',
    isLight: true,
    pattern: 'dot-grid',
    patternAlpha: 0.08,
    topGlow: { rgb: '37, 67, 54', alpha: 0.58, scaleX: 1.46, scaleY: 0.62, radiusRatio: 0.6 },
    bottomGlow: { rgb: '217, 210, 139', alpha: 0.68, scaleX: 1.48, scaleY: 0.64, radiusRatio: 0.62 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'card-deep-grid',
    mode: 'card',
    name: 'ডিপ গ্রিড',
    type: 'ambient-white',
    isLight: true,
    pattern: 'square-grid',
    patternAlpha: 0.09,
    topGlow: { rgb: '37, 67, 54', alpha: 0.78, scaleX: 1.56, scaleY: 0.68, radiusRatio: 0.64 },
    bottomGlow: { rgb: '217, 210, 139', alpha: 0.85, scaleX: 1.58, scaleY: 0.7, radiusRatio: 0.66 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'card-ultra-deep-emerald',
    mode: 'card',
    name: 'আল্ট্রা ডিপ এমারাল্ড',
    type: 'ambient-white',
    isLight: true,
    pattern: 'fine-grid',
    patternAlpha: 0.1,
    topGlow: { rgb: '37, 67, 54', alpha: 0.94, scaleX: 1.62, scaleY: 0.66, radiusRatio: 0.64 },
    bottomGlow: { rgb: '37, 67, 54', alpha: 0.92, scaleX: 1.62, scaleY: 0.66, radiusRatio: 0.64 },
    sideGlow: { rgb: '37, 67, 54', alpha: 0.44 },
    innerRim: { rgb: '217, 210, 139', alpha: 0.68 },
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'card-reverse-deep',
    mode: 'card',
    name: 'রিভার্স ডিপ',
    type: 'ambient-white',
    isLight: true,
    pattern: 'diagonal-lines',
    patternAlpha: 0.08,
    topGlow: { rgb: '217, 210, 139', alpha: 0.88, scaleX: 1.58, scaleY: 0.66, radiusRatio: 0.64 },
    bottomGlow: { rgb: '37, 67, 54', alpha: 0.9, scaleX: 1.6, scaleY: 0.66, radiusRatio: 0.64 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
];

/** Strictly Video backgrounds: white-center brand glows, brand band, motion loops & dark cinema presets. */
export const VIDEO_BACKGROUND_PRESETS = [
  {
    id: 'video-white-soft-top',
    mode: 'video',
    name: 'সাদা + সফট টপ গ্লো',
    type: 'ambient-white',
    isLight: true,
    pattern: 'square-grid',
    patternAlpha: 0.05,
    topGlow: { rgb: '37, 67, 54', alpha: 0.32, scaleX: 1.5, scaleY: 0.42, radiusRatio: 0.62 },
    bottomGlow: { rgb: '217, 210, 139', alpha: 0.4, scaleX: 1.48, scaleY: 0.4, radiusRatio: 0.6 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'video-white-medium-brand',
    mode: 'video',
    name: 'সাদা + মিডিয়াম ব্র্যান্ড গ্লো',
    type: 'ambient-white',
    isLight: true,
    pattern: 'dot-grid',
    patternAlpha: 0.065,
    topGlow: { rgb: '37, 67, 54', alpha: 0.54, scaleX: 1.52, scaleY: 0.46, radiusRatio: 0.64 },
    bottomGlow: { rgb: '217, 210, 139', alpha: 0.62, scaleX: 1.52, scaleY: 0.46, radiusRatio: 0.64 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'video-white-deep-emerald',
    mode: 'video',
    name: 'সাদা + ডিপ এমারাল্ড টপ',
    type: 'ambient-white',
    isLight: true,
    pattern: 'fine-grid',
    patternAlpha: 0.065,
    topGlow: { rgb: '37, 67, 54', alpha: 0.84, scaleX: 1.58, scaleY: 0.5, radiusRatio: 0.66 },
    bottomGlow: { rgb: '37, 67, 54', alpha: 0.42, scaleX: 1.52, scaleY: 0.44, radiusRatio: 0.62 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'video-white-reverse-gold',
    mode: 'video',
    name: 'সাদা + রিভার্স গোল্ড-গ্রিন',
    type: 'ambient-white',
    isLight: true,
    pattern: 'diagonal-lines',
    patternAlpha: 0.06,
    topGlow: { rgb: '217, 210, 139', alpha: 0.82, scaleX: 1.56, scaleY: 0.48, radiusRatio: 0.64 },
    bottomGlow: { rgb: '37, 67, 54', alpha: 0.86, scaleX: 1.58, scaleY: 0.5, radiusRatio: 0.66 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'video-white-ultra-frame',
    mode: 'video',
    name: 'সাদা + আল্ট্রা ডিপ ফ্রেম',
    type: 'ambient-white',
    isLight: true,
    pattern: 'fine-grid',
    patternAlpha: 0.075,
    topGlow: { rgb: '37, 67, 54', alpha: 0.92, scaleX: 1.62, scaleY: 0.52, radiusRatio: 0.66 },
    bottomGlow: { rgb: '37, 67, 54', alpha: 0.92, scaleX: 1.62, scaleY: 0.52, radiusRatio: 0.66 },
    sideGlow: { rgb: '37, 67, 54', alpha: 0.38 },
    innerRim: { rgb: '217, 210, 139', alpha: 0.64 },
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'video-brand-white-band',
    mode: 'video',
    name: 'ব্র্যান্ড হোয়াইট',
    type: 'video-brand-white',
    isLight: true,
    defaultTextColor: '#162920',
    defaultAccentColor: '#254336',
    previewColor: '#FFFFFF',
  },
  {
    id: 'dusk-clouds',
    mode: 'video',
    name: 'গোধূলি মেঘ',
    type: 'image',
    src: bgDuskClouds,
    previewColor: '#1e293b',
  },
  {
    id: 'misty-nature',
    mode: 'video',
    name: 'কুয়াশা বন',
    type: 'image',
    src: bgMistyNature,
    previewColor: '#1f2d2c',
  },
  {
    id: 'cinematic-bokeh',
    mode: 'video',
    name: 'বৃষ্টির কাঁচ',
    type: 'image',
    src: bgCinematicBokeh,
    previewColor: '#18181b',
  },
  {
    id: 'loop-sky',
    mode: 'video',
    name: 'চলমান আকাশ',
    type: 'procedural',
    variant: 'clouds',
    previewColor: '#1e293b',
  },
  {
    id: 'loop-particles',
    mode: 'video',
    name: 'নীরব ধূলিকণা',
    type: 'procedural',
    variant: 'dust',
    previewColor: '#1b3128',
  },
  {
    id: 'loop-aurora',
    mode: 'video',
    name: 'সিনেমা অরোরা',
    type: 'procedural',
    variant: 'aurora',
    previewColor: '#1b3830',
  },
  {
    id: 'loop-rain',
    mode: 'video',
    name: 'রাতের বৃষ্টি',
    type: 'procedural',
    variant: 'rain',
    previewColor: '#14221d',
  },
  {
    id: 'midnight-cinema',
    mode: 'video',
    name: 'ডার্ক সিনেমা',
    type: 'gradient',
    colors: ['#141918', '#0d1110', '#18241e'],
    previewColor: '#101614',
  },
];

export const BACKGROUND_PRESETS = [
  ...CARD_BACKGROUND_PRESETS,
  ...VIDEO_BACKGROUND_PRESETS,
];

export const THEME_LIST = Object.values(MOTION_THEMES);

/**
 * Resolve all preset image `src` URLs safely against `import.meta.env.BASE_URL`.
 * @param {any} preset
 */
function resolvePreset(preset) {
  if (preset && preset.src) {
    return { ...preset, src: resolveAssetUrl(preset.src) };
  }
  return preset;
}

/**
 * Get background presets strictly filtered for the active mode (`card` or `video`).
 * @param {'card' | 'video'} mode
 */
export function getBackgroundPresetsByMode(mode) {
  const list = mode === 'card' ? CARD_BACKGROUND_PRESETS : VIDEO_BACKGROUND_PRESETS;
  return list.map(resolvePreset);
}

/**
 * Default background preset ID per mode.
 * @param {'card' | 'video'} mode
 */
export function getDefaultBgForMode(mode) {
  return mode === 'card' ? 'card-soft-grid' : 'video-white-soft-top';
}

/**
 * Normalize legacy or mismatched background IDs into a valid preset ID for the given mode.
 * Preserves `custom-video`, `custom-image`, and `custom-color`.
 * @param {string | null | undefined} id
 * @param {'card' | 'video'} mode
 * @returns {string}
 */
export function normalizeBgForMode(id, mode) {
  const safeId = typeof id === 'string' ? id : '';
  if (safeId === 'custom-video' || safeId === 'custom-image' || safeId === 'custom-color') {
    return safeId;
  }
  if (mode === 'card') {
    if (CARD_BACKGROUND_PRESETS.some((b) => b.id === safeId)) return safeId;
    return 'card-soft-grid';
  }
  if (VIDEO_BACKGROUND_PRESETS.some((b) => b.id === safeId)) return safeId;
  if (safeId === 'midnight-gradient') return 'midnight-cinema';
  if (safeId === 'not-errors-forest') return 'loop-particles';
  return 'video-white-soft-top';
}

/**
 * Helper to resolve a theme safely.
 * @param {string} id
 */
export function getThemeById(id) {
  return MOTION_THEMES[id] || MOTION_THEMES.documentary;
}

/**
 * Helper to resolve a background preset strictly within the requested mode.
 * @param {string} id
 * @param {'card' | 'video'} [mode]
 */
export function getBackgroundById(id, mode = 'video') {
  const list = mode === 'card' ? CARD_BACKGROUND_PRESETS : VIDEO_BACKGROUND_PRESETS;
  const preset = list.find((b) => b.id === id) || list[0];
  return resolvePreset(preset);
}
