export interface OfflineCachedState {
  workspace?: Record<string, unknown>;
  conversations?: Array<Record<string, unknown>>;
  messagesByConv?: Record<string, Array<Record<string, unknown>>>;
  devices?: Array<Record<string, unknown>>;
  workflows?: Array<Record<string, unknown>>;
  lastSyncedAt?: string;
}

export interface OfflinePendingAction {
  id: string;
  type: 'toggle_device' | 'run_workflow' | 'save_note_message';
  payload: Record<string, unknown>;
  createdAt: string;
}

const CACHE_KEY = (uid: string) => `aura_offline_cache_${uid}`;
const QUEUE_KEY = (uid: string) => `aura_offline_queue_${uid}`;

export function readOfflineCache(uid: string): OfflineCachedState {
  try {
    const raw = localStorage.getItem(CACHE_KEY(uid));
    if (!raw) return {};
    return JSON.parse(raw) as OfflineCachedState;
  } catch {
    return {};
  }
}

export function writeOfflineCache(uid: string, patch: Partial<OfflineCachedState>) {
  try {
    const prev = readOfflineCache(uid);
    const next: OfflineCachedState = {
      ...prev,
      ...patch,
      lastSyncedAt: new Date().toISOString(),
    };
    localStorage.setItem(CACHE_KEY(uid), JSON.stringify(next));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function readOfflineQueue(uid: string): OfflinePendingAction[] {
  try {
    const raw = localStorage.getItem(QUEUE_KEY(uid));
    if (!raw) return [];
    return JSON.parse(raw) as OfflinePendingAction[];
  } catch {
    return [];
  }
}

export function enqueueOfflineAction(uid: string, action: Omit<OfflinePendingAction, 'id' | 'createdAt'>) {
  try {
    const queue = readOfflineQueue(uid);
    queue.push({
      ...action,
      id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    });
    localStorage.setItem(QUEUE_KEY(uid), JSON.stringify(queue));
  } catch {
    // Ignore
  }
}

export function clearOfflineQueue(uid: string) {
  try {
    localStorage.removeItem(QUEUE_KEY(uid));
  } catch {
    // Ignore
  }
}
