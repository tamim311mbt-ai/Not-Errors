/**
 * Client-side Video & Card Exporter for 1–2+ minute reels with audio.
 *
 * Primary engine: `mp4-muxer` + WebCodecs (`VideoEncoder` H.264 + `AudioEncoder` AAC)
 * Fallback engine: `MediaRecorder` (`.mp4` or `.webm`) when WebCodecs is unavailable
 * Instant capture: Single-frame PNG card download (1080×1920)
 */

import { ArrayBufferTarget, Muxer } from 'mp4-muxer';
import { resolveAssetUrl } from './assetUrl.js';
import {
  BRAND_LOGO_FOR_DARK_BG,
  BRAND_LOGO_FOR_LIGHT_BG,
  ensureImageLoaded,
  renderFrame,
} from './canvasDrawer.js';
import { getBackgroundById, getThemeById } from './motionThemes.js';

/**
 * Inspect browser video/audio encoding capabilities.
 */
export function detectExportCapabilities() {
  const hasWebCodecs =
    typeof window !== 'undefined' &&
    typeof window.VideoEncoder === 'function' &&
    typeof window.VideoFrame === 'function';
  const hasAudioEncoder =
    typeof window !== 'undefined' && typeof window.AudioEncoder === 'function';
  const hasMediaRecorder =
    typeof window !== 'undefined' && typeof window.MediaRecorder === 'function';

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const isOlderWebView = /FBAN|FBAV|Instagram|Line\/|wv\)|; wv/i.test(ua);

  return {
    hasWebCodecs,
    hasAudioEncoder,
    hasMediaRecorder,
    isOlderWebView,
    recommendedEngine: hasWebCodecs ? 'webcodecs' : hasMediaRecorder ? 'mediarecorder' : 'png-only',
  };
}

/**
 * Probe a supported H.264 VideoEncoder configuration.
 */
async function findSupportedVideoConfig(width, height, fps, bitrate) {
  const codecs = [
    'avc1.64002a', // High L4.2 (best for 1080x1920)
    'avc1.4d002a', // Main L4.2
    'avc1.4d0034', // Main L5.2
    'avc1.420028', // Baseline L4.0
    'avc1.42001f', // Baseline L3.1 (safe fallback)
  ];

  for (const codec of codecs) {
    try {
      const cfg = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
        hardwareAcceleration: 'prefer-hardware',
        latencyMode: 'quality',
      };
      const support = await VideoEncoder.isConfigSupported(cfg);
      if (support && support.supported) return cfg;

      // Retry without hardware preference (software encoder fallback)
      const swCfg = {
        codec,
        width,
        height,
        bitrate,
        framerate: fps,
      };
      const swSupport = await VideoEncoder.isConfigSupported(swCfg);
      if (swSupport && swSupport.supported) return swCfg;
    } catch {
      // continue trying next profile
    }
  }
  return null;
}

/**
 * Probe a supported AAC AudioEncoder configuration.
 */
async function findSupportedAudioConfig(sampleRate = 48000, channels = 2) {
  if (typeof AudioEncoder === 'undefined' || typeof AudioData === 'undefined') return null;
  try {
    const cfg = {
      codec: 'mp4a.40.2',
      sampleRate,
      numberOfChannels: channels,
      bitrate: 128_000,
    };
    const res = await AudioEncoder.isConfigSupported(cfg);
    return res && res.supported ? cfg : null;
  } catch {
    return null;
  }
}

/**
 * Decode and resample uploaded audio Blob/URL to 48kHz stereo AudioBuffer for WebCodecs AAC.
 */
async function decodeAudioForExport(audioUrl, targetSampleRate = 48000, targetChannels = 2) {
  const resolvedUrl = resolveAssetUrl(audioUrl);
  if (!resolvedUrl) return null;
  const response = await fetch(resolvedUrl);
  if (!response.ok) {
    throw new Error('এক্সপোর্টের জন্য অডিও ফাইল লোড করা যায়নি।');
  }
  const rawBytes = await response.arrayBuffer();
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  const ctx = new AudioCtx();
  try {
    const decoded = await ctx.decodeAudioData(rawBytes);
    const offline = new OfflineAudioContext(
      targetChannels,
      Math.ceil(decoded.duration * targetSampleRate),
      targetSampleRate
    );
    const src = offline.createBufferSource();
    src.buffer = decoded;
    src.connect(offline.destination);
    src.start(0);
    return await offline.startRendering();
  } finally {
    await ctx.close().catch(() => {});
  }
}

