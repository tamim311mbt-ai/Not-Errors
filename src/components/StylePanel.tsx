import { useRef } from 'react';
import { Film, ImagePlus, Trash2 } from 'lucide-react';
import {
  BACKGROUND_PRESETS,
  HIGHLIGHT_STYLES,
  THEME_LIST,
} from '../engine/motionThemes.js';

interface StylePanelProps {
  themeId: string;
  highlightStyle: string;
  bgId: string;
  bgColor: string | null;
  textColor: string | null;
  accentColor: string | null;
  fontFamily: string;
  customMediaName: string | null;
  fontScale: number;
  vignetteStrength: number;
  motionIntensity: number;
  watermarkText: string;
  kickerText: string;
  showProgressLine: boolean;
  kineticMode: string;
  autoKeywords: boolean;
  onSelectTheme: (id: string) => void;
  onSelectHighlightStyle: (id: string) => void;
  onSelectBg: (id: string) => void;
  onChangeBgColor: (color: string | null) => void;
  onChangeTextColor: (color: string | null) => void;
  onChangeAccentColor: (color: string | null) => void;
  onUploadCustomBg: (file: File) => void;
  onClearCustomBg: () => void;
  onChangeFontScale: (v: number) => void;
  onChangeVignette: (v: number) => void;
  onChangeMotionIntensity: (v: number) => void;
  onChangeWatermark: (v: string) => void;
  onChangeKicker: (v: string) => void;
  onToggleProgressLine: (v: boolean) => void;
  onSelectKineticMode: (mode: string) => void;
  onToggleAutoKeywords: (v: boolean) => void;
}

