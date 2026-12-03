import crypto from 'node:crypto';
import type { NextFunction, Request, Response } from 'express';
import type { AccountRole, SessionRole } from '../src/types/collab.ts';
import { getCollabStore, type StoredAccount } from './store.ts';

const SESSION_SECRET =
  process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : crypto.randomBytes(32).toString('hex');

export interface VerifiedSessionPayload {
  sub: string;
  role: SessionRole;
  name: string;
  playerKey?: string;
  exp: number;
}

export interface AuthenticatedRequest extends Request {
  session?: VerifiedSessionPayload;
  account?: StoredAccount;
}

export function hashPassword(password: string, existingSalt?: string): { hash: string; salt: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { hash: derived, salt };
}

export function verifyPassword(password: string, storedHash: string, salt: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(storedHash, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function verifyEnvOwnerPasscode(candidate: string): boolean {
  const expected = process.env.OWNER_ACCESS_KEY?.trim() ?? '';
  const actual = typeof candidate === 'string' ? candidate.trim() : '';
  if (!expected || !actual) return false;
  try {
    const a = Buffer.from(actual, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  } catch {
    return false;
  }
}

export function signSessionToken(payload: Omit<VerifiedSessionPayload, 'exp'>, ttlMs = 1000 * 60 * 60 * 12): string {
  const full: VerifiedSessionPayload = {
    ...payload,
    exp: Date.now() + ttlMs,
  };
  const encoded = Buffer.from(JSON.stringify(full), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): VerifiedSessionPayload | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [encoded, sig] = parts;
    const expectedSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(encoded)
      .digest('base64url');
    const a = Buffer.from(sig, 'utf8');
    const b = Buffer.from(expectedSig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as VerifiedSessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function extractBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim() || null;
}

export function requireSession(roles?: SessionRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const token = extractBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'يلزم تسجيل الدخول أولاً للمتابعة' });
      return;
    }
    const payload = verifySessionToken(token);
    if (!payload) {
      res.status(401).json({ error: 'انتهت صلاحية الجلسة أو الرمز غير صالح' });
      return;
    }
    if (roles && !roles.includes(payload.role)) {
      res.status(403).json({ error: 'ليست لديك الصلاحية الكافية لتنفيذ هذا الإجراء' });
      return;
    }

    if (payload.role === 'OWNER' || payload.role === 'DEVELOPER') {
      const store = getCollabStore();
      const account = store.accounts.find((a) => a.id === payload.sub);
      if (!account || account.status !== 'active') {
        res.status(403).json({ error: 'تم تعطيل هذا الحساب أو إزالته من المشروع' });
        return;
      }
      if (account.role !== payload.role) {
        res.status(403).json({ error: 'تغيّرت صلاحيات الحساب، يرجى تسجيل الدخول مجدداً' });
        return;
      }
      req.account = account;
    }

    req.session = payload;
    next();
  };
}

export function requireRole(role: AccountRole) {
  return requireSession([role]);
}

export function generateSecureAccessCode(): string {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const bytes = crypto.randomBytes(8);
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += alphabet[bytes[i] % alphabet.length];
    if (i === 3) out += '-';
  }
  return `RAW-${out}`;
}
