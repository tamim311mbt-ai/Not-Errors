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
    subtitle: 'পরিষ্কার সাদা ক্যানভাস · #157A7A ব্র্যান্ড হাইলাইট · ধীর জুম',
    accent: '#157A7A',
    accentSoft: 'rgba(21, 122, 122, 0.20)',
    textColor: '#FFFFFF',
    highlightTextColor: '#FFFFFF',
    mutedTextColor: 'rgba(255, 255, 255, 0.80)',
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
    vignetteStrength: 0.56,
    overlayTint: 'rgba(11, 56, 56, 0.52)',
    vignetteColor: '8, 40, 40',
    glowBlur: 0,
    glowColor: 'rgba(21, 122, 122, 0)',
    trackingExpand: 0.008,
    defaultBgId: 'video-white-light-bottom',
    watermarkOpacity: 0.72,
    ruleColor: 'rgba(21, 122, 122, 0.88)',
  },
  podcast: {
    id: 'podcast',
    name: 'বোল্ড পডকাস্ট মোশন',
    subtitle: 'স্প্রিং বাউন্স · পিল হাইলাইট · হাই কনট্রাস্ট',
    accent: '#157A7A',
    accentSoft: 'rgba(21, 122, 122, 0.26)',
    textColor: '#FFFFFF',
    highlightTextColor: '#FFFFFF',
    mutedTextColor: 'rgba(255, 255, 255, 0.80)',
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
    overlayTint: 'rgba(9, 48, 48, 0.56)',
    vignetteColor: '7, 34, 34',
    glowBlur: 12,
    glowColor: 'rgba(0, 0, 0, 0.42)',
    trackingExpand: 0.0,
    defaultBgId: 'video-white-medium-bottom',
    watermarkOpacity: 0.78,
    ruleColor: 'rgba(21, 122, 122, 0.92)',
  },
  cinematic: {
    id: 'cinematic',
    name: 'সিনেমাটিক গ্লো',
    subtitle: 'নরম ছায়া · প্রশস্ত ট্র্যাকিং · মসৃণ ফেড',
    accent: '#157A7A',
    accentSoft: 'rgba(21, 122, 122, 0.22)',
    textColor: '#FFFFFF',
    highlightTextColor: '#FFFFFF',
    mutedTextColor: 'rgba(255, 255, 255, 0.76)',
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
    vignetteStrength: 0.68,
    overlayTint: 'rgba(10, 46, 46, 0.52)',
    vignetteColor: '7, 32, 32',
    glowBlur: 32,
    glowColor: 'rgba(21, 122, 122, 0.45)',
    trackingExpand: 0.036,
    defaultBgId: 'video-brand-white-band',
    watermarkOpacity: 0.62,
    ruleColor: 'rgba(21, 122, 122, 0.85)',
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

/** Strictly Card backgrounds (1:1 square): clean #FFFFFF upper area + lower #157A7A edge/band tiers. */
export const CARD_BACKGROUND_PRESETS = [
  {
    id: 'card-teal-light',
    mode: 'card',
    name: 'সাদা + হালকা গ্লো',
    type: 'ambient-white',
    isLight: true,
    pattern: 'square-grid',
    patternAlpha: 0.048,
    topGlow: null,
    bottomGlow: { rgb: '21, 122, 122', alpha: 0.34, scaleX: 1.52, scaleY: 0.5, radiusRatio: 0.6 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#0F2929',
    defaultAccentColor: '#157A7A',
    previewColor: '#FFFFFF',
  },
  {
    id: 'card-teal-medium',
    mode: 'card',
    name: 'সাদা + মাঝারি গ্লো',
    type: 'ambient-white',
    isLight: true,
    pattern: 'dot-grid',
    patternAlpha: 0.058,
    topGlow: null,
    bottomGlow: { rgb: '21, 122, 122', alpha: 0.6, scaleX: 1.56, scaleY: 0.54, radiusRatio: 0.62 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#0F2929',
    defaultAccentColor: '#157A7A',
    previewColor: '#FFFFFF',
  },
  {
    id: 'card-teal-rich',
    mode: 'card',
    name: 'সাদা + গাঢ় গ্লো',
    type: 'ambient-white',
    isLight: true,
    pattern: 'fine-grid',
    patternAlpha: 0.062,
    topGlow: null,
    bottomGlow: { rgb: '21, 122, 122', alpha: 0.9, scaleX: 1.62, scaleY: 0.58, radiusRatio: 0.64 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#0F2929',
    defaultAccentColor: '#157A7A',
    previewColor: '#FFFFFF',
  },
  {
    id: 'card-brand-white-band',
    mode: 'card',
    name: 'ব্র্যান্ড ব্যান্ড',
    type: 'video-brand-white',
    isLight: true,
    defaultTextColor: '#0F2929',
    defaultAccentColor: '#157A7A',
    previewColor: '#FFFFFF',
  },
];

/** Strictly Video backgrounds: crisp #FFFFFF upper area + #157A7A lower glow/band tiers & matching dark presets. */
export const VIDEO_BACKGROUND_PRESETS = [
  {
    id: 'video-white-light-bottom',
    mode: 'video',
    name: 'সাদা + হালকা গ্লো',
    type: 'ambient-white',
    isLight: true,
    pattern: 'square-grid',
    patternAlpha: 0.045,
    topGlow: null,
    bottomGlow: { rgb: '21, 122, 122', alpha: 0.34, scaleX: 1.52, scaleY: 0.44, radiusRatio: 0.62 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#0F2929',
    defaultAccentColor: '#157A7A',
    previewColor: '#FFFFFF',
  },
  {
    id: 'video-white-medium-bottom',
    mode: 'video',
    name: 'সাদা + মাঝারি গ্লো',
    type: 'ambient-white',
    isLight: true,
    pattern: 'dot-grid',
    patternAlpha: 0.055,
    topGlow: null,
    bottomGlow: { rgb: '21, 122, 122', alpha: 0.6, scaleX: 1.56, scaleY: 0.48, radiusRatio: 0.64 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#0F2929',
    defaultAccentColor: '#157A7A',
    previewColor: '#FFFFFF',
  },
  {
    id: 'video-white-rich-bottom',
    mode: 'video',
    name: 'সাদা + গাঢ় গ্লো',
    type: 'ambient-white',
    isLight: true,
    pattern: 'fine-grid',
    patternAlpha: 0.06,
    topGlow: null,
    bottomGlow: { rgb: '21, 122, 122', alpha: 0.9, scaleX: 1.62, scaleY: 0.52, radiusRatio: 0.66 },
    sideGlow: null,
    innerRim: null,
    defaultTextColor: '#0F2929',
    defaultAccentColor: '#157A7A',
    previewColor: '#FFFFFF',
  },
  {
    id: 'video-brand-white-band',
    mode: 'video',
    name: 'ব্র্যান্ড হোয়াইট ব্যান্ড',
    type: 'video-brand-white',
    isLight: true,
    defaultTextColor: '#0F2929',
    defaultAccentColor: '#157A7A',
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
    previewColor: '#133838',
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
    name: 'টিল ধূলিকণা',
    type: 'procedural',
    variant: 'dust',
    previewColor: '#157A7A',
  },
  {
    id: 'loop-aurora',
    mode: 'video',
    name: 'টিল অরোরা',
    type: 'procedural',
    variant: 'aurora',
    previewColor: '#0E4F4F',
  },
  {
    id: 'loop-rain',
    mode: 'video',
    name: 'রাতের বৃষ্টি',
    type: 'procedural',
    variant: 'rain',
    previewColor: '#0C3D3D',
  },
  {
    id: 'midnight-cinema',
    mode: 'video',
    name: 'ডার্ক টিল সিনেমা',
    type: 'gradient',
    colors: ['#0F4C4C', '#157A7A', '#093434'],
    previewColor: '#0B3E3E',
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
  return mode === 'card' ? 'card-teal-light' : 'video-white-light-bottom';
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
    if (safeId === 'card-medium-dot') return 'card-teal-medium';
    if (safeId === 'card-deep-grid' || safeId === 'card-ultra-deep-emerald' || safeId === 'card-reverse-deep') {
      return 'card-teal-rich';
    }
    return 'card-teal-light';
  }
  if (VIDEO_BACKGROUND_PRESETS.some((b) => b.id === safeId)) return safeId;
  if (safeId === 'video-white-medium-brand') return 'video-white-medium-bottom';
  if (
    safeId === 'video-white-deep-emerald' ||
    safeId === 'video-white-reverse-gold' ||
    safeId === 'video-white-ultra-frame'
  ) {
    return 'video-white-rich-bottom';
  }
  if (safeId === 'midnight-gradient') return 'midnight-cinema';
  if (safeId === 'not-errors-forest') return 'loop-particles';
  return 'video-white-light-bottom';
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
