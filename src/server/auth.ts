import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import { db } from './db.ts';
import type { DietaryPreference, UserProfile } from '../shared/types.ts';

// Runtime-only fallback secret stored in memory when SESSION_SECRET is not supplied.
const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_TTL_MS = 1000 * 60 * 60 * 24 * 7; // 7 days
const ADMIN_TOKEN_TTL_MS = 1000 * 60 * 60 * 4; // 4 hours

function getSigningSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : IN_MEMORY_SESSION_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(keyHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

interface TokenPayload {
  sub: string;
  role: 'user' | 'admin';
  exp: number;
}

export function signToken(sub: string, role: 'user' | 'admin' = 'user'): string {
  const ttl = role === 'admin' ? ADMIN_TOKEN_TTL_MS : TOKEN_TTL_MS;
  const payload: TokenPayload = {
    sub,
    role,
    exp: Date.now() + ttl,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyToken(token: string): TokenPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(payloadB64)
    .digest('base64url');

  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return null;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return null;

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8')
    ) as TokenPayload;
    if (!parsed.sub || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthenticatedRequest extends Request {
  userId?: string;
  userRole?: 'user' | 'admin';
}

export function optionalAuth(
  req: AuthenticatedRequest,
  _res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    const payload = verifyToken(token);
    if (payload && payload.role === 'user') {
      req.userId = payload.sub;
      req.userRole = 'user';
    }
  }
  next();
}

export function requireAuth(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'user') {
    res.status(401).json({ error: 'Session expired or invalid. Please sign in again.' });
    return;
  }
  const exists = db
    .prepare('SELECT id FROM profiles WHERE id = ?')
    .get(payload.sub) as { id: string } | undefined;
  if (!exists) {
    res.status(401).json({ error: 'Account not found.' });
    return;
  }
  req.userId = payload.sub;
  req.userRole = 'user';
  next();
}

export function requireAdmin(
  req: AuthenticatedRequest,
  res: Response,
  next: NextFunction
) {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Administrator authentication required.' });
    return;
  }
  const token = header.slice(7).trim();
  const payload = verifyToken(token);
  if (!payload || payload.role !== 'admin') {
    res.status(403).json({ error: 'Administrator access denied.' });
    return;
  }
  req.userId = payload.sub;
  req.userRole = 'admin';
  next();
}

export function mapUserProfile(userId: string): UserProfile | null {
  const row = db
    .prepare(
      `SELECT p.id, p.full_name, p.email, p.avatar_url, p.dietary_preferences,
              p.created_at, p.updated_at,
              s.preferred_units, s.dietary_preferences as settings_dietary,
              s.retain_scan_images, s.notification_preferences
       FROM profiles p
       LEFT JOIN user_settings s ON s.user_id = p.id
       WHERE p.id = ?`
    )
    .get(userId) as
    | {
        id: string;
        full_name: string;
        email: string;
        avatar_url: string | null;
        dietary_preferences: string;
        created_at: string;
        updated_at: string;
        preferred_units: string | null;
        settings_dietary: string | null;
        retain_scan_images: number | null;
        notification_preferences: string | null;
      }
    | undefined;

  if (!row) return null;

  let prefs: DietaryPreference[] = ['balanced'];
  try {
    const raw = row.settings_dietary || row.dietary_preferences;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      prefs = parsed;
    }
  } catch {
    prefs = ['balanced'];
  }

  let notifications = { weeklyDigest: true, portionTips: true };
  try {
    if (row.notification_preferences) {
      const parsed = JSON.parse(row.notification_preferences);
      notifications = {
        weeklyDigest: Boolean(parsed.weeklyDigest),
        portionTips: Boolean(parsed.portionTips),
      };
    }
  } catch {
    // default
  }

  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    avatarUrl: row.avatar_url,
    dietaryPreferences: prefs,
    preferredUnits: row.preferred_units === 'imperial' ? 'imperial' : 'metric',
    retainScanImages: row.retain_scan_images !== 0,
    notificationPreferences: notifications,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function isAdminPasscodeConfigured(): {
  hasEnvPasscode: boolean;
  hasStoredHash: boolean;
} {
  const envCode = (process.env.ADMIN_PASSCODE || '').trim();
  const row = db
    .prepare('SELECT value FROM system_secrets WHERE key = ?')
    .get('admin_passcode_hash') as { value: string } | undefined;
  return {
    hasEnvPasscode: envCode.length > 0,
    hasStoredHash: Boolean(row?.value),
  };
}

export function verifyAdminPasscode(candidate: string): boolean {
  const envCode = (process.env.ADMIN_PASSCODE || '').trim();
  if (envCode.length > 0) {
    const a = Buffer.from(candidate);
    const b = Buffer.from(envCode);
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  }
  const row = db
    .prepare('SELECT value FROM system_secrets WHERE key = ?')
    .get('admin_passcode_hash') as { value: string } | undefined;
  if (!row?.value) return false;
  return verifyPassword(candidate, row.value);
}
