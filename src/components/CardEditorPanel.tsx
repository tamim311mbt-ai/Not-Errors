import { useMemo } from 'react';
import { ImageDown, Sparkles, Eraser } from 'lucide-react';
import { parseLineTokens } from '../engine/textParser.js';

interface CardEditorPanelProps {
  kickerText: string;
  script: string;
  watermarkText: string;
  autoKeywords: boolean;
  onChangeKicker: (v: string) => void;
  onChangeScript: (v: string) => void;
  onChangeWatermark: (v: string) => void;
  onToggleAutoKeywords: (v: boolean) => void;
  onQuickPng: () => void;
}

/**
 * Toggle highlight status of a specific word on a specific line while preserving
 * line breaks and cleanly merging adjacent `*word*` markers into `*multi word*`.
 */
function toggleWordHighlightInScript(script: string, lineIdx: number, wordIdx: number): string {
  const lines = script.split('\n');
  if (lineIdx < 0 || lineIdx >= lines.length) return script;

  const tokens = parseLineTokens(lines[lineIdx]);
  if (wordIdx < 0 || wordIdx >= tokens.length) return script;

  const updated = tokens.map((tk, idx) =>
    idx === wordIdx ? { ...tk, highlight: !tk.highlight } : tk
  );

  // Serialize back merging consecutive highlighted tokens inside one `*...*` span
  const parts: string[] = [];
  let hlBuffer: string[] = [];

  const flushHl = () => {
    if (hlBuffer.length > 0) {
      parts.push(`*${hlBuffer.join(' ')}*`);
      hlBuffer = [];
    }
  };

  for (const tk of updated) {
    if (tk.highlight) {
      hlBuffer.push(tk.text);
    } else {
      flushHl();
      parts.push(tk.text);
    }
  }
  flushHl();

  lines[lineIdx] = parts.join(' ');
  return lines.join('\n');
}

function clearAllHighlights(script: string): string {
  return script.replace(/\*/g, '');
}

