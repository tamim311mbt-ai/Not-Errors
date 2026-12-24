import { useRef, useState } from 'react';
import { Download, Lock, RotateCcw, Upload, X } from 'lucide-react';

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
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#162920]/40 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] max-h-[85dvh] bg-[#FFFFFF] border-t md:border border-[#254336]/15 rounded-t-3xl md:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#254336]/10 bg-[#FAF9F4]/60">
          <h2 className="text-base font-bold text-[#254336]">স্টুডিও সেটিংস</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="সেটিংস বন্ধ করুন"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#162920]/60 hover:text-[#254336] hover:bg-[#D9D28B]/24 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-6">
          {/* Admin PIN Lock section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#254336]">অ্যাডমিন পিন লক</h3>
                <p className="text-xs text-[#162920]/60 mt-0.5 leading-relaxed">
                  সুবিধার জন্য ব্রাউজারে (localStorage) রাখা সাধারণ UI লক — সার্ভার অথেনটিকেশন নয়।
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTogglePinEnabled(!pinEnabled)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  pinEnabled
                    ? 'bg-[#254336] text-[#F7F5E8]'
                    : 'bg-[#FAF9F4] text-[#162920]/70 border border-[#254336]/15 hover:text-[#254336]'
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
                className="flex-1 h-10 px-3 rounded-xl bg-[#FAF9F4] border border-[#254336]/15 text-sm text-[#162920] placeholder:text-[#162920]/40 focus:outline-none focus:bg-[#FFFFFF] focus:border-[#254336]"
              />
              <button
                type="button"
                onClick={handleSavePin}
                className="h-10 px-4 rounded-xl bg-[#D9D28B]/28 hover:bg-[#D9D28B]/45 border border-[#254336]/20 text-xs font-bold text-[#254336] whitespace-nowrap transition-colors"
              >
                সংরক্ষণ করুন
              </button>
            </div>
            {pinMsg && <p className="text-xs text-[#254336] font-medium">{pinMsg}</p>}

            {pinEnabled && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow();
                }}
                className="w-full h-10 rounded-xl border border-[#254336]/15 bg-[#FAF9F4] hover:bg-[#D9D28B]/20 text-xs font-semibold text-[#254336] flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-[#254336]" />
                এখনই স্টুডিও লক করুন
              </button>
            )}
          </section>

          <hr className="border-[#254336]/10" />

          {/* Bottom-center Brand Logo Contrast Toggle (per mode) */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-sm font-semibold text-[#254336]">
                ব্র্যান্ড লোগো ({activeMode === 'card' ? 'কার্ড' : 'ভিডিও'})
              </h3>
              <p className="text-xs text-[#162920]/60 mt-0.5 leading-relaxed">
                অটো মোডে নিচের মাঝখানের ব্যাকগ্রাউন্ডের উজ্জ্বলতা অনুযায়ী স্বয়ংক্রিয়ভাবে মানানসই লোগো বেছে নেয়।
              </p>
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
                    className={`h-9 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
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
          </section>

          <hr className="border-[#254336]/10" />

          {/* Local Project Backup */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#254336]">প্রজেক্ট ব্যাকআপ</h3>
            <p className="text-xs text-[#162920]/60 leading-relaxed">
              আপনার স্ক্রিপ্ট, টাইমস্ট্যাম্প, থিম ও ওয়াটারমার্ক JSON ফাইল হিসেবে সংরক্ষণ বা লোড করুন।
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportProjectJson}
                className="h-11 rounded-xl bg-[#FAF9F4] hover:bg-[#D9D28B]/20 border border-[#254336]/15 text-xs font-semibold text-[#254336] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#254336]" />
                JSON সেভ করুন
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-11 rounded-xl bg-[#FAF9F4] hover:bg-[#D9D28B]/20 border border-[#254336]/15 text-xs font-semibold text-[#254336] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#254336]" />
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

          <hr className="border-[#254336]/10" />

          {/* Font & Hosting Details */}
          <section className="space-y-2 text-xs text-[#162920]/65">
            <div className="flex items-center justify-between">
              <span className="text-[#254336] font-semibold">বাংলা ফন্ট</span>
              <span>Ador Noirrit · Hind Siliguri · {fontsReady ? 'প্রস্তুত' : 'লোড হচ্ছে'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#254336] font-semibold">GitHub Pages</span>
              <span>রিলেটিভ পাথ (base: './')</span>
            </div>
            <p className="text-xs text-[#162920]/50 leading-relaxed pt-1">
              অফলাইন ফন্ট <code className="text-[#254336] font-medium">public/fonts/</code> এবং লুপ ভিডিও <code className="text-[#254336] font-medium">public/loops/</code> ফোল্ডারে রাখতে পারবেন।
            </p>
          </section>

          <hr className="border-[#254336]/10" />

          <button
            type="button"
            onClick={() => {
              onResetWorkspace();
              onClose();
            }}
            className="w-full h-11 rounded-xl border border-red-200 bg-red-50 hover:bg-red-100 text-xs font-semibold text-red-700 flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            স্ক্রিপ্ট ও স্টাইল রিসেট করুন
          </button>
        </div>
      </div>
    </div>
  );
}
