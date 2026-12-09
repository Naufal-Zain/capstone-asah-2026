import React, { useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'textarea:not([disabled])',
  'input:not([disabled])',
  'select:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

// Track stacked modals so only the topmost one reacts to ESC/focus and owns scroll lock.
const openModals = [];

/**
 * Accessible modal primitive.
 * - role="dialog" + aria-modal
 * - ESC to close, backdrop click to close
 * - focus trap + focus restore
 * - body scroll lock
 * - "center" (dialog) or "sheet" (bottom sheet) layout
 */
export default function Modal({
  open,
  onClose,
  labelledBy,
  children,
  variant = 'center',
  overlayClassName = '',
  panelClassName = '',
  closeOnBackdrop = true,
}) {
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;

    const panel = panelRef.current;
    const previouslyFocused = document.activeElement;

    openModals.push(panel);
    const ownsScrollLock = openModals.length === 1;
    const previousOverflow = document.body.style.overflow;
    if (ownsScrollLock) document.body.style.overflow = 'hidden';

    const getFocusable = () =>
      panel
        ? Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
            (element) => element.offsetParent !== null,
          )
        : [];

    const firstFocusable = getFocusable()[0] || panel;
    firstFocusable?.focus?.({ preventScroll: true });

    const handleKeyDown = (event) => {
      if (openModals[openModals.length - 1] !== panel) return;

      if (event.key === 'Escape') {
        event.preventDefault();
        event.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (event.key !== 'Tab') return;

      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        panel?.focus?.();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown, true);

    return () => {
      document.removeEventListener('keydown', handleKeyDown, true);
      const index = openModals.lastIndexOf(panel);
      if (index > -1) openModals.splice(index, 1);
      if (ownsScrollLock) document.body.style.overflow = previousOverflow;
      if (previouslyFocused && typeof previouslyFocused.focus === 'function') {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [open]);

  if (!open) return null;

  const overlayBase =
    variant === 'sheet'
      ? 'fixed inset-0 z-50 flex flex-col justify-end bg-gray-900/50'
      : variant === 'plain'
        ? 'fixed inset-0 z-50 bg-gray-900/50'
        : 'fixed inset-0 z-50 flex items-center justify-center bg-gray-900/50 p-3';

  return (
    <div
      className={`${overlayBase} ${overlayClassName}`}
      onClick={
        closeOnBackdrop
          ? (event) => {
              if (event.target === event.currentTarget) onClose?.();
            }
          : undefined
      }
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        className={`${variant === 'sheet' ? 'animate-sheet-up' : 'animate-modal-in'} ${panelClassName}`}
      >
        {children}
      </div>
    </div>
  );
}
