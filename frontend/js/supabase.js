import { createClient } from '@supabase/supabase-js';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const isSupabaseConfigured = Boolean(url && key && !key.startsWith('replace-'));
export const supabase = isSupabaseConfigured ? createClient(url, key) : null;
if (typeof window !== 'undefined' && supabase) {
  window.__CLM_SUPABASE_CLIENT__ = supabase;
}

export async function requireSession() {
  if (!supabase) return null;
  const { data: { session } } = await supabase.auth.getSession();
  if (!session) window.location.replace('login.html');
  return session;
}
