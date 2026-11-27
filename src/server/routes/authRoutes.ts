import crypto from 'crypto';
import { Router } from 'express';
import { eq, isNotNull } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import { adminUsers, notifications, studentProfiles, users } from '../../db/schema.ts';
import {
  type AuthRequest,
  ensureStudentProfile,
  hashPassword,
  requireAuth,
  signSessionToken,
  verifyPassword,
} from '../auth.ts';
import { escapeHtml, sendEmail } from '../mailer.ts';

const router = Router();

function sanitizeUser(u: typeof users.$inferSelect) {
  return {
    id: u.id,
    uid: u.uid,
    email: u.email,
    fullName: u.fullName,
    role: u.role,
    emailVerified: u.emailVerified,
    preferredLanguage: u.preferredLanguage,
    notificationPrefs: u.notificationPrefs,
    createdAt: u.createdAt,
  };
}

router.post('/register', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');
    const fullName = String(req.body?.fullName || '').trim();

    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }
    if (fullName.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }

    const existing = await db.select().from(users).where(eq(users.email, email));
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const verificationCode = String(crypto.randomInt(100000, 999999));
    const uid = `local_${crypto.randomUUID()}`;
    const isOwnerAdmin = email === 'dhanyaangadi126@gmail.com';

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        passwordHash: hashPassword(password),
        fullName,
        role: isOwnerAdmin ? 'admin' : 'student',
        emailVerified: false,
        verificationCode,
      })
      .returning();

    if (isOwnerAdmin) {
      await db
        .insert(adminUsers)
        .values({ userId: created.id, adminLevel: 'super_admin' })
        .onConflictDoNothing();
    }

    const profile = await ensureStudentProfile(created.id, fullName);

    await db.insert(notifications).values({
      userId: created.id,
      type: 'new_scholarship',
      title: 'Welcome to ScholarConnect',
      message: 'Complete your student profile to unlock personalized scholarship matches.',
      channel: 'in_app',
    });

    const mailResult = await sendEmail({
      to: created.email,
      subject: 'Verify your ScholarConnect email address',
      text: `Hello ${fullName},\n\nYour ScholarConnect 6-digit verification code is: ${verificationCode}\n\nEnter this code in the app to verify your email address.`,
      html: `<div style="font-family:sans-serif;max-width:520px;line-height:1.5;color:#0f172a">
        <h2 style="margin:0 0 12px">Verify your ScholarConnect email</h2>
        <p>Hello ${escapeHtml(fullName)},</p>
        <p>Your 6-digit verification code is:</p>
        <p style="font-size:24px;font-weight:700;letter-spacing:4px;margin:16px 0">${verificationCode}</p>
      </div>`,
    });

    const token = signSessionToken(created.id, created.email, created.role);
    return res.status(201).json({
      token,
      user: sanitizeUser(created),
      profile,
      emailDelivered: mailResult.delivered,
      ...(mailResult.delivered ? {} : { verificationPreviewCode: verificationCode }),
    });
  } catch (err) {
    console.error('Register failed:', err);
    return res.status(500).json({ error: 'Registration failed. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const password = String(req.body?.password || '');

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const rows = await db.select().from(users).where(eq(users.email, email));
    const user = rows[0];
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const profile = await ensureStudentProfile(user.id, user.fullName);
    const token = signSessionToken(user.id, user.email, user.role);
    return res.json({
      token,
      user: sanitizeUser(user),
      profile,
    });
  } catch (err) {
    console.error('Login failed:', err);
    return res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
});

router.post('/verify-email', requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.body?.code || '').trim();
    const user = req.authUser!;

    if (user.emailVerified) {
      return res.json({ verified: true, user: sanitizeUser(user) });
    }
    if (!code || code !== user.verificationCode) {
      return res.status(400).json({ error: 'Invalid verification code.' });
    }

    const [updated] = await db
      .update(users)
      .set({ emailVerified: true, verificationCode: null, updatedAt: new Date() })
      .where(eq(users.id, user.id))
      .returning();

    return res.json({ verified: true, user: sanitizeUser(updated) });
  } catch (err) {
    console.error('Email verification failed:', err);
    return res.status(500).json({ error: 'Failed to verify email.' });
  }
});

