import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || '').trim();
const supabasePublishableKey = (import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

export const missingEnvVars: string[] = [];
if (!supabaseUrl || (!supabaseUrl.startsWith('https://') && !supabaseUrl.startsWith('http://'))) {
  missingEnvVars.push('VITE_SUPABASE_URL');
}
if (!supabasePublishableKey) {
  missingEnvVars.push('VITE_SUPABASE_PUBLISHABLE_KEY');
}

export const supabase: SupabaseClient | null =
  missingEnvVars.length === 0
    ? createClient(supabaseUrl, supabasePublishableKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: true,
        },
      })
    : null;
