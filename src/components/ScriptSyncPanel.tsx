import { useRef, useState } from 'react';
import {
  FileAudio,
  FileCode2,
  Highlighter,
  Minus,
  Plus,
  RotateCcw,
  Trash2,
  Upload,
  Wand2,
  X,
} from 'lucide-react';
import { formatTimecode } from '../engine/textParser.js';
import { WaveformTimeline } from './WaveformTimeline';

interface CueItem {
  id: string;
  rawText: string;
  plainText: string;
  start: number | null;
  end: number | null;
  synced?: boolean;
  parentIndex?: number;
  subIndex?: number;
  subCount?: number;
}

interface ScriptSyncPanelProps {
  script: string;
  onChangeScript: (value: string) => void;
  cues: CueItem[];
  baseLineCount: number;
  activeCueIndex: number;
  currentTime: number;
  totalDuration: number;
  syncSource: 'none' | 'srt' | 'json' | 'tap' | 'auto';
  importedFileName: string | null;
  audioFileName: string | null;
  audioDuration: number;
  hasCustomAudio: boolean;
  waveformPeaks: number[];
  waveformBeats: number[];
  isAnalyzingWaveform: boolean;
  wordsPerScreen: number;
  onChangeWordsPerScreen: (count: number) => void;
  isSyncMode: boolean;
  tapCount: number;
  tapNextLineText?: string;
  isPlaying: boolean;
  onUploadAudio: (file: File) => void;
  onRemoveAudio: () => void;
  onImportTimestampsText: (rawText: string, filename?: string) => string | null;
  onClearImportedTimestamps: () => void;
  onStartTapSync: () => void;
  onRecordTap: () => void;
  onStopTapSync: () => void;
  onAutoSplit: () => void;
  onClearSync: () => void;
  onNudgeCue: (index: number, delta: number) => void;
  onSnapCueToTime: (index: number, targetTime: number) => void;
  onSeekToCue: (startTime: number) => void;
  onSeek: (time: number) => void;
}

