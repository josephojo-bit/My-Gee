import {createClient, type SupabaseClient} from '@supabase/supabase-js';
import {
  SUPABASE_ANON_KEY as CONFIG_ANON_KEY,
  SUPABASE_URL as CONFIG_URL,
} from '../supabaseConfig';

export const SUPABASE_URL: string =
  import.meta.env.VITE_SUPABASE_URL || CONFIG_URL || '';

export const SUPABASE_ANON_KEY: string =
  import.meta.env.VITE_SUPABASE_ANON_KEY || CONFIG_ANON_KEY || '';

export const isSupabaseConfigured =
  Boolean(SUPABASE_URL && SUPABASE_URL.startsWith('http')) &&
  Boolean(SUPABASE_ANON_KEY && SUPABASE_ANON_KEY.length > 10);

let client: SupabaseClient | null = null;

export function getSupabaseClient(): SupabaseClient {
  if (!client) {
    const url = isSupabaseConfigured ? SUPABASE_URL : 'https://placeholder.supabase.co';
    const key = isSupabaseConfigured ? SUPABASE_ANON_KEY : 'placeholder-anon-key';
    client = createClient(url, key, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    });
  }
  return client;
}

export const supabase = getSupabaseClient();
