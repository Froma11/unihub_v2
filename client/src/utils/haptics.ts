/**
 * Telegram WebApp & Web Vibration Haptic Feedback Service
 * Provides smooth, native-feeling tactile feedback across iOS, Android, and Telegram Mini Apps.
 */

export const haptics = {
  /**
   * Light impact: For navigation tabs, filter buttons, day pills, minor clicks
   */
  light() {
    try {
      const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
      if (tg?.HapticFeedback?.impactOccurred) {
        tg.HapticFeedback.impactOccurred('light');
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(10);
      }
    } catch {}
  },

  /**
   * Medium impact: For modal open, toggle switches, expanding cards
   */
  medium() {
    try {
      const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
      if (tg?.HapticFeedback?.impactOccurred) {
        tg.HapticFeedback.impactOccurred('medium');
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(18);
      }
    } catch {}
  },

  /**
   * Heavy impact: Threshold crossed for bottom sheet dismiss, delete confirmations, primary actions
   */
  heavy() {
    try {
      const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
      if (tg?.HapticFeedback?.impactOccurred) {
        tg.HapticFeedback.impactOccurred('heavy');
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(26);
      }
    } catch {}
  },

  /**
   * Selection changed: For date/day picking, radio group selection, segmented controls
   */
  selection() {
    try {
      const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
      if (tg?.HapticFeedback?.selectionChanged) {
        tg.HapticFeedback.selectionChanged();
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate(8);
      }
    } catch {}
  },

  /**
   * Success notification: For successful saves, copy to clipboard, login confirmation
   */
  success() {
    try {
      const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
      if (tg?.HapticFeedback?.notificationOccurred) {
        tg.HapticFeedback.notificationOccurred('success');
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([15, 50, 20]);
      }
    } catch {}
  },

  /**
   * Error notification: For validation errors, incorrect credentials, network errors
   */
  error() {
    try {
      const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
      if (tg?.HapticFeedback?.notificationOccurred) {
        tg.HapticFeedback.notificationOccurred('error');
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([30, 60, 30, 60, 40]);
      }
    } catch {}
  },

  /**
   * Warning notification: For destructive confirmation prompts, alert states
   */
  warning() {
    try {
      const tg = typeof window !== 'undefined' ? (window as any).Telegram?.WebApp : undefined;
      if (tg?.HapticFeedback?.notificationOccurred) {
        tg.HapticFeedback.notificationOccurred('warning');
        return;
      }
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        navigator.vibrate([20, 50, 20]);
      }
    } catch {}
  }
};
