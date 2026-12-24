import { useRef } from 'react';
import { Film, ImagePlus, Trash2 } from 'lucide-react';
import {
  FONT_OPTIONS,
  HIGHLIGHT_STYLES,
  THEME_LIST,
  getBackgroundPresetsByMode,
} from '../engine/motionThemes.js';

interface StylePanelProps {
  mode: 'video' | 'card';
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
  logoMode: 'auto' | 'light' | 'dark';
  onChangeLogoMode: (mode: 'auto' | 'light' | 'dark') => void;
  onChangeFontFamily: (font: string) => void;
}

export function StylePanel({
  mode,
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
  logoMode,
  onChangeLogoMode,
  onChangeFontFamily,
}: StylePanelProps) {
  const bgFileRef = useRef<HTMLInputElement>(null);
  const modeBackgroundPresets = getBackgroundPresetsByMode(mode);
  const isCardMode = mode === 'card';

  return (
    <div className="flex-1 min-h-0 overflow-y-auto studio-scroll px-4 md:px-6 py-4 md:py-5 space-y-6">
      {/* 3 After Effects-inspired Motion Themes */}
      <section className="space-y-2.5">
        <h3 className="text-sm font-semibold text-[#254336]">মোশন থিম</h3>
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
                    ? 'bg-[#D9D28B]/24 border-[#254336]/35 shadow-2xs'
                    : 'bg-[#FAF9F4] border-[#254336]/12 hover:bg-[#D9D28B]/12 hover:border-[#254336]/25'
                }`}
              >
                <div className="min-w-0">
                  <div className={`text-sm font-semibold ${active ? 'text-[#254336]' : 'text-[#162920]'}`}>
                    {theme.name}
                  </div>
                  <div className="text-xs text-[#162920]/60 mt-0.5 truncate">
                    {theme.subtitle}
                  </div>
                </div>
                <span
                  className="w-5 h-5 rounded-full shrink-0 border border-[#254336]/25"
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
          <h3 className="text-sm font-semibold text-[#254336]">কাইনেটিক অ্যানিমেশন</h3>
          <button
            type="button"
            onClick={() => onToggleAutoKeywords(!autoKeywords)}
            className={`text-xs font-semibold transition-colors whitespace-nowrap ${
              autoKeywords ? 'text-[#254336]' : 'text-[#162920]/50 hover:text-[#254336]'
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
                className={`h-9 px-2 rounded-lg text-xs border whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#254336] border-[#254336] text-[#F7F5E8] font-bold shadow-2xs'
                    : 'bg-[#FAF9F4] border-[#254336]/12 text-[#162920]/80 hover:text-[#254336] hover:bg-[#D9D28B]/18 font-medium'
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
        <h3 className="text-sm font-semibold text-[#254336]">হাইলাইট শেপ</h3>
        <div className="grid grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#FAF9F4] border border-[#254336]/12">
          {HIGHLIGHT_STYLES.map((st) => {
            const active = st.id === highlightStyle;
            return (
              <button
                key={st.id}
                type="button"
                onClick={() => onSelectHighlightStyle(st.id)}
                className={`h-9 rounded-lg text-xs whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-[#254336] text-[#F7F5E8] font-bold shadow-2xs'
                    : 'text-[#162920]/75 hover:text-[#254336] hover:bg-[#D9D28B]/18 font-medium'
                }`}
              >
                {st.name}
              </button>
            );
          })}
        </div>
      </section>

      {/* Background Layer (strictly filtered by active mode: Card vs Video) */}
      <section className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#254336]">
            {isCardMode ? 'কার্ড ব্যাকগ্রাউন্ড' : 'ভিডিও ব্যাকগ্রাউন্ড'}
          </h3>
          <button
            type="button"
            onClick={() => bgFileRef.current?.click()}
            className="text-xs font-semibold text-[#254336] hover:text-[#1b3128] flex items-center gap-1 whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" />
            {isCardMode ? 'ছবি আপলোড' : 'লুপ ভিডিও / ছবি'}
          </button>
          <input
            ref={bgFileRef}
            type="file"
            accept={isCardMode ? 'image/*' : 'video/mp4,video/webm,image/*'}
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onUploadCustomBg(f);
              e.target.value = '';
            }}
          />
        </div>

        {customMediaName && (bgId === 'custom-video' || bgId === 'custom-image') && (
          <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-[#D9D28B]/22 border border-[#D9D28B]/60 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <Film className="w-3.5 h-3.5 text-[#254336] shrink-0" />
              <span className="text-[#162920] font-medium truncate">{customMediaName}</span>
            </div>
            <button
              type="button"
              onClick={onClearCustomBg}
              aria-label="কাস্টম ব্যাকগ্রাউন্ড মুছুন"
              title="মুছুন"
              className="w-7 h-7 rounded-lg text-[#254336] hover:bg-[#FFFFFF]/70 flex items-center justify-center shrink-0"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className={`grid gap-2 ${isCardMode ? 'grid-cols-3' : 'grid-cols-4'}`}>
          {modeBackgroundPresets.map((bg) => {
            const active = bgId === bg.id;
            return (
              <button
                key={bg.id}
                type="button"
                onClick={() => onSelectBg(bg.id)}
                className="group flex flex-col gap-1.5 text-left focus-visible:outline-none"
              >
                <div
                  className={`relative w-full rounded-xl overflow-hidden border transition-all shadow-2xs ${
                    isCardMode ? 'aspect-square' : 'aspect-[9/14]'
                  } ${
                    active
                      ? 'border-[#254336] ring-2 ring-[#D9D28B]/75'
                      : 'border-[#254336]/15 group-hover:border-[#254336]/40'
                  }`}
                  style={{ backgroundColor: bg.previewColor || '#254336' }}
                >
                  {bg.type === 'image' && bg.src ? (
                    <img
                      src={bg.src}
                      alt={bg.name}
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        e.currentTarget.style.display = 'none';
                      }}
                      className="w-full h-full object-cover"
                    />
                  ) : bg.type === 'ambient-white' ? (
                    <div
                      className="relative w-full h-full"
                      style={{ backgroundColor: '#FFFFFF' }}
                    >
                      {/* Pattern layer matching canvas pattern */}
                      <div
                        className="absolute inset-0"
                        style={
                          bg.pattern === 'dot-grid'
                            ? {
                                backgroundImage: `radial-gradient(rgba(37, 67, 54, ${Math.min(0.26, (bg.patternAlpha || 0.08) * 2.2)}) 1px, transparent 1px)`,
                                backgroundSize: '7px 7px',
                              }
                            : bg.pattern === 'fine-grid'
                            ? {
                                backgroundImage: `linear-gradient(rgba(37, 67, 54, ${Math.min(0.24, (bg.patternAlpha || 0.1) * 1.9)}) 1px, transparent 1px), linear-gradient(90deg, rgba(37, 67, 54, ${Math.min(0.24, (bg.patternAlpha || 0.1) * 1.9)}) 1px, transparent 1px)`,
                                backgroundSize: '7px 7px',
                              }
                            : bg.pattern === 'diagonal-lines'
                            ? {
                                backgroundImage: `repeating-linear-gradient(-45deg, rgba(37, 67, 54, ${Math.min(0.24, (bg.patternAlpha || 0.08) * 2.1)}) 0, rgba(37, 67, 54, ${Math.min(0.24, (bg.patternAlpha || 0.08) * 2.1)}) 1px, transparent 1px, transparent 8px)`,
                              }
                            : {
                                backgroundImage: `linear-gradient(rgba(37, 67, 54, ${Math.min(0.24, (bg.patternAlpha || 0.06) * 1.95)}) 1px, transparent 1px), linear-gradient(90deg, rgba(37, 67, 54, ${Math.min(0.24, (bg.patternAlpha || 0.06) * 1.95)}) 1px, transparent 1px)`,
                                backgroundSize: '11px 11px',
                              }
                        }
                      />
                      {/* High-visibility edge glows matching canvas topGlow / bottomGlow / sideGlow */}
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage: [
                            bg.sideGlow
                              ? `radial-gradient(ellipse 30% 80% at 0% 50%, rgba(${bg.sideGlow.rgb}, ${bg.sideGlow.alpha}) 0%, rgba(${bg.sideGlow.rgb}, 0) 100%), radial-gradient(ellipse 30% 80% at 100% 50%, rgba(${bg.sideGlow.rgb}, ${bg.sideGlow.alpha}) 0%, rgba(${bg.sideGlow.rgb}, 0) 100%)`
                              : '',
                            bg.topGlow
                              ? `radial-gradient(ellipse 130% 44% at 50% 0%, rgba(${bg.topGlow.rgb}, ${bg.topGlow.alpha}) 0%, rgba(${bg.topGlow.rgb}, ${(bg.topGlow.alpha * 0.55).toFixed(3)}) 44%, rgba(${bg.topGlow.rgb}, 0) 100%)`
                              : '',
                            bg.bottomGlow
                              ? `radial-gradient(ellipse 132% 46% at 50% 100%, rgba(${bg.bottomGlow.rgb}, ${bg.bottomGlow.alpha}) 0%, rgba(${bg.bottomGlow.rgb}, ${(bg.bottomGlow.alpha * 0.55).toFixed(3)}) 44%, rgba(${bg.bottomGlow.rgb}, 0) 100%)`
                              : '',
                          ]
                            .filter(Boolean)
                            .join(', '),
                        }}
                      />
                      {/* Optional brand-gold inner rim frame */}
                      {bg.innerRim && (
                        <div
                          className="absolute inset-[4px] rounded-[7px] pointer-events-none"
                          style={{
                            border: `1.25px solid rgba(${bg.innerRim.rgb}, ${bg.innerRim.alpha})`,
                          }}
                        />
                      )}
                    </div>
                  ) : bg.type === 'video-brand-white' ? (
                    <div className="relative w-full h-full bg-[#FFFFFF] overflow-hidden">
                      <div
                        className="absolute inset-0"
                        style={{
                          backgroundImage:
                            'linear-gradient(rgba(37, 67, 54, 0.08) 1px, transparent 1px), linear-gradient(90deg, rgba(37, 67, 54, 0.08) 1px, transparent 1px)',
                          backgroundSize: '10px 10px',
                        }}
                      />
                      <div
                        className="absolute inset-x-0 top-0 h-[28%]"
                        style={{
                          background:
                            'radial-gradient(ellipse 115% 95% at 50% 0%, rgba(37, 67, 54, 0.24) 0%, rgba(37, 67, 54, 0) 100%)',
                        }}
                      />
                      <div
                        className="absolute inset-x-0 bottom-0 h-[22%] bg-[#254336] border-t-2 border-[#D9D28B]/80"
                        style={{
                          borderTopLeftRadius: '45% 20%',
                          borderTopRightRadius: '45% 20%',
                        }}
                      />
                    </div>
                  ) : bg.type === 'gradient' && bg.colors ? (
                    <div
                      className="w-full h-full"
                      style={{
                        background: `linear-gradient(155deg, ${bg.colors[0]}, ${bg.colors[1]} 55%, ${bg.colors[2]})`,
                      }}
                    />
                  ) : bg.type === 'texture' ? (
                    <div
                      className="w-full h-full"
                      style={{
                        backgroundColor: bg.color || '#254336',
                        backgroundImage:
                          bg.variant === 'grid'
                            ? 'linear-gradient(rgba(217,210,139,0.22) 1px, transparent 1px), linear-gradient(90deg, rgba(217,210,139,0.22) 1px, transparent 1px)'
                            : bg.variant === 'grain'
                            ? 'radial-gradient(rgba(217,210,139,0.22) 1px, transparent 1px)'
                            : undefined,
                        backgroundSize: bg.variant === 'grid' ? '12px 12px' : '7px 7px',
                      }}
                    >
                      {bg.variant === 'frame' && (
                        <div className="w-full h-full p-2">
                          <div className="w-full h-full rounded-md border border-[#D9D28B]/55" />
                        </div>
                      )}
                    </div>
                  ) : bg.type === 'procedural' ? (
                    <div
                      className="w-full h-full"
                      style={{
                        background:
                          bg.variant === 'clouds'
                            ? 'linear-gradient(180deg, #0f172a, #1e293b 62%, #433528)'
                            : bg.variant === 'aurora'
                            ? 'radial-gradient(circle at 30% 30%, rgba(72,165,128,0.65), transparent 55%), radial-gradient(circle at 70% 65%, rgba(217,210,139,0.45), #0f1f1a 78%)'
                            : bg.variant === 'rain'
                            ? 'repeating-linear-gradient(108deg, transparent, transparent 9px, rgba(217,210,139,0.18) 10px, transparent 11px), linear-gradient(180deg, #101d19, #1a2f28 60%, #0d1814)'
                            : 'radial-gradient(circle at 50% 35%, #2d5142, #1b3128 80%)',
                      }}
                    />
                  ) : (
                    <div className="w-full h-full" style={{ backgroundColor: bg.color || '#254336' }} />
                  )}
                </div>
                <span
                  className={`text-[11px] truncate ${
                    active ? 'text-[#254336] font-bold' : 'text-[#162920]/70 font-medium'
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
          <h3 className="text-sm font-semibold text-[#254336]">রঙ ও ফন্ট</h3>
          {(bgColor || textColor || accentColor) && (
            <button
              type="button"
              onClick={() => {
                onChangeBgColor(null);
                onChangeTextColor(null);
                onChangeAccentColor(null);
              }}
              className="text-xs font-semibold text-[#254336] hover:underline whitespace-nowrap"
            >
              থিমের ডিফল্ট রঙ
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {/* Background Color */}
          <label className="p-2 rounded-xl bg-[#FAF9F4] border border-[#254336]/12 flex flex-col gap-1.5 cursor-pointer hover:border-[#254336]/35 transition-colors">
            <span className="text-[11px] text-[#162920]/70 whitespace-nowrap">ব্যাকগ্রাউন্ড</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={bgColor || '#254336'}
                onChange={(e) => onChangeBgColor(e.target.value)}
                aria-label="ব্যাকগ্রাউন্ড রঙ"
                className="w-6 h-6 rounded border border-[#254336]/15 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-mono-time text-[#254336] font-medium truncate">
                {bgColor || '#254336'}
              </span>
            </div>
          </label>

          {/* Text Color */}
          <label className="p-2 rounded-xl bg-[#FAF9F4] border border-[#254336]/12 flex flex-col gap-1.5 cursor-pointer hover:border-[#254336]/35 transition-colors">
            <span className="text-[11px] text-[#162920]/70 whitespace-nowrap">টেক্সট রঙ</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={textColor || '#F7F5E8'}
                onChange={(e) => onChangeTextColor(e.target.value)}
                aria-label="টেক্সট রঙ"
                className="w-6 h-6 rounded border border-[#254336]/15 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-mono-time text-[#254336] font-medium truncate">
                {textColor || '#F7F5E8'}
              </span>
            </div>
          </label>

          {/* Highlight / Accent Color */}
          <label className="p-2 rounded-xl bg-[#FAF9F4] border border-[#254336]/12 flex flex-col gap-1.5 cursor-pointer hover:border-[#254336]/35 transition-colors">
            <span className="text-[11px] text-[#162920]/70 whitespace-nowrap">হাইলাইট রঙ</span>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={accentColor || '#D9D28B'}
                onChange={(e) => onChangeAccentColor(e.target.value)}
                aria-label="হাইলাইট রঙ"
                className="w-6 h-6 rounded border border-[#254336]/15 bg-transparent p-0 cursor-pointer shrink-0"
              />
              <span className="text-[11px] font-mono-time text-[#254336] font-medium truncate">
                {accentColor || '#D9D28B'}
              </span>
            </div>
          </label>
        </div>

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#162920]/80 font-medium">বাংলা ফন্ট নির্বাচন</span>
            <span className="text-[11px] text-[#254336] font-semibold">
              {fontFamily || 'Anek Bangla'}
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {FONT_OPTIONS.map((font) => {
              const active = (fontFamily || 'Anek Bangla') === font.id;
              return (
                <button
                  key={font.id}
                  type="button"
                  onClick={() => onChangeFontFamily(font.id)}
                  className={`px-2 py-2.5 rounded-xl border text-center transition-all flex flex-col items-center gap-0.5 ${
                    active
                      ? 'bg-[#D9D28B]/28 border-[#254336] text-[#254336] shadow-2xs'
                      : 'bg-[#FAF9F4] border-[#254336]/12 text-[#162920]/80 hover:border-[#254336]/35 hover:bg-[#D9D28B]/14'
                  }`}
                >
                  <span
                    className="text-sm font-bold leading-snug"
                    style={{ fontFamily: font.cssFamily }}
                  >
                    {font.sample}
                  </span>
                  <span className="text-[10px] leading-tight opacity-75 truncate w-full">
                    {font.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Motion & Optics Sliders */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-[#254336]">টাইপোগ্রাফি ও ক্যামেরা</h3>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#162920]/75">ফন্টের আকার</span>
            <span className="text-[#254336] font-semibold font-mono-time">{Math.round(fontScale * 100)}%</span>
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
            <span className="text-[#162920]/75">ভিনেট গভীরতা</span>
            <span className="text-[#254336] font-semibold font-mono-time">{Math.round(vignetteStrength * 100)}%</span>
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
            <span className="text-[#162920]/75">ক্যামেরা জুম ও ড্রিফট</span>
            <span className="text-[#254336] font-semibold font-mono-time">{Math.round(motionIntensity * 100)}%</span>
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
          <span className="text-xs text-[#162920]/85 font-medium">নিচে প্রোগ্রেস বার দেখান</span>
          <button
            type="button"
            onClick={() => onToggleProgressLine(!showProgressLine)}
            className={`px-3 h-8 rounded-lg text-xs font-bold transition-colors ${
              showProgressLine
                ? 'bg-[#254336] text-[#F7F5E8]'
                : 'bg-[#FAF9F4] border border-[#254336]/15 text-[#162920]/65 hover:text-[#254336]'
            }`}
          >
            {showProgressLine ? 'চালু' : 'বন্ধ'}
          </button>
        </div>
      </section>

      {/* Watermark & Kicker */}
      <section className="space-y-3 pb-2">
        <h3 className="text-sm font-semibold text-[#254336]">ব্র্যান্ডিং</h3>
        <div className="space-y-2.5">
          <div>
            <label className="text-xs text-[#162920]/70 block mb-1">ব্র্যান্ড ওয়াটারমার্ক</label>
            <input
              type="text"
              value={watermarkText}
              onChange={(e) => onChangeWatermark(e.target.value)}
              placeholder="Not Errors"
              className="w-full h-10 px-3 rounded-xl bg-[#FAF9F4] border border-[#254336]/15 text-sm text-[#162920] placeholder:text-[#162920]/40 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#254336]"
            />
          </div>
          <div>
            <label className="text-xs text-[#162920]/70 block mb-1">ঐচ্ছিক শিরোনাম (লেখার উপরে)</label>
            <input
              type="text"
              value={kickerText}
              onChange={(e) => onChangeKicker(e.target.value)}
              placeholder="যেমন: ভাবনার কথা · ০১"
              className="w-full h-10 px-3 rounded-xl bg-[#FAF9F4] border border-[#254336]/15 text-sm text-[#162920] placeholder:text-[#162920]/40 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#254336]"
            />
          </div>
          <div className="pt-1">
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="text-[#162920]/75 font-medium">
                ব্র্যান্ড লোগো ({isCardMode ? 'কার্ড' : 'ভিডিও'})
              </span>
              <span className="text-[11px] text-[#254336]/80 font-medium">
                {logoMode === 'auto' ? 'স্বয়ংক্রিয়' : logoMode === 'light' ? 'ডার্ক টেক্সট' : 'গোল্ড টেক্সট'}
              </span>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#FAF9F4] border border-[#254336]/12">
              {(
                [
                  { id: 'auto', label: 'অটো' },
                  { id: 'light', label: 'ডার্ক টেক্সট' },
                  { id: 'dark', label: 'গোল্ড টেক্সট' },
                ] as const
              ).map((opt) => {
                const active = logoMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeLogoMode(opt.id)}
                    className={`h-8 rounded-lg text-[11px] font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#254336] text-[#F7F5E8] shadow-2xs'
                        : 'text-[#162920]/70 hover:text-[#254336] hover:bg-[#D9D28B]/18'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
