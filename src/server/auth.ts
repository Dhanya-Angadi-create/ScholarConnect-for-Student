import crypto from 'crypto';
import type { NextFunction, Request, Response } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { adminUsers, studentProfiles, users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const IN_MEMORY_SESSION_SECRET = crypto.randomBytes(32).toString('hex');
const OWNER_ADMIN_EMAIL = 'dhanyaangadi126@gmail.com';

function getSessionSecret(): string {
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
  const [salt, originalHex] = parts;
  const derivedBuf = crypto.scryptSync(password, salt, 64);
  const originalBuf = Buffer.from(originalHex, 'hex');
  if (derivedBuf.length !== originalBuf.length) return false;
  return crypto.timingSafeEqual(derivedBuf, originalBuf);
}

export function signSessionToken(userId: number, email: string, role: string): string {
  const payload = {
    userId,
    email,
    role,
    exp: Date.now() + 1000 * 60 * 60 * 24 * 7, // 7 days
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const signature = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `sc_${encoded}.${signature}`;
}

export function verifySessionToken(
  token: string
): { userId: number; email: string; role: string } | null {
  if (!token.startsWith('sc_')) return null;
  const raw = token.slice(3);
  const dotIdx = raw.indexOf('.');
  if (dotIdx <= 0) return null;
  const encoded = raw.slice(0, dotIdx);
  const sig = raw.slice(dotIdx + 1);
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8'));
    if (!parsed.userId || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return { userId: parsed.userId, email: parsed.email, role: parsed.role };
  } catch {
    return null;
  }
}

export async function ensureStudentProfile(userId: number, fullName: string) {
  const existing = await db
    .select()
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId));
  if (existing.length > 0) return existing[0];

  const [created] = await db
    .insert(studentProfiles)
    .values({
      userId,
      fullName: fullName || '',
      completionPercentage: fullName ? 10 : 0,
    })
    .onConflictDoNothing()
    .returning();

  if (created) return created;
  const fallback = await db
    .select()
    .from(studentProfiles)
    .where(eq(studentProfiles.userId, userId));
  return fallback[0];
}

export async function getOrCreateFirebaseUser(uid: string, email: string, name: string) {
  const normalizedEmail = email.toLowerCase().trim();
  const isOwner = normalizedEmail === OWNER_ADMIN_EMAIL;

  // Check if a user already exists by email (e.g. previously registered with email/password)
  const byEmail = await db.select().from(users).where(eq(users.email, normalizedEmail));
  if (byEmail.length > 0) {
    const existing = byEmail[0];
    const nextRole = isOwner ? 'admin' : existing.role;
    const [updated] = await db
      .update(users)
      .set({
        uid,
        emailVerified: true,
        fullName: existing.fullName || name || normalizedEmail.split('@')[0],
        role: nextRole,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existing.id))
      .returning();

    if (isOwner) {
      await db
        .insert(adminUsers)
        .values({ userId: updated.id, adminLevel: 'super_admin' })
        .onConflictDoNothing();
    }
    await ensureStudentProfile(updated.id, updated.fullName);
    return updated;
  }

  const [upserted] = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      fullName: name || normalizedEmail.split('@')[0],
      role: isOwner ? 'admin' : 'student',
      emailVerified: true,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: {
        email: normalizedEmail,
        emailVerified: true,
        updatedAt: new Date(),
      },
    })
    .returning();

  if (isOwner) {
    await db
      .insert(adminUsers)
      .values({ userId: upserted.id, adminLevel: 'super_admin' })
      .onConflictDoNothing();
  }
  await ensureStudentProfile(upserted.id, upserted.fullName);
  return upserted;
}

export type AuthenticatedUser = typeof users.$inferSelect;

export interface AuthRequest extends Request {
  authUser?: AuthenticatedUser;
}

async function resolveAuthUser(req: Request): Promise<AuthenticatedUser | null> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return null;

  // 1. Check custom signed session token
  if (token.startsWith('sc_')) {
    const decoded = verifySessionToken(token);
    if (!decoded) return null;
    const rows = await db.select().from(users).where(eq(users.id, decoded.userId));
    return rows[0] ?? null;
  }

  // 2. Otherwise verify Firebase ID Token
  try {
    const decodedFirebase = await adminAuth.verifyIdToken(token);
    const email = decodedFirebase.email || `${decodedFirebase.uid}@firebase.local`;
    const name = decodedFirebase.name || email.split('@')[0];
    return await getOrCreateFirebaseUser(decodedFirebase.uid, email, name);
  } catch {
    return null;
  }
}

export async function requireAuth(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const user = await resolveAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    return res.status(401).json({ error: 'Invalid or expired session.' });
  }
}

export async function optionalAuth(req: AuthRequest, _res: Response, next: NextFunction) {
  try {
    const user = await resolveAuthUser(req);
    if (user) req.authUser = user;
  } catch {
    // Ignore optional auth failure
  }
  next();
}

export async function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  try {
    const user = await resolveAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required.' });
    }
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Administrator privileges required.' });
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Admin middleware error:', err);
    return res.status(401).json({ error: 'Invalid or expired session.' });
  }
}
