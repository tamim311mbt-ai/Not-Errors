import { useState } from 'react';
import { Delete, Lock, ShieldAlert } from 'lucide-react';
import { BrandLogo } from './BrandLogo';

interface PinGateProps {
  storedPin: string;
  onUnlock: () => void;
  onResetPin: () => void;
}

export function PinGate({ storedPin, onUnlock, onResetPin }: PinGateProps) {
  const [digits, setDigits] = useState('');
  const [error, setError] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDigit = (d: string) => {
    if (digits.length >= 6) return;
    const next = digits + d;
    setDigits(next);
    setError('');
    if (next.length === storedPin.length) {
      if (next === storedPin) {
        onUnlock();
      } else {
        setError('ভুল পিন দিয়েছেন। আবার চেষ্টা করুন।');
        setTimeout(() => setDigits(''), 260);
      }
    }
  };

  const handleDelete = () => {
    setDigits((prev) => prev.slice(0, -1));
    setError('');
  };

  const handleSubmit = () => {
    if (digits === storedPin) {
      onUnlock();
    } else {
      setError('ভুল পিন দিয়েছেন। আবার চেষ্টা করুন।');
      setDigits('');
    }
  };

  const pinLen = Math.max(4, Math.min(6, storedPin.length));

  return (
    <div className="h-[100dvh] w-full bg-[#F4F9F9] flex items-center justify-center overflow-hidden p-0 md:p-6">
      <div className="w-full max-w-[440px] h-[100dvh] md:h-auto md:min-h-[580px] bg-[#FFFFFF] md:border border-[#157A7A]/16 md:rounded-3xl flex flex-col justify-between px-6 py-8 md:shadow-xl shadow-[#157A7A]/8">
        {/* Top brand mark */}
        <div className="flex items-center justify-between">
          <BrandLogo variant="light-bg" className="h-8 w-auto" />
          <span className="text-xs text-[#0F2929]/60 font-medium">অ্যাডমিন স্টুডিও</span>
        </div>

        {/* Center PIN entry */}
        <div className="flex flex-col items-center text-center my-auto py-4">
          <div className="w-12 h-12 rounded-2xl bg-[#157A7A]/10 border border-[#157A7A]/25 flex items-center justify-center mb-5">
            <Lock className="w-5 h-5 text-[#157A7A]" strokeWidth={1.8} />
          </div>

          <h1 className="text-xl font-bold text-[#0F2929] tracking-tight mb-1.5">
            স্টুডিও পিন লিখুন
          </h1>
          <p className="text-xs text-[#0F2929]/65 max-w-[280px] leading-relaxed mb-6">
            এটি ব্রাউজারে সংরক্ষিত সাধারণ UI লক (localStorage)। প্রকৃত সার্ভার অথেনটিকেশন নয়।
          </p>

          {/* PIN indicator slots */}
          <div className="flex items-center justify-center gap-3 mb-3">
            {Array.from({ length: pinLen }).map((_, i) => (
              <div
                key={i}
                className={`w-3.5 h-3.5 rounded-full transition-all duration-150 ${
                  i < digits.length
                    ? error
                      ? 'bg-red-500 scale-110'
                      : 'bg-[#157A7A] scale-110'
                    : 'bg-[#F4F9F9] border border-[#157A7A]/35'
                }`}
              />
            ))}
          </div>

          <div className="h-5 mb-4 flex items-center justify-center">
            {error && (
              <span className="text-xs text-red-600 font-medium">{error}</span>
            )}
          </div>

          {/* Numeric keypad */}
          <div className="grid grid-cols-3 gap-3 w-full max-w-[280px]">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => handleDigit(n)}
                className="h-14 rounded-2xl bg-[#F4F9F9] hover:bg-[#157A7A]/10 active:scale-95 text-lg font-semibold text-[#0F2929] border border-[#157A7A]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-all font-mono-time"
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={handleSubmit}
              className="h-14 rounded-2xl bg-[#157A7A] hover:bg-[#106363] active:scale-95 text-xs font-bold text-[#FFFFFF] border border-[#157A7A] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-all whitespace-nowrap shadow-xs"
            >
              আনলক
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-14 rounded-2xl bg-[#F4F9F9] hover:bg-[#157A7A]/10 active:scale-95 text-lg font-semibold text-[#0F2929] border border-[#157A7A]/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-all font-mono-time"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleDelete}
              aria-label="মুছুন"
              className="h-14 rounded-2xl bg-[#F4F9F9] hover:bg-[#157A7A]/10 active:scale-95 text-[#157A7A] border border-[#157A7A]/15 flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#157A7A] transition-all"
            >
              <Delete className="w-5 h-5" strokeWidth={1.8} />
            </button>
          </div>
        </div>

        {/* Footer reset action */}
        <div className="flex flex-col items-center gap-2 pt-4 border-t border-[#157A7A]/12">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs text-[#0F2929]/55 hover:text-[#157A7A] transition-colors min-h-[36px]"
            >
              লোকাল পিন লক রিসেট করুন
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <ShieldAlert className="w-3.5 h-3.5 text-[#157A7A] shrink-0" />
              <span className="text-[#0F2929]/80">পিন মুছে ফেলবেন?</span>
              <button
                type="button"
                onClick={onResetPin}
                className="text-[#157A7A] font-semibold px-2 py-1 hover:underline"
              >
                হ্যাঁ, রিসেট
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-[#0F2929]/55 px-2 py-1 hover:text-[#0F2929]"
              >
                বাতিল
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
