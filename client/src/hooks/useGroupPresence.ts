import { useState, useEffect } from 'react';
import { OnlinePeer } from '../types';
import { apiRequest } from '../api/client';

export function useGroupPresence(groupId: string | undefined, currentUserId: string | undefined, enabled = true) {
  const [peers, setPeers] = useState<OnlinePeer[]>([]);

  useEffect(() => {
    if (!groupId || !currentUserId || !enabled) {
      setPeers([]);
      return;
    }

    let cancelled = false;

    const sendHeartbeat = async () => {
      if (cancelled) return;
      try {
        const data = await apiRequest<{ peers: OnlinePeer[] }>(`/api/groups/${groupId}/presence/heartbeat`, {
          method: 'POST',
        });
        if (!cancelled && Array.isArray(data.peers)) {
          setPeers(data.peers);
        }
      } catch {}
    };

    const handleSsePresence = (e: Event) => {
      const ev = e as CustomEvent<OnlinePeer[]>;
      if (Array.isArray(ev.detail)) {
        setPeers(ev.detail);
      }
    };

    window.addEventListener('unihub_v2_sse_presence', handleSsePresence);
    void sendHeartbeat();
    const timer = setInterval(() => void sendHeartbeat(), 25_000);

    const handleLeave = () => {
      if (navigator.sendBeacon) {
        navigator.sendBeacon(`/api/groups/${groupId}/presence/leave`, '{}');
      }
    };
    window.addEventListener('beforeunload', handleLeave);

    return () => {
      cancelled = true;
      clearInterval(timer);
      window.removeEventListener('unihub_v2_sse_presence', handleSsePresence);
      window.removeEventListener('beforeunload', handleLeave);
      fetch(`/api/groups/${groupId}/presence/leave`, { method: 'POST', credentials: 'include', keepalive: true }).catch(() => {});
    };
  }, [groupId, currentUserId, enabled]);

  const sortedPeers = peers.map((p) => ({
    ...p,
    isSelf: p.userId === currentUserId,
  }));

  return {
    onlinePeers: sortedPeers,
    onlineCount: sortedPeers.length || 1,
  };
}
