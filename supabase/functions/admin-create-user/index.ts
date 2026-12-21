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
  const { data: caller, error: profileError } = await admin.from('profiles').select('role,active').eq('id', user.id).maybeSingle();
  if (profileError || !caller?.active || !['SUPERADMINISTRADOR', 'ADMINISTRADOR'].includes(caller.role)) {
    return Response.json({ error: 'Insufficient permissions' }, { status: 403, headers: cors });
  }

  let payload: { email?: string; fullName?: string; username?: string; role?: string; password?: string };
  try { payload = await request.json(); } catch { return Response.json({ error: 'Invalid request' }, { status: 400, headers: cors }); }
  const email = payload.email?.trim().toLowerCase();
  const fullName = payload.fullName?.trim();
  const rawUser = (payload.username ?? '').trim().replace(/^@+/, '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9._-]/g, '');
  const username = rawUser || (email ? email.split('@')[0].replace(/[^a-z0-9._-]/g, '') : '');
  const role = payload.role;
  const password = payload.password ?? '';
  const allowedRoles = caller.role === 'SUPERADMINISTRADOR'
    ? ['SUPERADMINISTRADOR', 'ADMINISTRADOR', 'COLABORADOR', 'AUDITOR']
    : ['ADMINISTRADOR', 'COLABORADOR', 'AUDITOR'];
  const reservedAdmins = ['byoscarelieser@gmail.com', 'oscarelieser@gmail.com', 'oscarelieser.informatica.inatec@gmail.com'];

  if (
    !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    !fullName || fullName.length > 160 ||
    !username || username.length < 3 || username.length > 32 ||
    !role || !allowedRoles.includes(role) ||
    reservedAdmins.includes(email) ||
    password.length < 8 || password.length > 128
  ) {
    return Response.json({ error: 'Invalid account details, username, role, or password (min 8 chars)' }, { status: 400, headers: cors });
  }

  const { data, error: createError } = await admin.auth.admin.createUser({
    email,
    password,
    email_confirm: true,
    user_metadata: { full_name: fullName, username },
  });
  if (createError || !data.user) {
    return Response.json({ error: createError?.message ?? 'User creation failed' }, { status: 400, headers: cors });
  }

  const { error: insertError } = await admin.from('profiles').upsert({
    id: data.user.id, email, username, full_name: fullName, role, active: true,
  }, { onConflict: 'id' });
  if (insertError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return Response.json({ error: insertError.message }, { status: 400, headers: cors });
  }

  await admin.from('audit_log').insert({
    actor_id: user.id, operation: 'CREATE_USER', table_name: 'profiles', record_id: data.user.id,
    new_values: { email, username, full_name: fullName, role, active: true },
  });
  return Response.json({ ok: true }, { headers: cors });
});
