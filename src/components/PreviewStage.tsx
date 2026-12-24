import type { RefObject } from 'react';
import { ImageDown, Pause, Play, RotateCcw } from 'lucide-react';
import { formatTimecode } from '../engine/textParser.js';

interface PreviewStageProps {
  canvasRef: RefObject<HTMLCanvasElement | null>;
  mode?: 'video' | 'card';
  isPlaying: boolean;
  currentTime: number;
  totalDuration: number;
  compact?: boolean;
  syncActive?: boolean;
  syncNextLineText?: string;
  onTogglePlay: () => void;
  onSeek: (t: number) => void;
  onRestart: () => void;
  onQuickPng: () => void;
  onStageTapSync?: () => void;
}

export function PreviewStage({
  canvasRef,
  mode = 'video',
  isPlaying,
  currentTime,
  totalDuration,
  compact = false,
  syncActive = false,
  syncNextLineText,
  onTogglePlay,
  onSeek,
  onRestart,
  onQuickPng,
  onStageTapSync,
}: PreviewStageProps) {
  const safeTotal = Math.max(0.5, totalDuration || 1);
  const isCardMode = mode === 'card';

  return (
    <div
      className={`flex flex-col items-center w-full shrink-0 md:flex-1 md:min-h-0 md:justify-between md:border-b-0 md:bg-transparent md:px-6 md:py-5 ${
        compact
          ? 'px-4 pt-2.5 pb-2 border-b border-[#254336]/10 bg-[#FAF9F4]'
          : 'flex-1 min-h-0 px-4 pt-3 pb-2 justify-between'
      }`}
    >
      {/* 9:16 Responsive Preview Canvas (kept continuously mounted across Card/Video switches) */}
      <div
        className={`relative flex items-center justify-center w-full min-h-0 [container-type:size] md:flex-1 md:h-auto md:max-h-none ${
          compact ? 'h-[28dvh] max-h-[250px]' : 'flex-1'
        }`}
      >
        <button
          type="button"
          onClick={() => {
            if (isCardMode) return;
            if (syncActive && onStageTapSync) {
              onStageTapSync();
            } else {
              onTogglePlay();
            }
          }}
          aria-label={
            isCardMode
              ? 'কার্ড প্রিভিউ ক্যানভাস'
              : syncActive
              ? 'পরবর্তী লাইন সিঙ্ক করতে ট্যাপ করুন'
              : isPlaying
              ? 'প্রিভিউ পজ করুন'
              : 'প্রিভিউ চালু করুন'
          }
          className={`relative rounded-2xl overflow-hidden bg-[#FFFFFF] border border-[#254336]/15 shadow-[0_18px_40px_-16px_rgba(37,67,54,0.28)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#254336] group ${
            isCardMode
              ? 'w-[min(100cqw,100cqh)] md:w-[min(100cqw,100cqh,80dvh)] aspect-square cursor-default'
              : 'w-[min(100cqw,calc(100cqh*9/16))] md:w-[min(100cqw,calc(100cqh*9/16),calc(82dvh*9/16))] aspect-[9/16] cursor-pointer'
          }`}
        >
          <canvas
            ref={canvasRef}
            width={isCardMode ? 1080 : 1080}
            height={isCardMode ? 1080 : 1920}
            className="w-full h-full block"
          />

          {/* Subtle play hint when paused (Video mode only) */}
          {!isCardMode && !isPlaying && !syncActive && (
            <div className="absolute inset-0 bg-[#162920]/12 flex items-center justify-center opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity duration-150">
              <div className="w-12 h-12 rounded-full bg-[#254336]/90 backdrop-blur-sm border border-[#D9D28B]/70 flex items-center justify-center shadow-lg">
                <Play className="w-5 h-5 text-[#F7F5E8] ml-0.5" fill="currentColor" />
              </div>
            </div>
          )}

          {/* Active Tap-to-Sync prompt overlay */}
          {!isCardMode && syncActive && (
            <div className="absolute inset-x-2 bottom-2 px-2.5 py-2 rounded-xl bg-[#254336] text-[#F7F5E8] text-center pointer-events-none shadow-lg border border-[#D9D28B]/50">
              <div className="text-[11px] font-bold">
                স্ক্রিনে ট্যাপ বা স্পেসবার চাপুন
              </div>
              {syncNextLineText && (
                <div className="text-xs font-semibold text-[#D9D28B] truncate mt-0.5">
                  পরের লাইন: {syncNextLineText}
                </div>
              )}
            </div>
          )}
        </button>
      </div>

      {/* Compact Transport Controls */}
      <div className={`w-full max-w-[380px] ${compact ? 'mt-2 md:mt-4' : 'mt-3 pb-1 md:mt-4 md:pb-0'} space-y-2.5`}>
        {isCardMode ? (
          <div className="flex items-center justify-between gap-2 pt-1">
            <div className="flex flex-col min-w-0">
              <span className="text-xs font-semibold text-[#162920] whitespace-nowrap">
                কার্ড প্রিভিউ (স্ট্যাটিক)
              </span>
              <span className="text-[11px] text-[#254336]/70 font-mono-time whitespace-nowrap">
                1:1 · 1080×1080
              </span>
            </div>
            <button
              type="button"
              onClick={onQuickPng}
              className="h-10 px-4 rounded-xl bg-[#254336] hover:bg-[#1b3128] active:scale-[0.98] text-[#F7F5E8] text-xs font-bold flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D28B] transition-all whitespace-nowrap shrink-0 shadow-sm"
            >
              <ImageDown className="w-3.5 h-3.5 text-[#D9D28B]" />
              PNG সেভ করুন
            </button>
          </div>
        ) : (
          <>
            {/* Scrubber */}
            <div className="flex items-center gap-2.5">
              <span className="text-[11px] text-[#254336] font-semibold font-mono-time w-10 shrink-0">
                {formatTimecode(currentTime, false)}
              </span>
              <input
                type="range"
                min={0}
                max={safeTotal}
                step={0.05}
                value={Math.min(currentTime, safeTotal)}
                onChange={(e) => onSeek(Number(e.target.value))}
                aria-label="টাইমলাইন সিঙ্ক বার"
                className="studio-range flex-1"
              />
              <span className="text-[11px] text-[#162920]/60 font-mono-time w-10 text-right shrink-0">
                {formatTimecode(safeTotal, false)}
              </span>
            </div>

            {/* Transport buttons row */}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={onRestart}
                  aria-label="শুরু থেকে চালান"
                  title="শুরু থেকে চালান"
                  className="w-10 h-10 rounded-xl bg-[#FFFFFF] hover:bg-[#D9D28B]/20 border border-[#254336]/15 text-[#254336] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#254336] transition-colors shrink-0 shadow-2xs"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={onTogglePlay}
                  className="h-10 px-4 rounded-xl bg-[#254336] hover:bg-[#1b3128] active:scale-[0.98] text-[#F7F5E8] font-bold text-xs flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D28B] transition-all whitespace-nowrap shrink-0 shadow-sm"
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5 text-[#D9D28B]" fill="currentColor" />
                      পজ করুন
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 text-[#D9D28B]" fill="currentColor" />
                      চালু করুন
                    </>
                  )}
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="text-[11px] text-[#162920]/55 font-mono-time hidden lg:inline whitespace-nowrap">
                  9:16 · 1080×1920
                </span>
                <button
                  type="button"
                  onClick={onQuickPng}
                  className="h-10 px-3 rounded-xl bg-[#FFFFFF] hover:bg-[#D9D28B]/20 border border-[#254336]/18 text-[#254336] text-xs font-semibold flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#254336] transition-colors whitespace-nowrap shrink-0 shadow-2xs"
                >
                  <ImageDown className="w-3.5 h-3.5 text-[#254336]" />
                  PNG কার্ড
                </button>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
