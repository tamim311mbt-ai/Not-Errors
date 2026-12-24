/**
 * React hook driving the 60fps requestAnimationFrame canvas preview loop.
 * Syncs cleanly to an HTMLAudioElement when audio is loaded, or uses a smooth
 * internal virtual clock when previewing without audio.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CARD_CANVAS_HEIGHT,
  CARD_CANVAS_WIDTH,
  renderFrame,
  subscribeCanvasAssets,
} from '../engine/canvasDrawer.js';

/**
 * @param {{
 *   canvasRef: import('react').RefObject<HTMLCanvasElement | null>,
 *   audioRef: import('react').RefObject<HTMLAudioElement | null>,
 *   hasAudio: boolean,
 *   totalDuration: number,
 *   renderOptions: Record<string, any>,
 *   customVideoRef: import('react').RefObject<HTMLVideoElement | null>,
 *   onMediaError?: (issue: { id: string, message: string }) => void,
 *   onMediaLoaded?: (id: string) => void,
 * }} params
 */
export function useAnimation({
  canvasRef,
  audioRef,
  hasAudio,
  totalDuration,
  renderOptions,
  customVideoRef,
  onMediaError,
  onMediaLoaded,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0.6); // Start at a crisp mid-reveal frame
  const [fontsReady, setFontsReady] = useState(false);
  const [assetTick, setAssetTick] = useState(0);

  const timeRef = useRef(currentTime);
  const playingRef = useRef(false);
  const optionsRef = useRef(renderOptions);
  const durationRef = useRef(totalDuration);
  const onMediaErrorRef = useRef(onMediaError);
  const onMediaLoadedRef = useRef(onMediaLoaded);
  const lastFrameWallRef = useRef(0);
  const lastUiSyncRef = useRef(0);

  optionsRef.current = renderOptions;
  durationRef.current = Math.max(1, totalDuration || 1);
  onMediaErrorRef.current = onMediaError;
  onMediaLoadedRef.current = onMediaLoaded;

  // Wait for Anek Bangla, Hind Siliguri, and Li Ador Noirrit so Bengali conjuncts render crisply on first paint
  useEffect(() => {
    let active = true;
    async function loadFonts() {
      if (!document.fonts) {
        onMediaErrorRef.current?.({
          id: 'font-anek-bangla',
          message: 'ব্রাউজারে ফন্ট API পাওয়া যায়নি — ডিফল্ট বাংলা ফন্ট ব্যবহৃত হচ্ছে।',
        });
        if (active) setFontsReady(true);
        return;
      }

      try {
        const results = await Promise.allSettled([
          document.fonts.load('600 64px "Anek Bangla"'),
          document.fonts.load('700 64px "Anek Bangla"'),
          document.fonts.load('800 64px "Anek Bangla"'),
          document.fonts.load('500 64px "Hind Siliguri"'),
          document.fonts.load('600 64px "Hind Siliguri"'),
          document.fonts.load('700 64px "Hind Siliguri"'),
          document.fonts.load('400 64px "Li Ador Noirrit"'),
          document.fonts.load('700 64px "Li Ador Noirrit"'),
        ]);
        await document.fonts.ready;
        if (!active) return;

        const hasLoadedFace = results.some(
          (r) => r.status === 'fulfilled' && Array.isArray(r.value) && r.value.length > 0
        );

        if (!hasLoadedFace) {
          onMediaErrorRef.current?.({
            id: 'font-anek-bangla',
            message: 'বাংলা ওয়েব ফন্ট লোড হয়নি — ডিফল্ট বাংলা ফন্ট দেখানো হচ্ছে।',
          });
        } else {
          onMediaLoadedRef.current?.('font-anek-bangla');
        }
      } catch {
        if (active) {
          onMediaErrorRef.current?.({
            id: 'font-anek-bangla',
            message: 'বাংলা ওয়েব ফন্ট লোড হয়নি — ডিফল্ট বাংলা ফন্ট দেখানো হচ্ছে।',
          });
        }
      }

      if (active) setFontsReady(true);
    }
    loadFonts();
    return () => {
      active = false;
    };
  }, []);

  // Re-verify active canvas font whenever the user switches fonts in Card or Video mode
  const selectedFontFamily = renderOptions?.fontFamily || 'Anek Bangla';
  useEffect(() => {
    if (!document.fonts) return;
    let active = true;
    const targetName =
      selectedFontFamily.toLowerCase() === 'ador noirrit'
        ? 'Li Ador Noirrit'
        : selectedFontFamily;
    Promise.allSettled([
      document.fonts.load(`400 64px "${targetName}"`),
      document.fonts.load(`600 64px "${targetName}"`),
      document.fonts.load(`700 64px "${targetName}"`),
      document.fonts.ready,
    ]).then(() => {
      if (active) setAssetTick((n) => n + 1);
    });
    return () => {
      active = false;
    };
  }, [selectedFontFamily]);

  const drawAt = useCallback(
    (t) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const isCard = Boolean(optionsRef.current?.isStaticCard);
      const targetW = isCard ? CARD_CANVAS_WIDTH : CANVAS_WIDTH;
      const targetH = isCard ? CARD_CANVAS_HEIGHT : CANVAS_HEIGHT;
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      renderFrame(ctx, targetW, targetH, t, {
        ...optionsRef.current,
        isPlaying: playingRef.current,
        customVideoEl: customVideoRef?.current || null,
        totalDuration: durationRef.current,
      });
    },
    [canvasRef, customVideoRef]
  );

  // Redraw paused preview immediately when any canvas image finishes loading, and report load failures
  useEffect(() => {
    return subscribeCanvasAssets(({ type, src }) => {
      const issueId = `img:${src}`;
      if (type === 'loaded') {
        onMediaLoadedRef.current?.(issueId);
        setAssetTick((n) => n + 1);
      } else if (type === 'error') {
        const isLogo = typeof src === 'string' && src.includes('____-01_');
        onMediaErrorRef.current?.({
          id: issueId,
          message: isLogo
            ? 'লোগো ছবি লোড করা যায়নি — ফাইল পাথ পরীক্ষা করুন।'
            : 'ব্যাকগ্রাউন্ড ছবি লোড করা যায়নি — বিকল্প ব্যাকগ্রাউন্ড দেখানো হচ্ছে।',
        });
      }
    });
  }, []);

  // Keep canvas painted whenever cues, sync timestamps, currentTime, mode, colors, background, fonts, playback, or assets change
  useEffect(() => {
    drawAt(timeRef.current);
  }, [renderOptions, totalDuration, fontsReady, currentTime, assetTick, isPlaying, drawAt]);

  // Main requestAnimationFrame loop
  useEffect(() => {
    let rafId = 0;

    const tick = (now) => {
      const audioEl = hasAudio ? audioRef.current : null;
      const vidEl = customVideoRef?.current || null;

      if (playingRef.current) {
        if (audioEl && !audioEl.paused && Number.isFinite(audioEl.currentTime)) {
          timeRef.current = audioEl.currentTime;
          if (audioEl.ended || timeRef.current >= durationRef.current) {
            timeRef.current = durationRef.current;
            playingRef.current = false;
            setIsPlaying(false);
            if (vidEl && !vidEl.paused) vidEl.pause();
          }
        } else {
          const dt = lastFrameWallRef.current ? Math.min(0.1, (now - lastFrameWallRef.current) / 1000) : 0;
          const next = timeRef.current + dt;
          if (next >= durationRef.current) {
            timeRef.current = 0; // loop smoothly when previewing silently
          } else {
            timeRef.current = next;
          }
        }

        // Throttle React UI timecode state updates to ~20fps for silky smooth mobile perf
        if (now - lastUiSyncRef.current > 48) {
          lastUiSyncRef.current = now;
          setCurrentTime(timeRef.current);
        }
      }

      lastFrameWallRef.current = now;
      drawAt(timeRef.current);

      if (playingRef.current) {
        rafId = requestAnimationFrame(tick);
      }
    };

    if (isPlaying) {
      lastFrameWallRef.current = performance.now();
      rafId = requestAnimationFrame(tick);
    }

    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, hasAudio, audioRef, customVideoRef, drawAt]);

  const play = useCallback(async () => {
    const audioEl = hasAudio ? audioRef.current : null;
    const vidEl = customVideoRef?.current || null;

    if (timeRef.current >= durationRef.current - 0.08) {
      timeRef.current = 0;
      setCurrentTime(0);
      if (audioEl) audioEl.currentTime = 0;
    }

    if (audioEl) {
      try {
        audioEl.currentTime = timeRef.current;
        await audioEl.play();
      } catch {
        // Fallback to virtual clock if browser blocks autoplay
      }
    }
    if (vidEl && optionsRef.current.bgId === 'custom-video') {
      vidEl.play().catch(() => {});
    }

    playingRef.current = true;
    setIsPlaying(true);
  }, [hasAudio, audioRef, customVideoRef]);

  const pause = useCallback(() => {
    const audioEl = hasAudio ? audioRef.current : null;
    const vidEl = customVideoRef?.current || null;
    if (audioEl && !audioEl.paused) audioEl.pause();
    if (vidEl && !vidEl.paused) vidEl.pause();
    playingRef.current = false;
    setIsPlaying(false);
    setCurrentTime(timeRef.current);
    drawAt(timeRef.current);
  }, [hasAudio, audioRef, customVideoRef, drawAt]);

  const togglePlay = useCallback(() => {
    if (playingRef.current) pause();
    else play();
  }, [pause, play]);

  const seek = useCallback(
    (nextTime) => {
      const clamped = Math.max(0, Math.min(durationRef.current, Number(nextTime) || 0));
      timeRef.current = clamped;
      setCurrentTime(clamped);
      const audioEl = hasAudio ? audioRef.current : null;
      if (audioEl) {
        try {
          audioEl.currentTime = clamped;
        } catch {
          // ignore if metadata not yet loaded
        }
      }
      const vidEl = customVideoRef?.current || null;
      if (vidEl && optionsRef.current.bgId === 'custom-video' && Number.isFinite(vidEl.duration) && vidEl.duration > 0) {
        try {
          vidEl.currentTime = clamped % vidEl.duration;
        } catch {
          // ignore
        }
      }
      drawAt(clamped);
    },
    [hasAudio, audioRef, customVideoRef, drawAt]
  );

  const getCurrentTime = useCallback(() => {
    const audioEl = hasAudio ? audioRef.current : null;
    if (playingRef.current && audioEl && !audioEl.paused && Number.isFinite(audioEl.currentTime)) {
      return audioEl.currentTime;
    }
    return timeRef.current;
  }, [hasAudio, audioRef]);

  return {
    isPlaying,
    currentTime,
    fontsReady,
    play,
    pause,
    togglePlay,
    seek,
    getCurrentTime,
    redraw: () => drawAt(timeRef.current),
  };
}
