import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL as string | undefined)?.trim() || '';
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined)?.trim() || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
    supabaseAnonKey &&
    supabaseUrl.startsWith('http') &&
    supabaseAnonKey.length > 15
);

export const isClerkConfigured = Boolean(
  (import.meta.env.VITE_CLERK_PUBLISHABLE_KEY as string | undefined)?.trim()?.startsWith('pk_')
);

let clientInstance: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!clientInstance) {
    if (!isSupabaseConfigured) {
      // Safe fallback client that won't crash module evaluation; UI checks isSupabaseConfigured
      clientInstance = createClient(
        'https://placeholder-project.supabase.co',
        'placeholder-anon-key',
        {
          auth: { persistSession: false, autoRefreshToken: false },
        }
      );
    } else {
      clientInstance = createClient(supabaseUrl, supabaseAnonKey, {
        realtime: {
          params: {
            eventsPerSecond: 20,
          },
        },
      });
    }
  }
  return clientInstance;
}

export const supabase = getSupabaseClient();
