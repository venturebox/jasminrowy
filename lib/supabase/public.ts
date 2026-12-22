import { createClient as createSupabaseClient } from '@supabase/supabase-js'
import { getSupabaseConfig } from '@/lib/supabase/server'

/**
 * Cookie-free Supabase client for public read-only queries.
 * Avoids reading `cookies()` so Next.js can cache / ISR-render public routes.
 */
export function createPublicClient() {
  const { url, key } = getSupabaseConfig()
  return createSupabaseClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  })
}
