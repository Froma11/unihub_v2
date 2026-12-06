import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { haptics } from '../utils/haptics';
import { useSwipeToDismiss } from '../hooks/useSwipeToDismiss';

export interface BottomSheetModalProps {
  isOpen: boolean;
  onClose: () => void;
  children: React.ReactNode;
  /** Tailwind max-width class for desktop, e.g. 'max-w-md' | 'max-w-lg' | 'max-w-xl' | 'max-w-2xl' */
  maxWidthClass?: string;
  /** Additional classes applied to the modal dialog card */
  className?: string;
  /** Additional classes applied to the backdrop overlay */
  containerClassName?: string;
  /** Tailwind z-index class, default 'z-[110]' */
  zIndexClass?: string;
  /** Hide the top drag handle pill on mobile */
  hideHandle?: boolean;
  /** Disable swipe-down gesture */
  disableSwipe?: boolean;
  /** Accessibility label */
  ariaLabel?: string;
}

/**
 * Backward compatibility helper for triggerHaptic
 */
export function triggerHaptic(type: 'light' | 'medium' | 'heavy' = 'light') {
  if (type === 'heavy') haptics.heavy();
  else if (type === 'medium') haptics.medium();
  else haptics.light();
}

export const BottomSheetModal: React.FC<BottomSheetModalProps> = ({
  isOpen,
  onClose,
  children,
  maxWidthClass = 'max-w-lg',
  className = '',
  containerClassName = '',
  zIndexClass = 'z-[110]',
  hideHandle = false,
  disableSwipe = false,
  ariaLabel = 'Modal Dialog',
}) => {
  const backdropRef = useRef<HTMLDivElement | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseRef.current();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  // Lock body scroll and configure Telegram WebApp
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Tactile feedback on opening sheet
    haptics.medium();

    // Prevent Telegram container from capturing vertical drag gestures
    try {
      const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
      if (tg) {
        tg.disableVerticalSwipes?.();
        tg.expand?.();
      }
    } catch {}

    return () => {
      document.body.style.overflow = originalOverflow;
      try {
        const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
        if (tg) {
          tg.enableVerticalSwipes?.();
        }
      } catch {}
    };
  }, [isOpen]);

  // Smooth 60/120fps swipe-down-to-dismiss without re-binding on parent re-renders
  useSwipeToDismiss({
    isOpen,
    onClose,
    panelRef,
    backdropRef,
    disabled: disableSwipe,
  });

  if (!isOpen) return null;

  const modalNode = (
    <div
      ref={backdropRef}
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel}
      onClick={(e) => {
        if (e.target === backdropRef.current) {
          onClose();
        }
      }}
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 sm:backdrop-blur-sm transition-opacity duration-150 font-comfortaa ${containerClassName}`}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${maxWidthClass} bg-white dark:bg-surface-dark1 border-t sm:border border-slate-200/90 dark:border-white/[0.1] rounded-t-[32px] sm:rounded-3xl shadow-2xl overflow-hidden overscroll-y-contain flex flex-col max-h-[92vh] sm:max-h-[88vh] transform-gpu animate-sheet-slide-up sm:animate-mac-modal will-change-transform pb-[calc(env(safe-area-inset-bottom,0px)+0.25rem)] sm:pb-0 ${className}`}
      >
        {/* Mobile Swipe-Down Drag Pill Handle */}
        {!hideHandle && (
          <div
            data-drag-handle="true"
            className="sm:hidden pt-3.5 pb-2 px-6 flex items-center justify-center cursor-grab active:cursor-grabbing touch-none select-none shrink-0"
          >
            <div className="w-12 h-1.5 rounded-full bg-slate-300 dark:bg-slate-700 active:bg-slate-400 dark:active:bg-slate-600 transition-colors pointer-events-none" />
          </div>
        )}

        {children}
      </div>
    </div>
  );

  if (typeof document !== 'undefined') {
    return createPortal(modalNode, document.body);
  }

  return modalNode;
};
