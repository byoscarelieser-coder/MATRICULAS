import { requireSession, supabase, isSupabaseConfigured } from './supabase.js';
import './auth-permissions.js';
import './catalog-ofertas.js';
import './matriculas-core.js';

window.__CLM_SUPABASE_BRIDGE__ = {
  requireSession,
  supabase,
  isSupabaseConfigured,
};

if (typeof window.__CLM_BOOT_MATRICULAS__ === 'function') {
  window.__CLM_BOOT_MATRICULAS__();
}
