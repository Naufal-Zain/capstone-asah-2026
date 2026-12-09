import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

const ToastContext = createContext(null);

const TOAST_STYLES = {
  success: {
    icon: CheckCircle2,
    iconClass: 'text-emerald-600',
    borderClass: 'border-emerald-200',
    barClass: 'bg-emerald-500',
  },
  error: {
    icon: AlertCircle,
    iconClass: 'text-red-600',
    borderClass: 'border-red-200',
    barClass: 'bg-red-500',
  },
  info: {
    icon: Info,
    iconClass: 'text-amber-600',
    borderClass: 'border-amber-200',
    barClass: 'bg-amber-500',
  },
};

let toastId = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const timers = useRef(new Map());

  const dismiss = useCallback((id) => {
    const timer = timers.current.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.current.delete(id);
    }
    setToasts((previous) => previous.filter((toast) => toast.id !== id));
  }, []);

  const push = useCallback(
    (message, type = 'info') => {
      const id = ++toastId;
      const content = typeof message === 'string' ? message : String(message ?? '');

      setToasts((previous) => [...previous.slice(-2), { id, message: content, type }]);

      const timer = setTimeout(() => dismiss(id), 4500);
      timers.current.set(id, timer);

      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const timerMap = timers.current;
    return () => {
      timerMap.forEach((timer) => clearTimeout(timer));
      timerMap.clear();
    };
  }, []);

  const toast = useMemo(
    () => ({
      success: (message) => push(message, 'success'),
      error: (message) => push(message, 'error'),
      info: (message) => push(message, 'info'),
      dismiss,
    }),
    [push, dismiss],
  );

  return (
    <ToastContext.Provider value={toast}>
      {children}

      <div
        className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex flex-col items-center gap-2 px-3 pt-[max(0.75rem,env(safe-area-inset-top))]"
        aria-live="polite"
        aria-atomic="false"
      >
        {toasts.map((toastItem) => {
          const style = TOAST_STYLES[toastItem.type] || TOAST_STYLES.info;
          const Icon = style.icon;

          return (
            <div
              key={toastItem.id}
              role={toastItem.type === 'error' ? 'alert' : 'status'}
              className={`pointer-events-auto relative flex w-full max-w-sm items-start gap-2.5 overflow-hidden rounded-xl border bg-white py-2.5 pl-3 pr-2 shadow-lg animate-toast-in ${style.borderClass}`}
            >
              <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${style.iconClass}`} aria-hidden="true" />
              <p className="flex-1 text-xs font-medium leading-relaxed text-gray-800">
                {toastItem.message}
              </p>
              <button
                type="button"
                onClick={() => dismiss(toastItem.id)}
                className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-gray-400 transition-colors hover:bg-gray-100 hover:text-gray-600"
                aria-label="Tutup notifikasi"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
              <span className={`absolute bottom-0 left-0 h-0.5 ${style.barClass}`} aria-hidden="true" />
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error('useToast must be used within a ToastProvider');
  }
  return context;
}
