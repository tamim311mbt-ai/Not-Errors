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
      className="fixed inset-0 z-50 flex items-end md:items-center justify-center bg-[#0f1d17]/75 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        className="w-full max-w-[480px] max-h-[85dvh] bg-[#254336] border-t md:border border-[#365d4c] rounded-t-3xl md:rounded-2xl flex flex-col overflow-hidden shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#365d4c]">
          <h2 className="text-base font-bold text-[#F7F5E8]">স্টুডিও সেটিংস</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="সেটিংস বন্ধ করুন"
            className="w-9 h-9 rounded-full flex items-center justify-center text-[#F7F5E8]/70 hover:text-[#D9D28B] hover:bg-[#1b3128] transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto studio-scroll p-5 space-y-6">
          {/* Admin PIN Lock section */}
          <section className="space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-[#F7F5E8]">অ্যাডমিন পিন লক</h3>
                <p className="text-xs text-[#F7F5E8]/70 mt-0.5 leading-relaxed">
                  সুবিধার জন্য ব্রাউজারে (localStorage) রাখা সাধারণ UI লক — সার্ভার অথেনটিকেশন নয়।
                </p>
              </div>
              <button
                type="button"
                onClick={() => onTogglePinEnabled(!pinEnabled)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap shrink-0 transition-colors ${
                  pinEnabled
                    ? 'bg-[#D9D28B] text-[#254336]'
                    : 'bg-[#1b3128] text-[#F7F5E8]/75 border border-[#365d4c] hover:text-[#F7F5E8]'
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
                className="flex-1 h-10 px-3 rounded-xl bg-[#1b3128] border border-[#365d4c] text-sm text-[#F7F5E8] placeholder:text-[#F7F5E8]/45 focus:outline-none focus:border-[#D9D28B]"
              />
              <button
                type="button"
                onClick={handleSavePin}
                className="h-10 px-4 rounded-xl bg-[#1b3128] hover:bg-[#162921] border border-[#D9D28B]/40 text-xs font-semibold text-[#D9D28B] whitespace-nowrap transition-colors"
              >
                সংরক্ষণ করুন
              </button>
            </div>
            {pinMsg && <p className="text-xs text-[#D9D28B]">{pinMsg}</p>}

            {pinEnabled && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onLockNow();
                }}
                className="w-full h-10 rounded-xl border border-[#365d4c] bg-[#1b3128] hover:bg-[#162921] text-xs font-medium text-[#F7F5E8] flex items-center justify-center gap-2 transition-colors"
              >
                <Lock className="w-3.5 h-3.5 text-[#D9D28B]" />
                এখনই স্টুডিও লক করুন
              </button>
            )}
          </section>

          <hr className="border-[#365d4c]/80" />

          {/* Top-right Brand Logo Contrast Toggle (per mode) */}
          <section className="space-y-2.5">
            <div>
              <h3 className="text-sm font-semibold text-[#F7F5E8]">
                ব্র্যান্ড লোগো ({activeMode === 'card' ? 'কার্ড' : 'ভিডিও'})
              </h3>
              <p className="text-xs text-[#F7F5E8]/70 mt-0.5 leading-relaxed">
                অটো মোডে নিচের মাঝখানের ব্যাকগ্রাউন্ডের উজ্জ্বলতা অনুযায়ী স্বয়ংক্রিয়ভাবে মানানসই লোগো বেছে নেয়।
              </p>
            </div>
            <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-[#1b3128] border border-[#365d4c]">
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
                        ? 'bg-[#D9D28B] text-[#162920]'
                        : 'text-[#F7F5E8]/75 hover:text-[#F7F5E8]'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </section>

          <hr className="border-[#365d4c]/80" />

          {/* Local Project Backup */}
          <section className="space-y-3">
            <h3 className="text-sm font-semibold text-[#F7F5E8]">প্রজেক্ট ব্যাকআপ</h3>
            <p className="text-xs text-[#F7F5E8]/70 leading-relaxed">
              আপনার স্ক্রিপ্ট, টাইমস্ট্যাম্প, থিম ও ওয়াটারমার্ক JSON ফাইল হিসেবে সংরক্ষণ বা লোড করুন।
            </p>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={onExportProjectJson}
                className="h-11 rounded-xl bg-[#1b3128] hover:bg-[#162921] border border-[#365d4c] text-xs font-medium text-[#F7F5E8] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5 text-[#D9D28B]" />
                JSON সেভ করুন
              </button>
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="h-11 rounded-xl bg-[#1b3128] hover:bg-[#162921] border border-[#365d4c] text-xs font-medium text-[#F7F5E8] flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5 text-[#D9D28B]" />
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

          <hr className="border-[#365d4c]/80" />

          {/* Font & Hosting Details */}
          <section className="space-y-2 text-xs text-[#F7F5E8]/70">
            <div className="flex items-center justify-between">
              <span className="text-[#F7F5E8] font-medium">বাংলা ফন্ট</span>
              <span>Anek Bangla · {fontsReady ? 'প্রস্তুত' : 'লোড হচ্ছে'}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-[#F7F5E8] font-medium">GitHub Pages</span>
              <span>রিলেটিভ পাথ (base: './')</span>
            </div>
            <p className="text-xs text-[#F7F5E8]/55 leading-relaxed pt-1">
              অফলাইন ফন্ট <code className="text-[#D9D28B]/90">public/fonts/</code> এবং লুপ ভিডিও <code className="text-[#D9D28B]/90">public/loops/</code> ফোল্ডারে রাখতে পারবেন।
            </p>
          </section>

          <hr className="border-[#365d4c]/80" />

          <button
            type="button"
            onClick={() => {
              onResetWorkspace();
              onClose();
            }}
            className="w-full h-11 rounded-xl border border-red-400/35 bg-red-500/15 hover:bg-red-500/25 text-xs font-semibold text-red-200 flex items-center justify-center gap-2 transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            স্ক্রিপ্ট ও স্টাইল রিসেট করুন
          </button>
        </div>
      </div>
    </div>
  );
}
