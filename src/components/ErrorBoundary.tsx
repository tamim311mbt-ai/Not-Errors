import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw, Trash2 } from 'lucide-react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      errorMessage: '',
    };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'অজানা রেন্ডার ত্রুটি ঘটেছে।',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    // Log diagnostic context for local debugging without breaking UI recovery
    console.error('Not Errors runtime error:', error, info);
  }

  handleReload = (): void => {
    window.location.reload();
  };

  handleResetAndReload = (): void => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('not_errors_') || key.startsWith('kathareel_'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k));
      sessionStorage.removeItem('not_errors_unlocked_session');
    } catch {
      // Ignore storage access errors in restricted webviews
    }
    window.location.reload();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="min-h-[100dvh] w-full bg-[#FAF9F4] text-[#162920] flex items-center justify-center p-5">
        <div className="w-full max-w-[440px] rounded-3xl bg-[#FFFFFF] border border-[#254336]/12 p-6 shadow-xl shadow-[#254336]/8 space-y-5 text-center">
          <div className="flex items-center justify-between border-b border-[#254336]/10 pb-3">
            <span className="text-base font-bold tracking-tight text-[#254336]">
              Not Errors
            </span>
            <span className="text-xs text-[#254336]/60">রিকাভারি স্ক্রিন</span>
          </div>

          <div className="flex flex-col items-center gap-3 pt-1">
            <div className="w-12 h-12 rounded-2xl bg-[#D9D28B]/22 border border-[#D9D28B]/60 flex items-center justify-center">
              <AlertTriangle className="w-6 h-6 text-[#254336]" strokeWidth={1.9} />
            </div>
            <h1 className="text-xl font-bold text-[#162920]">
              অ্যাপটি চালু করতে সমস্যা হয়েছে
            </h1>
            <p className="text-xs text-[#254336]/75 leading-relaxed max-w-[320px]">
              সাদা স্ক্রিন এড়াতে এই নিরাপদ বার্তাটি দেখানো হচ্ছে। নিচের বাটন থেকে পেজটি পুনরায় লোড করুন অথবা লোকাল ডাটা রিসেট করুন।
            </p>
          </div>

          {this.state.errorMessage && (
            <div className="rounded-xl bg-[#FAF9F4] border border-[#254336]/15 px-3 py-2.5 text-left">
              <p className="text-[11px] text-[#254336] font-mono-time break-words leading-relaxed">
                {this.state.errorMessage}
              </p>
            </div>
          )}

          <div className="space-y-2.5 pt-1">
            <button
              type="button"
              onClick={this.handleReload}
              className="w-full h-11 rounded-xl bg-[#254336] hover:bg-[#1b3128] active:scale-[0.98] text-[#F7F5E8] font-bold text-sm flex items-center justify-center gap-2 transition-all shadow-sm"
            >
              <RotateCcw className="w-4 h-4" />
              পুনরায় লোড করুন
            </button>
            <button
              type="button"
              onClick={this.handleResetAndReload}
              className="w-full h-10 rounded-xl bg-[#D9D28B]/18 hover:bg-[#D9D28B]/30 border border-[#254336]/15 text-[#254336] font-semibold text-xs flex items-center justify-center gap-2 transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5" />
              লোকাল ক্যাশ রিসেট করে চালু করুন
            </button>
          </div>
        </div>
      </div>
    );
  }
}