/**
 * Wait for a video element to seek precisely when rendering custom loop video frames.
 */
function seekVideoFrame(videoEl, targetTime) {
  return new Promise((resolve) => {
    const dur = Number.isFinite(videoEl.duration) && videoEl.duration > 0 ? videoEl.duration : 1;
    const loopTime = Math.max(0, targetTime % dur);
    if (Math.abs(videoEl.currentTime - loopTime) < 0.015) {
      resolve();
      return;
    }
    const timer = setTimeout(() => {
      videoEl.removeEventListener('seeked', onSeeked);
      resolve();
    }, 350);
    const onSeeked = () => {
      clearTimeout(timer);
      resolve();
    };
    videoEl.addEventListener('seeked', onSeeked, { once: true });
    try {
      videoEl.currentTime = loopTime;
    } catch {
      clearTimeout(timer);
      resolve();
    }
  });
}

/**
 * Preload active image background before encoding begins.
 */
async function preloadRenderAssets(renderOptions) {
  const theme = getThemeById(renderOptions.themeId);
  const bgMode = renderOptions.isStaticCard ? 'card' : 'video';
  if (renderOptions.bgId === 'custom-image' && renderOptions.customImageUrl) {
    await ensureImageLoaded(renderOptions.customImageUrl);
  } else {
    const preset = getBackgroundById(renderOptions.bgId || theme.defaultBgId, bgMode);
    if (preset.type === 'image' && preset.src) {
      await ensureImageLoaded(preset.src);
    }
  }
  await Promise.all([
    ensureImageLoaded(BRAND_LOGO_FOR_LIGHT_BG),
    ensureImageLoaded(BRAND_LOGO_FOR_DARK_BG),
  ]);
  if (document.fonts) {
    const selected = String(renderOptions.fontFamily || 'Anek Bangla').trim();
    const targetName =
      selected.toLowerCase() === 'ador noirrit' ? 'Li Ador Noirrit' : selected;
    await Promise.allSettled([
      document.fonts.load(`400 64px "${targetName}"`),
      document.fonts.load(`600 64px "${targetName}"`),
      document.fonts.load(`700 64px "${targetName}"`),
      document.fonts.ready,
    ]);
  }
}

/**
 * Export 1080×1920 (or 720×1280) MP4 via WebCodecs + mp4-muxer.
 */
