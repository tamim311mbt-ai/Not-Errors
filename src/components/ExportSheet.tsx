import { useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  ImageDown,
  RotateCcw,
  X,
} from 'lucide-react';
import {
  detectExportCapabilities,
  exportSingleCardPng,
  exportVideoReel,
  triggerBlobDownload,
} from '../engine/videoExporter.js';
import { formatTimecode } from '../engine/textParser.js';

interface ExportSheetProps {
  mode?: 'video' | 'card';
  totalDuration: number;
  currentTime: number;
  hasCustomAudio: boolean;
  audioUrl: string | null;
  renderOptions: Record<string, any>;
  onBeforeExport?: () => void;
}

interface ExportProgress {
  phase: string;
  percent: number;
  currentTime: number;
  totalTime: number;
  engine: string;
}

export function ExportSheet({
  mode = 'video',
  totalDuration,
  currentTime,
  hasCustomAudio,
  audioUrl,
  renderOptions,
  onBeforeExport,
}: ExportSheetProps) {
  const caps = useMemo(() => detectExportCapabilities(), []);

  const [resolution, setResolution] = useState<'1080' | '720'>('1080');
  const [fps, setFps] = useState<24 | 30>(30);
  const [useFallback, setUseFallback] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const [lastResult, setLastResult] = useState<{
    blob: Blob;
    filename: string;
    engine: string;
    sizeMb: string;
  } | null>(null);
  const [pngBusy, setPngBusy] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  const handleStartExport = async () => {
    setErrorMsg('');
    setLastResult(null);
    onBeforeExport?.();

    const width = resolution === '1080' ? 1080 : 720;
    const height = resolution === '1080' ? 1920 : 1280;

    const controller = new AbortController();
    abortRef.current = controller;
    setIsExporting(true);
    setProgress({
      phase: 'এনকোডার প্রস্তুত হচ্ছে…',
      percent: 1,
      currentTime: 0,
      totalTime: totalDuration,
      engine: caps.hasWebCodecs && !useFallback ? 'WebCodecs MP4' : 'MediaRecorder ফলব্যাক',
    });

    try {
      const result = await exportVideoReel({
        width,
        height,
        fps,
        totalDuration,
        audioUrl,
        renderOptions,
        forceFallback: useFallback,
        signal: controller.signal,
        onProgress: (p: ExportProgress) => setProgress(p),
      });

      const stamp = new Date().toISOString().slice(11, 19).replace(/:/g, '');
      const filename = `not-errors-${resolution}p-${stamp}.${result.extension}`;
      triggerBlobDownload(result.blob, filename);

      setLastResult({
        blob: result.blob,
        filename,
        engine: result.engine,
        sizeMb: (result.blob.size / (1024 * 1024)).toFixed(1),
      });
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setErrorMsg('এক্সপোর্ট বাতিল করা হয়েছে।');
      } else {
        setErrorMsg(
          err?.message || 'এই ব্রাউজারে এক্সপোর্ট ব্যর্থ হয়েছে। ৭২০p অথবা PNG কার্ড চেষ্টা করুন।'
        );
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleExportPng = async () => {
    setErrorMsg('');
    setPngBusy(true);
    try {
      await exportSingleCardPng(renderOptions, currentTime, 'not-errors-card.png', {
        width: 1080,
        height: 1080,
      });
    } catch (err: any) {
      setErrorMsg(err?.message || 'PNG কার্ড তৈরি করা যায়নি।');
    } finally {
      setPngBusy(false);
    }
  };

  const estFrames = Math.ceil(totalDuration * fps);

  if (mode === 'card') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 md:px-6 py-4 md:py-5 space-y-5">
        <div className="p-4 rounded-2xl bg-[#FAF9F4] border border-[#254336]/12 space-y-2">
          <div className="text-sm font-semibold text-[#254336]">স্ট্যাটিক PNG কার্ড এক্সপোর্ট</div>
          <p className="text-xs text-[#162920]/70 leading-relaxed">
            আপনার বর্তমান ১:১ স্কয়ার কার্ড ডিজাইনটি উচ্চ-রেজোলিউশন (1080×1080) PNG ইমেজ হিসেবে ডাউনলোড করুন।
          </p>
          <div className="flex items-center justify-between pt-2 text-xs text-[#254336] font-semibold font-mono-time">
            <span>1080 × 1080 px</span>
            <span>{renderOptions?.fontFamily || 'Anek Bangla'}</span>
          </div>
        </div>

        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {errorMsg}
          </div>
        )}

        <button
          type="button"
          onClick={handleExportPng}
          disabled={pngBusy}
          className="w-full h-12 rounded-xl bg-[#254336] hover:bg-[#1b3128] active:scale-[0.98] disabled:opacity-45 text-[#F7F5E8] font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
        >
          <ImageDown className="w-4 h-4 text-[#D9D28B]" />
          {pngBusy ? 'PNG কার্ড তৈরি হচ্ছে…' : 'PNG কার্ড ডাউনলোড করুন'}
        </button>

        <p className="text-xs text-[#162920]/55 text-center leading-relaxed">
          MP4 রিল এক্সপোর্ট করতে উপরের <strong className="text-[#254336]">ভিডিও</strong> মোডে যান।
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 md:px-6 py-4 md:py-5 space-y-5">
      {/* Summary row */}
      <div className="flex items-center justify-between py-1 text-xs">
        <span className="text-[#162920]/70">
          {formatTimecode(totalDuration, false)} ভিডিও · {hasCustomAudio ? 'অডিওসহ' : 'অডিও ছাড়া'}
        </span>
        <span className="text-[#254336] font-semibold font-mono-time">
          {estFrames} ফ্রেম
        </span>
      </div>

      {/* Browser compatibility notice */}
      {(caps.isOlderWebView || !caps.hasWebCodecs) && (
        <div className="p-3 rounded-xl bg-[#D9D28B]/20 border border-[#D9D28B]/60 flex items-start gap-2.5 text-xs text-[#162920] leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-[#254336] shrink-0 mt-0.5" />
          <div>
            {caps.isOlderWebView
              ? 'ইন-অ্যাপ ব্রাউজার শনাক্ত হয়েছে। দ্রুত হার্ডওয়্যার MP4 এক্সপোর্টের জন্য Chrome বা Safari ব্যবহার করুন।'
              : 'এই ব্রাউজারে WebCodecs নেই। স্বয়ংক্রিয়ভাবে MediaRecorder ফলব্যাক অথবা PNG কার্ড ব্যবহার হবে।'}
          </div>
        </div>
      )}

      {/* Export Options */}
      <section className="space-y-4">
        <div className="space-y-2">
          <label className="text-sm font-semibold text-[#254336] block">রেজোলিউশন (৯:১৬)</label>
          <div className="grid grid-cols-2 gap-2">
            {([
              { id: '1080', label: '1080 × 1920', hint: 'ফুল এইচডি রিল' },
              { id: '720', label: '720 × 1280', hint: 'মোবাইলে দ্রুত রেন্ডার' },
            ] as const).map((opt) => (
              <button
                key={opt.id}
                type="button"
                disabled={isExporting}
                onClick={() => setResolution(opt.id)}
                className={`px-3 py-2.5 rounded-xl border text-left transition-colors ${
                  resolution === opt.id
                    ? 'bg-[#D9D28B]/26 border-[#254336]/40 shadow-2xs'
                    : 'bg-[#FAF9F4] border-[#254336]/12 hover:bg-[#D9D28B]/14 hover:border-[#254336]/30'
                }`}
              >
                <div className={`text-xs font-bold font-mono-time ${resolution === opt.id ? 'text-[#254336]' : 'text-[#162920]'}`}>
                  {opt.label}
                </div>
                <div className="text-xs text-[#162920]/60 mt-0.5">{opt.hint}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-semibold text-[#254336] block">ফ্রেম রেট</label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#FAF9F4] border border-[#254336]/12">
            {([30, 24] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                disabled={isExporting}
                onClick={() => setFps(rate)}
                className={`h-9 rounded-lg text-xs transition-colors whitespace-nowrap ${
                  fps === rate
                    ? 'bg-[#254336] text-[#F7F5E8] font-bold shadow-2xs'
                    : 'text-[#162920]/75 hover:text-[#254336] hover:bg-[#D9D28B]/18 font-medium'
                }`}
              >
                {rate} fps {rate === 24 ? '(সিনেমাটিক)' : '(মসৃণ)'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-1 gap-2">
          <div>
            <div className="text-[#162920] font-semibold">এনকোডিং ইঞ্জিন</div>
            <div className="text-xs text-[#162920]/60 mt-0.5">
              {caps.hasWebCodecs && !useFallback
                ? 'mp4-muxer + WebCodecs (H.264 / AAC)'
                : 'MediaRecorder ফলব্যাক (রিয়েল-টাইম)'}
            </div>
          </div>
          {caps.hasWebCodecs && caps.hasMediaRecorder && (
            <button
              type="button"
              disabled={isExporting}
              onClick={() => setUseFallback(!useFallback)}
              className="text-xs font-semibold text-[#254336] hover:underline whitespace-nowrap"
            >
              {useFallback ? 'WebCodecs নিন' : 'ফলব্যাক নিন'}
            </button>
          )}
        </div>
      </section>

      {/* Live Export Progress */}
      {isExporting && progress && (
        <div className="p-4 rounded-2xl bg-[#FAF9F4] border border-[#254336]/15 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#162920] truncate">{progress.phase}</span>
            <span className="font-mono-time text-[#254336] font-bold shrink-0 ml-2">
              {progress.percent}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#254336]/14 overflow-hidden">
            <div
              className="h-full bg-[#254336] transition-all duration-150"
              style={{ width: `${Math.max(2, progress.percent)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-[#162920]/65">
            <span>{progress.engine}</span>
            <button
              type="button"
              onClick={handleCancel}
              className="text-red-600 hover:text-red-700 font-semibold flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              বাতিল করুন
            </button>
          </div>
        </div>
      )}

      {/* Error Message with Retry */}
      {errorMsg && !isExporting && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-xs text-red-700">
          <span className="leading-relaxed">{errorMsg}</span>
          <button
            type="button"
            onClick={handleStartExport}
            className="px-2.5 h-8 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            আবার চেষ্টা
          </button>
        </div>
      )}

      {/* Completed Result */}
      {lastResult && !isExporting && (
        <div className="p-4 rounded-2xl bg-[#D9D28B]/24 border border-[#254336]/25 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#254336]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            এক্সপোর্ট সম্পন্ন ({lastResult.sizeMb} MB)
          </div>
          <p className="text-xs text-[#162920]/70">{lastResult.engine}</p>
          <button
            type="button"
            onClick={() => triggerBlobDownload(lastResult.blob, lastResult.filename)}
            className="w-full h-10 rounded-xl bg-[#254336] hover:bg-[#1b3128] text-[#F7F5E8] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
          >
            <Download className="w-3.5 h-3.5 text-[#D9D28B]" />
            আবার ডাউনলোড করুন
          </button>
        </div>
      )}

      {/* Primary Action CTAs */}
      <div className="space-y-2.5 pt-1 pb-2">
        <button
          type="button"
          onClick={handleStartExport}
          disabled={isExporting || (!caps.hasWebCodecs && !caps.hasMediaRecorder)}
          className="w-full h-12 rounded-xl bg-[#254336] hover:bg-[#1b3128] active:scale-[0.98] disabled:opacity-45 text-[#F7F5E8] font-bold text-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D28B] transition-all shadow-sm"
        >
          <Film className="w-4 h-4 text-[#D9D28B]" />
          {isExporting ? 'ভিডিও এক্সপোর্ট হচ্ছে…' : 'MP4 এক্সপোর্ট করুন'}
        </button>

        <button
          type="button"
          onClick={handleExportPng}
          disabled={pngBusy || isExporting}
          className="w-full h-11 rounded-xl bg-[#FAF9F4] hover:bg-[#D9D28B]/20 border border-[#254336]/18 text-[#254336] font-semibold text-xs flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#254336] transition-colors"
        >
          <ImageDown className="w-4 h-4 text-[#254336]" />
          {pngBusy ? 'PNG সেভ হচ্ছে…' : 'বর্তমান ফ্রেম PNG কার্ড হিসেবে সেভ করুন'}
        </button>
      </div>
    </div>
  );
}
