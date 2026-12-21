import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const ALLOWED_ORIGINS = new Set([
  'https://matriculas.matriculasccypjcu-pages-dev.workers.dev',
  'http://localhost:5173',
  'http://localhost:4173',
  'http://127.0.0.1:5173',
  'http://127.0.0.1:5500',
  'http://localhost:5500',
]);

function isAllowedOrigin(origin: string) {
  if (ALLOWED_ORIGINS.has(origin)) return true;
  return /^https:\/\/matriculas[a-z0-9-]*\.vercel\.app$/i.test(origin);
}

function buildCors(request: Request) {
  const origin = request.headers.get('Origin') || '';
  const allowOrigin = isAllowedOrigin(origin) ? origin : 'https://matriculas.matriculasccypjcu-pages-dev.workers.dev';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

const RESERVED_SUPERADMINS = [
  'byoscarelieser@gmail.com',
  'oscarelieser@gmail.com',
  'oscarelieser.informatica.inatec@gmail.com',
];

Deno.serve(async request => {
  const cors = buildCors(request);
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors });

  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !serviceKey) return Response.json({ error: 'Server configuration missing' }, { status: 500, headers: cors });

  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'Authentication required' }, { status: 401, headers: cors });

  const callerClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user }, error: authError } = await callerClient.auth.getUser(token);
  if (authError || !user) return Response.json({ error: 'Invalid session' }, { status: 401, headers: cors });

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: caller, error: profileError } = await admin
    .from('profiles')
    .select('id,role,active')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !caller?.active || caller.role !== 'SUPERADMINISTRADOR') {
    return Response.json({ error: 'Only a superadministrator can delete user accounts' }, { status: 403, headers: cors });
  }

  let payload: { userId?: string; email?: string };
  try { payload = await request.json(); } catch { return Response.json({ error: 'Invalid request' }, { status: 400, headers: cors }); }

  const userId = payload.userId?.trim();
  if (!userId) return Response.json({ error: 'Missing userId' }, { status: 400, headers: cors });
  if (userId === caller.id) {
    return Response.json({ error: 'Cannot delete your own account' }, { status: 400, headers: cors });
  }

  const { data: target, error: targetError } = await admin
    .from('profiles')
    .select('id,email,full_name,role')
    .eq('id', userId)
    .maybeSingle();

  if (targetError || !target) {
    return Response.json({ error: 'Target user not found' }, { status: 404, headers: cors });
  }

  if (RESERVED_SUPERADMINS.includes(String(target.email || '').toLowerCase())) {
    return Response.json({ error: 'Reserved superadministrator accounts cannot be deleted' }, { status: 403, headers: cors });
  }

  // Limpiar atómicamente tablas vinculadas (active_sessions, permisos, user_profiles, private.user_roles y profiles)
  const { error: cleanupError } = await admin.rpc('admin_cleanup_user_before_delete', { p_user_id: userId });
  if (cleanupError) {
    if (String(cleanupError.message || '').includes('HAS_HISTORICAL_RECORDS')) {
      return Response.json(
        { error: 'No se puede eliminar porque esta cuenta ya tiene matrículas o registros históricos asociados. Desactívela en su lugar.' },
        { status: 409, headers: cors }
      );
    }
    return Response.json(
      { error: `No se pudo preparar la eliminación del usuario: ${cleanupError.message}` },
      { status: 409, headers: cors }
    );
  }

  const { error: delAuthError } = await admin.auth.admin.deleteUser(userId);
  if (delAuthError) {
    return Response.json({ error: delAuthError.message }, { status: 400, headers: cors });
  }

  await admin.from('audit_log').insert({
    actor_id: user.id,
    operation: 'DELETE_USER',
    table_name: 'profiles',
    record_id: userId,
    old_values: { email: target.email, full_name: target.full_name, role: target.role },
  });

  return Response.json({ ok: true }, { headers: cors });
});
