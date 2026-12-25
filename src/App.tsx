import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Clapperboard,
  Download,
  FileText,
  Film,
  Image as ImageIcon,
  Lock,
  Palette,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { PinGate } from './components/PinGate';
import { PreviewStage } from './components/PreviewStage';
import { CardEditorPanel } from './components/CardEditorPanel';
import { ScriptSyncPanel } from './components/ScriptSyncPanel';
import { StylePanel } from './components/StylePanel';
import { ExportSheet } from './components/ExportSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { BrandLogo } from './components/BrandLogo';
import { resolveAssetUrl } from './engine/assetUrl.js';
import {
  getBackgroundById,
  getDefaultBgForMode,
  getThemeById,
  normalizeBgForMode,
} from './engine/motionThemes.js';
import { analyzeAudioWaveform } from './engine/audioWaveform.js';
import {
  DEFAULT_SCRIPT,
  applyChunkOffsets,
  applyTapTimestamps,
  autoSplitCues,
  chunkCuesByWords,
  estimateScriptDuration,
  findActiveCue,
  importTimedCues,
  isSpeakableCueText,
  parseJsonCues,
  parseScriptLines,
} from './engine/textParser.js';
import { exportSingleCardPng, triggerBlobDownload } from './engine/videoExporter.js';
import { useAnimation } from './hooks/useAnimation.js';

type TabId = 'studio' | 'script' | 'style' | 'export';
type WorkspaceMode = 'video' | 'card';

const INACTIVITY_TIMEOUT_MS = 15 * 60 * 1000;

const STORAGE_KEYS = {
  workspace: 'not_errors_workspace_v2',
  legacyProject: 'not_errors_project_v1',
  pin: 'not_errors_admin_pin',
  pinEnabled: 'not_errors_pin_enabled',
  unlockedSession: 'not_errors_unlocked_session',
  lastActiveAt: 'lastActiveAt',
};

function readLastActiveAt(): number | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.lastActiveAt);
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

function writeLastActiveAt(ts = Date.now()): void {
  try {
    localStorage.setItem(STORAGE_KEYS.lastActiveAt, String(ts));
  } catch {
    // ignore storage quota errors
  }
}

function isInactivityExpired(now = Date.now()): boolean {
  const last = readLastActiveAt();
  return last !== null && now - last >= INACTIVITY_TIMEOUT_MS;
}

function clearSessionStorageArtifacts(): void {
  try {
    localStorage.removeItem(STORAGE_KEYS.workspace);
    localStorage.removeItem(STORAGE_KEYS.legacyProject);
    localStorage.removeItem(STORAGE_KEYS.pinEnabled);
    sessionStorage.removeItem(STORAGE_KEYS.unlockedSession);
  } catch {
    // ignore
  }
}

// Run startup expiration check before initializing workspace or lock state
const HAD_STARTUP_EXPIRY = isInactivityExpired();
if (HAD_STARTUP_EXPIRY) {
  clearSessionStorageArtifacts();
  writeLastActiveAt(Date.now());
} else if (readLastActiveAt() === null) {
  writeLastActiveAt(Date.now());
}

interface StoredCueEntry {
  id: string | number;
  start: number;
  end: number;
  text: string;
}

interface DraftState {
  script: string;
  tapTimestamps: number[];
  importedCues: StoredCueEntry[];
  importedFormat: 'none' | 'srt' | 'json' | 'auto';
  importedFileName: string | null;
  themeId: string;
  highlightStyle: string;
  bgId: string;
  bgColor: string | null;
  textColor: string | null;
  accentColor: string | null;
  fontFamily: string;
  fontScale: number;
  vignetteStrength: number;
  motionIntensity: number;
  showProgressLine: boolean;
  kineticMode: string;
  autoKeywords: boolean;
  wordsPerScreen: number;
  currentTime: number;
  syncOffset: number;
  chunkOffsets: Record<string, number>;
  logoMode: 'auto' | 'light' | 'dark';
}

interface WorkspaceState {
  activeMode: WorkspaceMode;
  cardBackground: string;
  videoBackground: string;
  drafts: {
    video: DraftState;
    card: DraftState;
  };
}

interface ModeMediaSlot {
  audioUrl: string | null;
  audioFileName: string | null;
  audioDuration: number;
  waveformPeaks: number[];
  waveformBeats: number[];
  customVideoUrl: string | null;
  customImageUrl: string | null;
  customMediaName: string | null;
}

const EMPTY_MEDIA_SLOT: ModeMediaSlot = {
  audioUrl: null,
  audioFileName: null,
  audioDuration: 0,
  waveformPeaks: [],
  waveformBeats: [],
  customVideoUrl: null,
  customImageUrl: null,
  customMediaName: null,
};

const DEFAULT_VIDEO_DRAFT: DraftState = {
  script: DEFAULT_SCRIPT,
  tapTimestamps: [],
  importedCues: [],
  importedFormat: 'none',
  importedFileName: null,
  themeId: 'documentary',
  highlightStyle: 'pill',
  bgId: 'video-white-light-bottom',
  bgColor: null,
  textColor: '#0F2929',
  accentColor: '#157A7A',
  fontFamily: 'Anek Bangla',
  fontScale: 1,
  vignetteStrength: 0,
  motionIntensity: 1,
  showProgressLine: true,
  kineticMode: 'auto',
  autoKeywords: true,
  wordsPerScreen: 0,
  currentTime: 0.6,
  syncOffset: 0,
  chunkOffsets: {},
  logoMode: 'auto',
};

const DEFAULT_CARD_DRAFT: DraftState = {
  script: 'ভালো চিন্তা থেকেই *সুন্দর কাজ* জন্ম নেয়',
  tapTimestamps: [],
  importedCues: [],
  importedFormat: 'none',
  importedFileName: null,
  themeId: 'documentary',
  highlightStyle: 'marker',
  bgId: 'card-teal-light',
  bgColor: null,
  textColor: '#0F2929',
  accentColor: '#157A7A',
  fontFamily: 'Anek Bangla',
  fontScale: 1.04,
  vignetteStrength: 0,
  motionIntensity: 0,
  showProgressLine: false,
  kineticMode: 'mask-slide',
  autoKeywords: true,
  wordsPerScreen: 0,
  currentTime: 0,
  syncOffset: 0,
  chunkOffsets: {},
  logoMode: 'auto',
};

function createDefaultWorkspace(): WorkspaceState {
  return {
    activeMode: 'video',
    cardBackground: getDefaultBgForMode('card'),
    videoBackground: getDefaultBgForMode('video'),
    drafts: {
      video: { ...DEFAULT_VIDEO_DRAFT },
      card: { ...DEFAULT_CARD_DRAFT },
    },
  };
}

function migrateBrandHex(
  val: unknown,
  role: 'text' | 'accent' | 'bg',
  fallbackVal: string | null
): any {
  if (typeof val !== 'string' || !val.trim()) return fallbackVal;
  const lower = val.trim().toLowerCase();
  if (role === 'accent' && (lower === '#254336' || lower === '#d9d28b')) {
    return '#157A7A';
  }
  if (role === 'text') {
    if (lower === '#162920') return '#0F2929';
    if (lower === '#f7f5e8' || lower === '#f5f2e6') return '#FFFFFF';
  }
  if (role === 'bg' && (lower === '#254336' || lower === '#1b3128')) {
    return '#157A7A';
  }
  return val;
}

function normalizeDraft(raw: any, fallback: DraftState, mode: WorkspaceMode): DraftState {
  if (!raw || typeof raw !== 'object') return { ...fallback };
  // Safely discard any legacy author / footer credit and title / heading fields from older saved drafts
  const {
    watermarkText: _ignoredWatermark,
    authorCredit: _ignoredAuthor,
    footerCredit: _ignoredFooter,
    credit: _ignoredCredit,
    kickerText: _ignoredKicker,
    title: _ignoredTitle,
    heading: _ignoredHeading,
    badgeText: _ignoredBadge,
    ...restRaw
  } = raw;
  const normalizedBg = normalizeBgForMode(restRaw.bgId, mode);
  const bgMigrated = Boolean(restRaw.bgId && restRaw.bgId !== normalizedBg);
  return {
    ...fallback,
    ...restRaw,
    bgId: normalizedBg,
    bgColor: bgMigrated ? null : migrateBrandHex(restRaw.bgColor, 'bg', fallback.bgColor),
    textColor: migrateBrandHex(restRaw.textColor, 'text', fallback.textColor),
    accentColor: migrateBrandHex(restRaw.accentColor, 'accent', fallback.accentColor),
    fontFamily: typeof restRaw.fontFamily === 'string' && restRaw.fontFamily.trim() ? restRaw.fontFamily : 'Anek Bangla',
    currentTime: typeof restRaw.currentTime === 'number' && Number.isFinite(restRaw.currentTime) ? Math.max(0, restRaw.currentTime) : fallback.currentTime,
    syncOffset:
      typeof restRaw.syncOffset === 'number' && Number.isFinite(restRaw.syncOffset)
        ? Number(Math.max(-0.5, Math.min(0.5, restRaw.syncOffset)).toFixed(1))
        : fallback.syncOffset,
    chunkOffsets: restRaw.chunkOffsets && typeof restRaw.chunkOffsets === 'object' ? restRaw.chunkOffsets : {},
    tapTimestamps: Array.isArray(restRaw.tapTimestamps) ? restRaw.tapTimestamps : [],
    importedCues: Array.isArray(restRaw.importedCues) ? restRaw.importedCues : [],
    logoMode:
      restRaw.logoMode === 'light' || restRaw.logoMode === 'dark' || restRaw.logoMode === 'auto'
        ? restRaw.logoMode
        : 'auto',
  };
}

