/**
 * Global helper to track lecture / pair visits and format active time spent.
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

export function formatTimeSpentUk(totalSeconds?: number | null): string {
  const s = Math.max(0, Math.floor(Number(totalSeconds || 0)));
  if (s < 60) {
    return `${s} сек`;
  }
  const totalMinutes = Math.floor(s / 60);
  const remSeconds = s % 60;
  if (totalMinutes < 60) {
    return totalMinutes < 5 && remSeconds > 0
      ? `${totalMinutes} хв ${remSeconds} с`
      : `${totalMinutes} хв`;
  }
  const hours = Math.floor(totalMinutes / 60);
  const remMinutes = totalMinutes % 60;
  return remMinutes > 0 ? `${hours} год ${remMinutes} хв` : `${hours} год`;
}
