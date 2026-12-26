import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Film,
  ImageDown,
  RotateCcw,
  Share2,
  X,
} from 'lucide-react';
import {
  detectExportCapabilities,
  exportVideoReel,
  renderSingleCardPngBlob,
  shareOrDownloadFile,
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
  onNotify?: (message: string) => void;
}

interface ExportProgress {
  phase: string;
  percent: number;
  currentTime: number;
  totalTime: number;
  engine: string;
}

interface ExportedVideoResult {
  blob: Blob;
  filename: string;
  mimeType: string;
  extension: string;
  engine: string;
  sizeMb: string;
  signature: string;
}

interface ExportedCardResult {
  blob: Blob;
  filename: string;
  signature: string;
}

function makeRenderSignature(
  renderOptions: Record<string, any>,
  extra: Record<string, any> = {}
) {
  try {
    const safeOpts: Record<string, any> = { ...renderOptions };
    delete safeOpts.customVideoEl;
    return JSON.stringify({ ...safeOpts, ...extra });
  } catch {
    return `${Date.now()}`;
  }
}

export function ExportSheet({
  mode = 'video',
  totalDuration,
  currentTime,
  hasCustomAudio,
  audioUrl,
  renderOptions,
  onBeforeExport,
  onNotify,
}: ExportSheetProps) {
  const caps = useMemo(() => detectExportCapabilities(), []);

  const [resolution, setResolution] = useState<'1080' | '720'>('1080');
  const [fps, setFps] = useState<24 | 30>(30);
  const [useFallback, setUseFallback] = useState(false);

  const [isExporting, setIsExporting] = useState(false);
  const [progress, setProgress] = useState<ExportProgress | null>(null);

  // Separate per-mode errors, cached outputs, and helper notices so Card & Video never bleed
  const [cardError, setCardError] = useState('');
  const [videoError, setVideoError] = useState('');
  const [cardShareHint, setCardShareHint] = useState('');
  const [videoShareHint, setVideoShareHint] = useState('');
  const [lastVideoResult, setLastVideoResult] = useState<ExportedVideoResult | null>(null);
  const [lastCardResult, setLastCardResult] = useState<ExportedCardResult | null>(null);

  const [pngBusy, setPngBusy] = useState(false);
  const [shareBusy, setShareBusy] = useState(false);

  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const currentCardSignature = useMemo(() => {
    if (mode !== 'card') return '';
    return makeRenderSignature(renderOptions, { mode: 'card', currentTime: Number(currentTime.toFixed(2)) });
  }, [mode, renderOptions, currentTime]);

  const currentVideoSignature = useMemo(
    () =>
      makeRenderSignature(renderOptions, {
        mode: 'video',
        resolution,
        fps,
        useFallback,
        totalDuration: Number(totalDuration.toFixed(2)),
        audioUrl: audioUrl || '',
      }),
    [renderOptions, resolution, fps, useFallback, totalDuration, audioUrl]
  );

  const notify = (msg: string) => {
    onNotify?.(msg);
  };

  const runVideoShare = async (result: ExportedVideoResult) => {
    const shareRes = await shareOrDownloadFile({
      blob: result.blob,
      filename: result.filename,
      mimeType: result.mimeType,
      title: 'The Errors',
    });

    if (shareRes.status === 'cancelled') {
      return;
    }

    if (shareRes.status === 'shared') {
      setVideoShareHint('');
      notify('শেয়ার মেনু খোলা হয়েছে।');
      return;
    }

    const msg =
      shareRes.reason === 'blocked'
        ? 'এই ব্রাউজারে সরাসরি শেয়ার আটকে গেছে—ভিডিও ডাউনলোড হয়েছে। ফোনের শেয়ার মেনু থেকে Facebook বেছে নিন (MP4 সবচেয়ে ভালো কাজ করে)।'
        : 'সরাসরি শেয়ার সাপোর্ট নেই—ভিডিও ডাউনলোড হয়েছে। ফোনের শেয়ার মেনু থেকে Facebook বেছে নিন (MP4 সবচেয়ে ভালো কাজ করে)।';
    setVideoShareHint(msg);
    notify(msg);
  };

  const runCardShare = async (blob: Blob, filename: string) => {
    const shareRes = await shareOrDownloadFile({
      blob,
      filename,
      mimeType: 'image/png',
      title: 'The Errors',
    });

    if (shareRes.status === 'cancelled') {
      return;
    }

    if (shareRes.status === 'shared') {
      setCardShareHint('');
      notify('শেয়ার মেনু খোলা হয়েছে।');
      return;
    }

    const msg =
      shareRes.reason === 'blocked'
        ? 'এই ব্রাউজারে সরাসরি শেয়ার আটকে গেছে—কার্ডটি ডাউনলোড হয়েছে। ফোনের শেয়ার মেনু থেকে Facebook বেছে নিন।'
        : 'সরাসরি শেয়ার সাপোর্ট নেই—কার্ডটি ডাউনলোড হয়েছে। ফোনের শেয়ার মেনু থেকে Facebook বেছে নিন।';
    setCardShareHint(msg);
    notify(msg);
  };

  const handleStartExport = async (intent: 'download' | 'share' = 'download') => {
    // If sharing and a matching video export is already ready, invoke Web Share immediately inside the click gesture
    if (
      intent === 'share' &&
      lastVideoResult &&
      lastVideoResult.signature === currentVideoSignature
    ) {
      setVideoError('');
      setShareBusy(true);
      try {
        await runVideoShare(lastVideoResult);
      } finally {
        setShareBusy(false);
      }
      return;
    }

    setVideoError('');
    setVideoShareHint('');
    setLastVideoResult(null);
    onBeforeExport?.();

    const width = resolution === '1080' ? 1080 : 720;
    const height = resolution === '1080' ? 1920 : 1280;
    const exportSignature = currentVideoSignature;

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

      const filename = `the-errors-video.${result.extension}`;
      const packed: ExportedVideoResult = {
        blob: result.blob,
        filename,
        mimeType: result.mimeType || (result.extension === 'mp4' ? 'video/mp4' : 'video/webm'),
        extension: result.extension,
        engine: result.engine,
        sizeMb: (result.blob.size / (1024 * 1024)).toFixed(1),
        signature: exportSignature,
      };
      setLastVideoResult(packed);

      if (intent === 'share') {
        setShareBusy(true);
        try {
          await runVideoShare(packed);
        } finally {
          setShareBusy(false);
        }
      } else {
        triggerBlobDownload(packed.blob, packed.filename);
        if (packed.extension === 'webm') {
          const note = 'ভিডিও WebM ফরম্যাটে ডাউনলোড হয়েছে। Facebook-এ শেয়ার করার জন্য MP4 সবচেয়ে ভালো কাজ করে।';
          setVideoShareHint(note);
          notify(note);
        } else {
          notify('MP4 ভিডিও ডাউনলোড হয়েছে।');
        }
      }
    } catch (err: any) {
      if (err?.name === 'AbortError') {
        setVideoError('এক্সপোর্ট বাতিল করা হয়েছে।');
      } else {
        setVideoError(
          err?.message || 'এই ব্রাউজারে এক্সপোর্ট ব্যর্থ হয়েছে। ৭২০p অথবা PNG কার্ড চেষ্টা করুন।'
        );
      }
    } finally {
      setIsExporting(false);
      abortRef.current = null;
    }
  };

  const handleShareLastVideo = async () => {
    if (!lastVideoResult) return;
    setVideoError('');
    setShareBusy(true);
    try {
      await runVideoShare(lastVideoResult);
    } finally {
      setShareBusy(false);
    }
  };

  const handleCancel = () => {
    abortRef.current?.abort();
  };

  const handleExportPng = async () => {
    const isCard = mode === 'card';
    const setErr = isCard ? setCardError : setVideoError;
    const filename = isCard ? 'the-errors-card.png' : 'the-errors-frame.png';
    const dims = isCard ? { width: 1080, height: 1080 } : { width: 1080, height: 1920 };

    setErr('');
    if (isCard) setCardShareHint('');
    setPngBusy(true);
    try {
      const blob = await renderSingleCardPngBlob(renderOptions, currentTime, dims);
      triggerBlobDownload(blob, filename);
      if (isCard) {
        setLastCardResult({ blob, filename, signature: currentCardSignature });
        notify('PNG কার্ড ডাউনলোড হয়েছে।');
      } else {
        notify('PNG ফ্রেম ডাউনলোড হয়েছে।');
      }
    } catch (err: any) {
      setErr(err?.message || 'PNG কার্ড তৈরি করা যায়নি।');
    } finally {
      setPngBusy(false);
    }
  };

  const handleShareCard = async () => {
    setCardError('');
    const filename = 'the-errors-card.png';

    // Prefer cached Blob if card hasn't changed so navigator.share stays inside the click gesture
    if (lastCardResult && lastCardResult.signature === currentCardSignature) {
      setShareBusy(true);
      try {
        await runCardShare(lastCardResult.blob, filename);
      } finally {
        setShareBusy(false);
      }
      return;
    }

    setShareBusy(true);
    try {
      const blob = await renderSingleCardPngBlob(renderOptions, currentTime, {
        width: 1080,
        height: 1080,
      });
      setLastCardResult({ blob, filename, signature: currentCardSignature });
      await runCardShare(blob, filename);
    } catch (err: any) {
      if (err?.name !== 'AbortError') {
        setCardError(err?.message || 'PNG কার্ড শেয়ার করা যায়নি।');
      }
    } finally {
      setShareBusy(false);
    }
  };

  const estFrames = Math.ceil(totalDuration * fps);

  if (mode === 'card') {
    return (
      <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 md:px-6 py-4 md:py-5 space-y-4">
        <div className="p-4 rounded-2xl bg-[#F4F9F9] border border-[#157A7A]/12 space-y-2">
          <div className="text-sm font-semibold text-[#157A7A]">স্ট্যাটিক PNG কার্ড এক্সপোর্ট</div>
          <p className="text-xs text-[#0F2929]/70 leading-relaxed">
            আপনার বর্তমান ১:১ স্কয়ার কার্ড ডিজাইনটি উচ্চ-রেজোলিউশন (1080×1080) PNG ইমেজ হিসেবে ডাউনলোড বা সরাসরি শেয়ার করুন।
          </p>
          <div className="flex items-center justify-between pt-2 text-xs text-[#157A7A] font-semibold font-mono-time">
            <span>1080 × 1080 px</span>
            <span>{renderOptions?.fontFamily || 'Anek Bangla'}</span>
          </div>
        </div>

        {cardError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
            {cardError}
          </div>
        )}

        {cardShareHint && (
          <div className="p-3 rounded-xl bg-[#157A7A]/10 border border-[#157A7A]/25 flex items-start gap-2 text-xs text-[#0F2929] leading-relaxed">
            <AlertTriangle className="w-4 h-4 text-[#157A7A] shrink-0 mt-0.5" />
            <span>{cardShareHint}</span>
          </div>
        )}

        <div className="space-y-2.5">
          <button
            type="button"
            onClick={handleExportPng}
            disabled={pngBusy || shareBusy}
            className="w-full h-12 rounded-xl bg-[#157A7A] hover:bg-[#106363] active:scale-[0.98] disabled:opacity-45 text-[#FFFFFF] font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
          >
            <Download className="w-4 h-4 text-[#FFFFFF]" />
            {pngBusy ? 'PNG কার্ড তৈরি হচ্ছে…' : 'ডাউনলোড করুন (PNG)'}
          </button>

          <button
            type="button"
            onClick={handleShareCard}
            disabled={shareBusy || pngBusy}
            className="w-full h-12 rounded-xl bg-[#157A7A]/10 hover:bg-[#157A7A]/18 active:scale-[0.98] disabled:opacity-45 border border-[#157A7A]/25 text-[#157A7A] font-bold text-sm flex items-center justify-center gap-2 transition-all"
          >
            <Share2 className="w-4 h-4 text-[#157A7A]" />
            {shareBusy ? 'শেয়ার প্রস্তুত হচ্ছে…' : 'ফেসবুক / আরও শেয়ার করুন'}
          </button>
        </div>

        <p className="text-xs text-[#0F2929]/60 text-center leading-relaxed">
          মোবাইলে শেয়ার মেনু খুলে Facebook বেছে নিন। MP4 রিল বানাতে উপরের <strong className="text-[#157A7A]">ভিডিও</strong> মোডে যান।
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 md:px-6 py-4 md:py-5 space-y-5">
      {/* Summary row */}
      <div className="flex items-center justify-between py-1 text-xs">
        <span className="text-[#0F2929]/70">
          {formatTimecode(totalDuration, false)} ভিডিও · {hasCustomAudio ? 'অডিওসহ' : 'অডিও ছাড়া'}
        </span>
        <span className="text-[#157A7A] font-semibold font-mono-time">
          {estFrames} ফ্রেম
        </span>
      </div>

      {/* Browser compatibility notice */}
      {(caps.isOlderWebView || !caps.hasWebCodecs) && (
        <div className="p-3 rounded-xl bg-[#157A7A]/10 border border-[#157A7A]/25 flex items-start gap-2.5 text-xs text-[#0F2929] leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-[#157A7A] shrink-0 mt-0.5" />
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
          <label className="text-sm font-semibold text-[#157A7A] block">রেজোলিউশন (৯:১৬)</label>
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
                    ? 'bg-[#157A7A]/10 border-[#157A7A]/40 shadow-2xs'
                    : 'bg-[#F4F9F9] border-[#157A7A]/12 hover:bg-[#157A7A]/6 hover:border-[#157A7A]/30'
                }`}
              >
                <div className={`text-xs font-bold font-mono-time ${resolution === opt.id ? 'text-[#157A7A]' : 'text-[#0F2929]'}`}>
                  {opt.label}
                </div>
                <div className="text-xs text-[#0F2929]/60 mt-0.5">{opt.hint}</div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-sm font-semibold text-[#157A7A] block">ফ্রেম রেট</label>
          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-[#F4F9F9] border border-[#157A7A]/12">
            {([30, 24] as const).map((rate) => (
              <button
                key={rate}
                type="button"
                disabled={isExporting}
                onClick={() => setFps(rate)}
                className={`h-9 rounded-lg text-xs transition-colors whitespace-nowrap ${
                  fps === rate
                    ? 'bg-[#157A7A] text-[#FFFFFF] font-bold shadow-2xs'
                    : 'text-[#0F2929]/75 hover:text-[#157A7A] hover:bg-[#157A7A]/10 font-medium'
                }`}
              >
                {rate} fps {rate === 24 ? '(সিনেমাটিক)' : '(মসৃণ)'}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between text-xs pt-1 gap-2">
          <div>
            <div className="text-[#0F2929] font-semibold">এনকোডিং ইঞ্জিন</div>
            <div className="text-xs text-[#0F2929]/60 mt-0.5">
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
              className="text-xs font-semibold text-[#157A7A] hover:underline whitespace-nowrap"
            >
              {useFallback ? 'WebCodecs নিন' : 'ফলব্যাক নিন'}
            </button>
          )}
        </div>
      </section>

      {/* Live Export Progress */}
      {isExporting && progress && (
        <div className="p-4 rounded-2xl bg-[#F4F9F9] border border-[#157A7A]/15 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-[#0F2929] truncate">{progress.phase}</span>
            <span className="font-mono-time text-[#157A7A] font-bold shrink-0 ml-2">
              {progress.percent}%
            </span>
          </div>
          <div className="w-full h-2 rounded-full bg-[#157A7A]/15 overflow-hidden">
            <div
              className="h-full bg-[#157A7A] transition-all duration-150"
              style={{ width: `${Math.max(2, progress.percent)}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-xs text-[#0F2929]/65">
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
      {videoError && !isExporting && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 flex items-center justify-between gap-3 text-xs text-red-700">
          <span className="leading-relaxed">{videoError}</span>
          <button
            type="button"
            onClick={() => handleStartExport('download')}
            className="px-2.5 h-8 rounded-lg bg-red-100 hover:bg-red-200 text-red-800 font-semibold flex items-center gap-1 shrink-0 whitespace-nowrap"
          >
            <RotateCcw className="w-3 h-3" />
            আবার চেষ্টা
          </button>
        </div>
      )}

      {/* Share / Format Helper Notice */}
      {videoShareHint && !isExporting && (
        <div className="p-3 rounded-xl bg-[#157A7A]/10 border border-[#157A7A]/25 flex items-start gap-2 text-xs text-[#0F2929] leading-relaxed">
          <AlertTriangle className="w-4 h-4 text-[#157A7A] shrink-0 mt-0.5" />
          <span>{videoShareHint}</span>
        </div>
      )}

      {/* Completed Result */}
      {lastVideoResult && !isExporting && (
        <div className="p-4 rounded-2xl bg-[#157A7A]/10 border border-[#157A7A]/25 space-y-2.5">
          <div className="flex items-center gap-2 text-xs font-bold text-[#157A7A]">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            এক্সপোর্ট সম্পন্ন ({lastVideoResult.sizeMb} MB · {lastVideoResult.extension.toUpperCase()})
          </div>
          <p className="text-xs text-[#0F2929]/70">{lastVideoResult.engine}</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                triggerBlobDownload(lastVideoResult.blob, lastVideoResult.filename);
                notify('ভিডিও ডাউনলোড হয়েছে।');
              }}
              className="w-full h-10 rounded-xl bg-[#157A7A] hover:bg-[#106363] text-[#FFFFFF] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-[#FFFFFF]" />
              ডাউনলোড করুন
            </button>
            <button
              type="button"
              onClick={handleShareLastVideo}
              disabled={shareBusy}
              className="w-full h-10 rounded-xl bg-[#FFFFFF] hover:bg-[#F4F9F9] disabled:opacity-45 border border-[#157A7A]/25 text-[#157A7A] font-bold text-xs flex items-center justify-center gap-1.5 transition-colors"
            >
              <Share2 className="w-3.5 h-3.5 text-[#157A7A]" />
              ফেসবুক / আরও শেয়ার
            </button>
          </div>
          {lastVideoResult.extension === 'webm' && (
            <p className="text-[11px] text-[#0F2929]/70 leading-relaxed">
              Facebook-এ ভিডিও শেয়ার করার জন্য MP4 ফরম্যাট সবচেয়ে ভালো কাজ করে।
            </p>
          )}
        </div>
      )}

      {/* Primary Action CTAs */}
      <div className="space-y-2.5 pt-1 pb-2">
        <button
          type="button"
          onClick={() => handleStartExport('download')}
          disabled={isExporting || shareBusy || (!caps.hasWebCodecs && !caps.hasMediaRecorder)}
          className="w-full h-12 rounded-xl bg-[#157A7A] hover:bg-[#106363] active:scale-[0.98] disabled:opacity-45 text-[#FFFFFF] font-bold text-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-all shadow-sm"
        >
          <Film className="w-4 h-4 text-[#FFFFFF]" />
          {isExporting ? 'ভিডিও এক্সপোর্ট হচ্ছে…' : 'ডাউনলোড করুন (MP4)'}
        </button>

        <button
          type="button"
          onClick={() => handleStartExport('share')}
          disabled={isExporting || shareBusy || (!caps.hasWebCodecs && !caps.hasMediaRecorder)}
          className="w-full h-12 rounded-xl bg-[#157A7A]/10 hover:bg-[#157A7A]/18 active:scale-[0.98] disabled:opacity-45 border border-[#157A7A]/25 text-[#157A7A] font-bold text-sm flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-all"
        >
          <Share2 className="w-4 h-4 text-[#157A7A]" />
          {shareBusy
            ? 'শেয়ার প্রস্তুত হচ্ছে…'
            : lastVideoResult && lastVideoResult.signature === currentVideoSignature
            ? 'ফেসবুক / আরও শেয়ার করুন'
            : 'এক্সপোর্ট ও ফেসবুক / আরও শেয়ার'}
        </button>

        <button
          type="button"
          onClick={handleExportPng}
          disabled={pngBusy || isExporting || shareBusy}
          className="w-full h-11 rounded-xl bg-[#F4F9F9] hover:bg-[#157A7A]/10 border border-[#157A7A]/18 text-[#157A7A] font-semibold text-xs flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-colors"
        >
          <ImageDown className="w-4 h-4 text-[#157A7A]" />
          {pngBusy ? 'PNG সেভ হচ্ছে…' : 'বর্তমান ফ্রেম PNG কার্ড হিসেবে সেভ করুন'}
        </button>
      </div>
    </div>
  );
}
