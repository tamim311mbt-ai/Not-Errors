/**
 * Client-side Audio Waveform & Beat Marker Analyzer (Web Audio API).
 * Runs 100% locally in the browser — zero backend, zero speech-to-text.
 */

import { resolveAssetUrl } from './assetUrl.js';

/**
 * Decode an uploaded audio URL into normalized waveform amplitude bars
 * and rhythmic energy-onset beat marker timestamps (in seconds).
 *
 * @param {string} audioUrl
 * @param {{ barCount?: number, maxBeats?: number, minBeatGap?: number }} [options]
 * @returns {Promise<{ peaks: number[], beats: number[], duration: number }>}
 */
export async function analyzeAudioWaveform(audioUrl, options = {}) {
  const barCount = options.barCount ?? 128;
  const maxBeats = options.maxBeats ?? 72;
  const minBeatGap = options.minBeatGap ?? 0.42;

  const resolvedUrl = resolveAssetUrl(audioUrl);
  if (!resolvedUrl || typeof window === 'undefined') {
    return { peaks: [], beats: [], duration: 0 };
  }

  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return { peaks: [], beats: [], duration: 0 };
  }

  const response = await fetch(resolvedUrl);
  if (!response.ok) {
    throw new Error('অডিও ফাইল লোড করা যায়নি।');
  }
  const rawBytes = await response.arrayBuffer();
  const ctx = new AudioCtx();

  try {
    const audioBuffer = await ctx.decodeAudioData(rawBytes);
    const duration = audioBuffer.duration || 0;
    const channelData = audioBuffer.getChannelData(0);
    const totalSamples = channelData.length;

    if (!totalSamples || duration <= 0) {
      return { peaks: [], beats: [], duration: 0 };
    }

    // 1. Compute downsampled normalized amplitude peaks for visual waveform bars
    const samplesPerBar = Math.max(1, Math.floor(totalSamples / barCount));
    const rawPeaks = new Float32Array(barCount);
    let maxPeak = 0.001;

    for (let i = 0; i < barCount; i++) {
      const start = i * samplesPerBar;
      const end = Math.min(totalSamples, start + samplesPerBar);
      let sumSq = 0;
      const stride = Math.max(1, Math.floor((end - start) / 64));
      let count = 0;
      for (let j = start; j < end; j += stride) {
        const s = channelData[j];
        sumSq += s * s;
        count++;
      }
      const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
      rawPeaks[i] = rms;
      if (rms > maxPeak) maxPeak = rms;
    }

    const peaks = Array.from(rawPeaks, (v) =>
      Number(Math.max(0.08, Math.min(1, v / maxPeak)).toFixed(3))
    );

    // 2. Detect energy-onset beat / phrase markers via moving-average RMS flux
    const sampleRate = audioBuffer.sampleRate;
    const hopSize = Math.max(256, Math.floor(sampleRate * 0.045)); // ~45ms frame
    const frameCount = Math.floor(totalSamples / hopSize);
    const energies = new Float32Array(frameCount);
    let meanEnergy = 0;

    for (let f = 0; f < frameCount; f++) {
      const start = f * hopSize;
      const end = Math.min(totalSamples, start + hopSize);
      let sumSq = 0;
      const step = 4;
      let count = 0;
      for (let j = start; j < end; j += step) {
        const s = channelData[j];
        sumSq += s * s;
        count++;
      }
      const e = count > 0 ? Math.sqrt(sumSq / count) : 0;
      energies[f] = e;
      meanEnergy += e;
    }
    meanEnergy = frameCount > 0 ? meanEnergy / frameCount : 0;

    const localWindow = Math.max(6, Math.round(0.75 / 0.045)); // ~0.75s local baseline
    const candidates = [];
    let lastBeatTime = -minBeatGap;

    for (let f = 2; f < frameCount - 2; f++) {
      const curr = energies[f];
      const prev = energies[f - 1];
      const next = energies[f + 1];

      // Must be a local peak with meaningful amplitude above floor
      if (curr < prev || curr < next || curr < meanEnergy * 0.92) continue;

      const winStart = Math.max(0, f - localWindow);
      const winEnd = Math.min(frameCount, f + localWindow);
      let winSum = 0;
      for (let k = winStart; k < winEnd; k++) winSum += energies[k];
      const localAvg = winSum / Math.max(1, winEnd - winStart);

      if (curr > localAvg * 1.38) {
        const t = (f * hopSize) / sampleRate;
        const strength = curr / Math.max(0.0001, localAvg);
        if (t - lastBeatTime >= minBeatGap && t > 0.12 && t < duration - 0.15) {
          candidates.push({ time: Number(t.toFixed(2)), strength });
          lastBeatTime = t;
        }
      }
    }

    // Keep the most salient beats if very long audio exceeds maxBeats
    const beats =
      candidates.length > maxBeats
        ? candidates
            .sort((a, b) => b.strength - a.strength)
            .slice(0, maxBeats)
            .map((b) => b.time)
            .sort((a, b) => a - b)
        : candidates.map((b) => b.time);

    return { peaks, beats, duration };
  } finally {
    await ctx.close().catch(() => {});
  }
}
