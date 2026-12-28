import React from 'react';
import { AlertTriangle, Download, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error?.message || 'Unexpected error' };
  }

  handleExportRaw = () => {
    try {
      const raw = localStorage.getItem('barnameh_state_v2') ?? '{}';
      const blob = new Blob([raw], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `barnameh-emergency-backup-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      // ignore
    }
  };

  render() {
    if (!this.state.hasError) return this.props.children;
    const isEn = typeof document !== 'undefined' && document.documentElement.lang === 'en';
    return (
      <div className="min-h-screen flex items-center justify-center p-5 theme-page text-slate-900 dark:text-slate-100">
        <div className="w-full max-w-md theme-card p-6 space-y-4 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-rose-500/12 text-rose-600 flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <h1 className="text-base font-bold">
            {isEn ? 'Something went wrong' : 'خطای غیرمنتظره‌ای رخ داد'}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
            {isEn
              ? 'Your data is still safely stored on this device. Try reloading first, or download a backup.'
              : 'داده‌های تو همچنان با امنیت روی دستگاه ذخیره هستند. ابتدا صفحه را رفرش کن یا یک بکاپ بگیر.'}
          </p>
          <p dir="ltr" className="text-[11px] font-mono text-rose-500/80 break-all">
            {this.state.message}
          </p>
          <div className="flex gap-2 pt-2">
            <button
              onClick={() => window.location.reload()}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-2xl bg-brand-primary text-white text-xs font-bold"
            >
              <RotateCcw className="w-4 h-4" />
              {isEn ? 'Reload App' : 'بارگذاری مجدد'}
            </button>
            <button
              onClick={this.handleExportRaw}
              className="flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-2xl theme-subtle text-xs font-semibold"
            >
              <Download className="w-4 h-4" />
              {isEn ? 'Save Backup' : 'ذخیره بکاپ'}
            </button>
          </div>
        </div>
      </div>
    );
  }
}