async function exportWithWebCodecs(params) {
  const {
    width,
    height,
    fps,
    totalDuration,
    audioUrl,
    renderOptions,
    onProgress,
    signal,
  } = params;

  const bitrate = width >= 1080 ? 5_200_000 : 2_800_000;
  const videoConfig = await findSupportedVideoConfig(width, height, fps, bitrate);
  if (!videoConfig) {
    throw new Error('এই ডিভাইসে H.264 WebCodecs এনকোডার সাপোর্ট করছে না।');
  }

  let audioBuffer = null;
  let audioConfig = null;
  if (audioUrl) {
    audioConfig = await findSupportedAudioConfig(48000, 2);
    if (audioConfig) {
      onProgress?.({
        phase: 'অডিও ট্র্যাক প্রস্তুত করা হচ্ছে…',
        percent: 2,
        currentTime: 0,
        totalTime: totalDuration,
        engine: 'WebCodecs MP4',
      });
      try {
        audioBuffer = await decodeAudioForExport(audioUrl, 48000, 2);
      } catch {
        audioConfig = null;
      }
    }
  }

  await preloadRenderAssets(renderOptions);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('অফস্ক্রিন ক্যানভাস তৈরি করা যায়নি।');

  const target = new ArrayBufferTarget();
  const muxer = new Muxer({
    target,
    video: {
      codec: 'avc',
      width,
      height,
    },
    ...(audioConfig && audioBuffer
      ? {
          audio: {
            codec: 'aac',
            numberOfChannels: audioConfig.numberOfChannels,
            sampleRate: audioConfig.sampleRate,
          },
        }
      : {}),
    fastStart: 'in-memory',
  });

  let encodeError = null;
  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
    error: (err) => {
      encodeError = err;
    },
  });
  videoEncoder.configure(videoConfig);

  let audioEncoder = null;
  if (audioConfig && audioBuffer) {
    audioEncoder = new AudioEncoder({
      output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
      error: (err) => {
        encodeError = err;
      },
    });
    audioEncoder.configure(audioConfig);
  }

  // Clone video element reference cleanly if custom loop video is used
  const customVideoEl = renderOptions.bgId === 'custom-video' ? renderOptions.customVideoEl : null;
  const wasPlaying = customVideoEl && !customVideoEl.paused;
  if (customVideoEl && wasPlaying) customVideoEl.pause();

  try {
    // 1. Encode audio first in compact planar chunks (fast, deterministic)
    if (audioEncoder && audioBuffer) {
      const sampleRate = audioBuffer.sampleRate;
      const numChannels = audioBuffer.numberOfChannels;
      const totalSamples = Math.min(audioBuffer.length, Math.ceil(totalDuration * sampleRate));
      const chunkFrames = 4096;

      for (let offset = 0; offset < totalSamples; offset += chunkFrames) {
        if (signal?.aborted) throw new DOMException('Export cancelled', 'AbortError');
        if (encodeError) throw encodeError;

        const frames = Math.min(chunkFrames, totalSamples - offset);
        const planar = new Float32Array(frames * numChannels);
        for (let ch = 0; ch < numChannels; ch++) {
          const chData = audioBuffer.getChannelData(ch);
          planar.set(chData.subarray(offset, offset + frames), ch * frames);
        }

        const audioData = new AudioData({
          format: 'f32-planar',
          sampleRate,
          numberOfFrames: frames,
          numberOfChannels: numChannels,
          timestamp: Math.round((offset / sampleRate) * 1_000_000),
          data: planar,
        });
        audioEncoder.encode(audioData);
        audioData.close();

        // Yield periodically for long audio files
        if (offset % (chunkFrames * 24) === 0) {
          const ap = Math.round(2 + (offset / totalSamples) * 12);
          onProgress?.({
            phase: 'AAC অডিও এনকোড হচ্ছে…',
            percent: ap,
            currentTime: 0,
            totalTime: totalDuration,
            engine: 'WebCodecs MP4',
          });
          await new Promise((r) => setTimeout(r, 0));
        }
      }
      await audioEncoder.flush();
    }

    // 2. Render & encode video frames deterministically
    const totalFrames = Math.max(1, Math.ceil(totalDuration * fps));
    const frameDurationUs = Math.round(1_000_000 / fps);
    const keyInterval = fps * 2;
    const basePct = audioEncoder ? 14 : 4;

    for (let i = 0; i < totalFrames; i++) {
      if (signal?.aborted) throw new DOMException('এক্সপোর্ট বাতিল করা হয়েছে', 'AbortError');
      if (encodeError) throw encodeError;

      const t = i / fps;
      if (customVideoEl) {
        await seekVideoFrame(customVideoEl, t);
      }

      renderFrame(ctx, width, height, t, {
        ...renderOptions,
        totalDuration,
        isStaticCard: false,
        isExporting: true,
      });

      const vf = new VideoFrame(canvas, {
        timestamp: i * frameDurationUs,
        duration: frameDurationUs,
      });
      videoEncoder.encode(vf, { keyFrame: i % keyInterval === 0 });
      vf.close();

      // Backpressure control keeps memory low on 1–2+ minute mobile exports
      while (videoEncoder.encodeQueueSize > 4) {
        if (signal?.aborted) throw new DOMException('এক্সপোর্ট বাতিল করা হয়েছে', 'AbortError');
        await new Promise((r) => setTimeout(r, 4));
      }

      if (i % 5 === 0 || i === totalFrames - 1) {
        const pct = Math.min(98, Math.round(basePct + ((i + 1) / totalFrames) * (98 - basePct)));
        onProgress?.({
          phase: `ফ্রেম রেন্ডার হচ্ছে ${i + 1} / ${totalFrames}`,
          percent: pct,
          currentTime: t,
          totalTime: totalDuration,
          engine: 'WebCodecs MP4',
        });
        await new Promise((r) => setTimeout(r, 0));
      }
    }

    onProgress?.({
      phase: 'MP4 ফাইল প্রস্তুত হচ্ছে…',
      percent: 99,
      currentTime: totalDuration,
      totalTime: totalDuration,
      engine: 'WebCodecs MP4',
    });

    await videoEncoder.flush();
    muxer.finalize();

    const blob = new Blob([target.buffer], { type: 'video/mp4' });
    return {
      blob,
      mimeType: 'video/mp4',
      extension: 'mp4',
      engine: 'WebCodecs MP4 (H.264 + AAC)',
    };
  } finally {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder && audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore
    }
    if (customVideoEl && wasPlaying) {
      customVideoEl.play().catch(() => {});
    }
  }
}

