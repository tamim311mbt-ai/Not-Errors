import { useRef, useState } from 'react';
import { Activity, Magnet, Minus, Plus, SkipBack, SkipForward } from 'lucide-react';
import { formatTimecode } from '../engine/textParser.js';

interface TimedCueSummary {
  id: string;
  plainText: string;
  start: number | null;
  end: number | null;
}

interface WaveformTimelineProps {
  peaks: number[];
  beats: number[];
  isAnalyzing: boolean;
  hasCustomAudio: boolean;
  cues: TimedCueSummary[];
  activeCueIndex: number;
  currentTime: number;
  totalDuration: number;
  onSeek: (time: number) => void;
  onNudgeCue: (index: number, delta: number) => void;
  onSnapCueToTime?: (index: number, targetTime: number) => void;
  compact?: boolean;
}

export function WaveformTimeline({
  peaks,
  beats,
  isAnalyzing,
  hasCustomAudio,
  cues,
  activeCueIndex,
  currentTime,
  totalDuration,
  onSeek,
  onNudgeCue,
  onSnapCueToTime,
  compact = false,
}: WaveformTimelineProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [dragging, setDragging] = useState(false);

  const safeTotal = Math.max(0.5, totalDuration || 1);
  const playheadPct = Math.max(0, Math.min(100, (currentTime / safeTotal) * 100));
  const activeCue =
    activeCueIndex >= 0 && activeCueIndex < cues.length ? cues[activeCueIndex] : null;
  const activeCueHasTime =
    activeCue &&
    typeof activeCue.start === 'number' &&
    typeof activeCue.end === 'number' &&
    activeCue.end > activeCue.start;

  // Find nearest beat marker to the active cue start (for optional one-tap beat snap)
  let nearestBeat: number | null = null;
  if (activeCueHasTime && activeCue?.start !== null && beats.length > 0) {
    let bestDist = 0.65;
    for (const b of beats) {
      const dist = Math.abs(b - activeCue.start);
      if (dist < bestDist && dist > 0.03) {
        bestDist = dist;
        nearestBeat = b;
      }
    }
  }

  const seekFromClientX = (clientX: number) => {
    const el = trackRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / Math.max(1, rect.width)));
    onSeek(Number((ratio * safeTotal).toFixed(3)));
  };

  const jumpBeat = (dir: -1 | 1) => {
    if (!beats.length) return;
    if (dir === -1) {
      const prev = [...beats].reverse().find((b) => b < currentTime - 0.12);
      onSeek(prev !== undefined ? prev : 0);
    } else {
      const next = beats.find((b) => b > currentTime + 0.12);
      onSeek(next !== undefined ? next : Math.max(0, safeTotal - 0.1));
    }
  };

  // Fallback decorative ruler bars when audio waveform isn't uploaded yet
  const displayBars = peaks.length > 0 ? peaks : [];

  return (
    <div
      className={`rounded-xl border border-[#157A7A]/12 bg-[#F4F9F9] ${
        compact ? 'p-2.5 space-y-2' : 'p-3 space-y-2.5'
      }`}
    >
      {/* Header Row */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          <Activity className="w-3.5 h-3.5 text-[#157A7A] shrink-0" />
          <span className="text-xs font-semibold text-[#157A7A] truncate">
            ওয়েভফর্ম ও বিট মার্কার
          </span>
          {isAnalyzing && (
            <span className="text-[10px] text-[#157A7A]/70 whitespace-nowrap">
              বিশ্লেষণ হচ্ছে…
            </span>
          )}
          {!isAnalyzing && hasCustomAudio && beats.length > 0 && (
            <span className="text-[10px] font-semibold text-[#157A7A] bg-[#157A7A]/12 px-1.5 py-0.5 rounded-md whitespace-nowrap font-mono-time">
              {beats.length} বিট
            </span>
          )}
        </div>

        {/* Beat Jump Buttons */}
        {beats.length > 0 && (
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => jumpBeat(-1)}
              aria-label="আগের বিটে যান"
              title="আগের বিট"
              className="w-6 h-6 rounded-md bg-[#FFFFFF] hover:bg-[#157A7A]/10 border border-[#157A7A]/15 text-[#157A7A] flex items-center justify-center transition-colors"
            >
              <SkipBack className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={() => jumpBeat(1)}
              aria-label="পরের বিটে যান"
              title="পরের বিট"
              className="w-6 h-6 rounded-md bg-[#FFFFFF] hover:bg-[#157A7A]/10 border border-[#157A7A]/15 text-[#157A7A] flex items-center justify-center transition-colors"
            >
              <SkipForward className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      {/* Interactive Waveform + Cue Segments + Beat Marker Track */}
      <div
        ref={trackRef}
        role="slider"
        tabIndex={0}
        aria-label="ওয়েভফর্ম টাইমলাইন স্ক্রাবার"
        aria-valuemin={0}
        aria-valuemax={Number(safeTotal.toFixed(1))}
        aria-valuenow={Number(currentTime.toFixed(1))}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          seekFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (dragging) seekFromClientX(e.clientX);
        }}
        onPointerUp={() => setDragging(false)}
        onPointerCancel={() => setDragging(false)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            onSeek(Math.max(0, currentTime - 0.2));
          } else if (e.key === 'ArrowRight') {
            e.preventDefault();
            onSeek(Math.min(safeTotal, currentTime + 0.2));
          }
        }}
        className={`relative w-full rounded-lg bg-[#FFFFFF] border border-[#157A7A]/15 overflow-hidden cursor-ew-resize select-none touch-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] ${
          compact ? 'h-12' : 'h-16'
        }`}
      >
        {/* Timed Cue Blocks Layer */}
        {cues.map((cue, idx) => {
          if (
            typeof cue.start !== 'number' ||
            typeof cue.end !== 'number' ||
            cue.end <= cue.start
          ) {
            return null;
          }
          const leftPct = (cue.start / safeTotal) * 100;
          const widthPct = Math.max(0.3, ((cue.end - cue.start) / safeTotal) * 100);
          const isActive = idx === activeCueIndex;
          return (
            <div
              key={cue.id}
              style={{ left: `${leftPct}%`, width: `${widthPct}%` }}
              className={`absolute inset-y-0 border-r border-[#157A7A]/12 transition-colors pointer-events-none ${
                isActive ? 'bg-[#157A7A]/16' : 'bg-[#157A7A]/5'
              }`}
            />
          );
        })}

        {/* Audio Waveform Bars */}
        {displayBars.length > 0 ? (
          <div className="absolute inset-x-0 inset-y-1.5 flex items-center justify-between gap-[1px] px-1 pointer-events-none">
            {displayBars.map((amp, idx) => {
              const barPct = (idx / Math.max(1, displayBars.length - 1)) * 100;
              const passed = barPct <= playheadPct;
              const hPct = Math.max(12, Math.round(amp * 92));
              return (
                <div
                  key={idx}
                  style={{ height: `${hPct}%` }}
                  className={`flex-1 rounded-full transition-colors ${
                    passed ? 'bg-[#157A7A]' : 'bg-[#157A7A]/25'
                  }`}
                />
              );
            })}
          </div>
        ) : (
          <div className="absolute inset-0 flex items-center justify-center px-2 pointer-events-none">
            <span className="text-[11px] text-[#0F2929]/45 text-center truncate">
              {hasCustomAudio
                ? 'ওয়েভফর্ম প্রস্তুত হচ্ছে…'
                : 'ভয়েসওভার অডিও আপলোড করলে ওয়েভফর্ম ও বিট মার্কার দেখা যাবে'}
            </span>
          </div>
        )}

        {/* Rhythmic Beat Markers */}
        {beats.map((b, idx) => {
          const pct = (b / safeTotal) * 100;
          if (pct < 0 || pct > 100) return null;
          return (
            <div
              key={`${b}-${idx}`}
              style={{ left: `${pct}%` }}
              className="absolute top-0 bottom-0 w-[1.5px] -translate-x-1/2 pointer-events-none"
            >
              <div className="w-full h-full bg-[#157A7A]/45" />
              <div className="absolute top-0 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rotate-45 bg-[#157A7A]" />
            </div>
          );
        })}

        {/* Active Playhead Needle */}
        <div
          style={{ left: `${playheadPct}%` }}
          className="absolute inset-y-0 w-[2px] bg-[#157A7A] shadow-[0_0_6px_rgba(21,122,122,0.35)] -translate-x-1/2 pointer-events-none z-10"
        >
          <div className="w-2.5 h-2.5 rounded-full bg-[#157A7A] border border-[#FFFFFF] -ml-[4px] -mt-[2px]" />
        </div>
      </div>

      {/* Quick Fine-Tune Nudge Controls (-0.2s / +0.2s) for Active Chunk */}
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {activeCueHasTime && activeCue ? (
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="text-[11px] font-mono-time text-[#157A7A] font-semibold shrink-0">
                {formatTimecode(activeCue.start, true)}
              </span>
              <span className="text-[11px] text-[#0F2929]/80 truncate">
                {activeCue.plainText}
              </span>
            </div>
          ) : (
            <span className="text-[11px] text-[#0F2929]/55 truncate block">
              {formatTimecode(currentTime, true)} · নাজ করতে সক্রিয় লাইনে যান
            </span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {nearestBeat !== null && onSnapCueToTime && activeCueHasTime && (
            <button
              type="button"
              onClick={() => onSnapCueToTime(activeCueIndex, nearestBeat!)}
              title={`বিটে স্ন্যাপ করুন (${formatTimecode(nearestBeat, true)})`}
              className="h-7 px-2 rounded-lg bg-[#157A7A]/12 hover:bg-[#157A7A]/20 border border-[#157A7A]/25 text-[11px] font-semibold text-[#157A7A] flex items-center gap-1 transition-colors whitespace-nowrap"
            >
              <Magnet className="w-3 h-3" />
              বিট
            </button>
          )}
          <button
            type="button"
            disabled={!activeCueHasTime}
            onClick={() => onNudgeCue(activeCueIndex, -0.2)}
            aria-label="সক্রিয় অংশ ০.২ সেকেন্ড এগিয়ে নিন"
            className="h-7 px-2 rounded-lg bg-[#FFFFFF] hover:bg-[#157A7A]/10 border border-[#157A7A]/15 disabled:opacity-35 text-[11px] font-semibold text-[#0F2929] flex items-center gap-0.5 transition-colors whitespace-nowrap font-mono-time"
          >
            <Minus className="w-3 h-3 text-[#157A7A]" />
            0.2s
          </button>
          <button
            type="button"
            disabled={!activeCueHasTime}
            onClick={() => onNudgeCue(activeCueIndex, 0.2)}
            aria-label="সক্রিয় অংশ ০.২ সেকেন্ড পিছিয়ে নিন"
            className="h-7 px-2 rounded-lg bg-[#FFFFFF] hover:bg-[#157A7A]/10 border border-[#157A7A]/15 disabled:opacity-35 text-[11px] font-semibold text-[#0F2929] flex items-center gap-0.5 transition-colors whitespace-nowrap font-mono-time"
          >
            <Plus className="w-3 h-3 text-[#157A7A]" />
            0.2s
          </button>
        </div>
      </div>
    </div>
  );
}
