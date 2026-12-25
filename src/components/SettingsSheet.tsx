import { useRef, useState } from 'react';
import { Download, Lock, RotateCcw, Trash2, Upload, X } from 'lucide-react';

interface SettingsSheetProps {
  open: boolean;
  onClose: () => void;
  pinEnabled: boolean;
  onTogglePinEnabled: (enabled: boolean) => void;
  onUpdatePin: (pin: string) => void;
  onLockNow: () => void;
  fontsReady: boolean;
  onExportProjectJson: () => void;
  onImportProjectJson: (file: File) => void;
  onResetWorkspace: () => void;
  onClearNow: () => void;
  activeMode: 'card' | 'video';
  logoMode: 'auto' | 'light' | 'dark';
  onChangeLogoMode: (mode: 'auto' | 'light' | 'dark') => void;
}

export function SettingsSheet({
  open,
  onClose,
  pinEnabled,
  onTogglePinEnabled,
  onUpdatePin,
  onLockNow,
  fontsReady,
  onExportProjectJson,
  onImportProjectJson,
  onResetWorkspace,
  onClearNow,
  activeMode,
  logoMode,
  onChangeLogoMode,
}: SettingsSheetProps) {
  const [newPin, setNewPin] = useState('');
  const [pinMsg, setPinMsg] = useState('');
  const fileRef = useRef<HTMLInputElement>(null);

  if (!open) return null;

  const handleSavePin = () => {
    const cleaned = newPin.replace(/\D/g, '');
    if (cleaned.length < 4 || cleaned.length > 6) {
      setPinMsg('৪ থেকে ৬ সংখ্যার পিন লিখুন।');
      return;
    }
    onUpdatePin(cleaned);
    setNewPin('');
    setPinMsg('পিন এই ব্রাউজারে সেভ হয়েছে।');
    setTimeout(() => setPinMsg(''), 2400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#0F2929]/38 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] max-h-[85dvh] bg-[#FFFFFF] border-t md:border border-[#157A7A]/15 rounded-t-3xl md:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#157A7A]/10 bg-[#F4F9F9]/75">
          <h2 className="text-base font-bold text-[#157A7A]">স্টুডিও সেটিংস</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="সেটিংস বন্ধ করুন"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#0F2929]/60 hover:text-[#157A7A] hover:bg-[#157A7A]/10 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-6">
          {/* Admin PIN Lock section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#157A7A]">অ্যাডমিন পিন লক</h3>
                <p className="text-xs text-[#0F2929]/60 mt-0.5 leading-relaxed">
                  সুবিধার জন্য ব্রাউজারে (localStorage) রাখা সাধারণ UI লক — সার্ভার অথেনটিকেশন নয়।
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTogglePinEnabled(!pinEnabled)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  pinEnabled
                    ? 'bg-[#157A7A] text-[#FFFFFF]'
                    : 'bg-[#F4F9F9] text-[#0F2929]/70 border border-[#157A7A]/15 hover:text-[#157A7A]'
                }`}
              >
                {pinEnabled ? 'চালু' : 'বন্ধ'}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="password"
                inputMode="numeric"
                maxLength={6}
                placeholder="নতুন ৪–৬ সংখ্যার পিন"
                value={newPin}
                onChange={(e) => setNewPin(e.target.value.replace(/\D/g, ''))}
                className="flex-1 h-10 px-3 rounded-xl bg-[#F4F9F9] border border-[#157A7A]/15 text-sm text-[#0F2929] placeholder:text-[#0F2929]/40 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#157A7A]"
              />
              <button
                type="button"
                onClick={handleSavePin}
                className="h-10 px-4 rounded-xl bg-[#157A7A]/12 hover:bg-[#157A7A]/20 border border-[#157A7A]/25 text-xs font-bold text-[#157A7A] whitespace-nowrap transition-colors"
              >
                সংরক্ষণ করুন
              </button>
            </div>
            {pinMsg && <p className="text-xs text-[#157A7A] font-medium">{pinMsg}</p>}

            {pinEnabled && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow();
                }}
                className="w-full h-10 rounded-xl border border-[#157A7A]/18 bg-[#F4F9F9] hover:bg-[#157A7A]/10 text-xs font-semibold text-[#157A7A] flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-[#157A7A]" />
                এখনই স্টুডিও লক করুন
              </button>
            )}
          </section>

          <hr className="border-[#157A7A]/10" />

          {/* Bottom-center Brand Logo Contrast Toggle (per mode) */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-sm font-semibold text-[#157A7A]">
                ব্র্যান্ড লোগো ({activeMode === 'card' ? 'কার্ড' : 'ভিডিও'})
              </h3>
              <p className="text-xs text-[#0F2929]/60 mt-0.5 leading-relaxed">
                অটো মোডে ওপরের ডান কোণের ব্যাকগ্রাউন্ডের উজ্জ্বলতা অনুযায়ী স্বয়ংক্রিয়ভাবে মানানসই লোগো বেছে নেয়।
              </p>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#F4F9F9] border border-[#157A7A]/12">
              {(
                [
                  { id: 'auto', label: 'অটো' },
                  { id: 'light', label: 'কালো লেখা' },
                  { id: 'dark', label: 'সাদা লেখা' },
                ] as const
              ).map((opt) => {
                const active = logoMode === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => onChangeLogoMode(opt.id)}
                    className={`h-9 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#157A7A] text-[#FFFFFF] shadow-2xs'
                        : 'text-[#0F2929]/70 hover:text-[#157A7A] hover:bg-[#157A7A]/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="border-[#157A7A]/10" />

          {/* Local Project Backup */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#157A7A]">প্রজেক্ট ব্যাকআপ</h3>
            <p className="text-xs text-[#0F2929]/60 leading-relaxed">
              আপনার স্ক্রিপ্ট, টাইমস্ট্যাম্প ও থিম JSON ফাইল হিসেবে সংরক্ষণ বা লোড করুন।
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportProjectJson}
                className="h-11 rounded-xl bg-[#F4F9F9] hover:bg-[#157A7A]/10 border border-[#157A7A]/15 text-xs font-semibold text-[#157A7A] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#157A7A]" />
                JSON সেভ করুন
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-11 rounded-xl bg-[#F4F9F9] hover:bg-[#157A7A]/10 border border-[#157A7A]/15 text-xs font-semibold text-[#157A7A] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#157A7A]" />
                JSON লোড করুন
              </button>
              <input
                ref={fileRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) onImportProjectJson(file);
                  e.target.value = '';
                }}
              />
            </div>
          </section>

          <hr className="border-[#157A7A]/10" />

          {/* Font & Hosting Details */}
          <section className="space-y-2 text-xs text-[#0F2929]/65">
            <div className="flex items-center justify-between">
              <span className="text-[#157A7A] font-semibold">বাংলা ফন্ট</span>
              <span>Ador Noirrit · Hind Siliguri · {fontsReady ? 'প্রস্তুত' : 'লোড হচ্ছে'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#157A7A] font-semibold">GitHub Pages</span>
              <span>রিলেটিভ পাথ (base: './')</span>
            </div>
            <p className="text-xs text-[#0F2929]/50 leading-relaxed pt-1">
              অফলাইন ফন্ট <code className="text-[#157A7A] font-medium">public/fonts/</code> এবং লুপ ভিডিও <code className="text-[#157A7A] font-medium">public/loops/</code> ফোল্ডারে রাখতে পারবেন।
            </p>
          </section>

          <hr className="border-[#157A7A]/10" />

          {/* 15-Minute Auto-Cleanup & Manual Clear Now */}
          <section className="space-y-2.5">
            <h3 className="text-sm font-semibold text-[#157A7A]">অটো-ক্লিনআপ ও সেশন রিসেট</h3>
            <p className="text-xs text-[#0F2929]/60 leading-relaxed">
              ১৫ মিনিট নিষ্ক্রিয় থাকলে সব ড্রাফট, অডিও, সাবটাইটেল ও টেম্পোরারি ডেটা স্বয়ংক্রিয়ভাবে মুছে স্টুডিও লক হয়ে যাবে।
            </p>
            <div className="space-y-2 pt-0.5">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onClearNow();
                }}
                className="w-full h-11 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-bold text-red-700 flex items-center justify-center gap-2 transition-colors"
              >
                <Trash2 className="w-3.5 h-3.5" />
                এখনই সব ক্লিয়ার করুন
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetWorkspace();
                  onClose();
                }}
                className="w-full h-10 rounded-xl border border-[#157A7A]/18 bg-[#F4F9F9] hover:bg-[#157A7A]/10 text-xs font-semibold text-[#157A7A] flex items-center justify-center gap-2 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                শুধু স্ক্রিপ্ট ও স্টাইল রিসেট করুন
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
