import { randomBytes, scryptSync, timingSafeEqual } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { db } from './db.js';

// Minimal .env loader so ADMIN_EMAIL works with both `npm run dev` and `npm start`.
const envFile = path.join(process.cwd(), '.env');
if (fs.existsSync(envFile)) {
  for (const line of fs.readFileSync(envFile, 'utf8').split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (match && process.env[match[1]] === undefined) {
      process.env[match[1]] = match[2].replace(/^['"]|['"]$/g, '');
    }
  }
}

// Passwords are stored as salt:hash using scrypt. Plain text is never saved.
export function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const hash = scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password, stored) {
  const [salt, hash] = stored.split(':');
  const candidate = scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  return candidate.length === expected.length && timingSafeEqual(candidate, expected);
}

export function isAdminEmail(email) {
  const admin = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  return Boolean(admin) && email === admin;
}

// Public view of a user: never includes the password hash.
export function withRole(user) {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: isAdminEmail(user.email) ? 'admin' : user.role,
  };
}

// Reads "Authorization: Bearer <token>". Returns the user, or null for guests.
export function optionalUser(req) {
  const header = req.headers.authorization || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : null;
  if (!token) return null;
  req.token = token;
  const state = db();
  const userId = state.sessions[token];
  const user = state.users.find((u) => u.id === userId);
  return user ? withRole(user) : null;
}
