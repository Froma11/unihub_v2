import { RefObject, useEffect, useRef } from 'react';
import { haptics } from '../utils/haptics';

interface UseSwipeToDismissOptions {
  isOpen: boolean;
  onClose: () => void;
  panelRef: RefObject<HTMLElement | null>;
  backdropRef?: RefObject<HTMLElement | null>;
  disabled?: boolean;
  /** Threshold in pixels to dismiss, default 75 */
  thresholdPx?: number;
}

/**
 * High-performance 60/120fps touch swipe-down-to-dismiss hook.
 * Uses refs for callbacks and caches scrollable containers on touchstart so
 * parent re-renders (e.g. 1s clock ticks) never tear down active gestures.
 */
export function useSwipeToDismiss({
  isOpen,
  onClose,
  panelRef,
  backdropRef,
  disabled = false,
  thresholdPx = 75,
}: UseSwipeToDismissOptions) {
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    if (!isOpen || disabled) return;
    const panel = panelRef.current;
    const backdrop = backdropRef?.current || null;
    if (!panel) return;

    let startY: number | null = null;
    let startX: number | null = null;
    let startTime = 0;
    let currentDeltaY = 0;
    let latestRenderY = 0;
    let isDragging = false;
    let isHandleOrHeader = false;
    let cachedScrollable: Element | null = null;
    let hasTriggeredThreshold = false;
    let isExiting = false;
    let rafId: number | null = null;
    let closeTimer: number | null = null;

    // Reset transforms once on open
    panel.style.transform = '';
    panel.style.transition = '';
    panel.style.animation = '';
    if (backdrop) {
      backdrop.style.opacity = '1';
      backdrop.style.transition = '';
    }

    const flushFrame = () => {
      rafId = null;
      const y = latestRenderY;
      panel.style.transform = `translate3d(0, ${y}px, 0)`;
      if (backdrop && y >= 0) {
        const opacity = Math.max(0.15, 1 - y / 380);
        backdrop.style.opacity = String(opacity);
      }
    };

    const scheduleRender = (y: number) => {
      latestRenderY = y;
      if (rafId === null) {
        rafId = requestAnimationFrame(flushFrame);
      }
    };

    const onTouchStart = (e: TouchEvent) => {
      if (isExiting || e.touches.length !== 1) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;

      // Ignore form controls, canvas, and embedded iframes
      if (['INPUT', 'TEXTAREA', 'SELECT', 'CANVAS', 'IFRAME'].includes(target.tagName)) {
        return;
      }

      const isHandle = Boolean(target.closest('[data-drag-handle="true"]'));
      const isHeader = Boolean(target.closest('[data-sheet-header="true"]'));
      isHandleOrHeader = isHandle || isHeader;
      cachedScrollable = isHandleOrHeader
        ? null
        : target.closest('.overflow-y-auto, .overflow-y-scroll, .overflow-auto, .custom-scrollbar');

      // If inner scrollable is already scrolled down, allow normal scroll instead of drag
      if (!isHandleOrHeader && cachedScrollable && cachedScrollable.scrollTop > 2) {
        return;
      }

      const touch = e.touches[0];
      startY = touch.clientY;
      startX = touch.clientX;
      startTime = performance.now();
      currentDeltaY = 0;
      isDragging = isHandle;
      hasTriggeredThreshold = false;
    };

    const onTouchMove = (e: TouchEvent) => {
      if (startY === null || startX === null || isExiting || e.touches.length !== 1) return;

      const touch = e.touches[0];
      const deltaY = touch.clientY - startY;
      const deltaX = touch.clientX - startX;

      if (!isDragging) {
        // Horizontal gesture -> release to browser/carousel
        if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > 6) {
          startY = null;
          startX = null;
          return;
        }

        if (deltaY > 6) {
          if (!isHandleOrHeader && cachedScrollable && cachedScrollable.scrollTop > 2) {
            // Content is scrolled; abort swipe-to-dismiss
            startY = null;
            startX = null;
            return;
          }
          isDragging = true;
          // Freeze CSS entrance animation & transitions once when drag actually starts
          panel.style.animation = 'none';
          panel.style.transition = 'none';
          if (backdrop) {
            backdrop.style.transition = 'none';
          }
        } else if (deltaY < -6 && isHandleOrHeader) {
          isDragging = true;
          panel.style.animation = 'none';
          panel.style.transition = 'none';
        } else {
          return;
        }
      }

      if (deltaY >= 0) {
        if (e.cancelable) e.preventDefault();
        currentDeltaY = deltaY;

        if (deltaY > thresholdPx && !hasTriggeredThreshold) {
          hasTriggeredThreshold = true;
          haptics.medium();
        } else if (deltaY <= thresholdPx && hasTriggeredThreshold) {
          hasTriggeredThreshold = false;
        }

        scheduleRender(deltaY);
      } else if (isHandleOrHeader) {
        if (e.cancelable) e.preventDefault();
        const dampened = Math.max(-24, -Math.pow(Math.abs(deltaY), 0.6) * 1.8);
        currentDeltaY = dampened;
        scheduleRender(dampened);
      }
    };

    const onTouchEnd = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (isExiting) return;

      if (!isDragging && currentDeltaY === 0) {
        startY = null;
        startX = null;
        cachedScrollable = null;
        return;
      }

      const elapsed = Math.max(1, performance.now() - startTime);
      const velocity = currentDeltaY / elapsed;
      const shouldDismiss = currentDeltaY > thresholdPx || (velocity > 0.45 && currentDeltaY > 28);

      if (shouldDismiss) {
        isExiting = true;
        haptics.heavy();
        panel.style.transition = 'transform 0.18s cubic-bezier(0.32, 0, 0.67, 0)';
        panel.style.transform = 'translate3d(0, 100%, 0)';
        if (backdrop) {
          backdrop.style.transition = 'opacity 0.18s ease-out';
          backdrop.style.opacity = '0';
        }
        closeTimer = window.setTimeout(() => {
          onCloseRef.current();
        }, 180);
      } else {
        panel.style.transition = 'transform 0.22s cubic-bezier(0.16, 1, 0.3, 1)';
        panel.style.transform = 'translate3d(0, 0, 0)';
        if (backdrop) {
          backdrop.style.transition = 'opacity 0.22s ease-out';
          backdrop.style.opacity = '1';
        }
      }

      startY = null;
      startX = null;
      cachedScrollable = null;
      isDragging = false;
      currentDeltaY = 0;
    };

    panel.addEventListener('touchstart', onTouchStart, { passive: true });
    panel.addEventListener('touchmove', onTouchMove, { passive: false });
    panel.addEventListener('touchend', onTouchEnd, { passive: true });
    panel.addEventListener('touchcancel', onTouchEnd, { passive: true });

    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      if (closeTimer !== null) clearTimeout(closeTimer);
      panel.removeEventListener('touchstart', onTouchStart);
      panel.removeEventListener('touchmove', onTouchMove);
      panel.removeEventListener('touchend', onTouchEnd);
      panel.removeEventListener('touchcancel', onTouchEnd);
    };
  }, [isOpen, disabled, thresholdPx, panelRef, backdropRef]);
}
