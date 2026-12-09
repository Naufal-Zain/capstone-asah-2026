import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    console.error('Unhandled UI error:', error, info?.componentStack);
  }

  render() {
    if (!this.state.hasError) return this.props.children;

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-sm rounded-2xl border border-red-200 bg-white p-6 text-center">
          <div className="mx-auto grid h-12 w-12 place-items-center rounded-lg bg-red-50 text-red-700">
            <AlertTriangle className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-base font-semibold text-gray-900">Terjadi kendala pada aplikasi</h1>
          <p className="mt-1.5 text-xs leading-relaxed text-gray-500">
            Halaman gagal ditampilkan. Data transaksi tetap aman. Silakan muat ulang aplikasi untuk
            melanjutkan.
          </p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="app-primary mt-5 w-full text-xs"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Muat ulang aplikasi
          </button>
        </div>
      </div>
    );
  }
}
