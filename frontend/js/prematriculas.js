import { supabase, isSupabaseConfigured } from './supabase.js';
import './auth-permissions.js';
import './prematriculas-core.js';

window.__PREMATRICULAS_TECH_BRIDGE__ = { supabase, isSupabaseConfigured };
if (typeof window.__PREMATRICULAS_TECH_BOOT__ === 'function') {
  window.__PREMATRICULAS_TECH_BOOT__(window.__PREMATRICULAS_TECH_BRIDGE__);
}
