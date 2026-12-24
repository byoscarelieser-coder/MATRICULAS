import { createServer as createHttpServer } from 'node:http';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import { createServer as createHttpsServer } from 'node:https';
import { mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import Database from 'better-sqlite3';

const ROLES = new Set(['SUPERADMINISTRADOR', 'ADMINISTRADOR', 'COLABORADOR', 'AUDITOR']);
const WRITE_ROLES = new Set(['SUPERADMINISTRADOR', 'ADMINISTRADOR', 'COLABORADOR']);
const READ_ONLY_COLLECTIONS = new Set(['audit']);
const RESERVED_SUPERADMINS = new Set([
  'byoscarelieser@gmail.com',
  'oscarelieser@gmail.com',
  'oscarelieser.informatica.inatec@gmail.com',
]);
const MAX_BODY_BYTES = 2 * 1024 * 1024;
const SESSION_MS = 12 * 60 * 60 * 1000;

function openDatabase(filePath) {
  mkdirSync(dirname(filePath), { recursive: true });
  const db = new Database(filePath);
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK (role IN ('SUPERADMINISTRADOR','ADMINISTRADOR','COLABORADOR','AUDITOR')),
      active INTEGER NOT NULL DEFAULT 1 CHECK (active IN (0,1)),
      password_salt TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at INTEGER NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS records (
      collection TEXT NOT NULL,
      id TEXT NOT NULL,
      payload TEXT NOT NULL,
      revision INTEGER NOT NULL DEFAULT 1,
      updated_at TEXT NOT NULL,
      deleted INTEGER NOT NULL DEFAULT 0 CHECK (deleted IN (0,1)),
      PRIMARY KEY (collection, id)
    );
    CREATE TABLE IF NOT EXISTS outbox (
      sequence INTEGER PRIMARY KEY AUTOINCREMENT,
      operation_id TEXT NOT NULL UNIQUE,
      collection TEXT NOT NULL,
      record_id TEXT NOT NULL,
      operation TEXT NOT NULL CHECK (operation IN ('UPSERT','DELETE')),
      payload TEXT,
      actor_id TEXT NOT NULL,
      created_at TEXT NOT NULL,
      synced_at TEXT
    );
    CREATE INDEX IF NOT EXISTS outbox_pending_idx ON outbox(synced_at, sequence);
    CREATE INDEX IF NOT EXISTS records_collection_idx ON records(collection, deleted);
  `);
  return db;
}

function sendJson(response, status, body) {
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
  });
  response.end(JSON.stringify(body));
}

async function readJson(request) {
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BODY_BYTES) throw Object.assign(new Error('El cuerpo supera el tamaño permitido.'), { status: 413 });
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw Object.assign(new Error('El cuerpo JSON no es válido.'), { status: 400 });
  }
}

function tokenHash(token) {
  return createHash('sha256').update(token).digest('hex');
}

function hashPassword(password, salt) {
  return scryptSync(password, salt, 64).toString('hex');
}

function createLocalUser(db, { id = randomBytes(16).toString('hex'), email, fullName, role, password }) {
  const normalizedEmail = String(email || '').trim().toLowerCase();
  const normalizedName = String(fullName || '').trim();
  const normalizedRole = String(role || '').trim().toUpperCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) throw new Error('Correo electrónico no válido.');
  if (!normalizedName || normalizedName.length > 160) throw new Error('Nombre no válido.');
  if (!ROLES.has(normalizedRole)) throw new Error('Rol no válido.');
  if (typeof password !== 'string' || password.length < 12) throw new Error('La contraseña debe tener al menos 12 caracteres.');
  if (normalizedRole === 'SUPERADMINISTRADOR' && !RESERVED_SUPERADMINS.has(normalizedEmail)) {
    throw new Error('Solo las cuentas superadministradoras reservadas pueden recibir ese rol.');
  }
  const salt = randomBytes(16).toString('hex');
  const now = new Date().toISOString();
  db.prepare(`
    INSERT INTO users(id,email,full_name,role,active,password_salt,password_hash,updated_at)
    VALUES(?,?,?,?,1,?,?,?)
  `).run(id, normalizedEmail, normalizedName, normalizedRole, salt, hashPassword(password, salt), now);
  return { id, email: normalizedEmail, full_name: normalizedName, role: normalizedRole, active: true };
}

function createLocalServer({
  dbPath = process.env.CLM_LAN_DB || resolve('data', 'matriculas-lan.sqlite'),
  enabled = process.env.CLM_LAN_ENABLED === 'true',
} = {}) {
  const db = openDatabase(dbPath);
  const findSession = db.prepare(`
    SELECT u.id, u.email, u.full_name, u.role, u.active, s.expires_at
    FROM sessions s JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = ?
  `);
  const writeTransaction = db.transaction(({ collection, id, payload, actorId, operation }) => {
    const now = new Date().toISOString();
    const current = db.prepare('SELECT revision FROM records WHERE collection = ? AND id = ?')
      .get(collection, id);
    const revision = (current?.revision || 0) + 1;
    db.prepare(`
      INSERT INTO records(collection, id, payload, revision, updated_at, deleted)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(collection, id) DO UPDATE SET
        payload=excluded.payload, revision=excluded.revision,
        updated_at=excluded.updated_at, deleted=excluded.deleted
    `).run(collection, id, payload || '{}', revision, now, operation === 'DELETE' ? 1 : 0);
    db.prepare(`
      INSERT INTO outbox(operation_id, collection, record_id, operation, payload, actor_id, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(randomBytes(16).toString('hex'), collection, id, operation, payload, actorId, now);
    return { revision, updated_at: now };
  });

  const handleRequest = async (request, response) => {
    try {
      const url = new URL(request.url || '/', 'http://lan.local');
      if (request.method === 'GET' && url.pathname === '/api/health') {
        sendJson(response, 200, { status: 'ok', service: 'matriculas-lan', enabled });
        return;
      }
      if (!enabled) {
        sendJson(response, 503, { error: 'El servidor LAN está desactivado.' });
        return;
      }

      if (request.method === 'POST' && url.pathname === '/api/auth/login') {
        const input = await readJson(request);
        const email = String(input.email || '').trim().toLowerCase();
        const password = String(input.password || '');
        const user = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
        if (!user || !user.active || password.length < 1) {
          sendJson(response, 401, { error: 'Credenciales inválidas o cuenta inactiva.' });
          return;
        }
        const supplied = Buffer.from(hashPassword(password, user.password_salt), 'hex');
        const expected = Buffer.from(user.password_hash, 'hex');
        if (supplied.length !== expected.length || !timingSafeEqual(supplied, expected)) {
          sendJson(response, 401, { error: 'Credenciales inválidas o cuenta inactiva.' });
          return;
        }
        const token = randomBytes(32).toString('base64url');
        const expiresAt = Date.now() + SESSION_MS;
        db.prepare('INSERT INTO sessions(token_hash,user_id,expires_at,created_at) VALUES(?,?,?,?)')
          .run(tokenHash(token), user.id, expiresAt, new Date().toISOString());
        sendJson(response, 200, {
          token,
          expires_at: new Date(expiresAt).toISOString(),
          profile: { id: user.id, email: user.email, full_name: user.full_name, role: user.role },
        });
        return;
      }

      const authorization = String(request.headers.authorization || '');
      const token = authorization.startsWith('Bearer ') ? authorization.slice(7) : '';
      const session = token ? findSession.get(tokenHash(token)) : null;
      if (!session || !session.active || session.expires_at <= Date.now()) {
        sendJson(response, 401, { error: 'Sesión local ausente o vencida.' });
        return;
      }

      if (request.method === 'GET' && url.pathname === '/api/auth/me') {
        sendJson(response, 200, {
          profile: { id: session.id, email: session.email, full_name: session.full_name, role: session.role },
        });
        return;
      }

      if (url.pathname === '/api/users' && request.method === 'GET') {
        if (!['SUPERADMINISTRADOR', 'ADMINISTRADOR'].includes(session.role)) {
          sendJson(response, 403, { error: 'El rol no tiene permiso para administrar usuarios.' });
          return;
        }
        const users = db.prepare('SELECT id,email,full_name,role,active,updated_at FROM users ORDER BY full_name').all();
        sendJson(response, 200, { users: users.map(user => ({ ...user, active: Boolean(user.active) })) });
        return;
      }

      if (url.pathname === '/api/users' && request.method === 'POST') {
        if (!['SUPERADMINISTRADOR', 'ADMINISTRADOR'].includes(session.role)) {
          sendJson(response, 403, { error: 'El rol no tiene permiso para administrar usuarios.' });
          return;
        }
        const input = await readJson(request);
        const role = String(input.role || '').trim().toUpperCase();
        if (session.role === 'ADMINISTRADOR' && !['COLABORADOR', 'AUDITOR'].includes(role)) {
          sendJson(response, 403, { error: 'El administrador solo puede crear colaboradores y auditores.' });
          return;
        }
        try {
          const user = createLocalUser(db, {
            email: input.email,
            fullName: input.full_name,
            role,
            password: input.password,
          });
          sendJson(response, 201, { user });
        } catch (error) {
          sendJson(response, 400, { error: error.message || 'No se pudo crear el usuario.' });
        }
        return;
      }

      if (url.pathname === '/api/records' && request.method === 'GET') {
        const collection = String(url.searchParams.get('collection') || '');
        if (!/^[a-z][a-z0-9_-]{0,63}$/.test(collection)) {
          sendJson(response, 400, { error: 'Colección no válida.' });
          return;
        }
        if (collection === 'audit' && !['SUPERADMINISTRADOR', 'ADMINISTRADOR', 'AUDITOR'].includes(session.role)) {
          sendJson(response, 403, { error: 'El rol no tiene permiso para consultar auditoría.' });
          return;
        }
        if (['users', 'permissions'].includes(collection) && !['SUPERADMINISTRADOR', 'ADMINISTRADOR'].includes(session.role)) {
          sendJson(response, 403, { error: 'El rol no tiene permiso para consultar administración.' });
          return;
        }
        const rows = db.prepare(`
          SELECT id, payload, revision, updated_at, deleted
          FROM records WHERE collection = ? ORDER BY updated_at, id
        `).all(collection);
        sendJson(response, 200, {
          records: rows.map(row => ({
            id: row.id, data: JSON.parse(row.payload), revision: row.revision,
            updated_at: row.updated_at, deleted: Boolean(row.deleted),
          })),
        });
        return;
      }

      if (url.pathname === '/api/records' && request.method === 'PUT') {
        if (!WRITE_ROLES.has(session.role)) {
          sendJson(response, 403, { error: 'El rol no tiene permiso para guardar datos.' });
          return;
        }
        const input = await readJson(request);
        const collection = String(input.collection || '');
        const id = String(input.id || '');
        if (!/^[a-z][a-z0-9_-]{0,63}$/.test(collection) || !id || id.length > 160) {
          sendJson(response, 400, { error: 'Colección o identificador no válido.' });
          return;
        }
        if (READ_ONLY_COLLECTIONS.has(collection)) {
          sendJson(response, 403, { error: 'La colección es de solo lectura.' });
          return;
        }
        if (['users', 'permissions', 'catalog'].includes(collection)
          && !['SUPERADMINISTRADOR', 'ADMINISTRADOR'].includes(session.role)) {
          sendJson(response, 403, { error: 'El rol no tiene permiso para modificar esta colección.' });
          return;
        }
        if (!input.data || typeof input.data !== 'object' || Array.isArray(input.data)) {
          sendJson(response, 400, { error: 'El registro debe ser un objeto JSON.' });
          return;
        }
        const expectedRevision = input.expected_revision;
        const existing = db.prepare('SELECT revision FROM records WHERE collection = ? AND id = ?')
          .get(collection, id);
        if (expectedRevision !== undefined && Number(expectedRevision) !== (existing?.revision || 0)) {
          sendJson(response, 409, { error: 'El registro cambió en otro equipo.', current_revision: existing?.revision || 0 });
          return;
        }
        const result = writeTransaction({
          collection, id, payload: JSON.stringify(input.data), actorId: session.id, operation: 'UPSERT',
        });
        sendJson(response, 200, { id, ...result });
        return;
      }

      sendJson(response, 404, { error: 'Ruta no encontrada.' });
    } catch (error) {
      sendJson(response, Number.isInteger(error.status) ? error.status : 500, {
        error: Number.isInteger(error.status) ? error.message : 'Error interno del servidor LAN.',
      });
    }
  };
  const certFile = process.env.CLM_LAN_TLS_CERT;
  const keyFile = process.env.CLM_LAN_TLS_KEY;
  if (Boolean(certFile) !== Boolean(keyFile)) {
    throw new Error('Configure ambos certificados CLM_LAN_TLS_CERT y CLM_LAN_TLS_KEY.');
  }
  const server = certFile
    ? createHttpsServer({ cert: readFileSync(certFile), key: readFileSync(keyFile) }, handleRequest)
    : createHttpServer(handleRequest);

  return {
    db,
    server,
    listen(port = Number(process.env.CLM_LAN_PORT) || 8787) {
      const host = enabled ? (process.env.CLM_LAN_HOST || '0.0.0.0') : '127.0.0.1';
      if (enabled && host !== '127.0.0.1' && !certFile) {
        throw new Error('No se permite exponer el servidor LAN sin HTTPS. Configure certificado TLS de INATEC.');
      }
      return new Promise((resolvePromise, reject) => {
        server.once('error', reject);
        server.listen(port, host, () => {
          server.removeListener('error', reject);
          resolvePromise(server.address());
        });
      });
    },
    close() {
      return new Promise((resolvePromise, reject) => {
        server.close(error => {
          db.close();
          if (error) reject(error);
          else resolvePromise();
        });
      });
    },
  };
}

if (import.meta.url === `file://${process.argv[1]?.replaceAll('\\', '/')}`) {
  if (Number(process.versions.node.split('.')[0]) < 22) {
    throw new Error('El servidor LAN requiere Node.js 22 o superior.');
  }
  const app = createLocalServer();
  const address = await app.listen();
  console.log(`Matrículas LAN escuchando en ${address.address}:${address.port} (${process.env.CLM_LAN_ENABLED === 'true' ? 'activado' : 'desactivado'}).`);
}

export { createLocalServer, createLocalUser };