/**
 * Fallback real-time export using MediaRecorder when WebCodecs isn't available.
 */
async function exportWithMediaRecorder(params) {
  const {
    width,
    height,
    fps,
    totalDuration,
    audioUrl,
    renderOptions,
    onProgress,
    signal,
  } = params;

  if (typeof MediaRecorder === 'undefined') {
    throw new Error('এই ব্রাউজারে ভিডিও রেকর্ডিং সাপোর্ট নেই। অনুগ্রহ করে PNG কার্ড এক্সপোর্ট ব্যবহার করুন।');
  }

  await preloadRenderAssets(renderOptions);

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { alpha: false });
  if (!ctx) throw new Error('অফস্ক্রিন ক্যানভাস তৈরি করা যায়নি।');

  const videoStream = canvas.captureStream(fps);
  const combinedStream = new MediaStream([...videoStream.getVideoTracks()]);

  let audioEl = null;
  let audioCtx = null;
  if (audioUrl) {
    try {
      audioEl = new Audio(resolveAssetUrl(audioUrl));
      audioEl.crossOrigin = 'anonymous';
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtx();
      const source = audioCtx.createMediaElementSource(audioEl);
      const dest = audioCtx.createMediaStreamDestination();
      source.connect(dest);
      // Do not double-play loudly while recording
      dest.stream.getAudioTracks().forEach((t) => combinedStream.addTrack(t));
    } catch {
      // Proceed silent if audio stream cannot be captured
    }
  }

  const preferredMimes = [
    'video/mp4;codecs=avc1,mp4a.40.2',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm',
  ];
  const chosenMime = preferredMimes.find((m) => {
    try {
      return MediaRecorder.isTypeSupported(m);
    } catch {
      return false;
    }
  });

  const recorder = new MediaRecorder(
    combinedStream,
    chosenMime
      ? { mimeType: chosenMime, videoBitsPerSecond: width >= 1080 ? 4_500_000 : 2_400_000 }
      : { videoBitsPerSecond: 3_000_000 }
  );

  /** @type {BlobPart[]} */
  const chunks = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  return new Promise((resolve, reject) => {
    let rafId = 0;
    let settled = false;
    const startWall = performance.now();

    const cleanup = () => {
      cancelAnimationFrame(rafId);
      if (audioEl) {
        audioEl.pause();
        audioEl.src = '';
      }
      if (audioCtx) audioCtx.close().catch(() => {});
      combinedStream.getTracks().forEach((t) => t.stop());
    };

    const fail = (err) => {
      if (settled) return;
      settled = true;
      cleanup();
      try {
        if (recorder.state !== 'inactive') recorder.stop();
      } catch {
        // ignore
      }
      reject(err);
    };

    if (signal) {
      signal.addEventListener(
        'abort',
        () => fail(new DOMException('এক্সপোর্ট বাতিল করা হয়েছে', 'AbortError')),
        { once: true }
      );
    }

    recorder.onstop = () => {
      if (settled) return;
      settled = true;
      cleanup();
      const mimeType = recorder.mimeType || chosenMime || 'video/webm';
      const extension = mimeType.includes('mp4') ? 'mp4' : 'webm';
      resolve({
        blob: new Blob(chunks, { type: mimeType }),
        mimeType,
        extension,
        engine: `MediaRecorder (${extension.toUpperCase()})`,
      });
    };

    recorder.onerror = () => fail(new Error('রেকর্ডিং করার সময় MediaRecorder ব্যর্থ হয়েছে।'));

    const videoTrack = videoStream.getVideoTracks()[0];
    const frameIntervalMs = 1000 / Math.max(15, fps || 30);
    let lastDrawWall = 0;
    let lastTime = 0;

    recorder.start(250);
    if (audioEl) {
      audioEl.currentTime = 0;
      audioEl.play().catch(() => {});
    }

    const tick = (now) => {
      if (settled) return;
      if (lastDrawWall && now - lastDrawWall < frameIntervalMs * 0.88) {
        rafId = requestAnimationFrame(tick);
        return;
      }
      lastDrawWall = now;

      const elapsed = (now - startWall) / 1000;
      let rawT = elapsed;
      if (audioEl && !audioEl.paused && Number.isFinite(audioEl.currentTime)) {
        rawT = Math.max(audioEl.currentTime, lastTime);
      }
      const t = Math.min(totalDuration, Math.max(lastTime, rawT));
      lastTime = t;

      renderFrame(ctx, width, height, t, {
        ...renderOptions,
        totalDuration,
        isStaticCard: false,
        isExporting: true,
      });

      try {
        if (videoTrack && typeof videoTrack.requestFrame === 'function') {
          videoTrack.requestFrame();
        }
      } catch {
        // ignore if unsupported
      }

      const pct = Math.min(99, Math.round((t / Math.max(0.1, totalDuration)) * 100));
      onProgress?.({
        phase: `ফলব্যাক রেকর্ডিং চলছে (${Math.round(t)} সে. / ${Math.round(totalDuration)} সে.)`,
        percent: pct,
        currentTime: t,
        totalTime: totalDuration,
        engine: 'MediaRecorder ফলব্যাক',
      });

      if (t >= totalDuration) {
        recorder.stop();
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
  });
}

/**
 * Main export entrypoint. Tries WebCodecs + mp4-muxer first, then falls back cleanly to MediaRecorder.
 */
export async function exportVideoReel(params) {
  const caps = detectExportCapabilities();
  if (caps.hasWebCodecs && !params.forceFallback) {
    try {
      return await exportWithWebCodecs(params);
    } catch (err) {
      if (err?.name === 'AbortError') throw err;
      if (caps.hasMediaRecorder) {
        params.onProgress?.({
          phase: 'MediaRecorder ফলব্যাকে যাওয়া হচ্ছে…',
          percent: 0,
          currentTime: 0,
          totalTime: params.totalDuration,
          engine: 'MediaRecorder ফলব্যাক',
        });
        return await exportWithMediaRecorder(params);
      }
      throw err;
    }
  }
  return await exportWithMediaRecorder(params);
}

/**
 * Render a crisp PNG card frame (default 1:1 1080×1080 for cards) and return its Blob.
 */
export async function renderSingleCardPngBlob(
  renderOptions,
  time,
  dimensions = { width: 1080, height: 1080 }
) {
  await preloadRenderAssets(renderOptions);
  const targetW = dimensions?.width || 1080;
  const targetH = dimensions?.height || 1080;
  const canvas = document.createElement('canvas');
  canvas.width = targetW;
  canvas.height = targetH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('PNG এক্সপোর্টের জন্য ক্যানভাস তৈরি করা যায়নি।');

  renderFrame(ctx, targetW, targetH, time, {
    ...renderOptions,
    isStaticCard: true,
    showProgressLine: false,
  });

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (!blob) {
        reject(new Error('PNG ছবি তৈরি করা যায়নি।'));
        return;
      }
      resolve(blob);
    }, 'image/png');
  });
}

