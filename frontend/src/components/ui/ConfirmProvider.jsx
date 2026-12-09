import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from 'react';
import { AlertTriangle, HelpCircle } from 'lucide-react';
import Modal from './Modal';

const ConfirmContext = createContext(null);

export function ConfirmProvider({ children }) {
  const [request, setRequest] = useState(null);
  const resolverRef = useRef(null);

  const confirm = useCallback((options = {}) => {
    // Resolve any pending request so awaiting callers never hang.
    if (resolverRef.current) {
      resolverRef.current(false);
      resolverRef.current = null;
    }

    const config =
      typeof options === 'string'
        ? { message: options }
        : {
            title: options.title,
            message: options.message,
            confirmLabel: options.confirmLabel,
            cancelLabel: options.cancelLabel,
            tone: options.tone,
          };

    setRequest(config);

    return new Promise((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  const finish = useCallback((result) => {
    if (resolverRef.current) {
      resolverRef.current(result);
      resolverRef.current = null;
    }
    setRequest(null);
  }, []);

  const value = useMemo(() => confirm, [confirm]);
  const isDanger = request?.tone === 'danger';
  const Icon = isDanger ? AlertTriangle : HelpCircle;

  return (
    <ConfirmContext.Provider value={value}>
      {children}

      <Modal
        open={Boolean(request)}
        onClose={() => finish(false)}
        labelledBy="confirm-dialog-title"
        panelClassName="w-full max-w-sm rounded-2xl bg-white p-5 shadow-lg"
        overlayClassName="z-[90]"
      >
        <div className="flex items-start gap-3">
          <span
            className={`grid h-10 w-10 shrink-0 place-items-center rounded-lg ${
              isDanger ? 'bg-red-50 text-red-700' : 'bg-amber-50 text-amber-900'
            }`}
          >
            <Icon className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id="confirm-dialog-title" className="text-sm font-semibold text-gray-900">
              {request?.title || 'Konfirmasi'}
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-gray-600">{request?.message}</p>
          </div>
        </div>

        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => finish(false)}
            className="app-secondary min-h-11 flex-1"
          >
            {request?.cancelLabel || 'Batal'}
          </button>
          <button
            type="button"
            onClick={() => finish(true)}
            className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-xl py-2.5 text-xs font-semibold text-white transition-colors ${
              isDanger
                ? 'bg-red-700 hover:bg-red-800'
                : 'bg-amber-700 hover:bg-amber-800'
            }`}
          >
            {request?.confirmLabel || 'Ya, lanjutkan'}
          </button>
        </div>
      </Modal>
    </ConfirmContext.Provider>
  );
}

export function useConfirm() {
  const context = useContext(ConfirmContext);
  if (!context) {
    throw new Error('useConfirm must be used within a ConfirmProvider');
  }
  return context;
}
