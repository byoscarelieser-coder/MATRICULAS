// ============================================================================
// MATRÍCULA CLM 2027 — RESPALDO NOCTURNO AUTOMÁTICO (SUPABASE -> NEON / POSTGRES)
// 1) Mantiene activo el proyecto Supabase (evita pausa automática de 7 días).
// 2) Exporta snapshot completo de students, enrollments, technical_pre_enrollments,
//    clm_catalog_offerings y profiles.
// 3) Si NEON_DATABASE_URL está configurada, guarda el respaldo diario en la
//    base de datos secundaria PostgreSQL (Neon / 2.º Supabase / VPS).
// ============================================================================
import fs from 'node:fs';
import path from 'node:path';

const SUPABASE_URL = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || '').trim().replace(/\/+$/, '');
const SUPABASE_SERVICE_ROLE_KEY = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim();
const NEON_DATABASE_URL = (process.env.NEON_DATABASE_URL || '').trim();

if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
  console.error('❌ Faltan SUPABASE_URL y/o SUPABASE_SERVICE_ROLE_KEY.');
  process.exit(1);
}

async function fetchTable(table) {
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
  };
  // Solo enviar Authorization Bearer cuando la clave es JWT clásico (eyJ...);
  // las claves nuevas sb_secret_... se autentican únicamente con header apikey.
  if (SUPABASE_SERVICE_ROLE_KEY.startsWith('eyJ')) {
    headers.Authorization = `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`;
  }
  const res = await fetch(`${SUPABASE_URL}/rest/v1/${table}?select=*`, { headers });
  if (!res.ok) {
    throw new Error(`Error leyendo ${table}: ${res.status} ${await res.text()}`);
  }
  return res.json();
}

async function main() {
  const startedAt = new Date().toISOString();
  console.log(`🔄 Iniciando respaldo nocturno CLM 2027 (${startedAt})…`);

  const [students, enrollments, technical_pre_enrollments, clm_catalog_offerings, profiles] = await Promise.all([
    fetchTable('students'),
    fetchTable('enrollments'),
    fetchTable('technical_pre_enrollments'),
    fetchTable('clm_catalog_offerings'),
    fetchTable('profiles'),
  ]);

  const snapshot = {
    format: 'CLM_2027_SYSTEM_BACKUP_V1',
    scope: 'AMBOS',
    created_at: startedAt,
    created_by_name: 'RESPALDO AUTOMÁTICO NOCTURNO',
    created_by_email: 'automation@clm2027.local',
    reason: `Respaldo nocturno automático (${startedAt.slice(0, 10)})`,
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
  const fileName = `RESPALDO_CLM_2027_${startedAt.slice(0, 10)}.json`;
  fs.writeFileSync(path.join(outDir, fileName), JSON.stringify(snapshot, null, 2), 'utf8');
  console.log(`💾 Archivo generado: ${fileName}`);

  // Si está configurada la base secundaria (Neon Postgres u otro Postgres), guardar ahí también
  if (NEON_DATABASE_URL) {
    const pgMod = await import('pg');
    const Client = pgMod.Client || pgMod.default?.Client;
    const client = new Client({
      connectionString: NEON_DATABASE_URL,
      ssl: { rejectUnauthorized: false },
    });
    await client.connect();
    try {
      await client.query(`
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

      await client.query(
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

      // Conservar los últimos 60 días de respaldos diarios en la BD secundaria
      await client.query(`
        DELETE FROM public.clm_daily_backups
        WHERE id NOT IN (
          SELECT id FROM public.clm_daily_backups ORDER BY created_at DESC LIMIT 60
        )
      `);
      console.log('✅ Respaldo guardado exitosamente en la base de datos secundaria PostgreSQL (Neon).');
    } finally {
      await client.end();
    }
  } else {
    console.log('ℹ️ NEON_DATABASE_URL no configurada aún; se completó keep-alive de Supabase y archivo JSON.');
  }
}

main().catch(err => {
  console.error('❌ Error en respaldo nocturno:', err);
  process.exit(1);
});
