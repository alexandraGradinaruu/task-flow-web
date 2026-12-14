// INFRASTRUCTURE – singleton pentru clientul Supabase (același backend ca mobile & desktop)
import { createClient } from "@supabase/supabase-js";
import { sessionStorageAdapter } from "../storage/localStorageAdapter";

const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    "Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. Copy .env.example to .env and fill them in.",
  );
}

export const supabase = createClient(url, anonKey, {
  auth: {
    storage: sessionStorageAdapter,
    persistSession: true,
    autoRefreshToken: true,
  },
});
