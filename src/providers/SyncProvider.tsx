import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createSyncClient, type SyncClient, type SyncStatus } from 'kaori-core';
import { clearToken, loadSyncSettings, saveConnection, saveSyncState } from '@/utils/syncStorage';
import { useStore } from './StoreProvider';

let client: SyncClient | null = null;

type SyncContextValue = {
  /** null until it is known. */
  connection: { url: string; connected: boolean } | null;
  status: SyncStatus | null;
  connect: (url: string, token: string) => Promise<void>;
  disconnect: () => Promise<void>;
  syncNow: () => void;
};

const SyncContext = createContext<SyncContextValue>({
  connection: null,
  status: null,
  connect: async () => {},
  disconnect: async () => {},
  syncNow: () => {},
});

/** Syncs when the app starts, when it is returned to, and shortly after a change. */
export function SyncProvider({ children }: { children: React.ReactNode }) {
  const { notes, tasks, routines, folders, profile, dataLoaded, applySynced } = useStore();
  const [connection, setConnection] = useState<SyncContextValue['connection']>(null);
  const [status, setStatus] = useState<SyncStatus | null>(null);
  const [attempt, setAttempt] = useState(0); // raised to start over with the stored settings

  const dataRef = useRef({ notes, tasks, routines, folders, profile });
  dataRef.current = { notes, tasks, routines, folders, profile };
  const applyRef = useRef(applySynced);
  applyRef.current = applySynced;

  useEffect(() => {
    if (!dataLoaded) return;
    let stopped = false;
    loadSyncSettings()
      .then(({ url, token, state, lastSyncedAt }) => {
        if (stopped) return;
        setConnection({ url, connected: token !== '' });
        setStatus(null);
        if (!token) return;
        client = createSyncClient({
          url,
          token,
          state,
          lastSyncedAt,
          data: dataRef.current,
          saveState: saveSyncState,
          applyPatches: (patches) => applyRef.current(patches),
          onStatus: setStatus,
        });
        client.sync();
      })
      .catch((e) => console.warn('[Kaori] could not start sync:', e));

    const subscription = AppState.addEventListener('change', (next) => {
      if (next === 'active') client?.sync();
      // Leaving within the few seconds before a change is sent: send it on the way out.
      else if (next === 'background') client?.flush();
    });

    return () => {
      stopped = true;
      subscription.remove();
      client?.stop();
      client = null;
    };
  }, [dataLoaded, attempt]);

  useEffect(() => {
    client?.dataChanged({ notes, tasks, routines, folders, profile });
  }, [notes, tasks, routines, folders, profile]);

  const connect = useCallback(async (url: string, token: string) => {
    await saveConnection(url, token);
    setAttempt((n) => n + 1);
  }, []);

  const disconnect = useCallback(async () => {
    await clearToken();
    setAttempt((n) => n + 1);
  }, []);

  const syncNow = useCallback(() => {
    client?.sync();
  }, []);

  return (
    <SyncContext.Provider value={{ connection, status, connect, disconnect, syncNow }}>
      {children}
    </SyncContext.Provider>
  );
}

export function useSync() {
  return useContext(SyncContext);
}

/** Sync waits while `editing`, so what comes in can't change an entry under an open draft. */
export function useHoldSync(editing: boolean) {
  useEffect(() => {
    if (editing) return client?.holdForEditing();
  }, [editing]);
}
