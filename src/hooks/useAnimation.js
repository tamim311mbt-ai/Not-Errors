/**
 * React hook driving the 60fps requestAnimationFrame canvas preview loop.
 * Syncs cleanly to an HTMLAudioElement when audio is loaded, or uses a smooth
 * internal virtual clock when previewing without audio.
 */

import { useCallback, useEffect, useRef, useState } from 'react';
import { CANVAS_HEIGHT, CANVAS_WIDTH, renderFrame } from '../engine/canvasDrawer.js';

/**
 * @param {{
 *   canvasRef: import('react').RefObject<HTMLCanvasElement | null>,
 *   audioRef: import('react').RefObject<HTMLAudioElement | null>,
 *   hasAudio: boolean,
 *   totalDuration: number,
 *   renderOptions: Record<string, any>,
 *   customVideoRef: import('react').RefObject<HTMLVideoElement | null>,
 * }} params
 */
export function useAnimation({
  canvasRef,
  audioRef,
  hasAudio,
  totalDuration,
  renderOptions,
  customVideoRef,
}) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0.6); // Start at a crisp mid-reveal frame
  const [fontsReady, setFontsReady] = useState(false);

  const timeRef = useRef(currentTime);
  const playingRef = useRef(false);
  const optionsRef = useRef(renderOptions);
  const durationRef = useRef(totalDuration);
  const lastFrameWallRef = useRef(0);
  const lastUiSyncRef = useRef(0);

  optionsRef.current = renderOptions;
  durationRef.current = Math.max(1, totalDuration || 1);

  // Wait for Anek Bangla so Bengali conjuncts render crisply on first paint
  useEffect(() => {
    let active = true;
    async function loadFonts() {
      if (document.fonts) {
        try {
          await Promise.allSettled([
            document.fonts.load('600 64px "Anek Bangla"'),
            document.fonts.load('700 64px "Anek Bangla"'),
            document.fonts.load('800 64px "Anek Bangla"'),
          ]);
          await document.fonts.ready;
        } catch {
          // fallback font renders if offline
        }
      }
      if (active) setFontsReady(true);
    }
    loadFonts();
    return () => {
      active = false;
    };
  }, []);

  const drawAt = useCallback(
    (t) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      if (canvas.width !== CANVAS_WIDTH || canvas.height !== CANVAS_HEIGHT) {
        canvas.width = CANVAS_WIDTH;
        canvas.height = CANVAS_HEIGHT;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      renderFrame(ctx, CANVAS_WIDTH, CANVAS_HEIGHT, t, {
        ...optionsRef.current,
        customVideoEl: customVideoRef?.current || null,
        totalDuration: durationRef.current,
      });
    },
    [canvasRef, customVideoRef]
  );

  // Keep canvas painted when paused and any option changes (theme, text, background, fonts)
  useEffect(() => {
    drawAt(timeRef.current);
  }, [renderOptions, totalDuration, fontsReady, drawAt]);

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