function loadStoredWorkspace(): WorkspaceState {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.workspace);
    if (raw) {
      const parsed = JSON.parse(raw);
      const activeMode: WorkspaceMode = parsed?.activeMode === 'card' ? 'card' : 'video';
      const videoDraft = normalizeDraft(parsed?.drafts?.video, DEFAULT_VIDEO_DRAFT, 'video');
      const cardDraft = normalizeDraft(parsed?.drafts?.card, DEFAULT_CARD_DRAFT, 'card');
      const rawCardBg = parsed?.cardBackground || parsed?.drafts?.card?.bgId;
      const cardBackground = normalizeBgForMode(rawCardBg, 'card');
      const videoBackground = normalizeBgForMode(parsed?.videoBackground || videoDraft.bgId, 'video');
      const cardPreset =
        cardBackground !== 'custom-video' &&
        cardBackground !== 'custom-image' &&
        cardBackground !== 'custom-color'
          ? getBackgroundById(cardBackground, 'card')
          : null;
      const migratedFromDeletedCardBg =
        Boolean(cardPreset?.isLight) && rawCardBg && rawCardBg !== cardBackground;
      const safeCardDraft: DraftState = migratedFromDeletedCardBg
        ? {
            ...cardDraft,
            bgId: cardBackground,
            bgColor: null,
            textColor: cardPreset?.defaultTextColor || '#0F2929',
            accentColor: cardPreset?.defaultAccentColor || '#157A7A',
            vignetteStrength: 0,
          }
        : { ...cardDraft, bgId: cardBackground };
      return {
        activeMode,
        cardBackground,
        videoBackground,
        drafts: {
          video: { ...videoDraft, bgId: videoBackground },
          card: safeCardDraft,
        },
      };
    }

    // Seamless one-time migration from legacy v1 single-project storage
    const legacyRaw = localStorage.getItem(STORAGE_KEYS.legacyProject);
    if (legacyRaw) {
      const legacyParsed = JSON.parse(legacyRaw);
      const videoDraft = normalizeDraft(legacyParsed, DEFAULT_VIDEO_DRAFT, 'video');
      return {
        activeMode: 'video',
        cardBackground: getDefaultBgForMode('card'),
        videoBackground: normalizeBgForMode(videoDraft.bgId, 'video'),
        drafts: {
          video: videoDraft,
          card: { ...DEFAULT_CARD_DRAFT },
        },
      };
    }
  } catch {
    // fallback to defaults
  }
  return createDefaultWorkspace();
}

function revokeSlotUrls(slot: ModeMediaSlot) {
  if (slot.audioUrl) URL.revokeObjectURL(slot.audioUrl);
  if (slot.customVideoUrl) URL.revokeObjectURL(slot.customVideoUrl);
  if (slot.customImageUrl) URL.revokeObjectURL(slot.customImageUrl);
}

