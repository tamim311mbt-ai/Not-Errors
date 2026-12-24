import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Clapperboard,
  Download,
  FileText,
  Lock,
  Palette,
  SlidersHorizontal,
} from 'lucide-react';
import { PinGate } from './components/PinGate';
import { PreviewStage } from './components/PreviewStage';
import { ScriptSyncPanel } from './components/ScriptSyncPanel';
import { StylePanel } from './components/StylePanel';
import { ExportSheet } from './components/ExportSheet';
import { SettingsSheet } from './components/SettingsSheet';
import { getThemeById } from './engine/motionThemes.js';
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
  parseJsonCues,
  parseScriptLines,
} from './engine/textParser.js';
import { exportSingleCardPng, triggerBlobDownload } from './engine/videoExporter.js';
import { useAnimation } from './hooks/useAnimation.js';

type TabId = 'studio' | 'script' | 'style' | 'export';

const STORAGE_KEYS = {
  project: 'not_errors_project_v1',
  pin: 'not_errors_admin_pin',
  pinEnabled: 'not_errors_pin_enabled',
  unlockedSession: 'not_errors_unlocked_session',
};

interface StoredCueEntry {
  id: string | number;
  start: number;
  end: number;
  text: string;
}

interface StoredProject {
  script: string;
  tapTimestamps: number[];
  importedCues: StoredCueEntry[];
  importedFormat: 'none' | 'srt' | 'json' | 'auto';
  importedFileName: string | null;
  themeId: string;
  highlightStyle: string;
  bgId: string;
  fontScale: number;
  vignetteStrength: number;
  motionIntensity: number;
  watermarkText: string;
  kickerText: string;
  showProgressLine: boolean;
  kineticMode: string;
  autoKeywords: boolean;
  wordsPerScreen: number;
}

const DEFAULT_PROJECT: StoredProject = {
  script: DEFAULT_SCRIPT,
  tapTimestamps: [],
  importedCues: [],
  importedFormat: 'none',
  importedFileName: null,
  themeId: 'documentary',
  highlightStyle: 'marker',
  bgId: 'not-errors-forest',
  fontScale: 1,
  vignetteStrength: 0.58,
  motionIntensity: 1,
  watermarkText: 'Not Errors',
  kickerText: 'ভাবনার কথা · ০১',
  showProgressLine: true,
  kineticMode: 'auto',
  autoKeywords: true,
  wordsPerScreen: 0,
};

function loadStoredProject(): StoredProject {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.project);
    if (!raw) return DEFAULT_PROJECT;
    const parsed = JSON.parse(raw);
    return { ...DEFAULT_PROJECT, ...parsed };
  } catch {
    return DEFAULT_PROJECT;
  }
}

