// INFRASTRUCTURE – cache client-side. Implementează "Remember me":
//  - bifat   -> sesiunea Supabase în localStorage (rămâne după închiderea browserului)
//  - nebifat -> sesiunea în sessionStorage (dispare la închiderea tab-ului)

const REMEMBER_KEY = "taskflow.rememberMe";

function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function getRememberMe(): boolean {
  return safe(() => localStorage.getItem(REMEMBER_KEY) !== "false", true);
}

export function setRememberMe(value: boolean): void {
  safe(() => localStorage.setItem(REMEMBER_KEY, String(value)), undefined);
}

/** Interfața de storage cerută de supabase-js (getItem/setItem/removeItem). */
export const sessionStorageAdapter = {
  getItem(key: string): string | null {
    return safe(() => localStorage.getItem(key) ?? sessionStorage.getItem(key), null);
  },
  setItem(key: string, value: string): void {
    safe(() => {
      const target = getRememberMe() ? localStorage : sessionStorage;
      const other = getRememberMe() ? sessionStorage : localStorage;
      other.removeItem(key);
      target.setItem(key, value);
    }, undefined);
  },
  removeItem(key: string): void {
    safe(() => {
      localStorage.removeItem(key);
      sessionStorage.removeItem(key);
    }, undefined);
  },
};
