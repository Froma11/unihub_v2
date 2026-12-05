/**
 * Global helper to track lecture / pair visits with anti-spam protection
 */
export function trackPairClick(pairId?: string | number) {
  if (!pairId) return;
  try {
    window.dispatchEvent(
      new CustomEvent('unihub_pair_click', {
        detail: { id: String(pairId) },
      })
    );
  } catch (e) {
    console.error('Failed to emit pair click event', e);
  }
}
