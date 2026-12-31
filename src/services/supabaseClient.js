// Supabase browser client initialized strictly with the public publishable key (sb_publishable_...).
// Never place a secret or service_role key in frontend code or VITE_* variables.

import { createClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabaseKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

export const isSupabaseConfigured = Boolean(
  supabaseUrl &&
  supabaseKey &&
  /^https:\/\//.test(supabaseUrl)
);

export const supabase = isSupabaseConfigured
  ? createClient(supabaseUrl, supabaseKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        // Keep URL hash untouched because SUGAM 1905 uses hash routing (#voice, #care, #cert).
        detectSessionInUrl: false,
      },
    })
  : null;

export const SUPABASE_FUNCTIONS_URL = isSupabaseConfigured
  ? `${supabaseUrl.replace(/\/+$/, '')}/functions/v1`
  : '';