export function StylePanel({
  themeId,
  highlightStyle,
  bgId,
  bgColor,
  textColor,
  accentColor,
  fontFamily,
  customMediaName,
  fontScale,
  vignetteStrength,
  motionIntensity,
  watermarkText,
  kickerText,
  showProgressLine,
  kineticMode,
  autoKeywords,
  onSelectTheme,
  onSelectHighlightStyle,
  onSelectBg,
  onChangeBgColor,
  onChangeTextColor,
  onChangeAccentColor,
  onUploadCustomBg,
  onClearCustomBg,
  onChangeFontScale,
  onChangeVignette,
  onChangeMotionIntensity,
  onChangeWatermark,
  onChangeKicker,
  onToggleProgressLine,
  onSelectKineticMode,
  onToggleAutoKeywords,
}: StylePanelProps) {
  const bgFileRef = useRef<HTMLInputElement>(null);

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 md:px-6 py-4 md:py-5 space-y-6">
      {/* 3 After Effects-inspired Motion Themes */}
      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold text-[#F7F5E8]">মোশন থিম</h3>
        <div className="space-y-2">
          {THEME_LIST.map((theme) => {
            const active = theme.id === themeId;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => onSelectTheme(theme.id)}
                className={`w-full text-left px-3.5 py-3 rounded-xl border transition-all flex items-center justify-between gap-3 ${
                  active
                    ? 'bg-[#D9D28B]/16 border-[#D9D28B]'
                    : 'bg-[#1b3128] border-[#365d4c] hover:border-[#D9D28B]/50'
                }`}
              >
                <div className="min-w-0">
                  <div className={`text-sm font-semibold ${active ? 'text-[#D9D28B]' : 'text-[#F7F5E8]'}`}>
                    {theme.name}
                  </div>
                  <div className="text-xs text-[#F7F5E8]/70 mt-0.5 truncate">
                    {theme.subtitle}
                  </div>
                </div>
                <span
                  className="w-5 h-5 rounded-full shrink-0 border border-[#F7F5E8]/25"
                  style={{ backgroundColor: theme.accent }}
                />
              </button>
            );
          })}
        </div>
      </section>

      {/* Kinetic Typography Preset */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">কাইনেটিক অ্যানিমেশন</h3>
          <button
            type="button"
            onClick={() => onToggleAutoKeywords(!autoKeywords)}
            className={`text-xs font-medium transition-colors whitespace-nowrap ${
              autoKeywords ? 'text-[#D9D28B]' : 'text-[#F7F5E8]/55 hover:text-[#F7F5E8]'
            }`}
          >
            স্বয়ংক্রিয় কি-ওয়ার্ড: {autoKeywords ? 'চালু' : 'বন্ধ'}
          </button>
        </div>
        <div className="grid grid-cols-3 gap-1.5">
          {[
            { id: 'auto', label: 'স্বয়ংক্রিয় ঘূর্ণন' },
            { id: 'mask-slide', label: 'মাস্ক স্লাইড' },
            { id: 'punch-scale', label: 'পাঞ্চ স্কেল' },
            { id: 'highlight-sweep', label: 'হাইলাইট সুইপ' },
            { id: 'split-size', label: 'স্প্লিট সাইজ' },
          ].map((mode) => {
            const active = kineticMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => onSelectKineticMode(mode.id)}
                className={`h-9 px-2 rounded-lg text-xs font-medium border whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#D9D28B] border-[#D9D28B] text-[#254336] font-bold'
                    : 'bg-[#1b3128] border-[#365d4c] text-[#F7F5E8]/80 hover:text-[#F7F5E8] hover:border-[#D9D28B]/50'
                }`}
              >
                {mode.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Highlight Shape Selector */}
      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold text-[#F7F5E8]">হাইলাইট শেপ</h3>
        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#1b3128] border border-[#365d4c]">
          {HIGHLIGHT_STYLES.map((st) => {
            const active = st.id === highlightStyle;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectHighlightStyle(st.id)}
                className={`h-9 rounded-lg text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#D9D28B] text-[#254336] font-bold'
                    : 'text-[#F7F5E8]/75 hover:text-[#F7F5E8]'
                }`}
              >
                {st.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Background Layer */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">ব্যাকগ্রাউন্ড</h3>
          <button
            type="button"
            onClick={() => bgFileRef.current?.click()}
            className="text-xs font-medium text-[#D9D28B] hover:text-[#e5dfa0] flex items-center gap-1 whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            ভিডিও / ছবি দিন
          </button>
          <input
            ref={bgFileRef}
            type="file"
            accept="video/mp4,video/webm,image/*"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadCustomBg(f);
              e.target.value = '';
            }}
          />
        </div>

        {customMediaName && (bgId === 'custom-video' || bgId === 'custom-image') && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#D9D28B]/14 border border-[#D9D28B]/40 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Film className="w-3.5 h-3.5 text-[#D9D28B] shrink-0" />
              <span className="text-[#F7F5E8] truncate">{customMediaName}</span>
            </div>
            <button
              type="button"
              onClick={onClearCustomBg}
              aria-label="কাস্টম ব্যাকগ্রাউন্ড মুছুন"
              title="মুছুন"
              className="w-7 h-7 rounded-lg text-[#D9D28B] hover:bg-[#1b3128]/50 flex items-center justify-center shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="grid grid-cols-4 gap-2">
          {BACKGROUND_PRESETS.map((bg) => {
            const active = bgId === bg.id;
            return (
              <button
                key={bg.id}
                type="button"
                onClick={() => onSelectBg(bg.id)}
                className="group flex flex-col gap-1.5 text-left focus-visible:outline-none"
              >
                <div
                  className={`relative aspect-[9/14] w-full rounded-xl overflow-hidden border transition-all ${
                    active
                      ? 'border-[#D9D28B] ring-1 ring-[#D9D28B]/60'
                      : 'border-[#365d4c] group-hover:border-[#D9D28B]/50'
                  }`}
                  style={{ backgroundColor: bg.previewColor }}
                >
                  {bg.type === 'image' && bg.src ? (
                    <img
                      src={bg.src}
                      alt={bg.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : bg.type === 'gradient' && bg.colors ? (
                    <div
                      className="w-full h-full"
                      style={{
                        background: `linear-gradient(155deg, ${bg.colors[0]}, ${bg.colors[1]} 55%, ${bg.colors[2]})`,
                      }}
                    />
                  ) : bg.type === 'procedural' ? (
                    <div
                      className="w-full h-full"
                      style={{
                        background:
                          bg.variant === 'clouds'
                            ? 'linear-gradient(180deg, #0f172a, #1e293b 62%, #433528)'
                            : 'radial-gradient(circle at 50% 35%, #2d5142, #1b3128 80%)',
                      }}
                    />
                  ) : (
                    <div className="w-full h-full" style={{ backgroundColor: bg.color }} />
                  )}
                </div>
                <span
                  className={`text-[11px] font-medium truncate ${
                    active ? 'text-[#D9D28B]' : 'text-[#F7F5E8]/70'
                  }`}
                >
                  {bg.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Colors & Font (saved independently per Card / Video draft) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F7F5E8]">রঙ ও ফন্ট</h3>
          {(bgColor || textColor || accentColor) && (
            <button
              type="button"
              onClick={() => {
                onChangeBgColor(null);
                onChangeTextColor(null);
                onChangeAccentColor(null);
              }}
              className="text-xs font-medium text-[#D9D28B] hover:underline whitespace-nowrap"
            >
              থিমের ডিফল্ট রঙ
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* Background Color */}
          <label className="p-2 rounded-xl bg-[#1b3128] border border-[#365d4c] flex flex-col gap-1.5 cursor-pointer hover:border-[#D9D28B]/50 transition-colors">
            <span className="text-[11px] text-[#F7F5E8]/75 whitespace-nowrap">ব্যাকগ্রাউন্ড</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bgColor || '#254336'}
                onChange={(e) => onChangeBgColor(e.target.value)}
                aria-label="ব্যাকগ্রাউন্ড রঙ"
                className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-mono-time text-[#D9D28B] truncate">
                {bgColor || '#254336'}
              </span>
            </div>
          </label>

          {/* Text Color */}
          <label className="p-2 rounded-xl bg-[#1b3128] border border-[#365d4c] flex flex-col gap-1.5 cursor-pointer hover:border-[#D9D28B]/50 transition-colors">
            <span className="text-[11px] text-[#F7F5E8]/75 whitespace-nowrap">টেক্সট রঙ</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={textColor || '#F7F5E8'}
                onChange={(e) => onChangeTextColor(e.target.value)}
                aria-label="টেক্সট রঙ"
                className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-mono-time text-[#D9D28B] truncate">
                {textColor || '#F7F5E8'}
              </span>
            </div>
          </label>

          {/* Highlight / Accent Color */}
          <label className="p-2 rounded-xl bg-[#1b3128] border border-[#365d4c] flex flex-col gap-1.5 cursor-pointer hover:border-[#D9D28B]/50 transition-colors">
            <span className="text-[11px] text-[#F7F5E8]/75 whitespace-nowrap">হাইলাইট রঙ</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={accentColor || '#D9D28B'}
                onChange={(e) => onChangeAccentColor(e.target.value)}
                aria-label="হাইলাইট রঙ"
                className="w-6 h-6 rounded border-0 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-mono-time text-[#D9D28B] truncate">
                {accentColor || '#D9D28B'}
              </span>
            </div>
          </label>
        </div>

        <div className="flex items-center justify-between text-xs px-3 py-2 rounded-xl bg-[#1b3128] border border-[#365d4c]">
          <span className="text-[#F7F5E8]/75">সক্রিয় বাংলা ফন্ট</span>
          <span className="font-semibold text-[#D9D28B]">{fontFamily || 'Anek Bangla'}</span>
        </div>
      </section>

      {/* Motion & Optics Sliders */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-[#F7F5E8]">টাইপোগ্রাফি ও ক্যামেরা</h3>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#F7F5E8]/75">ফন্টের আকার</span>
            <span className="text-[#D9D28B] font-mono-time">{Math.round(fontScale * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.72}
            max={1.32}
            step={0.02}
            value={fontScale}
            onChange={(e) => onChangeFontScale(Number(e.target.value))}
            aria-label="ফন্টের আকার"
            className="studio-range"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#F7F5E8]/75">ভিনেট গভীরতা</span>
            <span className="text-[#D9D28B] font-mono-time">{Math.round(vignetteStrength * 100)}%</span>
          </div>
          <input
            type="range"
            min={0.1}
            max={1}
            step={0.02}
            value={vignetteStrength}
            onChange={(e) => onChangeVignette(Number(e.target.value))}
            aria-label="ভিনেট গভীরতা"
            className="studio-range"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#F7F5E8]/75">ক্যামেরা জুম ও ড্রিফট</span>
            <span className="text-[#D9D28B] font-mono-time">{Math.round(motionIntensity * 100)}%</span>
          </div>
          <input
            type="range"
            min={0}
            max={1.8}
            step={0.05}
            value={motionIntensity}
            onChange={(e) => onChangeMotionIntensity(Number(e.target.value))}
            aria-label="ক্যামেরা জুম ও ড্রিফট"
            className="studio-range"
          />
        </div>

        <div className="flex items-center justify-between pt-1">
          <span className="text-xs text-[#F7F5E8]/85">নিচে প্রোগ্রেস বার দেখান</span>
          <button
            type="button"
            onClick={() => onToggleProgressLine(!showProgressLine)}
            className={`px-3 h-8 rounded-lg text-xs font-bold transition-colors ${
              showProgressLine
                ? 'bg-[#D9D28B] text-[#254336]'
                : 'bg-[#1b3128] border border-[#365d4c] text-[#F7F5E8]/70 hover:text-[#F7F5E8]'
            }`}
          >
            {showProgressLine ? 'চালু' : 'বন্ধ'}
          </button>
        </div>
      </section>

      {/* Watermark & Kicker */}
      <section className="space-y-3 pb-2">
        <h3 className="text-sm font-semibold text-[#F7F5E8]">ব্র্যান্ডিং</h3>
        <div className="space-y-2.5">
          <div>
            <label className="text-xs text-[#F7F5E8]/75 block mb-1">ব্র্যান্ড ওয়াটারমার্ক</label>
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => onChangeWatermark(e.target.value)}
              placeholder="Not Errors"
              className="w-full h-10 px-3 rounded-xl bg-[#1b3128] border border-[#365d4c] text-sm text-[#F7F5E8] placeholder:text-[#F7F5E8]/45 focus:outline-none focus:border-[#D9D28B]"
            />
          </div>
          <div>
            <label className="text-xs text-[#F7F5E8]/75 block mb-1">ঐচ্ছিক শিরোনাম (লেখার উপরে)</label>
            <input
              type="text"
              value={kickerText}
              onChange={(e) => onChangeKicker(e.target.value)}
              placeholder="যেমন: ভাবনার কথা · ০১"
              className="w-full h-10 px-3 rounded-xl bg-[#1b3128] border border-[#365d4c] text-sm text-[#F7F5E8] placeholder:text-[#F7F5E8]/45 focus:outline-none focus:border-[#D9D28B]"
            />
          </div>
        </div>
      </section>
    </div>
  );
}
