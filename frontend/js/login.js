import { isSupabaseConfigured, supabase } from './supabase.js';
import './auth-permissions.js';
import './login-core.js';

window.__CLM_SUPABASE_BRIDGE__ = {
  isSupabaseConfigured,
  supabase,
};

if (typeof window.__CLM_BOOT_LOGIN__ === 'function') {
  window.__CLM_BOOT_LOGIN__();
}
