import { ServerResponse } from 'node:http';

export interface OnlinePeer {
  userId: string;
  nickname: string;
  avatarUrl: string | null;
  avatarFrame: string;
  role: string;
  groupTitle: string;
  stats?: Record<string, unknown>;
  lastSeen: number;
}

const PRESENCE_TIMEOUT_MS = 45_000;

class GroupRealtimeHub {
  private subscribers = new Map<string, Set<ServerResponse>>();
  private presence = new Map<string, Map<string, OnlinePeer>>();

  subscribe(groupId: string, res: ServerResponse): void {
    let set = this.subscribers.get(groupId);
    if (!set) {
      set = new Set();
      this.subscribers.set(groupId, set);
    }
    set.add(res);
  }

  unsubscribe(groupId: string, res: ServerResponse): void {
    const set = this.subscribers.get(groupId);
    if (!set) return;
    set.delete(res);
    if (set.size === 0) {
      this.subscribers.delete(groupId);
    }
  }

  broadcast(groupId: string, event: string, data: unknown): void {
    const set = this.subscribers.get(groupId);
    if (!set || set.size === 0) return;
    const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const res of set) {
      try {
        if (!res.writableEnded) {
          res.write(payload);
        }
      } catch {
        this.unsubscribe(groupId, res);
      }
    }
  }

  broadcastAll(event: string, data: unknown): void {
    for (const groupId of this.subscribers.keys()) {
      this.broadcast(groupId, event, data);
    }
  }

  closeAll(): void {
    for (const set of this.subscribers.values()) {
      for (const res of set) {
        try {
          if (!res.writableEnded) res.end();
        } catch {}
      }
    }
    this.subscribers.clear();
  }

  getActivePeers(groupId: string): OnlinePeer[] {
    const map = this.presence.get(groupId);
    if (!map) return [];
    const now = Date.now();
    const active: OnlinePeer[] = [];
    for (const [uid, peer] of map.entries()) {
      if (now - peer.lastSeen < PRESENCE_TIMEOUT_MS) {
        active.push(peer);
      } else {
        map.delete(uid);
      }
    }
    return active.sort((a, b) => b.lastSeen - a.lastSeen);
  }

  upsertPeer(groupId: string, peer: Omit<OnlinePeer, 'lastSeen'>): OnlinePeer[] {
    let map = this.presence.get(groupId);
    if (!map) {
      map = new Map();
      this.presence.set(groupId, map);
    }
    map.set(peer.userId, { ...peer, lastSeen: Date.now() });
    const list = this.getActivePeers(groupId);
    this.broadcast(groupId, 'presence', list);
    return list;
  }

  removePeer(groupId: string, userId: string): OnlinePeer[] {
    const map = this.presence.get(groupId);
    if (map) {
      map.delete(userId);
    }
    const list = this.getActivePeers(groupId);
    this.broadcast(groupId, 'presence', list);
    return list;
  }
}

export const realtimeHub = new GroupRealtimeHub();