export default function App() {
  // Client-side Admin PIN UI lock (stored locally in localStorage — not server auth)
  const [storedPin, setStoredPin] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.pin) || localStorage.getItem('kathareel_admin_pin') || '1234';
    } catch {
      return '1234';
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

  // Studio navigation & modals
  const [activeTab, setActiveTab] = useState<TabId>('studio');
  const [desktopPanel, setDesktopPanel] = useState<'script' | 'style' | 'export'>('script');
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Project state
  const [project, setProject] = useState<StoredProject>(loadStoredProject);

  // Ephemeral media state (audio upload & custom video/image background)
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [audioFileName, setAudioFileName] = useState<string | null>(null);
  const [audioDuration, setAudioDuration] = useState<number>(0);

  // Client-side decoded audio waveform & beat markers
  const [waveformPeaks, setWaveformPeaks] = useState<number[]>([]);
  const [waveformBeats, setWaveformBeats] = useState<number[]>([]);
  const [isAnalyzingWaveform, setIsAnalyzingWaveform] = useState(false);

  // Per-chunk manual nudge offsets (-0.2s / +0.2s / beat snap)
  const [chunkOffsets, setChunkOffsets] = useState<Record<string, number>>({});

  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);
  const [customImageUrl, setCustomImageUrl] = useState<string | null>(null);
  const [customMediaName, setCustomMediaName] = useState<string | null>(null);

  // Tap-to-Sync state
  const [isSyncMode, setIsSyncMode] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const customVideoRef = useRef<HTMLVideoElement | null>(null);

  // Keep mobile and desktop tab selections in sync when switching between editing tabs
  const selectTab = (tab: TabId) => {
    setActiveTab(tab);
    if (tab !== 'studio') {
      setDesktopPanel(tab);
    }
  };

  // Persist project settings locally
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.project, JSON.stringify(project));
    } catch {
      // ignore storage quota failures
    }
  }, [project]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  // Cleanup object URLs on unmount
  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl);
      if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
      if (customImageUrl) URL.revokeObjectURL(customImageUrl);
    };
  }, [audioUrl, customVideoUrl, customImageUrl]);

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
    if (audioUrl && audioDuration > 0.5) return Math.max(audioDuration, maxImportedEnd);
    if (maxImportedEnd > 0.5) return maxImportedEnd;
    return estimateScriptDuration(project.script);
  }, [audioUrl, audioDuration, maxImportedEnd, project.script]);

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

  // Analyze uploaded audio locally for waveform peaks & beat markers
  useEffect(() => {
    if (!audioUrl) {
      setWaveformPeaks([]);
      setWaveformBeats([]);
      setIsAnalyzingWaveform(false);
      return;
    }

    let cancelled = false;
    setIsAnalyzingWaveform(true);
    analyzeAudioWaveform(audioUrl, { barCount: 120, maxBeats: 72 })
      .then((res) => {
        if (cancelled) return;
        setWaveformPeaks(res.peaks || []);
        setWaveformBeats(res.beats || []);
        if (res.duration > 0.5) {
          setAudioDuration((prev) => (prev > 0.5 ? prev : res.duration));
        }
      })
      .catch(() => {
        if (cancelled) return;
        setWaveformPeaks([]);
        setWaveformBeats([]);
      })
      .finally(() => {
        if (!cancelled) setIsAnalyzingWaveform(false);
      });

    return () => {
      cancelled = true;
    };
  }, [audioUrl]);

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
    return applyChunkOffsets(chunked, chunkOffsets, totalDuration);
  }, [baseCues, project.wordsPerScreen, project.autoKeywords, chunkOffsets, totalDuration]);

  // Memoize render options object for 60fps canvas loop
  const renderOptions = useMemo(
    () => ({
      cues,
      totalDuration,
      themeId: project.themeId,
      highlightStyle: project.highlightStyle,
      bgId: project.bgId,
      customImageUrl,
      fontScale: project.fontScale,
      vignetteStrength: project.vignetteStrength,
      motionIntensity: project.motionIntensity,
      watermarkText: project.watermarkText,
      kickerText: project.kickerText,
      showProgressLine: project.showProgressLine,
      kineticMode: project.kineticMode,
    }),
    [cues, totalDuration, project, customImageUrl]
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
  } = useAnimation({
    canvasRef,
    audioRef,
    hasAudio: Boolean(audioUrl),
    totalDuration,
    renderOptions,
    customVideoRef,
  });

  const activeCueIndex = useMemo(() => findActiveCue(cues, currentTime).index, [cues, currentTime]);

  // Upload voiceover audio (.mp3 / .wav)
  const handleUploadAudio = (file: File) => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(file);
    setAudioUrl(url);
    setAudioFileName(file.name);
    setAudioDuration(0);
    setProject((p) => ({ ...p, tapTimestamps: [] }));
    setChunkOffsets({});
    seek(0);
    showToast('অডিও লোড হয়েছে — এখন সিঙ্ক করুন');
  };

  const handleRemoveAudio = () => {
    pause();
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl(null);
    setAudioFileName(null);
    setAudioDuration(0);
    setWaveformPeaks([]);
    setWaveformBeats([]);
    setIsSyncMode(false);
    seek(0);
  };

  // Upload custom background loop video or photo
  const handleUploadCustomBg = (file: File) => {
    const isVideo = file.type.startsWith('video/');
    const url = URL.createObjectURL(file);

    if (isVideo) {
      if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
      setCustomVideoUrl(url);
      setCustomMediaName(file.name);
      setProject((p) => ({ ...p, bgId: 'custom-video' }));
      showToast('লুপ ভিডিও ব্যাকগ্রাউন্ডে যুক্ত হয়েছে');
    } else {
      if (customImageUrl) URL.revokeObjectURL(customImageUrl);
      setCustomImageUrl(url);
      setCustomMediaName(file.name);
      setProject((p) => ({ ...p, bgId: 'custom-image' }));
      showToast('ছবি ব্যাকগ্রাউন্ডে যুক্ত হয়েছে');
    }
  };

  const handleClearCustomBg = () => {
    const theme = getThemeById(project.themeId);
    if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
    if (customImageUrl) URL.revokeObjectURL(customImageUrl);
    setCustomVideoUrl(null);
    setCustomImageUrl(null);
    setCustomMediaName(null);
    setProject((p) => ({ ...p, bgId: theme.defaultBgId }));
  };

  // Theme change updates default highlight & vignette cleanly
  const handleSelectTheme = (themeId: string) => {
    const theme = getThemeById(themeId);
    setProject((prev) => ({
      ...prev,
      themeId,
      highlightStyle: theme.defaultHighlightStyle,
      vignetteStrength: theme.vignetteStrength,
      bgId:
        prev.bgId === 'custom-video' || prev.bgId === 'custom-image'
          ? prev.bgId
          : theme.defaultBgId,
    }));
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
      setProject((prev) => ({
        ...prev,
        script: trimmed,
        importedCues: [],
        importedFormat: 'none',
        importedFileName: null,
        tapTimestamps: [],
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
      setProject((prev) => ({
        ...prev,
        script: syncedScript,
        importedCues: stored,
        importedFormat: format,
        importedFileName: filename || `${format.toUpperCase()} পেস্ট`,
        tapTimestamps: [],
      }));
      setIsSyncMode(false);
      pause();
      if (imported[0] && typeof imported[0].start === 'number') {
        seek(imported[0].start + 0.05);
      }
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
    }));
    setChunkOffsets({});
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
    }));
    setChunkOffsets({});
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
      return { ...prev, tapTimestamps: nextTaps };
    });
  }, [getCurrentTime, rawCues.length, showToast]);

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
    setProject((p) => ({
      ...p,
      importedCues: stored,
      importedFormat: 'auto',
      importedFileName: null,
      tapTimestamps: [],
    }));
    setChunkOffsets({});
    setIsSyncMode(false);
    if (split[0] && typeof split[0].start === 'number') {
      seek(split[0].start + 0.05);
    }
    showToast(`${split.length} টি লাইন স্বয়ংক্রিয়ভাবে ভাগ হয়েছে`);
  };

  const handleClearSync = () => {
    setProject((p) => ({
      ...p,
      importedCues: [],
      importedFormat: 'none',
      importedFileName: null,
      tapTimestamps: [],
    }));
    setChunkOffsets({});
    setIsSyncMode(false);
    showToast('টাইমস্ট্যাম্প মুছে ফেলা হয়েছে — ক্যানভাস এখন ফাঁকা');
  };

  const handleChangeWordsPerScreen = (count: number) => {
    setProject((p) => ({ ...p, wordsPerScreen: count }));
    setChunkOffsets({});
  };

  // Fine-tune individual cue/chunk start timestamp by ±0.2s without overlapping neighbors or building dead offset debt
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
    seek(Math.max(0, nextStart + 0.01));
    showToast('বিট মার্কারের সাথে মিলিয়ে নেওয়া হয়েছে');
  };

  // Spacebar shortcut for Tap-to-Sync or Play/Pause
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!isUnlocked || settingsOpen) return;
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
  }, [isUnlocked, settingsOpen, isSyncMode, handleRecordTap, togglePlay]);

  // Quick PNG card capture
  const handleQuickPng = async () => {
    try {
      await exportSingleCardPng(
        {
          ...renderOptions,
          customVideoEl: customVideoRef.current,
        },
        currentTime,
        'not-errors-card.png'
      );
      showToast('PNG কার্ড সেভ হয়েছে (1080×1920)');
    } catch {
      showToast('PNG ফ্রেম তৈরি করা যায়নি');
    }
  };

  // Project JSON backup / restore
  const handleExportProjectJson = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: 'application/json' });
    triggerBlobDownload(blob, 'not-errors-project.json');
    showToast('প্রজেক্ট JSON ডাউনলোড হয়েছে');
  };

  const handleImportProjectJson = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (typeof parsed.script === 'string') {
        setProject({ ...DEFAULT_PROJECT, ...parsed });
        showToast('প্রজেক্ট লোড হয়েছে');
      } else {
        showToast('সঠিক প্রজেক্ট JSON ফাইল নয়');
      }
    } catch {
      showToast('JSON ফাইল পড়া যায়নি');
    }
  };

  // Admin PIN handlers
  const handleUnlock = () => {
    setIsUnlocked(true);
    try {
      sessionStorage.setItem(STORAGE_KEYS.unlockedSession, 'true');
    } catch {
      // ignore
    }
  };

  const handleLockNow = () => {
    pause();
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
    setStoredPin('1234');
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

  const scriptPanelNode = (
    <ScriptSyncPanel
      script={project.script}
      onChangeScript={(script) => setProject((p) => ({ ...p, script }))}
      cues={cues}
      baseLineCount={baseCues.length}
      activeCueIndex={activeCueIndex}
      currentTime={currentTime}
      totalDuration={totalDuration}
      syncSource={syncSource}
      importedFileName={project.importedFileName}
      audioFileName={audioFileName}
      audioDuration={audioDuration}
      hasCustomAudio={Boolean(audioUrl)}
      waveformPeaks={waveformPeaks}
      waveformBeats={waveformBeats}
      isAnalyzingWaveform={isAnalyzingWaveform}
      wordsPerScreen={project.wordsPerScreen}
      onChangeWordsPerScreen={handleChangeWordsPerScreen}
      isSyncMode={isSyncMode}
      tapCount={project.tapTimestamps.length}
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
        seek(t + 0.05);
      }}
      onSeek={seek}
    />
  );

  const stylePanelNode = (
    <StylePanel
      themeId={project.themeId}
      highlightStyle={project.highlightStyle}
      bgId={project.bgId}
      customMediaName={customMediaName}
      fontScale={project.fontScale}
      vignetteStrength={project.vignetteStrength}
      motionIntensity={project.motionIntensity}
      watermarkText={project.watermarkText}
      kickerText={project.kickerText}
      showProgressLine={project.showProgressLine}
      kineticMode={project.kineticMode}
      autoKeywords={project.autoKeywords}
      onSelectTheme={handleSelectTheme}
      onSelectHighlightStyle={(highlightStyle) =>
        setProject((p) => ({ ...p, highlightStyle }))
      }
      onSelectBg={(bgId) => setProject((p) => ({ ...p, bgId }))}
      onUploadCustomBg={handleUploadCustomBg}
      onClearCustomBg={handleClearCustomBg}
      onChangeFontScale={(fontScale) => setProject((p) => ({ ...p, fontScale }))}
      onChangeVignette={(vignetteStrength) =>
        setProject((p) => ({ ...p, vignetteStrength }))
      }
      onChangeMotionIntensity={(motionIntensity) =>
        setProject((p) => ({ ...p, motionIntensity }))
      }
      onChangeWatermark={(watermarkText) =>
        setProject((p) => ({ ...p, watermarkText }))
      }
      onChangeKicker={(kickerText) => setProject((p) => ({ ...p, kickerText }))}
      onToggleProgressLine={(showProgressLine) =>
        setProject((p) => ({ ...p, showProgressLine }))
      }
      onSelectKineticMode={(kineticMode) =>
        setProject((p) => ({ ...p, kineticMode }))
      }
      onToggleAutoKeywords={(autoKeywords) =>
        setProject((p) => ({ ...p, autoKeywords }))
      }
    />
  );

  const exportPanelNode = (
    <ExportSheet
      totalDuration={totalDuration}
      currentTime={currentTime}
      hasCustomAudio={Boolean(audioUrl)}
      audioUrl={audioUrl}
      renderOptions={{
        ...renderOptions,
        customVideoEl: customVideoRef.current,
      }}
      onBeforeExport={pause}
    />
  );

  return (
    <div className="h-[100dvh] w-full bg-[#1b3128] flex justify-center overflow-hidden">
      {/* Hidden media elements powering audio sync & custom video backgrounds */}
      {audioUrl && (
        <audio
          ref={audioRef}
          src={audioUrl}
          preload="metadata"
          className="hidden"
          onLoadedMetadata={(e) => {
            const d = e.currentTarget.duration;
            if (Number.isFinite(d) && d > 0) setAudioDuration(d);
          }}
        />
      )}
      {customVideoUrl && (
        <video
          ref={customVideoRef}
          src={customVideoUrl}
          loop
          muted
          playsInline
          crossOrigin="anonymous"
          className="hidden"
        />
      )}

      {/* Responsive Studio Shell:
          - Mobile (< 768px): full-height stacked 9:16 preview + bottom tabs
          - Desktop/PC (>= 768px): centered max-w-[1280px] 2-column studio layout */}
      <div className="relative w-full max-w-[480px] md:max-w-[1280px] mx-auto h-[100dvh] bg-[#254336] lg:border-x border-[#365d4c] flex flex-col overflow-hidden">
        {/* Compact Top Bar */}
        <header className="h-12 md:h-13 px-4 md:px-6 flex items-center justify-between border-b border-[#365d4c] bg-[#254336] shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="text-base md:text-lg font-bold tracking-tight text-[#D9D28B] whitespace-nowrap">
              Not Errors
            </span>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              aria-label="স্টুডিও সেটিংস"
              title="সেটিংস"
              className="w-9 h-9 rounded-lg text-[#F7F5E8]/80 hover:text-[#D9D28B] hover:bg-[#1b3128] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D28B] transition-colors"
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>
            {pinEnabled && (
              <button
                type="button"
                onClick={handleLockNow}
                aria-label="স্টুডিও লক করুন"
                title="লক করুন"
                className="w-9 h-9 rounded-lg text-[#F7F5E8]/80 hover:text-[#D9D28B] hover:bg-[#1b3128] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D28B] transition-colors"
              >
                <Lock className="w-4 h-4" />
              </button>
            )}
          </div>
        </header>

        {/* Main Workspace Body */}
        <div className="flex-1 min-h-0 flex flex-col md:flex-row overflow-hidden">
          {/* Left Side (Desktop) / Top Stage (Mobile): 9:16 Preview Canvas */}
          <div
            className={`flex flex-col min-h-0 md:flex-1 md:min-w-0 md:h-full md:border-r md:border-[#365d4c] md:bg-[#1b3128] ${
              activeTab === 'studio' ? 'flex-1' : 'shrink-0'
            }`}
          >
            <PreviewStage
              canvasRef={canvasRef}
              isPlaying={isPlaying}
              currentTime={currentTime}
              totalDuration={totalDuration}
              compact={activeTab !== 'studio'}
              syncActive={isSyncMode}
              syncNextLineText={nextSyncText}
              onTogglePlay={togglePlay}
              onSeek={seek}
              onRestart={() => seek(0)}
              onQuickPng={handleQuickPng}
              onStageTapSync={handleRecordTap}
            />

            {/* Quick action bar inside mobile Studio tab only */}
            {activeTab === 'studio' && (
              <div className="md:hidden px-4 pb-3 pt-1 flex items-center justify-between gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    selectTab('script');
                    handleStartTapSync();
                  }}
                  className="flex-1 h-10 rounded-xl bg-[#D9D28B] hover:bg-[#e5dfa0] text-xs font-bold text-[#254336] transition-colors whitespace-nowrap"
                >
                  ট্যাপ করে সিঙ্ক করুন
                </button>
                <button
                  type="button"
                  onClick={() => selectTab('style')}
                  className="flex-1 h-10 rounded-xl bg-[#1b3128] hover:bg-[#162921] border border-[#365d4c] text-xs font-medium text-[#F7F5E8] transition-colors whitespace-nowrap truncate px-2"
                >
                  {getThemeById(project.themeId).name}
                </button>
              </div>
            )}
          </div>

          {/* Right Side (Desktop) / Lower Drawer (Mobile): Editing Panels */}
          <div
            className={`min-h-0 flex-col md:flex md:w-[400px] lg:w-[500px] xl:w-[540px] md:shrink-0 md:h-full bg-[#254336] overflow-hidden ${
              activeTab === 'studio' ? 'hidden md:flex' : 'flex flex-1'
            }`}
          >
            {/* Desktop Segmented Panel Switcher */}
            <div className="hidden md:flex items-center gap-1 p-2 border-b border-[#365d4c] bg-[#1b3128]/60 shrink-0">
              {(
                [
                  { id: 'script', label: 'স্ক্রিপ্ট ও সিঙ্ক', Icon: FileText },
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
                        ? 'bg-[#D9D28B] text-[#254336] font-bold'
                        : 'text-[#F7F5E8]/75 hover:text-[#F7F5E8] hover:bg-[#254336]'
                    }`}
                  >
                    <Icon className="w-4 h-4" strokeWidth={active ? 2.2 : 1.7} />
                    {label}
                  </button>
                );
              })}
            </div>

            {/* Mobile shows activeTab panel; Desktop shows desktopPanel */}
            <div className="flex-1 min-h-0 flex flex-col md:hidden">
              {activeTab === 'script' && scriptPanelNode}
              {activeTab === 'style' && stylePanelNode}
              {activeTab === 'export' && exportPanelNode}
            </div>

            <div className="hidden md:flex flex-1 min-h-0 flex-col">
              {desktopPanel === 'script' && scriptPanelNode}
              {desktopPanel === 'style' && stylePanelNode}
              {desktopPanel === 'export' && exportPanelNode}
            </div>
          </div>
        </div>

        {/* Fixed Bottom Thumb Navigation Bar (Mobile Only) */}
        <nav
          aria-label="স্টুডিও নেভিগেশন"
          className="md:hidden grid grid-cols-4 items-center border-t border-[#365d4c] bg-[#1b3128]/95 backdrop-blur-md shrink-0 pb-safe"
        >
          {(
            [
              { id: 'studio', label: 'স্টুডিও', Icon: Clapperboard },
              { id: 'script', label: 'স্ক্রিপ্ট', Icon: FileText },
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
                  active ? 'text-[#D9D28B]' : 'text-[#F7F5E8]/60 hover:text-[#F7F5E8]'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" strokeWidth={active ? 2.2 : 1.7} />
                <span className="text-[11px] font-medium leading-none whitespace-nowrap">
                  {label}
                </span>
              </button>
            );
          })}
        </nav>

        {/* Quiet transient toast */}
        {toast && (
          <div className="absolute bottom-18 md:bottom-5 left-1/2 -translate-x-1/2 px-4 py-2 rounded-xl bg-[#D9D28B] border border-[#254336]/30 text-xs font-bold text-[#254336] shadow-xl pointer-events-none whitespace-nowrap z-40">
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
          onResetWorkspace={() => {
            setProject(DEFAULT_PROJECT);
            handleClearCustomBg();
            handleRemoveAudio();
            showToast('ওয়ার্কস্পেস রিসেট হয়েছে');
          }}
        />
      </div>
    </div>
  );
}
