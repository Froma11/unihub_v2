import { useState, useEffect, useCallback, useRef } from 'react';

export interface AirAlertState {
  isAlert: boolean;
  regionName: string;
  cityName: string;
  districtName: string;
  activeDistricts?: string[];
  lastUpdated: Date | null;
  alertStartedAt: string | null;
  isLoading: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  soundEnabled: boolean;
  setSoundEnabled: (enabled: boolean) => void;
}

export function useAirAlert(regionName = 'м. Київ', enabled = true): AirAlertState {
  const [isAlert, setIsAlert] = useState(false);
  const [activeDistricts, setActiveDistricts] = useState<string[]>([]);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [alertStartedAt, setAlertStartedAt] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem('unihub_alert_sound') !== 'false';
    } catch {
      return true;
    }
  });

  const prevAlertRef = useRef(false);

  const playSirenSound = useCallback(() => {
    if (!soundEnabled || !enabled) return;
    try {
      const AudioCtx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(440, ctx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.35);
      osc.frequency.exponentialRampToValueAtTime(440, ctx.currentTime + 0.7);
      gain.gain.setValueAtTime(0.08, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.005, ctx.currentTime + 0.7);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.7);
    } catch {}
  }, [soundEnabled, enabled]);

  const fetchAlertStatus = useCallback(async () => {
    if (!enabled) return;
    setIsLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/alerts?region=${encodeURIComponent(regionName)}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setIsAlert(Boolean(data?.isAlert));
      setAlertStartedAt(data?.alertStartedAt || null);
      setActiveDistricts(Array.isArray(data?.activeDistricts) ? data.activeDistricts : []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Помилка отримання тривоги');
    } finally {
      setIsLoading(false);
    }
  }, [regionName, enabled]);

  useEffect(() => {
    if (!enabled) {
      setIsAlert(false);
      return;
    }
    void fetchAlertStatus();
    const timer = setInterval(() => {
      void fetchAlertStatus();
    }, 30_000);
    return () => clearInterval(timer);
  }, [fetchAlertStatus, enabled]);

  useEffect(() => {
    if (isAlert && !prevAlertRef.current) {
      playSirenSound();
    }
    prevAlertRef.current = isAlert;
  }, [isAlert, playSirenSound]);

  const handleSetSoundEnabled = (val: boolean) => {
    setSoundEnabled(val);
    try {
      localStorage.setItem('unihub_alert_sound', String(val));
    } catch {}
  };

  return {
    isAlert,
    regionName,
    cityName: regionName,
    districtName: regionName,
    activeDistricts,
    lastUpdated,
    alertStartedAt,
    isLoading,
    error,
    refetch: fetchAlertStatus,
    soundEnabled,
    setSoundEnabled: handleSetSoundEnabled,
  };
}
