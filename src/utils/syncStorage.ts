import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { DEFAULT_SERVER_URL, type SyncState } from 'kaori-core';

const URL_KEY = '@kaori_sync_url';
const LAST_KEY = '@kaori_sync_last';
const PARTS_KEY = '@kaori_sync_parts';
const partKey = (i: number) => `@kaori_sync_state_${i}`;
const TOKEN_KEY = 'kaori_sync_token';

// Android can't read back a single value over 2 MB, so the state is stored in parts.
const PART_SIZE = 500_000;

export type SyncSettings = {
  url: string;
  token: string; // '' = not connected
  state: SyncState | null;
  lastSyncedAt: number | null;
};

async function loadState(): Promise<SyncState | null> {
  const count = Number((await AsyncStorage.getItem(PARTS_KEY)) ?? 0);
  if (!count) return null;
  const keys = Array.from({ length: count }, (_, i) => partKey(i));
  const parts = await AsyncStorage.multiGet(keys);
  try {
    return JSON.parse(parts.map(([, part]) => part ?? '').join(''));
  } catch (e) {
    // Not fatal: everything is compared with the server again.
    console.warn('[Kaori] the sync state was unreadable, starting over:', e);
    return null;
  }
}

export async function loadSyncSettings(): Promise<SyncSettings> {
  const [url, last, token, state] = await Promise.all([
    AsyncStorage.getItem(URL_KEY),
    AsyncStorage.getItem(LAST_KEY),
    SecureStore.getItemAsync(TOKEN_KEY),
    loadState(),
  ]);
  return {
    url: url ?? DEFAULT_SERVER_URL,
    token: token ?? '',
    state,
    lastSyncedAt: last ? Number(last) : null,
  };
}

// Unlike the helpers in storage.ts these let an error through: sync has to know.

export async function saveSyncState(state: SyncState, lastSyncedAt: number | null): Promise<void> {
  const json = JSON.stringify(state);
  const parts: [string, string][] = [];
  for (let i = 0; i * PART_SIZE < json.length; i++) {
    parts.push([partKey(i), json.slice(i * PART_SIZE, (i + 1) * PART_SIZE)]);
  }
  await AsyncStorage.multiSet([
    ...parts,
    [PARTS_KEY, String(parts.length)],
    [LAST_KEY, lastSyncedAt === null ? '' : String(lastSyncedAt)],
  ]);
}

export async function saveConnection(url: string, token: string): Promise<void> {
  const before = await AsyncStorage.getItem(URL_KEY);
  // What is remembered about one server means nothing to another.
  if (before !== null && before !== url) await AsyncStorage.multiRemove([PARTS_KEY, LAST_KEY]);
  await AsyncStorage.setItem(URL_KEY, url);
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

export async function clearToken(): Promise<void> {
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}
