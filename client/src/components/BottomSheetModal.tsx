import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { haptics } from '../utils/haptics';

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

  // Close on Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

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

  // High-performance Native Touch Gesture Engine (Direct DOM manipulation at 60/120fps)
  useEffect(() => {
    if (!isOpen || disableSwipe) return;
    const panel = panelRef.current;
    const backdrop = backdropRef.current;
    if (!panel) return;

    let startY: number | null = null;
    let startX: number | null = null;
    let startTime: number = 0;
    let currentDeltaY: number = 0;
    let isDragging = false;
    let hasTriggeredThreshold = false;
    let isExiting = false;
    let animationFrameId: number | null = null;

    // Reset panel transforms on mount
    panel.style.transform = '';
    panel.style.transition = '';
    if (backdrop) {
      backdrop.style.opacity = '1';
      backdrop.style.transition = '';
    }

    const onTouchStart = (e: TouchEvent) => {
      if (isExiting) return;
      const target = e.target as HTMLElement;

      // Ignore interactive form controls and canvas
      if (['INPUT', 'TEXTAREA', 'SELECT', 'CANVAS'].includes(target.tagName)) {
        return;
      }

      // Check if touch is on drag handle or designated header
      const isHandle = Boolean(target.closest('[data-drag-handle="true"]'));
      const isHeader = Boolean(target.closest('[data-sheet-header="true"]'));

      // If touching content area, check scroll position
      if (!isHandle && !isHeader) {
        const scrollable = target.closest('.overflow-y-auto, .overflow-y-scroll, .custom-scrollbar');
        if (scrollable && scrollable.scrollTop > 1) {
          // Inner scrollable content is not at the top, permit normal scrolling
          return;
        }
      }

      const touch = e.touches[0];
      startY = touch.clientY;
      startX = touch.clientX;
      startTime = Date.now();
      currentDeltaY = 0;
      isDragging = isHandle || isHeader;
      hasTriggeredThreshold = false;

      // Clear any CSS animation so inline transforms have full 60fps hardware priority
      panel.style.animation = 'none';
      panel.style.transition = 'none';
      if (backdrop) {
        backdrop.style.transition = 'none';
      }
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY === null || startX === null || isExiting) return;

      const touch = e.touches[0];
      const deltaY = touch.clientY - startY;
      const deltaX = touch.clientX - startX;

      // If predominantly horizontal, ignore swipe gesture
      if (!isDragging && Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 8) {
        startY = null;
        startX = null;
        return;
      }

      const target = e.target as HTMLElement;
      const isHandle = Boolean(target.closest('[data-drag-handle="true"]'));
      const isHeader = Boolean(target.closest('[data-sheet-header="true"]'));

      // Swipe down
      if (deltaY > 0) {
        if (!isDragging) {
          if (!isHandle && !isHeader) {
            const scrollable = target.closest('.overflow-y-auto, .overflow-y-scroll, .custom-scrollbar');
            if (scrollable && scrollable.scrollTop > 1) {
              return;
            }
          }
          if (deltaY > 4) {
            isDragging = true;
          }
        }

        if (isDragging) {
          if (e.cancelable) {
            e.preventDefault();
          }

          currentDeltaY = deltaY;

          // Haptic threshold tick (at 75px)
          if (deltaY > 75 && !hasTriggeredThreshold) {
            hasTriggeredThreshold = true;
            haptics.medium();
          } else if (deltaY <= 75 && hasTriggeredThreshold) {
            hasTriggeredThreshold = false;
          }

          if (animationFrameId) cancelAnimationFrame(animationFrameId);
          animationFrameId = requestAnimationFrame(() => {
            panel.style.transform = `translate3d(0, ${deltaY}px, 0)`;
            if (backdrop) {
              const opacity = Math.max(0.15, 1 - deltaY / 380);
              backdrop.style.opacity = String(opacity);
            }
          });
        }
      } else if (isDragging || isHandle || isHeader) {
        // Swipe up: logarithmic elastic rubber-band resistance
        if (e.cancelable) {
          e.preventDefault();
        }
        isDragging = true;
        const dampened = -Math.pow(Math.abs(deltaY), 0.6) * 1.8;
        currentDeltaY = dampened;

        if (animationFrameId) cancelAnimationFrame(animationFrameId);
        animationFrameId = requestAnimationFrame(() => {
          panel.style.transform = `translate3d(0, ${Math.max(-25, dampened)}px, 0)`;
        });
      }
    };

    const onTouchEnd = () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      if (isExiting) return;

      if (!isDragging && currentDeltaY === 0) {
        startY = null;
        startX = null;
        return;
      }

      const elapsed = Math.max(1, Date.now() - startTime);
      const velocity = currentDeltaY / elapsed; // px per ms
      const shouldDismiss = currentDeltaY > 75 || (velocity > 0.45 && currentDeltaY > 30);

      if (shouldDismiss) {
        isExiting = true;
        haptics.heavy();
        panel.style.transition = 'transform 0.18s cubic-bezier(0.32, 0, 0.67, 0)';
        panel.style.transform = 'translate3d(0, 100%, 0)';
        if (backdrop) {
          backdrop.style.transition = 'opacity 0.18s ease-out';
          backdrop.style.opacity = '0';
        }
        setTimeout(() => {
          onClose();
        }, 180);
      } else {
        // Smoothly snap back to place
        panel.style.transition = 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)';
        panel.style.transform = 'translate3d(0, 0, 0)';
        if (backdrop) {
          backdrop.style.transition = 'opacity 0.22s ease-out';
          backdrop.style.opacity = '1';
        }
      }

      startY = null;
      startX = null;
      isDragging = false;
      currentDeltaY = 0;
    };

    // Attach native non-passive listener to prevent browser scroll conflicts
    panel.addEventListener('touchstart', onTouchStart, { passive: true });
    panel.addEventListener('touchmove', onTouchMove, { passive: false });
    panel.addEventListener('touchend', onTouchEnd, { passive: true });
    panel.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      if (animationFrameId) cancelAnimationFrame(animationFrameId);
      panel.removeEventListener('touchstart', onTouchStart);
      panel.removeEventListener('touchmove', onTouchMove);
      panel.removeEventListener('touchend', onTouchEnd);
      panel.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [isOpen, disableSwipe, onClose]);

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
      className={`fixed inset-0 ${zIndexClass} flex items-end sm:items-center justify-center p-0 sm:p-4 bg-slate-950/75 backdrop-blur-sm transition-opacity duration-150 font-comfortaa ${containerClassName}`}
    >
      <div
        ref={panelRef}
        onClick={(e) => e.stopPropagation()}
        className={`relative w-full ${maxWidthClass} bg-white dark:bg-surface-dark1 border-t sm:border border-slate-200/90 dark:border-white/[0.1] rounded-t-[32px] sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[92vh] sm:max-h-[88vh] transform-gpu animate-sheet-slide-up sm:animate-mac-modal will-change-transform pb-[calc(env(safe-area-inset-bottom,0px)+0.25rem)] sm:pb-0 ${className}`}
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
