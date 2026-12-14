// VIEWMODEL – loads data and keeps it current: reloads on every Supabase Realtime change of the
// given tables (so a change in another TaskFlow app shows up within a second) and after this
// client's own writes (`dataVersion` from the TaskContext).
import { useCallback, useEffect, useRef, useState } from "react";
import type { RealtimeTable } from "../../infrastructure/api/TaskRepository";
import { useTasks } from "../context/TaskContext";

const RELOAD_DELAY_MS = 120; // coalesces bursts of realtime events into one reload

export function useLiveQuery<T>(
  load: () => Promise<T>,
  tables: readonly RealtimeTable[],
  key: string,
): {
  data: T | null;
  setData: (update: (prev: T | null) => T | null) => void;
  loading: boolean;
  error: string | null;
  reload: () => void;
} {
  const { repository, dataVersion } = useTasks();
  const [data, setDataState] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const loadRef = useRef(load);
  loadRef.current = load;
  const request = useRef(0);

  const reload = useCallback(() => {
    const id = ++request.current;
    loadRef
      .current()
      .then((d) => {
        if (id !== request.current) return; // a newer request superseded this one
        setDataState(d);
        setError(null);
      })
      .catch((e: unknown) => {
        if (id === request.current) setError(e instanceof Error ? e.message : "Could not load data.");
      })
      .finally(() => {
        if (id === request.current) setLoading(false);
      });
  }, []);

  // initial load and whenever the query (key) or own writes (dataVersion) change
  useEffect(() => {
    setLoading(true);
    reload();
  }, [key, dataVersion, reload]);

  // realtime
  const tablesKey = tables.join(",");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const unsubscribe = repository.subscribe(tablesKey.split(",") as RealtimeTable[], () => {
      clearTimeout(timer);
      timer = setTimeout(reload, RELOAD_DELAY_MS);
    });
    return () => {
      clearTimeout(timer);
      unsubscribe();
    };
  }, [repository, tablesKey, key, reload]);

  const setData = useCallback((update: (prev: T | null) => T | null) => setDataState(update), []);

  return { data, setData, loading, error, reload };
}
