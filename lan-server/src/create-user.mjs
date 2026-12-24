import { createInterface } from 'node:readline';
import { resolve } from 'node:path';
import Database from 'better-sqlite3';
import { createLocalUser } from './server.mjs';

function ask(question) {
  const terminal = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise(resolveAnswer => terminal.question(question, answer => {
    terminal.close();
    resolveAnswer(answer.trim());
  }));
}

function askSecret(question) {
  return new Promise((resolveAnswer, reject) => {
    const input = process.stdin;
    if (!input.isTTY || typeof input.setRawMode !== 'function') {
      reject(new Error('La contraseña requiere una terminal interactiva.'));
      return;
    }
    process.stdout.write(question);
    let password = '';
    const finish = (error, value) => {
      input.setRawMode(false);
      input.pause();
      input.removeListener('data', onData);
      process.stdout.write('\r\n');
      if (error) reject(error);
      else resolveAnswer(value);
    };
    const onData = chunk => {
      for (const char of chunk.toString('utf8')) {
        if (char === '\u0003') {
          finish(new Error('Operación cancelada.'));
          return;
        }
        if (char === '\r' || char === '\n') {
          finish(null, password);
          return;
        }
        if (char === '\u007f' || char === '\b') password = password.slice(0, -1);
        else if (char >= ' ') password += char;
      }
    };
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

const dbPath = process.env.CLM_LAN_DB || resolve('data', 'matriculas-lan.sqlite');
const db = new Database(dbPath);
try {
  db.pragma('foreign_keys = ON');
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
  `);
  const userCount = db.prepare('SELECT COUNT(*) AS count FROM users').get().count;
  if (userCount > 0) {
    throw new Error('La cuenta inicial ya fue creada; use la administración autenticada del servidor.');
  }
  const email = await ask('Correo de la cuenta: ');
  const fullName = await ask('Nombre completo: ');
  const password = await askSecret('Contraseña local (mínimo 12 caracteres): ');
  const confirmation = await askSecret('Repita la contraseña: ');
  if (password !== confirmation) throw new Error('Las contraseñas no coinciden.');
  const user = createLocalUser(db, { email, fullName, role: 'SUPERADMINISTRADOR', password });
  console.log(`Cuenta local creada: ${user.email} (${user.role}).`);
} finally {
  db.close();
}