export function ScriptSyncPanel({
  script,
  onChangeScript,
  cues,
  baseLineCount,
  activeCueIndex,
  currentTime,
  totalDuration,
  syncSource,
  importedFileName,
  audioFileName,
  audioDuration,
  hasCustomAudio,
  waveformPeaks,
  waveformBeats,
  isAnalyzingWaveform,
  wordsPerScreen,
  onChangeWordsPerScreen,
  isSyncMode,
  tapCount,
  tapNextLineText,
  isPlaying,
  onUploadAudio,
  onRemoveAudio,
  onImportTimestampsText,
  onClearImportedTimestamps,
  onStartTapSync,
  onRecordTap,
  onStopTapSync,
  onAutoSplit,
  onClearSync,
  onNudgeCue,
  onSnapCueToTime,
  onSeekToCue,
  onSeek,
}: ScriptSyncPanelProps) {
  const audioInputRef = useRef<HTMLInputElement>(null);
  const subsInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteValue, setPasteValue] = useState('');
  const [importError, setImportError] = useState('');

  const wrapSelectionWithAsterisks = () => {
    const el = textareaRef.current;
    if (!el) return;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    if (start === end) {
      const insert = '*হাইলাইট*';
      const next = script.slice(0, start) + insert + script.slice(end);
      onChangeScript(next);
      requestAnimationFrame(() => {
        el.focus();
        el.setSelectionRange(start + 1, start + insert.length - 1);
      });
      return;
    }
    const selected = script.slice(start, end);
    const wrapped = selected.startsWith('*') && selected.endsWith('*')
      ? selected.slice(1, -1)
      : `*${selected}*`;
    const next = script.slice(0, start) + wrapped + script.slice(end);
    onChangeScript(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(start, start + wrapped.length);
    });
  };

  const handleImportFile = async (file: File) => {
    setImportError('');
    try {
      const text = await file.text();
      const err = onImportTimestampsText(text, file.name);
      if (err) setImportError(err);
    } catch {
      setImportError('নির্বাচিত SRT/JSON ফাইলটি পড়া যায়নি।');
    }
  };

  const handleApplyPaste = () => {
    setImportError('');
    const err = onImportTimestampsText(pasteValue, '');
    if (err) {
      setImportError(err);
      return;
    }
    setPasteValue('');
    setPasteOpen(false);
  };

  const syncedCount = cues.filter(
    (c) => typeof c.start === 'number' && typeof c.end === 'number' && c.end > c.start
  ).length;

  const sourceLabel =
    syncSource === 'srt'
      ? `SRT · ${syncedCount} টি অংশ`
      : syncSource === 'json'
      ? `JSON · ${syncedCount} টি অংশ`
      : syncSource === 'tap'
      ? `ট্যাপ সিঙ্ক · ${tapCount} / ${baseLineCount} লাইন`
      : syncSource === 'auto'
      ? `স্বয়ংক্রিয় ভাগ · ${syncedCount} টি অংশ`
      : 'সিঙ্ক করা হয়নি (ফাঁকা)';

  const nextSyncLine = tapNextLineText || null;

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 md:px-6 py-4 md:py-5 space-y-5">
      {/* Primary Sync Source: SRT / JSON / TXT Import */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">
            SRT / TXT / JSON লোড করুন
          </h3>
          <span className="text-xs text-[#D9D28B] font-medium whitespace-nowrap">
            {sourceLabel}
          </span>
        </div>

        <input
          ref={subsInputRef}
          type="file"
          accept=".srt,.txt,.json,application/json,text/plain"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) handleImportFile(file);
            e.target.value = '';
          }}
        />

        {(syncSource === 'srt' || syncSource === 'json') ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#D9D28B]/14 border border-[#D9D28B]/40">
            <div className="flex items-center gap-2 min-w-0">
              <FileCode2 className="w-4 h-4 text-[#D9D28B] shrink-0" />
              <span className="text-xs text-[#F7F5E8] truncate">
                {importedFileName || `${syncSource.toUpperCase()} টাইমস্ট্যাম্প চালু আছে`}
              </span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => subsInputRef.current?.click()}
                className="px-2.5 h-8 rounded-lg text-xs font-medium text-[#D9D28B] hover:bg-[#1b3128]/50 transition-colors whitespace-nowrap"
              >
                বদলান
              </button>
              <button
                type="button"
                onClick={onClearImportedTimestamps}
                aria-label="ইমপোর্ট করা টাইমস্ট্যাম্প মুছুন"
                title="মুছুন"
                className="w-8 h-8 rounded-lg text-[#D9D28B]/80 hover:text-red-300 hover:bg-[#1b3128]/50 flex items-center justify-center transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => subsInputRef.current?.click()}
              className="h-11 rounded-xl bg-[#D9D28B] hover:bg-[#e5dfa0] text-[#254336] text-xs font-bold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              SRT/TXT লোড করুন
            </button>
            <button
              type="button"
              onClick={() => {
                setImportError('');
                setPasteOpen((v) => !v);
              }}
              className="h-11 rounded-xl bg-[#1b3128] hover:bg-[#162921] border border-[#365d4c] text-[#F7F5E8] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <FileCode2 className="w-3.5 h-3.5 text-[#D9D28B]" />
              পেস্ট করুন
            </button>
          </div>
        )}

        {pasteOpen && (
          <div className="space-y-2 p-3 rounded-xl bg-[#1b3128] border border-[#365d4c]">
            <div className="flex items-center justify-between">
              <span className="text-[11px] text-[#F7F5E8]/75">
                JSON <code className="text-[#D9D28B]">{'[{ id, start, end, text }]'}</code> অথবা SRT পেস্ট করুন
              </span>
              <button
                type="button"
                onClick={() => setPasteOpen(false)}
                aria-label="বন্ধ করুন"
                className="text-[#F7F5E8]/60 hover:text-[#F7F5E8]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <textarea
              value={pasteValue}
              onChange={(e) => setPasteValue(e.target.value)}
              rows={5}
              placeholder={`[\n  { "id": 1, "start": 0.5, "end": 2.8, "text": "প্রথম লাইন *হাইলাইট*" }\n]`}
              className="w-full rounded-lg bg-[#162921] border border-[#365d4c] p-2.5 text-xs font-mono-time text-[#F7F5E8] placeholder:text-[#F7F5E8]/40 focus:outline-none focus:border-[#D9D28B]"
            />
            <button
              type="button"
              onClick={handleApplyPaste}
              className="w-full h-9 rounded-lg bg-[#D9D28B] hover:bg-[#e5dfa0] text-[#254336] text-xs font-bold transition-colors"
            >
              টাইমস্ট্যাম্প যুক্ত করুন
            </button>
          </div>
        )}

        {importError && (
          <p className="text-xs text-red-300 leading-snug">{importError}</p>
        )}
      </section>

      {/* Audio Upload Row */}
      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">ভয়েসওভার অডিও</h3>
          {hasCustomAudio && (
            <span className="text-xs text-[#D9D28B] font-mono-time">
              {formatTimecode(audioDuration, true)}
            </span>
          )}
        </div>

        <input
          ref={audioInputRef}
          type="file"
          accept="audio/mpeg,audio/mp3,audio/wav,audio/x-wav,audio/m4a,audio/*"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onUploadAudio(file);
            e.target.value = '';
          }}
        />

        {hasCustomAudio ? (
          <div className="flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl bg-[#1b3128] border border-[#365d4c]">
            <div className="flex items-center gap-2.5 min-w-0">
              <FileAudio className="w-4 h-4 text-[#D9D28B] shrink-0" />
              <span className="text-xs text-[#F7F5E8] truncate">{audioFileName || 'অডিও লোড হয়েছে'}</span>
            </div>
            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => audioInputRef.current?.click()}
                className="px-2.5 h-8 rounded-lg text-xs font-medium text-[#D9D28B] hover:bg-[#254336] transition-colors whitespace-nowrap"
              >
                বদলান
              </button>
              <button
                type="button"
                onClick={onRemoveAudio}
                aria-label="অডিও মুছুন"
                title="অডিও মুছুন"
                className="w-8 h-8 rounded-lg text-[#F7F5E8]/60 hover:text-red-300 hover:bg-[#254336] flex items-center justify-center transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            onClick={() => audioInputRef.current?.click()}
            className="w-full h-11 rounded-xl bg-[#1b3128] hover:bg-[#162921] border border-dashed border-[#D9D28B]/40 text-xs font-medium text-[#F7F5E8]/85 flex items-center justify-center gap-2 transition-colors"
          >
            <FileAudio className="w-4 h-4 text-[#D9D28B]" />
            ভয়েসওভার আপলোড করুন (.mp3 / .wav)
          </button>
        )}
      </section>

      {/* Words Per Screen Control */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">স্ক্রিনে শব্দ সংখ্যা</h3>
          <span className="text-xs text-[#D9D28B] font-medium whitespace-nowrap">
            {wordsPerScreen === 0
              ? `পুরো লাইন · ${baseLineCount} টি`
              : `প্রতি অংশে ${wordsPerScreen} শব্দ · ${cues.length} অংশ`}
          </span>
        </div>
        <div className="grid grid-cols-5 gap-1.5 p-1 rounded-xl bg-[#1b3128] border border-[#365d4c]">
          {[
            { value: 1, label: '১' },
            { value: 2, label: '২' },
            { value: 3, label: '৩' },
            { value: 4, label: '৪' },
            { value: 0, label: 'পুরো লাইন' },
          ].map((opt) => {
            const active = wordsPerScreen === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => onChangeWordsPerScreen(opt.value)}
                className={`h-9 rounded-lg text-xs transition-colors whitespace-nowrap px-1 ${
                  active
                    ? 'bg-[#D9D28B] text-[#254336] font-bold'
                    : 'text-[#F7F5E8]/80 hover:text-[#F7F5E8] font-medium'
                }`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Waveform & Beat Marker Timeline + Active Nudge */}
      <section>
        <WaveformTimeline
          peaks={waveformPeaks}
          beats={waveformBeats}
          isAnalyzing={isAnalyzingWaveform}
          hasCustomAudio={hasCustomAudio}
          cues={cues}
          activeCueIndex={activeCueIndex}
          currentTime={currentTime}
          totalDuration={totalDuration}
          onSeek={onSeek}
          onNudgeCue={onNudgeCue}
          onSnapCueToTime={onSnapCueToTime}
        />
      </section>

      {/* Tap-to-Sync Controls */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">ট্যাপ করে সিঙ্ক করুন</h3>
          <button
            type="button"
            onClick={onClearSync}
            disabled={syncedCount === 0}
            className="text-xs text-[#F7F5E8]/60 hover:text-[#D9D28B] disabled:opacity-40 transition-colors whitespace-nowrap"
          >
            সব সময় মুছুন
          </button>
        </div>

        {!isSyncMode ? (
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onStartTapSync}
              disabled={baseLineCount === 0 && !script.trim()}
              className="h-11 rounded-xl bg-[#1b3128] hover:bg-[#162921] border border-[#D9D28B]/45 disabled:opacity-40 text-[#D9D28B] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              ট্যাপ করে সিঙ্ক করুন
            </button>
            <button
              type="button"
              onClick={onAutoSplit}
              disabled={!script.trim()}
              className="h-11 rounded-xl bg-[#1b3128] hover:bg-[#162921] border border-[#365d4c] disabled:opacity-40 text-[#F7F5E8] text-xs font-medium flex items-center justify-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <Wand2 className="w-3.5 h-3.5 text-[#D9D28B]" />
              স্বয়ংক্রিয় ভাগ
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            <button
              type="button"
              onClick={onRecordTap}
              disabled={tapCount >= baseLineCount}
              className="w-full h-14 rounded-2xl bg-[#D9D28B] hover:bg-[#e5dfa0] active:scale-[0.98] disabled:bg-[#1b3128] disabled:text-[#F7F5E8]/45 text-[#254336] font-bold text-sm flex flex-col items-center justify-center transition-all shadow-lg px-3"
            >
              <span>
                {tapCount >= baseLineCount
                  ? 'সব লাইন সিঙ্ক হয়েছে'
                  : `লাইন ${tapCount + 1}-এর জন্য ট্যাপ বা স্পেস চাপুন`}
              </span>
              {nextSyncLine && (
                <span className="text-xs font-medium opacity-85 truncate max-w-[95%]">
                  {nextSyncLine}
                </span>
              )}
            </button>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={onClearSync}
                className="h-9 px-3 rounded-lg bg-[#1b3128] hover:bg-[#162921] border border-[#365d4c] text-xs text-[#F7F5E8] flex items-center gap-1.5"
              >
                <RotateCcw className="w-3 h-3 text-[#D9D28B]" />
                ট্যাপ মুছুন
              </button>
              <span className="text-xs text-[#D9D28B]">
                {isPlaying ? 'লাইভ রেকর্ড হচ্ছে…' : 'পজ করা আছে'}
              </span>
              <button
                type="button"
                onClick={onStopTapSync}
                className="h-9 px-3.5 rounded-lg bg-[#D9D28B] hover:bg-[#e5dfa0] text-xs font-bold text-[#254336]"
              >
                সম্পন্ন
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Script Editor */}
      <section className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">
            স্ক্রিপ্ট (প্রতি লাইনে একটি বাক্য)
          </h3>
          <button
            type="button"
            onClick={wrapSelectionWithAsterisks}
            className="h-8 px-2.5 rounded-lg bg-[#1b3128] hover:bg-[#162921] border border-[#D9D28B]/40 text-xs font-medium text-[#D9D28B] flex items-center gap-1 whitespace-nowrap transition-colors"
          >
            <Highlighter className="w-3.5 h-3.5" />
            *হাইলাইট* দিন
          </button>
        </div>

        <textarea
          ref={textareaRef}
          value={script}
          onChange={(e) => onChangeScript(e.target.value)}
          rows={5}
          placeholder="প্রতিটি লাইনে একটি করে বাক্য লিখুন এবং বিশেষ শব্দে *তারকা* চিহ্ন দিন…"
          className="w-full rounded-xl bg-[#1b3128] border border-[#365d4c] p-3 text-sm text-[#F7F5E8] placeholder:text-[#F7F5E8]/45 leading-relaxed focus:outline-none focus:border-[#D9D28B] resize-y"
        />
        <p className="text-xs text-[#F7F5E8]/60 leading-relaxed">
          টাইমস্ট্যাম্প না থাকলে ক্যানভাস ফাঁকা থাকবে। SRT/TXT/JSON লোড করুন, ট্যাপ করে সিঙ্ক করুন অথবা স্বয়ংক্রিয় ভাগ চাপুন।
        </p>
      </section>

      {/* Timed Cue List */}
      <section className="space-y-2 pb-2">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">
            লাইনের তালিকা ({syncedCount} / {cues.length} সিঙ্কড)
          </h3>
          <span className="text-xs text-[#F7F5E8]/60">প্রিভিউ দেখতে লাইনে চাপুন</span>
        </div>

        <div className="divide-y divide-[#365d4c]/70 border border-[#365d4c] rounded-xl overflow-hidden bg-[#1b3128]/70">
          {cues.map((cue, idx) => {
            const isActive = idx === activeCueIndex;
            const isNextSync = isSyncMode && (cue.parentIndex ?? idx) === tapCount && (cue.subIndex ?? 0) === 0;
            const hasTime =
              typeof cue.start === 'number' &&
              typeof cue.end === 'number' &&
              cue.end > cue.start;
            return (
              <div
                key={cue.id}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                  isNextSync
                    ? 'bg-[#D9D28B]/20'
                    : isActive
                    ? 'bg-[#2e5243]'
                    : 'hover:bg-[#254336]/70'
                }`}
              >
                <button
                  type="button"
                  disabled={!hasTime}
                  onClick={() => {
                    if (hasTime && cue.start !== null) onSeekToCue(cue.start);
                  }}
                  className="flex-1 min-w-0 text-left disabled:opacity-65 disabled:cursor-default"
                >
                  <div className="flex items-center gap-2 text-[11px] font-mono-time">
                    <span className={isActive || isNextSync ? 'text-[#D9D28B] font-semibold' : 'text-[#F7F5E8]/55'}>
                      {String(idx + 1).padStart(2, '0')}
                    </span>
                    <span className={hasTime ? 'text-[#D9D28B]/85' : 'text-[#F7F5E8]/45 font-bangla'}>
                      {hasTime
                        ? `${formatTimecode(cue.start, true)} – ${formatTimecode(cue.end, true)}`
                        : 'সিঙ্ক হয়নি'}
                    </span>
                  </div>
                  <div className="text-xs text-[#F7F5E8] truncate mt-0.5">
                    {cue.plainText}
                  </div>
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={!hasTime}
                    onClick={() => onNudgeCue(idx, -0.2)}
                    aria-label={`লাইন ${idx + 1} ০.২ সেকেন্ড এগিয়ে নিন`}
                    title="০.২ সেকেন্ড আগে"
                    className="w-7 h-7 rounded-lg bg-[#254336] hover:bg-[#315847] border border-[#365d4c] disabled:opacity-30 text-[#F7F5E8] flex items-center justify-center transition-colors"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <button
                    type="button"
                    disabled={!hasTime}
                    onClick={() => onNudgeCue(idx, 0.2)}
                    aria-label={`লাইন ${idx + 1} ০.২ সেকেন্ড পিছিয়ে নিন`}
                    title="০.২ সেকেন্ড পরে"
                    className="w-7 h-7 rounded-lg bg-[#254336] hover:bg-[#315847] border border-[#365d4c] disabled:opacity-30 text-[#F7F5E8] flex items-center justify-center transition-colors"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
