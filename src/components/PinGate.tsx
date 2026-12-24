import { useState } from 'react';
import { Delete, Lock, ShieldAlert } from 'lucide-react';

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
    <div className="h-[100dvh] w-full bg-[#1b3128] flex items-center justify-center overflow-hidden p-0 md:p-6">
      <div className="w-full max-w-[440px] h-[100dvh] md:h-auto md:min-h-[580px] bg-[#254336] md:border border-[#365d4c] md:rounded-3xl flex flex-col justify-between px-6 py-8 md:shadow-2xl">
        {/* Top brand mark */}
        <div className="flex items-center justify-between">
          <span className="text-lg font-bold tracking-tight text-[#D9D28B] whitespace-nowrap">
            Not Errors
          </span>
          <span className="text-xs text-[#F7F5E8]/70">অ্যাডমিন স্টুডিও</span>
        </div>

        {/* Center PIN entry */}
        <div className="flex flex-col items-center text-center my-auto py-4">
          <div className="w-12 h-12 rounded-2xl bg-[#1b3128] border border-[#D9D28B]/35 flex items-center justify-center mb-5">
            <Lock className="w-5 h-5 text-[#D9D28B]" strokeWidth={1.8} />
          </div>

          <h1 className="text-xl font-bold text-[#F7F5E8] tracking-tight mb-1.5">
            স্টুডিও পিন লিখুন
          </h1>
          <p className="text-xs text-[#F7F5E8]/75 max-w-[280px] leading-relaxed mb-6">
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
                      ? 'bg-red-400 scale-110'
                      : 'bg-[#D9D28B] scale-110'
                    : 'bg-[#1b3128] border border-[#D9D28B]/40'
                }`}
              />
            ))}
          </div>

          <div className="h-5 mb-4 flex items-center justify-center">
            {error ? (
              <span className="text-xs text-red-300 font-medium">{error}</span>
            ) : storedPin === '1234' ? (
              <span className="text-xs text-[#D9D28B]/80">ডিফল্ট পিন: 1234 (সেটিংস থেকে পরিবর্তনযোগ্য)</span>
            ) : null}
          </div>

          {/* Numeric keypad */}
          <div className="grid grid-cols-3 gap-3 w-full max-w-[280px]">
            {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => handleDigit(n)}
                className="h-14 rounded-2xl bg-[#1b3128] hover:bg-[#162921] active:scale-95 text-lg font-medium text-[#F7F5E8] border border-[#365d4c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D28B] transition-all font-mono-time"
              >
                {n}
              </button>
            ))}
            <button
              type="button"
              onClick={handleSubmit}
              className="h-14 rounded-2xl bg-[#D9D28B] hover:bg-[#e5dfa0] active:scale-95 text-xs font-bold text-[#254336] border border-[#D9D28B] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#F7F5E8] transition-all whitespace-nowrap"
            >
              আনলক
            </button>
            <button
              type="button"
              onClick={() => handleDigit('0')}
              className="h-14 rounded-2xl bg-[#1b3128] hover:bg-[#162921] active:scale-95 text-lg font-medium text-[#F7F5E8] border border-[#365d4c] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D28B] transition-all font-mono-time"
            >
              0
            </button>
            <button
              type="button"
              onClick={handleDelete}
              aria-label="মুছুন"
              className="h-14 rounded-2xl bg-[#1b3128] hover:bg-[#162921] active:scale-95 text-[#D9D28B] border border-[#365d4c] flex items-center justify-center focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D9D28B] transition-all"
            >
              <Delete className="w-5 h-5" strokeWidth={1.8} />
            </button>
          </div>
        </div>

        {/* Footer reset action */}
        <div className="flex flex-col items-center gap-2 pt-4 border-t border-[#365d4c]/70">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="text-xs text-[#F7F5E8]/65 hover:text-[#D9D28B] transition-colors min-h-[36px]"
            >
              লোকাল পিন লক রিসেট করুন
            </button>
          ) : (
            <div className="flex items-center gap-2 text-xs">
              <ShieldAlert className="w-3.5 h-3.5 text-[#D9D28B] shrink-0" />
              <span className="text-[#F7F5E8]/80">পিন মুছে ফেলবেন?</span>
              <button
                type="button"
                onClick={onResetPin}
                className="text-[#D9D28B] font-semibold px-2 py-1 hover:underline"
              >
                হ্যাঁ, রিসেট
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="text-[#F7F5E8]/60 px-2 py-1 hover:text-[#F7F5E8]"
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
