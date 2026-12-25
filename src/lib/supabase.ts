import { createClient } from "@supabase/supabase-js";

const envUrl = import.meta.env.VITE_SUPABASE_URL;
const envKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const envTurnstileKey = import.meta.env.VITE_TURNSTILE_SITE_KEY;

if (typeof envUrl !== "string" || envUrl.trim().length === 0) {
  throw new Error(
    "Missing VITE_SUPABASE_URL. Copy .env.example to .env and configure your Supabase project URL.",
  );
}

if (typeof envKey !== "string" || envKey.trim().length === 0) {
  throw new Error(
    "Missing VITE_SUPABASE_PUBLISHABLE_KEY. Copy .env.example to .env and configure your Supabase publishable key.",
  );
}

function validateSupabaseUrl(rawUrl: string): string {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    throw new Error("Invalid VITE_SUPABASE_URL format. Must be a valid HTTPS URL.");
  }

  const isLocalHttp =
    parsed.protocol === "http:" &&
    (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");

  if (parsed.protocol !== "https:" && !isLocalHttp) {
    throw new Error("Insecure VITE_SUPABASE_URL. HTTPS is required outside localhost.");
  }

  return parsed.origin;
}

const SUPABASE_URL: string = validateSupabaseUrl(envUrl.trim());
const SUPABASE_PUBLISHABLE_KEY: string = envKey.trim();

export const TURNSTILE_SITE_KEY: string | null =
  typeof envTurnstileKey === "string" && envTurnstileKey.trim().length > 0
    ? envTurnstileKey.trim()
    : null;

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    flowType: "pkce",
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: "road-to-b2:supabase-auth:v1",
  },
});