export default function App() {
  // Client-side Admin PIN UI lock (stored locally in localStorage — not server auth)
  const [storedPin, setStoredPin] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.pin) || '0000';
    } catch {
      return '0000';
    }
  });
  const [pinEnabled, setPinEnabled] = useState<boolean>(() => {
    try {
      const v = localStorage.getItem(STORAGE_KEYS.pinEnabled);
      return v === null ? true : v === 'true';
    } catch {
      return true;
    }
  });
  const [isUnlocked, setIsUnlocked] = useState<boolean>(() => {
    try {
      if (localStorage.getItem(STORAGE_KEYS.pinEnabled) === 'false') return true;
      return sessionStorage.getItem(STORAGE_KEYS.unlockedSession) === 'true';
    } catch {
      return false;
    }
  });

  // Shared workspace state with separate auto-saved draft slots & backgrounds for `video` and `card`
  const [workspace, setWorkspace] = useState<WorkspaceState>(loadStoredWorkspace);
  const activeMode = workspace.activeMode;
  const project = workspace.drafts[activeMode];
  const activeBgId = activeMode === 'card' ? workspace.cardBackground : workspace.videoBackground;

  // Separate ephemeral media slots per mode so switching never loses uploads
  const [mediaByMode, setMediaByMode] = useState<{ video: ModeMediaSlot; card: ModeMediaSlot }>({
    video: { ...EMPTY_MEDIA_SLOT },
    card: { ...EMPTY_MEDIA_SLOT },
  });
  const activeMedia = mediaByMode[activeMode];

  const [isAnalyzingWaveform, setIsAnalyzingWaveform] = useState(false);

  // Studio navigation & modals
  const [activeTab, setActiveTab] = useState<TabId>('studio');
  const [desktopPanel, setDesktopPanel] = useState<'script' | 'style' | 'export'>('script');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [statusIssues, setStatusIssues] = useState<Array<{ id: string; message: string }>>([]);
  const [sessionEpoch, setSessionEpoch] = useState(0);

  // Tap-to-Sync state
  const [isSyncMode, setIsSyncMode] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const customVideoRef = useRef<HTMLVideoElement | null>(null);
  const mediaByModeRef = useRef(mediaByMode);
  mediaByModeRef.current = mediaByMode;
  const isUnlockedRef = useRef(isUnlocked);
  isUnlockedRef.current = isUnlocked;
  const suppressWorkspaceSaveRef = useRef(HAD_STARTUP_EXPIRY);
  const lastActivityWriteRef = useRef(readLastActiveAt() || Date.now());

  const setModeBackground = useCallback(
    (mode: WorkspaceMode, bgId: string, bgColor?: string | null) => {
      const normalized = normalizeBgForMode(bgId, mode);
      setWorkspace((prev) => {
        const currentDraft = prev.drafts[mode];
        let nextTextColor = currentDraft.textColor;
        let nextAccentColor = currentDraft.accentColor;
        let nextVignette = currentDraft.vignetteStrength;
        let nextBgColor = bgColor !== undefined ? bgColor : currentDraft.bgColor;

        if (
          normalized !== 'custom-video' &&
          normalized !== 'custom-image' &&
          normalized !== 'custom-color'
        ) {
          const prevPreset =
            currentDraft.bgId !== 'custom-video' &&
            currentDraft.bgId !== 'custom-image' &&
            currentDraft.bgId !== 'custom-color'
              ? getBackgroundById(currentDraft.bgId, mode)
              : null;
          const nextPreset = getBackgroundById(normalized, mode);

          if (nextPreset?.isLight) {
            // Auto-switch to dark crisp ink & teal accent on white-center presets
            nextTextColor = nextPreset.defaultTextColor || '#0F2929';
            nextAccentColor = nextPreset.defaultAccentColor || '#157A7A';
            nextVignette = 0;
            nextBgColor = null;
          } else if (prevPreset?.isLight) {
            // Restore crisp white ink & teal accent when switching back to a dark preset
            if (currentDraft.textColor === '#0F2929' || !currentDraft.textColor) {
              nextTextColor = '#FFFFFF';
            }
            if (!currentDraft.accentColor) {
              nextAccentColor = '#157A7A';
            }
            if (currentDraft.vignetteStrength === 0) {
              nextVignette = mode === 'card' ? 0.52 : 0.58;
            }
            nextBgColor = null;
          }
        }

        return {
          ...prev,
          cardBackground: mode === 'card' ? normalized : prev.cardBackground,
          videoBackground: mode === 'video' ? normalized : prev.videoBackground,
          drafts: {
            ...prev.drafts,
            [mode]: {
              ...currentDraft,
              bgId: normalized,
              bgColor: nextBgColor,
              textColor: nextTextColor,
              accentColor: nextAccentColor,
              vignetteStrength: nextVignette,
            },
          },
        };
      });
    },
    []
  );

  const updateDraft = useCallback(
    (mode: WorkspaceMode, updater: DraftState | ((prev: DraftState) => DraftState)) => {
      setWorkspace((prev) => {
        const current = prev.drafts[mode];
        const next = typeof updater === 'function' ? updater(current) : updater;
        const normalizedBg = normalizeBgForMode(next.bgId, mode);
        return {
          ...prev,
          cardBackground: mode === 'card' ? normalizedBg : prev.cardBackground,
          videoBackground: mode === 'video' ? normalizedBg : prev.videoBackground,
          drafts: {
            ...prev.drafts,
            [mode]: {
              ...next,
              bgId: normalizedBg,
            },
          },
        };
      });
    },
    []
  );

  const setProject = useCallback(
    (updater: DraftState | ((prev: DraftState) => DraftState)) => {
      updateDraft(activeMode, updater);
    },
    [activeMode, updateDraft]
  );

  const updateMediaSlot = useCallback(
    (mode: WorkspaceMode, updater: (prev: ModeMediaSlot) => ModeMediaSlot) => {
      setMediaByMode((prev) => ({
        ...prev,
        [mode]: updater(prev[mode]),
      }));
    },
    []
  );

  const setChunkOffsets = useCallback(
    (updater: Record<string, number> | ((prev: Record<string, number>) => Record<string, number>)) => {
      setProject((prev) => ({
        ...prev,
        chunkOffsets: typeof updater === 'function' ? updater(prev.chunkOffsets) : updater,
      }));
    },
    [setProject]
  );

  // Keep mobile and desktop tab selections in sync when switching between editing tabs
  const selectTab = (tab: TabId) => {
    setActiveTab(tab);
    if (tab !== 'studio') {
      setDesktopPanel(tab);
    }
  };

  // Auto-save full workspace (activeMode + both `card` and `video` drafts) to localStorage
  useEffect(() => {
    if (suppressWorkspaceSaveRef.current) {
      suppressWorkspaceSaveRef.current = false;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEYS.workspace, JSON.stringify(workspace));
      if (isUnlockedRef.current && !isInactivityExpired()) {
        const now = Date.now();
        lastActivityWriteRef.current = now;
        writeLastActiveAt(now);
      }
    } catch {
      // ignore storage quota failures
    }
  }, [workspace]);

  const toastTimerRef = useRef<number | null>(null);
  const showToast = useCallback((msg: string, durationMs = 2600) => {
    setToast(msg);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
      toastTimerRef.current = null;
    }, durationMs);
  }, []);

  const addStatusIssue = useCallback((issue: { id: string; message: string }) => {
    setStatusIssues((prev) => {
      if (prev.some((item) => item.id === issue.id && item.message === issue.message)) {
        return prev;
      }
      const next = prev.filter((item) => item.id !== issue.id);
      return [...next, issue];
    });
  }, []);

  const dismissStatusIssue = useCallback((id: string) => {
    setStatusIssues((prev) => prev.filter((item) => item.id !== id));
  }, []);

  // Cleanup all object URLs only on app unmount
  useEffect(() => {
    return () => {
      revokeSlotUrls(mediaByModeRef.current.video);
      revokeSlotUrls(mediaByModeRef.current.card);
    };
  }, []);

  // Parse script lines (untimed by default — timestamps stay null until explicitly synced)
  const rawCues = useMemo(
    () => parseScriptLines(project.script, project.autoKeywords),
    [project.script, project.autoKeywords]
  );

  // Primary sync source: imported SRT/JSON cues (`[{ id, start, end, text }]`)
  const parsedImportedCues = useMemo(() => {
    if (!project.importedCues || project.importedCues.length === 0) return [];
    try {
      return parseJsonCues(project.importedCues, project.autoKeywords);
    } catch {
      return [];
    }
  }, [project.importedCues, project.autoKeywords]);

  const maxImportedEnd = useMemo(() => {
    if (!parsedImportedCues.length) return 0;
    return Math.max(...parsedImportedCues.map((c: any) => (Number.isFinite(c.end) ? c.end : 0)));
  }, [parsedImportedCues]);

  const totalDuration = useMemo(() => {
    if (activeMedia.audioUrl && activeMedia.audioDuration > 0.5) {
      return Math.max(activeMedia.audioDuration, maxImportedEnd);
    }
    if (maxImportedEnd > 0.5) return maxImportedEnd;
    return estimateScriptDuration(project.script);
  }, [activeMedia.audioUrl, activeMedia.audioDuration, maxImportedEnd, project.script]);

  const syncSource: 'none' | 'srt' | 'json' | 'tap' | 'auto' = useMemo(() => {
    if (parsedImportedCues.length > 0) {
      if (project.importedFormat === 'srt') return 'srt';
      if (project.importedFormat === 'json') return 'json';
      if (project.importedFormat === 'auto') return 'auto';
      return 'json';
    }
    if (project.tapTimestamps.length > 0) return 'tap';
    return 'none';
  }, [parsedImportedCues.length, project.importedFormat, project.tapTimestamps.length]);

  // Analyze active mode's uploaded audio locally for waveform peaks & beat markers
  const activeAudioUrl = activeMedia.audioUrl;
  useEffect(() => {
    if (!activeAudioUrl) {
      setIsAnalyzingWaveform(false);
      return;
    }

    let cancelled = false;
    const targetMode = activeMode;
    setIsAnalyzingWaveform(true);
    analyzeAudioWaveform(activeAudioUrl, { barCount: 120, maxBeats: 72 })
      .then((res) => {
        if (cancelled) return;
        dismissStatusIssue('waveform');
        updateMediaSlot(targetMode, (prev) => ({
          ...prev,
          waveformPeaks: res.peaks || [],
          waveformBeats: res.beats || [],
          audioDuration: prev.audioDuration > 0.5 ? prev.audioDuration : res.duration || 0,
        }));
      })
      .catch(() => {
        if (cancelled) return;
        updateMediaSlot(targetMode, (prev) => ({
          ...prev,
          waveformPeaks: [],
          waveformBeats: [],
        }));
        addStatusIssue({
          id: 'waveform',
          message: 'অডিও ওয়েভফর্ম বিশ্লেষণ করা যায়নি — প্লেব্যাক ও সিঙ্ক চালু আছে।',
        });
      })
      .finally(() => {
        if (!cancelled) setIsAnalyzingWaveform(false);
      });

    return () => {
      cancelled = true;
    };
  }, [activeAudioUrl, activeMode, addStatusIssue, dismissStatusIssue, updateMediaSlot]);

  // Base per-line cues (either imported SRT/JSON or per-line Tap-to-Sync)
  const baseCues = useMemo(() => {
    if (parsedImportedCues.length > 0) {
      return parsedImportedCues;
    }
    return applyTapTimestamps(rawCues, project.tapTimestamps, totalDuration, isSyncMode);
  }, [parsedImportedCues, rawCues, project.tapTimestamps, totalDuration, isSyncMode]);

  // Sequentially split lines into 1/2/3/4-word chunks (or full line) with proportional timing & safe nudge offsets
  const cues = useMemo(() => {
    const chunked = chunkCuesByWords(baseCues, project.wordsPerScreen, project.autoKeywords);
    return applyChunkOffsets(chunked, project.chunkOffsets, totalDuration);
  }, [baseCues, project.wordsPerScreen, project.autoKeywords, project.chunkOffsets, totalDuration]);

  // Static Card preview cue (used ONLY in `card` mode when no timestamps match — Video stays strictly synced!)
  const fallbackStaticCue = useMemo(() => {
    if (activeMode !== 'card') return null;
    if (rawCues.length === 0) return null;
    const allTokens = rawCues.flatMap((c: any) => c.tokens || []);
    if (allTokens.length === 0) return null;
    return {
      ...rawCues[0],
      tokens: allTokens,
    };
  }, [activeMode, rawCues]);

  // Memoize render options object for instant canvas redraws
  const renderOptions = useMemo(
    () => ({
      cues,
      totalDuration,
      isStaticCard: activeMode === 'card',
      fallbackStaticCue,
      themeId: project.themeId,
      highlightStyle: project.highlightStyle,
      bgId: activeBgId,
      bgColor: project.bgColor,
      textColor: project.textColor,
      accentColor: project.accentColor,
      fontFamily: project.fontFamily || 'Anek Bangla',
      customImageUrl: activeMedia.customImageUrl,
      fontScale: project.fontScale,
      vignetteStrength: project.vignetteStrength,
      motionIntensity: activeMode === 'card' ? 0 : project.motionIntensity,
      showProgressLine: activeMode === 'card' ? false : project.showProgressLine,
      kineticMode: project.kineticMode,
      syncOffset: activeMode === 'video' ? project.syncOffset || 0 : 0,
      logoMode: project.logoMode || 'auto',
    }),
    [activeMode, activeBgId, cues, fallbackStaticCue, totalDuration, project, activeMedia.customImageUrl]
  );

  const {
    isPlaying,
    currentTime,
    fontsReady,
    play,
    pause,
    togglePlay,
    seek,
    getCurrentTime,
    redraw,
  } = useAnimation({
    canvasRef,
    audioRef,
    hasAudio: activeMode === 'video' && Boolean(activeMedia.audioUrl),
    totalDuration,
    renderOptions,
    customVideoRef,
    onMediaError: addStatusIssue,
    onMediaLoaded: dismissStatusIssue,
  });

  // Restore saved `currentTime` for the initial active mode on first mount
  const didInitialSeekRef = useRef(false);
  useEffect(() => {
    if (didInitialSeekRef.current) return;
    didInitialSeekRef.current = true;
    seek(workspace.drafts[workspace.activeMode].currentTime || 0);
  }, [seek, workspace.activeMode, workspace.drafts]);

  // Keep active draft's `currentTime` synced in workspace state when paused/scrubbed/updated
  const handleSeek = useCallback(
    (t: number) => {
      seek(t);
      const clamped = Math.max(0, Math.min(totalDuration || 1, Number(t) || 0));
      setProject((prev) =>
        Math.abs(prev.currentTime - clamped) < 0.01 ? prev : { ...prev, currentTime: clamped }
      );
    },
    [seek, setProject, totalDuration]
  );

  // Switch cleanly between Video and Card without unmounting editors or canvas
  const handleSwitchMode = (nextMode: WorkspaceMode) => {
    if (nextMode === activeMode) return;
    pause();
    setIsSyncMode(false);
    const outgoingTime = getCurrentTime();
    const incomingTime = workspace.drafts[nextMode].currentTime || 0;

    setWorkspace((prev) => ({
      ...prev,
      activeMode: nextMode,
      drafts: {
        ...prev.drafts,
        [prev.activeMode]: {
          ...prev.drafts[prev.activeMode],
          currentTime: outgoingTime,
        },
      },
    }));

    // Seek immediately so canvas repaints the incoming draft frame cleanly
    seek(incomingTime);
    showToast(nextMode === 'card' ? 'কার্ড মোড চালু — ড্রাফট সংরক্ষিত' : 'ভিডিও মোড চালু — ড্রাফট সংরক্ষিত');
  };

  // Reset only the active mode's draft (preserving the other mode completely!)
  const handleResetActiveDraft = () => {
    pause();
    setIsSyncMode(false);
    const targetMode = activeMode;
    const defaultDraft = targetMode === 'card' ? { ...DEFAULT_CARD_DRAFT } : { ...DEFAULT_VIDEO_DRAFT };

    revokeSlotUrls(mediaByModeRef.current[targetMode]);
    updateMediaSlot(targetMode, () => ({ ...EMPTY_MEDIA_SLOT }));
    dismissStatusIssue('audio');
    dismissStatusIssue('video');
    dismissStatusIssue('waveform');

    updateDraft(targetMode, defaultDraft);
    seek(defaultDraft.currentTime);
    showToast(targetMode === 'card' ? 'কার্ড ড্রাফট রিসেট হয়েছে' : 'ভিডিও ড্রাফট রিসেট হয়েছে');
  };

  const handleResetAllWorkspace = () => {
    pause();
    setIsSyncMode(false);
    revokeSlotUrls(mediaByModeRef.current.video);
    revokeSlotUrls(mediaByModeRef.current.card);
    setMediaByMode({ video: { ...EMPTY_MEDIA_SLOT }, card: { ...EMPTY_MEDIA_SLOT } });
    dismissStatusIssue('audio');
    dismissStatusIssue('video');
    dismissStatusIssue('waveform');
    const fresh = createDefaultWorkspace();
    setWorkspace(fresh);
    seek(fresh.drafts.video.currentTime);
    showToast('সম্পূর্ণ ওয়ার্কস্পেস রিসেট হয়েছে');
  };

  const effectiveCueTime = activeMode === 'video' ? currentTime + (project.syncOffset || 0) : currentTime;
  const activeCueIndex = useMemo(() => findActiveCue(cues, effectiveCueTime).index, [cues, effectiveCueTime]);

  // Upload voiceover audio (.mp3 / .wav) for current mode
  const handleUploadAudio = (file: File) => {
    const prevUrl = activeMedia.audioUrl;
    if (prevUrl) URL.revokeObjectURL(prevUrl);
    const url = URL.createObjectURL(file);
    dismissStatusIssue('audio');
    dismissStatusIssue('waveform');
    updateMediaSlot(activeMode, (prev) => ({
      ...prev,
      audioUrl: url,
      audioFileName: file.name,
      audioDuration: 0,
      waveformPeaks: [],
      waveformBeats: [],
    }));
    setProject((p) => ({ ...p, tapTimestamps: [], chunkOffsets: {}, currentTime: 0 }));
    seek(0);
    showToast('অডিও লোড হয়েছে — এখন সিঙ্ক করুন');
  };

  const handleRemoveAudio = () => {
    pause();
    if (activeMedia.audioUrl) URL.revokeObjectURL(activeMedia.audioUrl);
    dismissStatusIssue('audio');
    dismissStatusIssue('waveform');
    updateMediaSlot(activeMode, (prev) => ({
      ...prev,
      audioUrl: null,
      audioFileName: null,
      audioDuration: 0,
      waveformPeaks: [],
      waveformBeats: [],
    }));
    setIsSyncMode(false);
    handleSeek(0);
  };

  // Upload custom background loop video or photo for current mode
  const handleUploadCustomBg = (file: File) => {
    const isVideo = file.type.startsWith('video/') && activeMode === 'video';
    const url = URL.createObjectURL(file);

    if (isVideo) {
      if (activeMedia.customVideoUrl) URL.revokeObjectURL(activeMedia.customVideoUrl);
      dismissStatusIssue('video');
      updateMediaSlot(activeMode, (prev) => ({
        ...prev,
        customVideoUrl: url,
        customMediaName: file.name,
      }));
      setModeBackground(activeMode, 'custom-video');
      showToast('লুপ ভিডিও ব্যাকগ্রাউন্ডে যুক্ত হয়েছে');
    } else {
      if (activeMedia.customImageUrl) URL.revokeObjectURL(activeMedia.customImageUrl);
      updateMediaSlot(activeMode, (prev) => ({
        ...prev,
        customImageUrl: url,
        customMediaName: file.name,
      }));
      setModeBackground(activeMode, 'custom-image');
      showToast('ছবি ব্যাকগ্রাউন্ডে যুক্ত হয়েছে');
    }
  };

  const handleClearCustomBg = () => {
    const theme = getThemeById(project.themeId);
    if (activeMedia.customVideoUrl) URL.revokeObjectURL(activeMedia.customVideoUrl);
    if (activeMedia.customImageUrl) URL.revokeObjectURL(activeMedia.customImageUrl);
    dismissStatusIssue('video');
    updateMediaSlot(activeMode, (prev) => ({
      ...prev,
      customVideoUrl: null,
      customImageUrl: null,
      customMediaName: null,
    }));
    const fallbackBg = getDefaultBgForMode(activeMode);
    setModeBackground(activeMode, fallbackBg);
  };

  // Theme change updates typography/highlight cleanly without overwriting chosen Card or Video backgrounds
  const handleSelectTheme = (themeId: string) => {
    const theme = getThemeById(themeId);
    setProject((prev) => {
      const isCurrentLight =
        prev.bgId !== 'custom-video' &&
        prev.bgId !== 'custom-image' &&
        prev.bgId !== 'custom-color' &&
        Boolean(getBackgroundById(prev.bgId, activeMode)?.isLight);
      return {
        ...prev,
        themeId,
        highlightStyle: theme.defaultHighlightStyle,
        vignetteStrength: isCurrentLight ? 0 : theme.vignetteStrength,
      };
    });
  };

  // Primary sync source: Import SRT / JSON (`[{ id, start, end, text }]`) or plain `.txt` script
  const handleImportTimestampsText = (rawText: string, filename = ''): string | null => {
    const trimmed = String(rawText || '').replace(/^\uFEFF/, '').trim();
    const isPlainTxtScript =
      /\.txt$/i.test(filename) &&
      !trimmed.includes('-->') &&
      !trimmed.startsWith('[') &&
      !trimmed.startsWith('{');

    if (isPlainTxtScript) {
      if (!trimmed) return 'নির্বাচিত TXT ফাইলটি খালি।';
      const cleanedTxt = trimmed
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter((l) => isSpeakableCueText(l))
        .join('\n');
      if (!cleanedTxt) return 'নির্বাচিত TXT ফাইলে কোনো পাঠযোগ্য বাক্য পাওয়া যায়নি।';
      setProject((prev) => ({
        ...prev,
        script: cleanedTxt,
        importedCues: [],
        importedFormat: 'none',
        importedFileName: null,
        tapTimestamps: [],
        chunkOffsets: {},
        currentTime: 0,
      }));
      setIsSyncMode(false);
      pause();
      seek(0);
      showToast('TXT স্ক্রিপ্ট লোড হয়েছে — এখন সিঙ্ক করুন');
      return null;
    }

    try {
      const { format, cues: imported } = importTimedCues(rawText, filename, project.autoKeywords);
      const stored: StoredCueEntry[] = imported.map((c: any) => ({
        id: c.id,
        start: c.start,
        end: c.end,
        text: c.rawText,
      }));
      const syncedScript = imported.map((c: any) => c.rawText).join('\n');
      const startAt =
        imported[0] && typeof imported[0].start === 'number' ? imported[0].start + 0.05 : 0;
      setProject((prev) => ({
        ...prev,
        script: syncedScript,
        importedCues: stored,
        importedFormat: format,
        importedFileName: filename || `${format.toUpperCase()} পেস্ট`,
        tapTimestamps: [],
        chunkOffsets: {},
        currentTime: startAt,
      }));
      setIsSyncMode(false);
      pause();
      seek(startAt);
      showToast(`${imported.length} টি ${format.toUpperCase()} লাইন লোড হয়েছে`);
      return null;
    } catch (err: any) {
      return err?.message || 'SRT/TXT/JSON ফাইলটি পড়া যায়নি।';
    }
  };

  // Clear imported timestamps & offsets
  const handleClearImportedTimestamps = () => {
    setProject((prev) => ({
      ...prev,
      importedCues: [],
      importedFormat: 'none',
      importedFileName: null,
      chunkOffsets: {},
    }));
    showToast('ইমপোর্ট করা টাইমস্ট্যাম্প মুছে ফেলা হয়েছে');
  };

  // Tap-to-Sync workflow (strictly per-line)
  const handleStartTapSync = async () => {
    setProject((p) => ({
      ...p,
      importedCues: [],
      importedFormat: 'none',
      importedFileName: null,
      tapTimestamps: [],
      chunkOffsets: {},
      currentTime: 0,
    }));
    setIsSyncMode(true);
    seek(0);
    await play();
  };

  const handleRecordTap = useCallback(() => {
    if (rawCues.length === 0) return;
    const t = getCurrentTime();
    setProject((prev) => {
      if (prev.tapTimestamps.length >= rawCues.length) return prev;
      const last = prev.tapTimestamps[prev.tapTimestamps.length - 1];
      if (typeof last === 'number' && t - last < 0.15) return prev;
      const nextTaps = [...prev.tapTimestamps, Number(t.toFixed(3))];
      if (nextTaps.length >= rawCues.length) {
        setTimeout(() => {
          setIsSyncMode(false);
          showToast('সব লাইন সিঙ্ক সম্পন্ন হয়েছে');
        }, 120);
      }
      return { ...prev, tapTimestamps: nextTaps, currentTime: Number(t.toFixed(3)) };
    });
  }, [getCurrentTime, rawCues.length, setProject, showToast]);

  const handleStopTapSync = () => {
    setIsSyncMode(false);
    pause();
  };

  // Explicit opt-in Auto Split action (distributes across audio duration cleanly)
  const handleAutoSplit = () => {
    const split = autoSplitCues(rawCues, totalDuration);
    const stored: StoredCueEntry[] = split.map((c: any) => ({
      id: c.id,
      start: c.start,
      end: c.end,
      text: c.rawText,
    }));
    const startAt = split[0] && typeof split[0].start === 'number' ? split[0].start + 0.05 : 0;
    setProject((p) => ({
      ...p,
      importedCues: stored,
      importedFormat: 'auto',
      importedFileName: null,
      tapTimestamps: [],
      chunkOffsets: {},
      currentTime: startAt,
    }));
    setIsSyncMode(false);
    seek(startAt);
    showToast(`${split.length} টি লাইন স্বয়ংক্রিয়ভাবে ভাগ হয়েছে`);
  };

  const handleClearSync = () => {
    setProject((p) => ({
      ...p,
      importedCues: [],
      importedFormat: 'none',
      importedFileName: null,
      tapTimestamps: [],
      chunkOffsets: {},
    }));
    setIsSyncMode(false);
    showToast('টাইমস্ট্যাম্প মুছে ফেলা হয়েছে');
  };

  const handleChangeWordsPerScreen = (count: number) => {
    setProject((p) => ({ ...p, wordsPerScreen: count, chunkOffsets: {} }));
  };

  // Fine-tune individual cue/chunk start timestamp by ±0.2s without overlapping neighbors
  const handleNudgeCue = (index: number, delta: number) => {
    const target = cues[index];
    if (
      !target ||
      typeof target.start !== 'number' ||
      typeof target.end !== 'number' ||
      !Number.isFinite(target.start) ||
      !Number.isFinite(target.end)
    ) {
      return;
    }
    const prevCue = index > 0 ? cues[index - 1] : null;
    const minStart =
      prevCue && typeof prevCue.start === 'number' && Number.isFinite(prevCue.start)
        ? prevCue.start + 0.14
        : 0;
    const maxStart = Math.max(minStart, target.end - 0.14);
    const nextStart = Math.max(minStart, Math.min(maxStart, target.start + delta));
    const realDelta = Number((nextStart - target.start).toFixed(3));
    if (Math.abs(realDelta) < 0.001) return;

    setChunkOffsets((prev) => ({
      ...prev,
      [target.id]: Number(((prev[target.id] || 0) + realDelta).toFixed(3)),
    }));
  };

  // Snap active cue/chunk start directly to the nearest detected beat marker
  const handleSnapCueToTime = (index: number, targetTime: number) => {
    const target = cues[index];
    if (
      !target ||
      typeof target.start !== 'number' ||
      typeof target.end !== 'number' ||
      !Number.isFinite(target.start) ||
      !Number.isFinite(target.end)
    ) {
      return;
    }
    const prevCue = index > 0 ? cues[index - 1] : null;
    const minStart =
      prevCue && typeof prevCue.start === 'number' && Number.isFinite(prevCue.start)
        ? prevCue.start + 0.14
        : 0;
    const maxStart = Math.max(minStart, target.end - 0.14);
    const nextStart = Math.max(minStart, Math.min(maxStart, targetTime));
    const realDelta = Number((nextStart - target.start).toFixed(3));
    if (Math.abs(realDelta) < 0.001) return;

    setChunkOffsets((prev) => ({
      ...prev,
      [target.id]: Number(((prev[target.id] || 0) + realDelta).toFixed(3)),
    }));
    handleSeek(Math.max(0, nextStart + 0.01));
    showToast('বিট মার্কারের সাথে মিলিয়ে নেওয়া হয়েছে');
  };

  // Spacebar shortcut for Tap-to-Sync or Play/Pause (Video mode only)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isUnlocked || settingsOpen || activeMode === 'card') return;
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (isSyncMode) {
          handleRecordTap();
        } else {
          togglePlay();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isUnlocked, settingsOpen, activeMode, isSyncMode, handleRecordTap, togglePlay]);

  // Quick PNG card capture
  const handleQuickPng = async () => {
    const isCard = activeMode === 'card';
    const dims = isCard ? { width: 1080, height: 1080 } : { width: 1080, height: 1920 };
    try {
      await exportSingleCardPng(
        {
          ...renderOptions,
          isStaticCard: true,
          customVideoEl: customVideoRef.current,
        },
        currentTime,
        isCard ? 'not-errors-card.png' : 'not-errors-frame.png',
        dims
      );
      showToast(isCard ? 'PNG কার্ড সেভ হয়েছে (1080×1080)' : 'PNG ফ্রেম সেভ হয়েছে (1080×1920)');
    } catch {
      showToast('PNG ফ্রেম তৈরি করা যায়নি');
    }
  };

  // Workspace JSON backup / restore (saves both Card & Video drafts)
  const handleExportProjectJson = () => {
    const blob = new Blob([JSON.stringify(workspace, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, 'not-errors-workspace.json');
    showToast('ওয়ার্কস্পেস JSON ডাউনলোড হয়েছে');
  };

  const handleImportProjectJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (parsed?.drafts?.video || parsed?.drafts?.card) {
        const nextMode: WorkspaceMode = parsed.activeMode === 'card' ? 'card' : 'video';
        const videoDraft = normalizeDraft(parsed.drafts.video, DEFAULT_VIDEO_DRAFT, 'video');
        const cardDraft = normalizeDraft(parsed.drafts.card, DEFAULT_CARD_DRAFT, 'card');
        const cardBackground = normalizeBgForMode(parsed.cardBackground || cardDraft.bgId, 'card');
        const videoBackground = normalizeBgForMode(parsed.videoBackground || videoDraft.bgId, 'video');
        const nextWs: WorkspaceState = {
          activeMode: nextMode,
          cardBackground,
          videoBackground,
          drafts: {
            video: { ...videoDraft, bgId: videoBackground },
            card: { ...cardDraft, bgId: cardBackground },
          },
        };
        setWorkspace(nextWs);
        seek(nextWs.drafts[nextMode].currentTime || 0);
        showToast('ওয়ার্কস্পেস লোড হয়েছে');
      } else if (typeof parsed?.script === 'string') {
        setProject((prev) => normalizeDraft(parsed, prev, activeMode));
        showToast('ড্রাফট লোড হয়েছে');
      } else {
        showToast('সঠিক প্রজেক্ট JSON ফাইল নয়');
      }
    } catch {
      showToast('JSON ফাইল পড়া যায়নি');
    }
  };

  // Full session reset + PIN re-lock used by 15-minute auto-cleanup and manual "Clear Now"
  const performSessionCleanupAndLock = useCallback(() => {
    pause();
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if (customVideoRef.current) {
      customVideoRef.current.pause();
    }
    setIsSyncMode(false);
    setIsAnalyzingWaveform(false);
    setSettingsOpen(false);
    setStatusIssues([]);
    setToast(null);
    setActiveTab('studio');
    setDesktopPanel('script');

    revokeSlotUrls(mediaByModeRef.current.video);
    revokeSlotUrls(mediaByModeRef.current.card);
    setMediaByMode({ video: { ...EMPTY_MEDIA_SLOT }, card: { ...EMPTY_MEDIA_SLOT } });

    clearSessionStorageArtifacts();
    suppressWorkspaceSaveRef.current = true;
    const fresh = createDefaultWorkspace();
    setWorkspace(fresh);
    seek(fresh.drafts.video.currentTime);
    setSessionEpoch((prev) => prev + 1);

    setPinEnabled(true);
    setIsUnlocked(false);
    const now = Date.now();
    lastActivityWriteRef.current = now;
    writeLastActiveAt(now);
  }, [pause, seek]);

  // Track lastActiveAt across user activity, visibilitychange/pagehide/beforeunload, and 15m interval
  useEffect(() => {
    const stampActivity = (force = false) => {
      const now = Date.now();
      if (isInactivityExpired(now)) {
        performSessionCleanupAndLock();
        return;
      }
      if (!isUnlockedRef.current) return;
      if (force || now - lastActivityWriteRef.current >= 2000) {
        lastActivityWriteRef.current = now;
        writeLastActiveAt(now);
      }
    };

    const handleUserActivity = () => stampActivity(false);

    const handleVisibilityChange = () => {
      const now = Date.now();
      if (document.visibilityState === 'hidden') {
        if (isInactivityExpired(now)) {
          performSessionCleanupAndLock();
        } else if (isUnlockedRef.current) {
          lastActivityWriteRef.current = now;
          writeLastActiveAt(now);
        }
      } else if (document.visibilityState === 'visible') {
        if (isInactivityExpired(now)) {
          performSessionCleanupAndLock();
        } else if (isUnlockedRef.current) {
          lastActivityWriteRef.current = now;
          writeLastActiveAt(now);
        }
      }
    };

    const handleFocus = () => {
      const now = Date.now();
      if (isInactivityExpired(now)) {
        performSessionCleanupAndLock();
      } else if (isUnlockedRef.current) {
        lastActivityWriteRef.current = now;
        writeLastActiveAt(now);
      }
    };

    const handlePageLeave = () => {
      const now = Date.now();
      if (!isInactivityExpired(now) && isUnlockedRef.current) {
        lastActivityWriteRef.current = now;
        writeLastActiveAt(now);
      }
    };

    const checkInterval = window.setInterval(() => {
      if (isInactivityExpired(Date.now())) {
        performSessionCleanupAndLock();
      }
    }, 15000);

    const activityEvents: Array<keyof WindowEventMap> = [
      'pointerdown',
      'keydown',
      'input',
      'change',
      'touchstart',
    ];
    activityEvents.forEach((evt) => window.addEventListener(evt, handleUserActivity, { passive: true }));
    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('pagehide', handlePageLeave);
    window.addEventListener('beforeunload', handlePageLeave);

    return () => {
      window.clearInterval(checkInterval);
      activityEvents.forEach((evt) => window.removeEventListener(evt, handleUserActivity));
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('pagehide', handlePageLeave);
      window.removeEventListener('beforeunload', handlePageLeave);
    };
  }, [performSessionCleanupAndLock]);

  // Admin PIN handlers
  const handleUnlock = () => {
    const now = Date.now();
    if (isInactivityExpired(now)) {
      clearSessionStorageArtifacts();
      suppressWorkspaceSaveRef.current = true;
      const fresh = createDefaultWorkspace();
      setWorkspace(fresh);
      seek(fresh.drafts.video.currentTime);
      setSessionEpoch((prev) => prev + 1);
    }
    lastActivityWriteRef.current = now;
    writeLastActiveAt(now);
    setIsUnlocked(true);
    try {
      sessionStorage.setItem(STORAGE_KEYS.unlockedSession, 'true');
    } catch {
      // ignore
    }
  };

  const handleLockNow = () => {
    pause();
    const now = Date.now();
    lastActivityWriteRef.current = now;
    writeLastActiveAt(now);
    setIsUnlocked(false);
    try {
      sessionStorage.removeItem(STORAGE_KEYS.unlockedSession);
    } catch {
      // ignore
    }
  };

  const handleUpdatePin = (pin: string) => {
    setStoredPin(pin);
    setPinEnabled(true);
    try {
      localStorage.setItem(STORAGE_KEYS.pin, pin);
      localStorage.setItem(STORAGE_KEYS.pinEnabled, 'true');
    } catch {
      // ignore
    }
  };

  const handleTogglePinEnabled = (enabled: boolean) => {
    setPinEnabled(enabled);
    try {
      localStorage.setItem(STORAGE_KEYS.pinEnabled, String(enabled));
    } catch {
      // ignore
    }
    if (!enabled) handleUnlock();
  };

  const handleResetPin = () => {
    setStoredPin('0000');
    setPinEnabled(false);
    try {
      localStorage.removeItem(STORAGE_KEYS.pin);
      localStorage.setItem(STORAGE_KEYS.pinEnabled, 'false');
    } catch {
      // ignore
    }
    handleUnlock();
  };

  if (pinEnabled && !isUnlocked) {
    return (
      <PinGate
        storedPin={storedPin}
        onUnlock={handleUnlock}
        onResetPin={handleResetPin}
      />
    );
  }

  const nextSyncText =
    isSyncMode && project.tapTimestamps.length < baseCues.length
      ? baseCues[project.tapTimestamps.length]?.plainText
      : undefined;

  const isScriptVisibleMobile = activeTab === 'script';
  const isStyleVisibleMobile = activeTab === 'style';
  const isExportVisibleMobile = activeTab === 'export';

  const isScriptVisibleDesktop = desktopPanel === 'script';
  const isStyleVisibleDesktop = desktopPanel === 'style';
  const isExportVisibleDesktop = desktopPanel === 'export';

  return (
    <div className="h-[100dvh] w-full bg-[#F4F9F9] text-[#0F2929] flex justify-center overflow-hidden">
      {/* Hidden media elements powering active mode's audio sync & custom video backgrounds */}
      {activeMedia.audioUrl && (
        <audio
          ref={audioRef}
          src={resolveAssetUrl(activeMedia.audioUrl)}
          preload="metadata"
          className="hidden"
          onLoadedMetadata={(e) => {
            dismissStatusIssue('audio');
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) {
              updateMediaSlot(activeMode, (prev) => ({ ...prev, audioDuration: d }));
            }
          }}
          onError={() => {
            addStatusIssue({
              id: 'audio',
              message: 'ভয়েসওভার অডিও লোড করা যায়নি — অন্য অডিও ফাইল চেষ্টা করুন।',
            });
          }}
        />
      )}
      {activeMedia.customVideoUrl && (
        <video
          ref={customVideoRef}
          src={resolveAssetUrl(activeMedia.customVideoUrl)}
          loop
          muted
          playsInline
          crossOrigin="anonymous"
          className="hidden"
          onLoadedData={() => {
            dismissStatusIssue('video');
            redraw();
          }}
          onCanPlay={() => {
            dismissStatusIssue('video');
            redraw();
          }}
          onError={() => {
            addStatusIssue({
              id: 'video',
              message: 'ব্যাকগ্রাউন্ড ভিডিও লোড করা যায়নি — অন্য ভিডিও ফাইল চেষ্টা করুন।',
            });
          }}
        />
      )}

      {/* Responsive Studio Shell */}
      <div className="relative w-full max-w-[480px] md:max-w-[1280px] mx-auto h-[100dvh] bg-[#FFFFFF] lg:border-x border-[#157A7A]/14 flex flex-col overflow-hidden shadow-[0_0_50px_-20px_rgba(21,122,122,0.14)]">
        {/* Compact Top Bar with Video / Card Mode Switcher & Draft Reset */}
        <header className="h-12 md:h-13 px-3 md:px-6 flex items-center justify-between gap-2 border-b border-[#157A7A]/12 bg-[#FFFFFF] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <BrandLogo variant="light-bg" className="h-7 md:h-8 w-auto shrink-0" />
          </div>

          {/* Non-unmounting Mode Switcher: Video <-> Card */}
          <div
            role="tablist"
            aria-label="মোড পরিবর্তন"
            className="flex items-center p-0.5 rounded-xl bg-[#F4F9F9] border border-[#157A7A]/14 shrink-0"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'video'}
              onClick={() => handleSwitchMode('video')}
              className={`h-8 px-2.5 md:px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeMode === 'video'
                  ? 'bg-[#157A7A] text-[#FFFFFF] font-bold shadow-2xs'
                  : 'text-[#0F2929]/70 hover:text-[#157A7A] hover:bg-[#157A7A]/10'
              }`}
            >
              <Film className={`w-3.5 h-3.5 ${activeMode === 'video' ? 'text-[#FFFFFF]' : ''}`} />
              ভিডিও
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={activeMode === 'card'}
              onClick={() => handleSwitchMode('card')}
              className={`h-8 px-2.5 md:px-3 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-colors whitespace-nowrap ${
                activeMode === 'card'
                  ? 'bg-[#157A7A] text-[#FFFFFF] font-bold shadow-2xs'
                  : 'text-[#0F2929]/70 hover:text-[#157A7A] hover:bg-[#157A7A]/10'
              }`}
            >
              <ImageIcon className={`w-3.5 h-3.5 ${activeMode === 'card' ? 'text-[#FFFFFF]' : ''}`} />
              কার্ড
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleResetActiveDraft}
              aria-label={activeMode === 'card' ? 'কার্ড ড্রাফট রিসেট করুন' : 'ভিডিও ড্রাফট রিসেট করুন'}
              title={activeMode === 'card' ? 'কার্ড ড্রাফট রিসেট করুন' : 'ভিডিও ড্রাফট রিসেট করুন'}
              className="w-9 h-9 rounded-lg text-[#157A7A]/80 hover:text-[#157A7A] hover:bg-[#157A7A]/10 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="স্টুডিও সেটিংস"
              title="সেটিংস"
              className="w-9 h-9 rounded-lg text-[#157A7A]/80 hover:text-[#157A7A] hover:bg-[#157A7A]/10 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            {pinEnabled && (
              <button
                type="button"
                onClick={handleLockNow}
                aria-label="স্টুডিও লক করুন"
                title="লক করুন"
                className="w-9 h-9 rounded-lg text-[#157A7A]/80 hover:text-[#157A7A] hover:bg-[#157A7A]/10 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-colors"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Visible Bangla Status Bar for Media / Font Load Failures */}
        {statusIssues.length > 0 && (
          <div
            role="status"
            aria-live="polite"
            className="shrink-0 px-3 md:px-6 py-2 bg-[#157A7A]/10 border-b border-[#157A7A]/25 flex flex-col gap-1.5"
          >
            {statusIssues.map((issue) => (
              <div
                key={issue.id}
                className="flex items-center justify-between gap-2 text-xs text-[#0F2929] font-medium"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <AlertTriangle className="w-3.5 h-3.5 text-[#157A7A] shrink-0" />
                  <span className="truncate">{issue.message}</span>
                </div>
                <button
                  type="button"
                  onClick={() => dismissStatusIssue(issue.id)}
                  aria-label="বার্তা বন্ধ করুন"
                  className="p-0.5 rounded text-[#157A7A]/80 hover:text-[#157A7A] hover:bg-[#FFFFFF]/80 shrink-0"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}

        {/* Main Workspace Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Side (Desktop) / Top Stage (Mobile): Continuously Mounted Preview Canvas */}
          <div
            className={`flex flex-col min-h-0 md:flex-1 md:min-w-0 md:h-full md:border-r md:border-[#157A7A]/12 md:bg-[#F4F9F9] ${
              activeTab === 'studio' ? 'flex-1 bg-[#F4F9F9]' : 'shrink-0 bg-[#F4F9F9]'
            }`}
          >
            <PreviewStage
              canvasRef={canvasRef}
              mode={activeMode}
              isPlaying={isPlaying}
              currentTime={currentTime}
              totalDuration={totalDuration}
              compact={activeTab !== 'studio'}
              syncActive={isSyncMode}
              syncNextLineText={nextSyncText}
              onTogglePlay={togglePlay}
              onSeek={handleSeek}
              onRestart={() => handleSeek(0)}
              onQuickPng={handleQuickPng}
              onStageTapSync={handleRecordTap}
            />

            {/* Quick action bar inside mobile Studio tab only */}
            {activeTab === 'studio' && (
              <div className="md:hidden px-4 pb-3 pt-1 flex items-center justify-between gap-2 shrink-0">
                {activeMode === 'card' ? (
                  <button
                    type="button"
                    onClick={() => selectTab('script')}
                    className="flex-1 h-10 rounded-xl bg-[#157A7A] hover:bg-[#106363] text-xs font-bold text-[#FFFFFF] transition-colors whitespace-nowrap shadow-xs"
                  >
                    কার্ডের লেখা এডিট করুন
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      selectTab('script');
                      handleStartTapSync();
                    }}
                    className="flex-1 h-10 rounded-xl bg-[#157A7A] hover:bg-[#106363] text-xs font-bold text-[#FFFFFF] transition-colors whitespace-nowrap shadow-xs"
                  >
                    ট্যাপ করে সিঙ্ক করুন
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => selectTab('style')}
                  className="flex-1 h-10 rounded-xl bg-[#FFFFFF] hover:bg-[#157A7A]/8 border border-[#157A7A]/20 text-xs font-semibold text-[#157A7A] transition-colors whitespace-nowrap truncate px-2 shadow-2xs"
                >
                  {getThemeById(project.themeId).name}
                </button>
              </div>
            )}
          </div>

          {/* Right Side (Desktop) / Lower Drawer (Mobile): Continuously Mounted Editing Panels */}
          <div
            className={`min-h-0 flex-col md:flex md:w-[400px] lg:w-[500px] xl:w-[540px] md:shrink-0 md:h-full bg-[#FFFFFF] overflow-hidden ${
              activeTab === 'studio' ? 'hidden md:flex' : 'flex flex-1'
            }`}
          >
            {/* Desktop Segmented Panel Switcher */}
            <div className="hidden md:flex items-center gap-1 p-2 border-b border-[#157A7A]/12 bg-[#F4F9F9]/85 shrink-0">
              {(
                [
                  { id: 'script', label: activeMode === 'card' ? 'কার্ডের লেখা' : 'স্ক্রিপ্ট ও সিঙ্ক', Icon: FileText },
                  { id: 'style', label: 'স্টাইল ও থিম', Icon: Palette },
                  { id: 'export', label: 'এক্সপোর্ট', Icon: Download },
                ] as const
              ).map(({ id, label, Icon }) => {
                const active = desktopPanel === id;
                return (
                  <button
                    key={id}
                    type="button"
                    onClick={() => selectTab(id)}
                    className={`flex-1 h-10 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#157A7A] text-[#FFFFFF] font-bold shadow-xs'
                        : 'text-[#0F2929]/70 hover:text-[#157A7A] hover:bg-[#157A7A]/10'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-[#FFFFFF]' : ''}`} strokeWidth={active ? 2.2 : 1.7} />
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Separate continuously mounted editors:
                - CardEditorPanel strictly for mode === 'card' (NO SRT/JSON/audio/waveform/chunker/tap-sync)
                - ScriptSyncPanel strictly for mode === 'video' (all sync & timing controls) */}
            <div
              className={`min-h-0 flex-1 flex-col ${
                activeMode === 'card' && isScriptVisibleMobile ? 'flex' : 'hidden'
              } ${activeMode === 'card' && isScriptVisibleDesktop ? 'md:flex' : 'md:hidden'}`}
            >
              <CardEditorPanel
                key={`card-${sessionEpoch}`}
                script={workspace.drafts.card.script}
                autoKeywords={workspace.drafts.card.autoKeywords}
                onChangeScript={(script) =>
                  updateDraft('card', (p) => ({ ...p, script }))
                }
                onToggleAutoKeywords={(autoKeywords) =>
                  updateDraft('card', (p) => ({ ...p, autoKeywords }))
                }
                onQuickPng={handleQuickPng}
              />
            </div>

            <div
              className={`min-h-0 flex-1 flex-col ${
                activeMode === 'video' && isScriptVisibleMobile ? 'flex' : 'hidden'
              } ${activeMode === 'video' && isScriptVisibleDesktop ? 'md:flex' : 'md:hidden'}`}
            >
              <ScriptSyncPanel
                key={`script-${sessionEpoch}`}
                script={workspace.drafts.video.script}
                onChangeScript={(script) =>
                  updateDraft('video', (p) => ({ ...p, script }))
                }
                cues={cues}
                baseLineCount={baseCues.length}
                activeCueIndex={activeCueIndex}
                currentTime={currentTime}
                totalDuration={totalDuration}
                syncSource={syncSource}
                importedFileName={workspace.drafts.video.importedFileName}
                audioFileName={mediaByMode.video.audioFileName}
                audioDuration={mediaByMode.video.audioDuration}
                hasCustomAudio={Boolean(mediaByMode.video.audioUrl)}
                waveformPeaks={mediaByMode.video.waveformPeaks}
                waveformBeats={mediaByMode.video.waveformBeats}
                isAnalyzingWaveform={isAnalyzingWaveform}
                wordsPerScreen={workspace.drafts.video.wordsPerScreen}
                onChangeWordsPerScreen={handleChangeWordsPerScreen}
                syncOffset={workspace.drafts.video.syncOffset ?? 0}
                onChangeSyncOffset={(syncOffset) =>
                  updateDraft('video', (p) => ({
                    ...p,
                    syncOffset: Number(Math.max(-0.5, Math.min(0.5, syncOffset)).toFixed(1)),
                  }))
                }
                isSyncMode={isSyncMode}
                tapCount={workspace.drafts.video.tapTimestamps.length}
                tapNextLineText={nextSyncText}
                isPlaying={isPlaying}
                onUploadAudio={handleUploadAudio}
                onRemoveAudio={handleRemoveAudio}
                onImportTimestampsText={handleImportTimestampsText}
                onClearImportedTimestamps={handleClearImportedTimestamps}
                onStartTapSync={handleStartTapSync}
                onRecordTap={handleRecordTap}
                onStopTapSync={handleStopTapSync}
                onAutoSplit={handleAutoSplit}
                onClearSync={handleClearSync}
                onNudgeCue={handleNudgeCue}
                onSnapCueToTime={handleSnapCueToTime}
                onSeekToCue={(t) => {
                  pause();
                  const offset = workspace.drafts.video.syncOffset || 0;
                  handleSeek(Math.max(0, t - offset + 0.05));
                }}
                onSeek={handleSeek}
              />
            </div>

            <div
              className={`min-h-0 flex-1 flex-col ${
                isStyleVisibleMobile ? 'flex' : 'hidden'
              } ${isStyleVisibleDesktop ? 'md:flex' : 'md:hidden'}`}
            >
              <StylePanel
                key={`style-${sessionEpoch}`}
                mode={activeMode}
                themeId={project.themeId}
                highlightStyle={project.highlightStyle}
                bgId={activeBgId}
                bgColor={project.bgColor}
                textColor={project.textColor}
                accentColor={project.accentColor}
                fontFamily={project.fontFamily}
                customMediaName={activeMedia.customMediaName}
                fontScale={project.fontScale}
                vignetteStrength={project.vignetteStrength}
                motionIntensity={project.motionIntensity}
                showProgressLine={project.showProgressLine}
                kineticMode={project.kineticMode}
                autoKeywords={project.autoKeywords}
                onSelectTheme={handleSelectTheme}
                onSelectHighlightStyle={(highlightStyle) =>
                  setProject((p) => ({ ...p, highlightStyle }))
                }
                onSelectBg={(bgId) =>
                  setModeBackground(
                    activeMode,
                    bgId,
                    bgId === 'custom-color' ? project.bgColor || '#157A7A' : null
                  )
                }
                onChangeBgColor={(bgColor) =>
                  setModeBackground(
                    activeMode,
                    bgColor
                      ? 'custom-color'
                      : activeMode === 'card'
                      ? getDefaultBgForMode('card')
                      : normalizeBgForMode(getThemeById(project.themeId).defaultBgId, 'video'),
                    bgColor
                  )
                }
                onChangeTextColor={(textColor) => setProject((p) => ({ ...p, textColor }))}
                onChangeAccentColor={(accentColor) => setProject((p) => ({ ...p, accentColor }))}
                onUploadCustomBg={handleUploadCustomBg}
                onClearCustomBg={handleClearCustomBg}
                onChangeFontScale={(fontScale) => setProject((p) => ({ ...p, fontScale }))}
                onChangeVignette={(vignetteStrength) =>
                  setProject((p) => ({ ...p, vignetteStrength }))
                }
                onChangeMotionIntensity={(motionIntensity) =>
                  setProject((p) => ({ ...p, motionIntensity }))
                }
                onToggleProgressLine={(showProgressLine) =>
                  setProject((p) => ({ ...p, showProgressLine }))
                }
                onSelectKineticMode={(kineticMode) =>
                  setProject((p) => ({ ...p, kineticMode }))
                }
                onToggleAutoKeywords={(autoKeywords) =>
                  setProject((p) => ({ ...p, autoKeywords }))
                }
                logoMode={project.logoMode || 'auto'}
                onChangeLogoMode={(logoMode) => setProject((p) => ({ ...p, logoMode }))}
                onChangeFontFamily={(fontFamily) => setProject((p) => ({ ...p, fontFamily }))}
              />
            </div>

            <div
              className={`min-h-0 flex-1 flex-col ${
                isExportVisibleMobile ? 'flex' : 'hidden'
              } ${isExportVisibleDesktop ? 'md:flex' : 'md:hidden'}`}
            >
              <ExportSheet
                key={`export-${sessionEpoch}`}
                mode={activeMode}
                totalDuration={totalDuration}
                currentTime={currentTime}
                hasCustomAudio={Boolean(mediaByMode.video.audioUrl)}
                audioUrl={mediaByMode.video.audioUrl}
                renderOptions={{
                  ...renderOptions,
                  customVideoEl: customVideoRef.current,
                }}
                onBeforeExport={pause}
                onNotify={(msg) => showToast(msg, 4500)}
              />
            </div>
          </div>
        </div>

        {/* Fixed Bottom Thumb Navigation Bar (Mobile Only) */}
        <nav
          aria-label="স্টুডিও নেভিগেশন"
          className="md:hidden grid grid-cols-4 items-center border-t border-[#157A7A]/14 bg-[#FFFFFF]/95 backdrop-blur-md shrink-0 pb-safe"
        >
          {(
            [
              { id: 'studio', label: 'স্টুডিও', Icon: Clapperboard },
              { id: 'script', label: activeMode === 'card' ? 'লেখা' : 'স্ক্রিপ্ট', Icon: FileText },
              { id: 'style', label: 'স্টাইল', Icon: Palette },
              { id: 'export', label: 'এক্সপোর্ট', Icon: Download },
            ] as const
          ).map(({ id, label, Icon }) => {
            const active = activeTab === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => selectTab(id)}
                className={`h-14 flex flex-col items-center justify-center gap-1 transition-colors ${
                  active ? 'text-[#157A7A] font-bold' : 'text-[#0F2929]/50 hover:text-[#157A7A]'
                }`}
              >
                <span
                  className={`px-3 py-1 rounded-full flex items-center justify-center transition-colors ${
                    active ? 'bg-[#157A7A]/12' : ''
                  }`}
                >
                  <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.7} />
                </span>
                <span className="text-[11px] leading-none whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Quiet transient toast */}
        {toast && (
          <div className="absolute bottom-18 md:bottom-5 left-1/2 -translate-x-1/2 max-w-[calc(100%-2rem)] px-4 py-2 rounded-xl bg-[#157A7A] border border-[#FFFFFF]/25 text-xs font-semibold text-[#FFFFFF] text-center leading-relaxed shadow-xl pointer-events-none z-40">
            {toast}
          </div>
        )}

        {/* Settings Sheet */}
        <SettingsSheet
          open={settingsOpen}
          onClose={() => setSettingsOpen(false)}
          pinEnabled={pinEnabled}
          onTogglePinEnabled={handleTogglePinEnabled}
          onUpdatePin={handleUpdatePin}
          onLockNow={handleLockNow}
          fontsReady={fontsReady}
          onExportProjectJson={handleExportProjectJson}
          onImportProjectJson={handleImportProjectJson}
          onResetWorkspace={handleResetAllWorkspace}
          onClearNow={performSessionCleanupAndLock}
          activeMode={activeMode}
          logoMode={project.logoMode || 'auto'}
          onChangeLogoMode={(logoMode) => setProject((p) => ({ ...p, logoMode }))}
        />
      </div>
    </div>
  );
}