router.post('/resend-verification', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const code = String(crypto.randomInt(100000, 999999));
    await db
      .update(users)
      .set({ verificationCode: code, updatedAt: new Date() })
      .where(eq(users.id, user.id));
    const mailResult = await sendEmail({
      to: user.email,
      subject: 'Your new ScholarConnect verification code',
      text: `Your ScholarConnect 6-digit verification code is: ${code}`,
      html: `<div style="font-family:sans-serif;max-width:520px;line-height:1.5;color:#0f172a">
        <h2 style="margin:0 0 12px">Email Verification Code</h2>
        <p>Your new 6-digit verification code is:</p>
        <p style="font-size:24px;font-weight:700;letter-spacing:4px;margin:16px 0">${code}</p>
      </div>`,
    });

    return res.json({
      message: mailResult.delivered
        ? 'Verification code sent to your email.'
        : 'Verification code regenerated.',
      emailDelivered: mailResult.delivered,
      ...(mailResult.delivered ? {} : { verificationPreviewCode: code }),
    });
  } catch (err) {
    console.error('Resend verification failed:', err);
    return res.status(500).json({ error: 'Could not regenerate verification code.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    if (!email) return res.status(400).json({ error: 'Email is required.' });

    const rows = await db.select().from(users).where(eq(users.email, email));
    if (rows.length === 0) {
      return res.json({
        message: 'If an account matches this email, a password reset code has been issued.',
      });
    }

    const resetCode = String(crypto.randomInt(100000, 999999));
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000);
    await db
      .update(users)
      .set({ resetCode, resetExpiresAt: expiresAt, updatedAt: new Date() })
      .where(eq(users.id, rows[0].id));

    const mailResult = await sendEmail({
      to: email,
      subject: 'ScholarConnect Password Reset Code',
      text: `Your ScholarConnect password reset code is: ${resetCode} (valid for 15 minutes).`,
      html: `<div style="font-family:sans-serif;max-width:520px;line-height:1.5;color:#0f172a">
        <h2 style="margin:0 0 12px">Password Reset Code</h2>
        <p>Use this 6-digit code within 15 minutes to reset your password:</p>
        <p style="font-size:24px;font-weight:700;letter-spacing:4px;margin:16px 0">${resetCode}</p>
      </div>`,
    });

    return res.json({
      message: mailResult.delivered
        ? 'Password reset code sent to your email (valid for 15 minutes).'
        : 'Password reset code generated (valid for 15 minutes).',
      emailDelivered: mailResult.delivered,
      ...(mailResult.delivered ? {} : { resetPreviewCode: resetCode }),
    });
  } catch (err) {
    console.error('Forgot password failed:', err);
    return res.status(500).json({ error: 'Failed to initiate password reset.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const email = String(req.body?.email || '').trim().toLowerCase();
    const code = String(req.body?.code || '').trim();
    const newPassword = String(req.body?.newPassword || '');

    if (!email || !code || newPassword.length < 8) {
      return res
        .status(400)
        .json({ error: 'Valid email, reset code, and 8+ character password are required.' });
    }

    const rows = await db.select().from(users).where(eq(users.email, email));
    const user = rows[0];
    if (
      !user ||
      !user.resetCode ||
      user.resetCode !== code ||
      !user.resetExpiresAt ||
      new Date() > user.resetExpiresAt
    ) {
      return res.status(400).json({ error: 'Invalid or expired reset code.' });
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(newPassword),
        resetCode: null,
        resetExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id));

    return res.json({ message: 'Password updated successfully. You can now sign in.' });
  } catch (err) {
    console.error('Reset password failed:', err);
    return res.status(500).json({ error: 'Password reset failed.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const profileRows = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, user.id));
    const profile = profileRows[0] ?? (await ensureStudentProfile(user.id, user.fullName));

    const existingPasscodeAdmins = await db
      .select({ id: adminUsers.id })
      .from(adminUsers)
      .where(isNotNull(adminUsers.passcodeHash));

    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.length > 0);
    const adminClaimAvailable = !hasEnvPasscode && existingPasscodeAdmins.length === 0;

    return res.json({
      user: sanitizeUser(user),
      profile,
      adminClaimAvailable,
    });
  } catch (err) {
    console.error('Fetch current user failed:', err);
    return res.status(500).json({ error: 'Failed to load account.' });
  }
});

router.post('/claim-admin', requireAuth, async (req: AuthRequest, res) => {
  try {
    const passcode = String(req.body?.passcode || '').trim();
    if (passcode.length < 6) {
      return res.status(400).json({ error: 'Admin passcode must be at least 6 characters.' });
    }

    const user = req.authUser!;
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();

    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        return res.status(403).json({ error: 'Incorrect administrator passcode.' });
      }
    } else {
      const existingPasscodeAdmins = await db
        .select()
        .from(adminUsers)
        .where(isNotNull(adminUsers.passcodeHash));

      if (existingPasscodeAdmins.length > 0) {
        const matched = existingPasscodeAdmins.some(
          (row) => row.passcodeHash && verifyPassword(passcode, row.passcodeHash)
        );
        if (!matched) {
          return res.status(403).json({ error: 'Incorrect administrator passcode.' });
        }
      } else {
        // First-run workspace admin claim
        const hashed = hashPassword(passcode);
        await db
          .insert(adminUsers)
          .values({ userId: user.id, adminLevel: 'super_admin', passcodeHash: hashed })
          .onConflictDoUpdate({
            target: adminUsers.userId,
            set: { passcodeHash: hashed, adminLevel: 'super_admin' },
          });
      }
    }

    const [updated] = await db
      .update(users)
      .set({ role: 'admin', updatedAt: new Date() })
      .where(eq(users.id, user.id))
      .returning();

    await db
      .insert(adminUsers)
      .values({ userId: updated.id, adminLevel: 'super_admin' })
      .onConflictDoNothing();

    const token = signSessionToken(updated.id, updated.email, updated.role);
    return res.json({ user: sanitizeUser(updated), token });
  } catch (err) {
    console.error('Claim admin failed:', err);
    return res.status(500).json({ error: 'Could not verify administrator access.' });
  }
});

router.patch('/preferences', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const preferredLanguage =
      req.body?.preferredLanguage === 'kn' ? 'kn' : req.body?.preferredLanguage === 'en' ? 'en' : user.preferredLanguage;
    const notificationPrefs = req.body?.notificationPrefs || user.notificationPrefs;

    const [updated] = await db
      .update(users)
      .set({
        preferredLanguage,
        notificationPrefs,
        updatedAt: new Date(),
      })
      .where(eq(users.id, user.id))
      .returning();

    return res.json({ user: sanitizeUser(updated) });
  } catch (err) {
    console.error('Update preferences failed:', err);
    return res.status(500).json({ error: 'Failed to update preferences.' });
  }
});

export default router;
