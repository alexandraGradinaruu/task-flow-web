// INFRASTRUCTURE – singleton Supabase client. All TaskFlow clients (Flutter, web, desktop) use the
// same Supabase project with its URL and publishable (anon) key. Never put the service role key here.
import { createClient } from "@supabase/supabase-js";
import { sessionStorageAdapter } from "../storage/localStorageAdapter";

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ?? import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !key) {
  throw new Error(
    "Missing VITE_SUPABASE_URL or VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env and fill them in.",
  );
}

export const supabase = createClient(url, key, {
  auth: {
    storage: sessionStorageAdapter,
    persistSession: true,
    autoRefreshToken: true,
  },
});