/**
 * Render and trigger download of a crisp PNG card frame (default 1:1 1080×1080 for cards).
 */
export async function exportSingleCardPng(
  renderOptions,
  time,
  filename = 'not-errors-card.png',
  dimensions = { width: 1080, height: 1080 }
) {
  const blob = await renderSingleCardPngBlob(renderOptions, time, dimensions);
  triggerBlobDownload(blob, filename);
  return blob;
}

/**
 * Share a generated File via the Web Share API when supported, otherwise download cleanly.
 * Gracefully ignores AbortError when the user cancels the share sheet.
 */
export async function shareOrDownloadFile({
  blob,
  filename,
  mimeType,
  title = 'Not Errors',
}) {
  const type = mimeType || blob?.type || 'application/octet-stream';
  let file = null;
  try {
    if (typeof File === 'function') {
      file = new File([blob], filename, { type });
    }
  } catch {
    file = null;
  }

  let canShareFile = false;
  if (
    file &&
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function'
  ) {
    try {
      canShareFile = Boolean(navigator.canShare({ files: [file] }));
    } catch {
      canShareFile = false;
    }
  }

  if (canShareFile && file) {
    try {
      await navigator.share({ files: [file], title });
      return { status: 'shared' };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      triggerBlobDownload(blob, filename);
      return { status: 'fallback-downloaded', reason: 'blocked' };
    }
  }

  triggerBlobDownload(blob, filename);
  return { status: 'fallback-downloaded', reason: 'unsupported' };
}

/**
 * Safe client-side blob download helper.
 */
export function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