export function CardEditorPanel({
  kickerText,
  script,
  watermarkText,
  autoKeywords,
  onChangeKicker,
  onChangeScript,
  onChangeWatermark,
  onToggleAutoKeywords,
  onQuickPng,
}: CardEditorPanelProps) {
  const parsedLines = useMemo(() => {
    return script.split('\n').map((line, lineIdx) => ({
      lineIdx,
      raw: line,
      tokens: parseLineTokens(line),
    }));
  }, [script]);

  const totalWords = useMemo(
    () => parsedLines.reduce((sum, l) => sum + l.tokens.length, 0),
    [parsedLines]
  );

  const manualHighlightCount = useMemo(
    () =>
      parsedLines.reduce(
        (sum, l) => sum + l.tokens.filter((t) => t.highlight).length,
        0
      ),
    [parsedLines]
  );

  const nonEmptyLines = useMemo(
    () => parsedLines.filter((l) => l.tokens.length > 0),
    [parsedLines]
  );

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 md:px-6 py-4 md:py-5 space-y-5">
      {/* Live Card Summary Strip */}
      <div className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#D9D28B]/16 border border-[#D9D28B]/55 text-xs">
        <div className="text-[#162920] truncate">
          কার্ড লাইভ প্রিভিউ · <span className="text-[#254336] font-bold">{totalWords} টি শব্দ</span>
        </div>
        <button
          type="button"
          onClick={onQuickPng}
          className="h-8 px-3 rounded-lg bg-[#254336] hover:bg-[#1b3128] text-[#F7F5E8] font-bold text-xs flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 shadow-2xs"
        >
          <ImageDown className="w-3.5 h-3.5 text-[#D9D28B]" />
          PNG সেভ
        </button>
      </div>

      {/* Badge / Heading */}
      <section className="space-y-2">
        <label htmlFor="card-badge-input" className="text-sm font-semibold text-[#254336] block">
          ব্যাচ / শিরোনাম
        </label>
        <input
          id="card-badge-input"
          type="text"
          value={kickerText}
          onChange={(e) => onChangeKicker(e.target.value)}
          placeholder="যেমন: আজকের ভাবনা"
          className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F4] border border-[#254336]/15 text-sm text-[#162920] placeholder:text-[#162920]/40 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#254336] transition-colors"
        />
        <p className="text-xs text-[#162920]/55">
          কার্ডের মূল লেখার উপরে ছোট শিরোনাম হিসেবে দেখাবে (ফাঁকা রাখলে লুকানো থাকবে)।
        </p>
      </section>

      {/* Main Quote Text */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <label htmlFor="card-quote-input" className="text-sm font-semibold text-[#254336]">
            মূল উদ্ধৃতি / কার্ডের লেখা
          </label>
          <span className="text-xs text-[#254336]/75 font-medium whitespace-nowrap">
            {nonEmptyLines.length} লাইন
          </span>
        </div>
        <textarea
          id="card-quote-input"
          rows={4}
          value={script}
          onChange={(e) => onChangeScript(e.target.value)}
          placeholder="এখানে আপনার বাংলা উদ্ধৃতি বা কার্ডের লেখা লিখুন..."
          className="w-full px-3.5 py-3 rounded-xl bg-[#FAF9F4] border border-[#254336]/15 text-sm leading-relaxed text-[#162920] placeholder:text-[#162920]/40 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#254336] resize-y transition-colors"
        />
      </section>

      {/* Highlight Word Toggle / Selector */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-1.5">
            <Sparkles className="w-4 h-4 text-[#254336]" />
            <h3 className="text-sm font-semibold text-[#254336]">হাইলাইট শব্দ নির্বাচন</h3>
          </div>
          <div className="flex items-center gap-2">
            {manualHighlightCount > 0 && (
              <button
                type="button"
                onClick={() => onChangeScript(clearAllHighlights(script))}
                className="text-xs text-[#162920]/65 hover:text-[#254336] font-medium flex items-center gap-1 whitespace-nowrap"
              >
                <Eraser className="w-3 h-3" />
                সব মুছুন
              </button>
            )}
            <button
              type="button"
              onClick={() => onToggleAutoKeywords(!autoKeywords)}
              className={`h-7 px-2.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                autoKeywords
                  ? 'bg-[#D9D28B]/30 border-[#254336]/30 text-[#254336]'
                  : 'bg-[#FAF9F4] border-[#254336]/15 text-[#162920]/65 hover:text-[#254336]'
              }`}
            >
              স্বয়ংক্রিয়: {autoKeywords ? 'চালু' : 'বন্ধ'}
            </button>
          </div>
        </div>

        <p className="text-xs text-[#162920]/60">
          যেকোনো শব্দে ট্যাপ করলে সেটি হাইলাইট হবে, আবার ট্যাপ করলে হাইলাইট সরে যাবে।
        </p>

        {nonEmptyLines.length === 0 ? (
          <div className="px-3.5 py-4 rounded-xl bg-[#FAF9F4] border border-dashed border-[#254336]/20 text-xs text-[#162920]/55 text-center">
            উপরে মূল উদ্ধৃতি লিখলে এখানে শব্দগুলো নির্বাচন করতে পারবেন।
          </div>
        ) : (
          <div className="p-3 rounded-xl bg-[#FAF9F4] border border-[#254336]/12 space-y-2.5">
            {nonEmptyLines.map((line) => (
              <div key={line.lineIdx} className="flex flex-wrap gap-1.5">
                {line.tokens.map((tk, idx) => (
                  <button
                    key={`${line.lineIdx}-${idx}-${tk.text}`}
                    type="button"
                    aria-pressed={tk.highlight}
                    onClick={() =>
                      onChangeScript(toggleWordHighlightInScript(script, line.lineIdx, idx))
                    }
                    className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                      tk.highlight
                        ? 'bg-[#254336] border-[#254336] text-[#F7F5E8] font-bold shadow-sm'
                        : 'bg-[#FFFFFF] border-[#254336]/15 text-[#162920] hover:bg-[#D9D28B]/20 hover:border-[#254336]/35'
                    }`}
                  >
                    {tk.text}
                  </button>
                ))}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Author / Footer Credit */}
      <section className="space-y-2 pb-2">
        <label htmlFor="card-author-input" className="text-sm font-semibold text-[#254336] block">
          লেখক / ফুটার ক্রেডিট
        </label>
        <input
          id="card-author-input"
          type="text"
          value={watermarkText}
          onChange={(e) => onChangeWatermark(e.target.value)}
          placeholder="যেমন: Not Errors"
          className="w-full h-11 px-3.5 rounded-xl bg-[#FAF9F4] border border-[#254336]/15 text-sm text-[#162920] placeholder:text-[#162920]/40 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#254336] transition-colors"
        />
        <p className="text-xs text-[#162920]/55">
          কার্ডের নিচে লেখকের নাম বা ব্র্যান্ড ক্রেডিট হিসেবে দেখাবে।
        </p>
      </section>
    </div>
  );
}
