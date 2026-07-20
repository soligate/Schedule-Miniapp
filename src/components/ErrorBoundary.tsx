import React, { Component, ErrorInfo, ReactNode } from 'react';
import { safeStorage } from '../lib/storage';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export default class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error in ErrorBoundary:', error, errorInfo);
  }

  private handleClearAndReload = () => {
    try {
      safeStorage.removeItem('salon_user_cache');
      safeStorage.removeItem('salon_services_cache');
      safeStorage.removeItem('salon_bookings_cache');
      safeStorage.removeItem('salon_discounts_cache');
      window.localStorage.clear();
    } catch (e) {
      console.error(e);
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#0A0A0B] text-white flex flex-col items-center justify-center p-6 text-center font-sans" style={{ direction: 'rtl' }}>
          <div className="w-16 h-16 bg-red-500/10 text-red-400 rounded-full flex items-center justify-center mb-6 border border-red-500/20">
            ⚠️
          </div>
          <h1 className="text-xl font-bold mb-3 text-white">خطایی در برنامه رخ داده است</h1>
          <p className="text-sm text-zinc-400 max-w-md leading-relaxed mb-6">
            سیستم با یک خطای غیرمنتظره مواجه شد. این مشکل معمولاً به دلیل اطلاعات قدیمی ذخیره شده در مرورگر شماست.
          </p>
          
          <div className="bg-[#121214] border border-[#2A2A2E] rounded-2xl p-4 w-full max-w-md mb-6 text-left font-mono text-xs overflow-x-auto text-red-300">
            {this.state.error?.toString() || 'Unknown Error'}
          </div>

          <div className="flex space-x-3 space-x-reverse">
            <button
              onClick={() => window.location.reload()}
              className="bg-zinc-800 hover:bg-zinc-700 text-white text-sm font-semibold px-5 py-2.5 rounded-xl transition"
            >
              تلاش مجدد
            </button>
            <button
              onClick={this.handleClearAndReload}
              className="bg-gold-500 hover:bg-gold-600 text-black text-sm font-bold px-5 py-2.5 rounded-xl transition shadow-lg shadow-gold-500/10"
            >
              پاکسازی کش و راه‌اندازی مجدد
            </button>
          </div>
        </div>
      );
    }

    return this.children;
  }
}
