// ============================================================================
// MATRÍCULA CLM 2027 — RESPALDO AUTOMÁTICO INTELIGENTE (SUPABASE -> NEON)
// 1) Corre cada hora (y respaldo forzado diario a las 11:00 p. m. Nicaragua).
// 2) Pagina automáticamente (Range 1,000/pág) para soportar 8,000+ / 100,000+ filas.
// 3) Si no hubo cambios desde el último respaldo (y no es la corrida nocturna
//    forzada ni ejecución manual), omite la descarga completa para ahorrar Egress.
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const NEON_DATABASE_URL = (process.env.NEON_DATABASE_URL || '').trim();
const FORCE_BACKUP = process.env.FORCE_BACKUP === 'true' || process.env.BACKUP_EVENT === 'workflow_dispatch';

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Faltan SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

function buildHeaders(extra = {}) {
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    ...extra,
  };
  // Solo enviar Authorization Bearer cuando la clave es JWT clásico (eyJ...);
  // las claves nuevas sb_secret_... se autentican únicamente con header apikey.
  if (SUPABASE_SERVICE_ROLE_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`;
  }
  return headers;
}

async function fetchExactCount(table) {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=id&limit=1`, {
    method: 'HEAD',
    headers: buildHeaders({ Prefer: 'count=exact' }),
  });
  if (!res.ok) return null;
  const contentRange = res.headers.get('content-range') || '';
  const match = contentRange.match(/\/(\d+)$/);
  return match ? Number(match[1]) : null;
}

async function fetchTable(table, orderCol = 'id') {
  const PAGE_SIZE = 1000;
  const MAX_ROWS = 100000;
  const rows = [];
  let from = 0;

  while (from < MAX_ROWS) {
    const to = from + PAGE_SIZE - 1;
    const url = `${SUPABASE_URL}/rest/v1/${table}?select=*&order=${encodeURIComponent(orderCol)}.asc`;
    const res = await fetch(url, {
      headers: buildHeaders({ Range: `${from}-${to}` }),
    });
    if (!res.ok && res.status !== 206) {
      throw new Error(`Error leyendo ${table} (${from}-${to}): ${res.status} ${await res.text()}`);
    }
    const batch = await res.json();
    if (!Array.isArray(batch) || !batch.length) break;
    rows.push(...batch);
    if (batch.length < PAGE_SIZE) break;
    from += PAGE_SIZE;
  }
  return rows;
}

async function main() {
  const now = new Date();
  const startedAt = now.toISOString();
  const isNightlyForcedHour = now.getUTCHours() === 5; // 11:00 p. m. hora Nicaragua
  console.log(`🔄 Iniciando respaldo CLM 2027 (${startedAt})…`);

  let pgClient = null;
  if (NEON_DATABASE_URL) {
    const pgMod = await import('pg');
    const Client = pgMod.Client || pgMod.default?.Client;
    pgClient = new Client({
      connectionString: NEON_DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
    await pgClient.connect();
    await pgClient.query(`
      CREATE TABLE IF NOT EXISTS public.clm_daily_backups (
        id bigserial PRIMARY KEY,
        backup_date date NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        clm_count integer NOT NULL DEFAULT 0,
        pre_count integer NOT NULL DEFAULT 0,
        students_count integer NOT NULL DEFAULT 0,
        payload jsonb NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_clm_daily_backups_date ON public.clm_daily_backups(backup_date DESC);
    `);

    // Verificación ultra-ligera (~0 KB Egress) antes de descargar todas las tablas
    if (!FORCE_BACKUP && !isNightlyForcedHour) {
      const [latestRes, enrCount, preCount, stuCount] = await Promise.all([
        pgClient.query(
          `SELECT created_at, clm_count, pre_count, students_count
           FROM public.clm_daily_backups
           ORDER BY created_at DESC
           LIMIT 1`
        ),
        fetchExactCount('enrollments'),
        fetchExactCount('technical_pre_enrollments'),
        fetchExactCount('students'),
      ]);

      const latest = latestRes.rows?.[0];
      if (latest && enrCount !== null && preCount !== null && stuCount !== null) {
        const ageHours = (now.getTime() - new Date(latest.created_at).getTime()) / 36e5;
        const unchanged =
          Number(latest.clm_count) === enrCount &&
          Number(latest.pre_count) === preCount &&
          Number(latest.students_count) === stuCount;
        if (unchanged && ageHours < 20) {
          console.log(
            `✅ Sin cambios desde el último respaldo (${new Date(latest.created_at).toISOString()} · CLM=${enrCount}, PRE=${preCount}, EST=${stuCount}). Respaldo completo omitido para ahorrar Egress.`
          );
          await pgClient.end();
          return;
        }
      }
    }
  }

  try {
    const [students, enrollments, technical_pre_enrollments, clm_catalog_offerings, profiles] = await Promise.all([
      fetchTable('students', 'id'),
      fetchTable('enrollments', 'enrollment_number'),
      fetchTable('technical_pre_enrollments', 'id'),
      fetchTable('clm_catalog_offerings', 'id'),
      fetchTable('profiles', 'id'),
    ]);

    const snapshot = {
      format: 'CLM_2027_SYSTEM_BACKUP_V1',
      scope: 'AMBOS',
      created_at: startedAt,
      created_by_name: 'RESPALDO AUTOMÁTICO HORARIO',
      created_by_email: 'automation@clm2027.local',
      reason: `Respaldo automático (${startedAt.slice(0, 16).replace('T', ' ')} UTC)`,
      counts: {
        students: students.length,
        enrollments: enrollments.length,
        technical_pre_enrollments: technical_pre_enrollments.length,
        clm_catalog_offerings: clm_catalog_offerings.length,
        profiles: profiles.length,
      },
      students,
      enrollments,
      technical_pre_enrollments,
      clm_catalog_offerings,
      profiles,
    };

    console.log('📊 Conteo respaldado:', JSON.stringify(snapshot.counts));

    // Guardar copia local temporal para artefacto si corre en CI
    const outDir = path.resolve(process.cwd(), 'backup-artifacts');
    fs.mkdirSync(outDir, { recursive: true });
    const fileName = `RESPALDO_CLM_2027_${startedAt.slice(0, 10)}_${startedAt.slice(11, 13)}h.json`;
    fs.writeFileSync(path.join(outDir, fileName), JSON.stringify(snapshot, null, 2), 'utf8');
    console.log(`💾 Archivo generado: ${fileName}`);

    if (pgClient) {
      await pgClient.query(
        `INSERT INTO public.clm_daily_backups (backup_date, created_at, clm_count, pre_count, students_count, payload)
         VALUES ($1::date, $2::timestamptz, $3, $4, $5, $6::jsonb)`,
        [
          startedAt.slice(0, 10),
          startedAt,
          enrollments.length,
          technical_pre_enrollments.length,
          students.length,
          JSON.stringify(snapshot),
        ]
      );

      // Conservar los últimos 60 respaldos en la BD secundaria (Neon)
      await pgClient.query(`
        DELETE FROM public.clm_daily_backups
        WHERE id NOT IN (
          SELECT id FROM public.clm_daily_backups ORDER BY created_at DESC LIMIT 60
        )
      `);
      console.log('✅ Respaldo guardado exitosamente en la base de datos secundaria PostgreSQL (Neon).');
    } else {
      console.log('ℹ️ NEON_DATABASE_URL no configurada aún; se completó keep-alive de Supabase y archivo JSON.');
    }
  } finally {
    if (pgClient) {
      await pgClient.end().catch(() => {});
    }
  }
}

main().catch(err => {
  console.error('❌ Error en respaldo automático:', err);
  process.exit(1);
});
