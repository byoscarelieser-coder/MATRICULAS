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

const VALID_SCOPES = ['CLM', 'PREMATRICULA', 'AMBOS'] as const;
type Scope = typeof VALID_SCOPES[number];

async function fetchAllRows<T = Record<string, unknown>>(
  // deno-lint-ignore no-explicit-any
  buildQuery: () => any,
  pageSize = 1000,
  maxRows = 100000
): Promise<{ data: T[] | null; error: { message: string } | null }> {
  const rows: T[] = [];
  let from = 0;
  while (from < maxRows) {
    const { data, error } = await buildQuery().range(from, from + pageSize - 1);
    if (error) return { data: null, error };
    if (!Array.isArray(data) || !data.length) break;
    rows.push(...(data as T[]));
    if (data.length < pageSize) break;
    from += pageSize;
  }
  return { data: rows, error: null };
}

Deno.serve(async request => {
  const cors = buildCors(request);
  if (request.method === 'OPTIONS') return new Response('ok', { headers: cors });
  if (request.method !== 'POST') return Response.json({ error: 'Method not allowed' }, { status: 405, headers: cors });

  const url = Deno.env.get('SUPABASE_URL');
  const anon = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!url || !anon || !serviceKey) {
    return Response.json({ error: 'Server configuration missing' }, { status: 500, headers: cors });
  }

  const token = request.headers.get('Authorization')?.replace(/^Bearer\s+/i, '');
  if (!token) return Response.json({ error: 'Authentication required' }, { status: 401, headers: cors });

  const callerClient = createClient(url, anon, { global: { headers: { Authorization: `Bearer ${token}` } } });
  const { data: { user }, error: authError } = await callerClient.auth.getUser(token);
  if (authError || !user) return Response.json({ error: 'Invalid session' }, { status: 401, headers: cors });

  const admin = createClient(url, serviceKey, { auth: { autoRefreshToken: false, persistSession: false } });
  const { data: caller, error: profileError } = await admin
    .from('profiles')
    .select('id,email,full_name,role,active')
    .eq('id', user.id)
    .maybeSingle();

  if (profileError || !caller?.active || caller.role !== 'SUPERADMINISTRADOR') {
    return Response.json({ error: 'Operación exclusiva de SUPERADMINISTRADOR' }, { status: 403, headers: cors });
  }

  let body: {
    action?: 'backup_only' | 'backup_and_reset' | 'restore_backup' | 'delete_backup' | 'factory_reset';
    scope?: string;
    reason?: string;
    backupId?: string;
    payload?: Record<string, unknown>;
  };
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: 'Invalid JSON request' }, { status: 400, headers: cors });
  }

  const action = body.action || 'backup_only';
  const scope = String(body.scope || 'AMBOS').toUpperCase() as Scope;
  if (!VALID_SCOPES.includes(scope)) {
    return Response.json({ error: 'Alcance inválido (use CLM, PREMATRICULA o AMBOS)' }, { status: 400, headers: cors });
  }

  if (action === 'backup_only' || action === 'backup_and_reset') {
    const reason = String(body.reason || '').trim();
    if (action === 'backup_and_reset' && reason.length < 5) {
      return Response.json({ error: 'Debe indicar un motivo oficial (mínimo 5 caracteres)' }, { status: 400, headers: cors });
    }

    const [studentsRes, enrollmentsRes, preRes] = await Promise.all([
      scope === 'CLM' || scope === 'AMBOS'
        ? fetchAllRows(() => admin.from('students').select('*').order('id', { ascending: true }))
        : Promise.resolve({ data: [], error: null }),
      scope === 'CLM' || scope === 'AMBOS'
        ? fetchAllRows(() => admin.from('enrollments').select('*').order('enrollment_number', { ascending: true }))
        : Promise.resolve({ data: [], error: null }),
      scope === 'PREMATRICULA' || scope === 'AMBOS'
        ? fetchAllRows(() => admin.from('technical_pre_enrollments').select('*').order('id', { ascending: true }))
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (studentsRes.error || enrollmentsRes.error || preRes.error) {
      return Response.json(
        { error: studentsRes.error?.message || enrollmentsRes.error?.message || preRes.error?.message || 'Error generando respaldo' },
        { status: 500, headers: cors }
      );
    }

    const createdAt = new Date().toISOString();
    const students = studentsRes.data || [];
    const enrollments = enrollmentsRes.data || [];
    const preRows = preRes.data || [];

    const snapshotPayload = {
      format: 'CLM_2027_SYSTEM_BACKUP_V1',
      scope,
      created_at: createdAt,
      created_by_name: caller.full_name,
      created_by_email: caller.email,
      reason: reason || 'Respaldo preventivo manual',
      counts: {
        students: students.length,
        enrollments: enrollments.length,
        technical_pre_enrollments: preRows.length,
      },
      students,
      enrollments,
      technical_pre_enrollments: preRows,
    };

    const { data: backupRow, error: backupError } = await admin
      .from('system_backups')
      .insert({
        scope,
        action_type: action === 'backup_and_reset' ? 'RESET_BACKUP' : 'MANUAL_BACKUP',
        reason: reason || 'Respaldo preventivo manual',
        clm_count: enrollments.length,
        pre_count: preRows.length,
        payload: snapshotPayload,
        created_by: caller.id,
        created_by_name: caller.full_name,
        created_by_email: caller.email,
        created_at: createdAt,
      })
      .select('id,scope,action_type,reason,clm_count,pre_count,created_by_name,created_by_email,created_at')
      .single();

    if (backupError || !backupRow) {
      return Response.json(
        { error: `No se pudo guardar el respaldo previo; el reinicio fue cancelado por seguridad. (${backupError?.message || ''})` },
        { status: 500, headers: cors }
      );
    }

    let resetResult: Record<string, unknown> | null = null;
    if (action === 'backup_and_reset') {
      const { data: rpcData, error: rpcError } = await admin.rpc('admin_reset_system_data', { p_scope: scope });
      if (rpcError) {
        return Response.json(
          { error: `Respaldo guardado, pero falló el reinicio: ${rpcError.message}`, backup: backupRow, payload: snapshotPayload },
          { status: 500, headers: cors }
        );
      }
      resetResult = rpcData || {};
    }

    await admin.from('audit_log').insert({
      actor_id: caller.id,
      operation: action === 'backup_and_reset' ? 'SYSTEM_RESET_TO_ZERO' : 'SYSTEM_BACKUP_CREATED',
      table_name: 'system_backups',
      record_id: backupRow.id,
      new_values: {
        scope,
        reason: reason || 'Respaldo preventivo manual',
        clm_count: enrollments.length,
        pre_count: preRows.length,
        reset_result: resetResult,
      },
    });

    return Response.json({ ok: true, backup: backupRow, payload: snapshotPayload, reset: resetResult }, { headers: cors });
  }

  if (action === 'restore_backup') {
    let targetPayload = body.payload || null;
    let targetScope: Scope = scope;
    let backupId = body.backupId?.trim() || null;

    if (backupId && !targetPayload) {
      const { data: row, error: fetchErr } = await admin
        .from('system_backups')
        .select('id,scope,payload')
        .eq('id', backupId)
        .maybeSingle();
      if (fetchErr || !row) {
        return Response.json({ error: 'No se encontró el respaldo seleccionado' }, { status: 404, headers: cors });
      }
      targetPayload = row.payload;
      targetScope = (row.scope || scope) as Scope;
    }

    if (!targetPayload || typeof targetPayload !== 'object') {
      return Response.json({ error: 'Archivo o contenido de respaldo inválido' }, { status: 400, headers: cors });
    }

    const { data: restoreData, error: restoreErr } = await admin.rpc('admin_restore_system_backup', {
      p_scope: targetScope,
      p_payload: targetPayload,
    });

    if (restoreErr) {
      return Response.json({ error: `No se pudo restaurar el respaldo: ${restoreErr.message}` }, { status: 500, headers: cors });
    }

    if (backupId) {
      await admin
        .from('system_backups')
        .update({ restored_at: new Date().toISOString(), restored_by: caller.id, restored_by_name: caller.full_name })
        .eq('id', backupId);
    }

    await admin.from('audit_log').insert({
      actor_id: caller.id,
      operation: 'SYSTEM_BACKUP_RESTORED',
      table_name: 'system_backups',
      record_id: backupId,
      new_values: { scope: targetScope, restored: restoreData },
    });

    return Response.json({ ok: true, restored: restoreData }, { headers: cors });
  }

  if (action === 'delete_backup') {
    const backupId = body.backupId?.trim();
    if (!backupId) {
      return Response.json({ error: 'Falta el identificador del respaldo a eliminar' }, { status: 400, headers: cors });
    }
    const { data: existing, error: findErr } = await admin
      .from('system_backups')
      .select('id,scope,reason,clm_count,pre_count,created_at')
      .eq('id', backupId)
      .maybeSingle();
    if (findErr || !existing) {
      return Response.json({ error: 'Respaldo no encontrado' }, { status: 404, headers: cors });
    }
    const { error: delErr } = await admin.from('system_backups').delete().eq('id', backupId);
    if (delErr) {
      return Response.json({ error: `No se pudo eliminar el respaldo: ${delErr.message}` }, { status: 500, headers: cors });
    }
    await admin.from('audit_log').insert({
      actor_id: caller.id,
      operation: 'SYSTEM_BACKUP_DELETED',
      table_name: 'system_backups',
      record_id: backupId,
      old_values: existing,
    });
    return Response.json({ ok: true, deletedId: backupId }, { headers: cors });
  }

  if (action === 'factory_reset') {
    const reason = String(body.reason || '').trim();
    if (reason.length < 5) {
      return Response.json({ error: 'Debe indicar un motivo oficial (mínimo 5 caracteres)' }, { status: 400, headers: cors });
    }

    // 1. Respaldar TODO antes del restablecimiento de fábrica (paginado para 8,000+ registros)
    const [studentsRes, enrollmentsRes, preRes, profilesRes, catalogRes] = await Promise.all([
      fetchAllRows(() => admin.from('students').select('*').order('id', { ascending: true })),
      fetchAllRows(() => admin.from('enrollments').select('*').order('enrollment_number', { ascending: true })),
      fetchAllRows(() => admin.from('technical_pre_enrollments').select('*').order('id', { ascending: true })),
      fetchAllRows(() => admin.from('profiles').select('id,email,full_name,username,role,active,created_at').order('id', { ascending: true })),
      fetchAllRows(() => admin.from('clm_catalog_offerings').select('*').order('id', { ascending: true })),
    ]);

    if (studentsRes.error || enrollmentsRes.error || preRes.error || profilesRes.error || catalogRes.error) {
      return Response.json({ error: 'No se pudo generar el respaldo previo; el restablecimiento fue cancelado.' }, { status: 500, headers: cors });
    }

    const createdAt = new Date().toISOString();
    const students = studentsRes.data || [];
    const enrollments = enrollmentsRes.data || [];
    const preRows = preRes.data || [];
    const allProfiles = profilesRes.data || [];
    const catalogRows = catalogRes.data || [];

    const snapshotPayload = {
      format: 'CLM_2027_SYSTEM_BACKUP_V1',
      scope: 'AMBOS',
      factory_reset: true,
      created_at: createdAt,
      created_by_name: caller.full_name,
      created_by_email: caller.email,
      reason,
      counts: {
        students: students.length,
        enrollments: enrollments.length,
        technical_pre_enrollments: preRows.length,
        profiles: allProfiles.length,
        clm_catalog_offerings: catalogRows.length,
      },
      students,
      enrollments,
      technical_pre_enrollments: preRows,
      profiles: allProfiles,
      clm_catalog_offerings: catalogRows,
    };

    const { data: backupRow, error: backupError } = await admin
      .from('system_backups')
      .insert({
        scope: 'AMBOS',
        action_type: 'FACTORY_RESET_BACKUP',
        reason: `[FÁBRICA] ${reason}`,
        clm_count: enrollments.length,
        pre_count: preRows.length,
        payload: snapshotPayload,
        created_by: caller.id,
        created_by_name: caller.full_name,
        created_by_email: caller.email,
        created_at: createdAt,
      })
      .select('id,scope,action_type,reason,clm_count,pre_count,created_by_name,created_by_email,created_at')
      .single();

    if (backupError || !backupRow) {
      return Response.json(
        { error: `No se pudo guardar el respaldo previo; el restablecimiento fue cancelado. (${backupError?.message || ''})` },
        { status: 500, headers: cors }
      );
    }

    // 2. Ejecutar limpieza de matrículas, prematrículas, estudiantes, permisos, sesiones y auditoría
    const { data: rpcData, error: rpcError } = await admin.rpc('admin_factory_reset_system', {
      p_keep_actor_id: caller.id,
    });
    if (rpcError) {
      return Response.json(
        { error: `Respaldo guardado, pero falló el restablecimiento: ${rpcError.message}`, backup: backupRow, payload: snapshotPayload },
        { status: 500, headers: cors }
      );
    }

    // 3. Eliminar todas las demás cuentas de usuario conservando ÚNICAMENTE al Superadministrador activo
    const otherUsers = allProfiles.filter(p => p.id && p.id !== caller.id);
    let usersDeleted = 0;
    const failedUsers: string[] = [];

    for (const u of otherUsers) {
      try {
        await admin.rpc('admin_cleanup_user_before_delete', { p_user_id: u.id });
        const { error: delAuthErr } = await admin.auth.admin.deleteUser(u.id);
        if (delAuthErr) {
          failedUsers.push(u.email || u.id);
        } else {
          usersDeleted += 1;
        }
      } catch {
        failedUsers.push(u.email || u.id);
      }
    }

    // 4. Registrar único evento limpio de restablecimiento de fábrica
    await admin.from('audit_log').insert({
      actor_id: caller.id,
      operation: 'SYSTEM_FACTORY_RESET',
      table_name: 'system_backups',
      record_id: backupRow.id,
      new_values: {
        reason,
        users_deleted: usersDeleted,
        users_failed: failedUsers.length,
        rpc: rpcData,
      },
    });

    return Response.json(
      {
        ok: true,
        backup: backupRow,
        payload: snapshotPayload,
        factoryReset: { ...(rpcData || {}), users_deleted: usersDeleted, users_failed: failedUsers },
      },
      { headers: cors }
    );
  }

  return Response.json({ error: 'Unsupported action' }, { status: 400, headers: cors });
});
