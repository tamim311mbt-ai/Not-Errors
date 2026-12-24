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
    highlightTextColor: '#254336',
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
    defaultBgId: 'not-errors-forest',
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
    highlightTextColor: '#254336',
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
    defaultBgId: 'solid-forest',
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
    highlightTextColor: '#254336',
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

export const BACKGROUND_PRESETS = [
  {
    id: 'not-errors-forest',
    name: 'ফরেস্ট ডার্ক',
    type: 'gradient',
    colors: ['#2e5243', '#254336', '#182b23'],
    previewColor: '#254336',
  },
  {
    id: 'solid-forest',
    name: 'ম্যাট ফরেস্ট',
    type: 'solid',
    color: '#254336',
    previewColor: '#254336',
  },
  {
    id: 'dusk-clouds',
    name: 'গোধূলি মেঘ',
    type: 'image',
    src: bgDuskClouds,
    previewColor: '#1e293b',
  },
  {
    id: 'misty-nature',
    name: 'কুয়াশা বন',
    type: 'image',
    src: bgMistyNature,
    previewColor: '#1f2d2c',
  },
  {
    id: 'cinematic-bokeh',
    name: 'বৃষ্টির কাঁচ',
    type: 'image',
    src: bgCinematicBokeh,
    previewColor: '#18181b',
  },
  {
    id: 'loop-sky',
    name: 'চলমান আকাশ',
    type: 'procedural',
    variant: 'clouds',
    previewColor: '#1e293b',
  },
  {
    id: 'loop-particles',
    name: 'নীরব ধূলিকণা',
    type: 'procedural',
    variant: 'dust',
    previewColor: '#1b3128',
  },
  {
    id: 'midnight-gradient',
    name: 'অবসিডিয়ান',
    type: 'gradient',
    colors: ['#18181f', '#0d0d12', '#19140d'],
    previewColor: '#14141a',
  },
];

export const THEME_LIST = Object.values(MOTION_THEMES);

/**
 * Helper to resolve a theme safely.
 * @param {string} id
 */
export function getThemeById(id) {
  return MOTION_THEMES[id] || MOTION_THEMES.documentary;
}

/**
 * Helper to resolve a background preset safely.
 * @param {string} id
 */
export function getBackgroundById(id) {
  const preset = BACKGROUND_PRESETS.find((b) => b.id === id) || BACKGROUND_PRESETS[0];
  if (preset && preset.src) {
    return { ...preset, src: resolveAssetUrl(preset.src) };
  }
  return preset;
}
