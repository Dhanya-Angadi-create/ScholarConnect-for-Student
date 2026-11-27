import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { Router } from 'express';
import multer from 'multer';
import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  applicationStatusHistory,
  feedback,
  notifications,
  savedScholarships,
  scholarshipApplications,
  scholarshipDocuments,
  scholarships,
  studentDocuments,
  studentProfiles,
  users,
} from '../../db/schema.ts';
import { type AuthRequest, ensureStudentProfile, optionalAuth, requireAuth } from '../auth.ts';
import { calculateProfileCompletion } from '../eligibility.ts';
import {
  ensureSupabasePrivateBucket,
  getSupabaseAdmin,
  getSupabaseBucket,
  isSupabaseStorageConfigured,
} from '../../lib/supabase.ts';
import {
  escapeHtml,
  getMailerStatus,
  getSupportInboxEmail,
  sendEmail,
} from '../mailer.ts';

const router = Router();

const PRIVATE_UPLOADS_DIR = path.resolve(process.cwd(), 'private_uploads');
const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'image/jpeg',
  'image/png',
  'image/webp',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB strict limit
  fileFilter: (_req, file, cb) => {
    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      cb(new Error('Only PDF, JPG, PNG, and WEBP files up to 5 MB are allowed.'));
      return;
    }
    cb(null, true);
  },
});

function resolveSafeUserFilePath(userId: number, fileName: string): string {
  const userDir = path.resolve(PRIVATE_UPLOADS_DIR, String(userId));
  fs.mkdirSync(userDir, { recursive: true });
  const cleanName = fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
  const uniqueName = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}_${cleanName}`;
  const target = path.resolve(userDir, uniqueName);
  if (!target.startsWith(PRIVATE_UPLOADS_DIR + path.sep)) {
    throw new Error('Invalid file storage path.');
  }
  return target;
}

// --- Student Profile ---
router.get('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await ensureStudentProfile(req.authUser!.id, req.authUser!.fullName);
    return res.json({ profile });
  } catch (err) {
    console.error('Get profile error:', err);
    return res.status(500).json({ error: 'Unable to fetch student profile.' });
  }
});

router.put('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    await ensureStudentProfile(user.id, user.fullName);

    const body = req.body || {};
    const fullName = String(body.fullName ?? user.fullName).trim();
    const annualIncomeRaw =
      body.annualFamilyIncome === '' || body.annualFamilyIncome === null || body.annualFamilyIncome === undefined
        ? null
        : Number(body.annualFamilyIncome);
    const scoreRaw =
      body.percentageOrCgpa === '' || body.percentageOrCgpa === null || body.percentageOrCgpa === undefined
        ? null
        : Number(body.percentageOrCgpa);
    const disabilityPctRaw =
      body.disabilityPercentage === '' || body.disabilityPercentage === null || body.disabilityPercentage === undefined
        ? null
        : Number(body.disabilityPercentage);

    const updatePayload = {
      fullName,
      phone: String(body.phone ?? '').trim(),
      dateOfBirth: String(body.dateOfBirth ?? '').trim(),
      gender: String(body.gender ?? '').trim(),
      state: String(body.state ?? '').trim(),
      district: String(body.district ?? '').trim(),
      educationLevel: String(body.educationLevel ?? '').trim(),
      course: String(body.course ?? '').trim(),
      institution: String(body.institution ?? '').trim(),
      institutionType: String(body.institutionType ?? '').trim(),
      academicYear: String(body.academicYear ?? '').trim(),
      percentageOrCgpa: scoreRaw !== null && !Number.isNaN(scoreRaw) ? scoreRaw : null,
      scoreType: body.scoreType === 'cgpa' ? 'cgpa' : 'percentage',
      boardOrUniversity: String(body.boardOrUniversity ?? '').trim(),
      annualFamilyIncome:
        annualIncomeRaw !== null && !Number.isNaN(annualIncomeRaw) ? Math.max(0, Math.round(annualIncomeRaw)) : null,
      hasIncomeCertificate:
        typeof body.hasIncomeCertificate === 'boolean' ? body.hasIncomeCertificate : null,
      category: String(body.category ?? '').trim(),
      hasDisability: Boolean(body.hasDisability),
      disabilityPercentage:
        disabilityPctRaw !== null && !Number.isNaN(disabilityPctRaw) ? disabilityPctRaw : null,
      preferences: Array.isArray(body.preferences)
        ? body.preferences.map((p: unknown) => String(p))
        : [],
      updatedAt: new Date(),
    };

    const completionPercentage = calculateProfileCompletion(updatePayload);

    const [updated] = await db
      .update(studentProfiles)
      .set({ ...updatePayload, completionPercentage })
      .where(eq(studentProfiles.userId, user.id))
      .returning();

    if (fullName && fullName !== user.fullName) {
      await db
        .update(users)
        .set({ fullName, updatedAt: new Date() })
        .where(eq(users.id, user.id));
    }

    return res.json({ profile: updated });
  } catch (err) {
    console.error('Update profile error:', err);
    return res.status(500).json({ error: 'Unable to save student profile.' });
  }
});

// --- Saved Scholarships ---
router.get('/saved', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        savedId: savedScholarships.id,
        savedAt: savedScholarships.createdAt,
        scholarship: scholarships,
      })
      .from(savedScholarships)
      .innerJoin(scholarships, eq(savedScholarships.scholarshipId, scholarships.id))
      .where(eq(savedScholarships.userId, req.authUser!.id))
      .orderBy(desc(savedScholarships.createdAt));

    return res.json({ saved: rows });
  } catch (err) {
    console.error('Get saved scholarships error:', err);
    return res.status(500).json({ error: 'Unable to load saved scholarships.' });
  }
});

router.post('/saved/:scholarshipId', requireAuth, async (req: AuthRequest, res) => {
  try {
    const scholarshipId = Number(req.params.scholarshipId);
    if (!Number.isInteger(scholarshipId)) {
      return res.status(400).json({ error: 'Invalid scholarship ID.' });
    }

    const existing = await db
      .select()
      .from(savedScholarships)
      .where(
        and(
          eq(savedScholarships.userId, req.authUser!.id),
          eq(savedScholarships.scholarshipId, scholarshipId)
        )
      );

    if (existing.length > 0) {
      await db.delete(savedScholarships).where(eq(savedScholarships.id, existing[0].id));
      return res.json({ saved: false });
    }

    await db.insert(savedScholarships).values({
      userId: req.authUser!.id,
      scholarshipId,
    });
    return res.json({ saved: true });
  } catch (err) {
    console.error('Toggle saved scholarship error:', err);
    return res.status(500).json({ error: 'Unable to update saved scholarships.' });
  }
});

// --- Private Document Vault ---
router.get('/documents', requireAuth, async (req: AuthRequest, res) => {
  try {
    const docs = await db
      .select({
        id: studentDocuments.id,
        documentCategory: studentDocuments.documentCategory,
        fileName: studentDocuments.fileName,
        mimeType: studentDocuments.mimeType,
        fileSizeBytes: studentDocuments.fileSizeBytes,
        verifiedByStudent: studentDocuments.verifiedByStudent,
        expiresAt: studentDocuments.expiresAt,
        notes: studentDocuments.notes,
        uploadedAt: studentDocuments.uploadedAt,
      })
      .from(studentDocuments)
      .where(eq(studentDocuments.userId, req.authUser!.id))
      .orderBy(desc(studentDocuments.uploadedAt));

    return res.json({ documents: docs });
  } catch (err) {
    console.error('List documents error:', err);
    return res.status(500).json({ error: 'Unable to fetch documents.' });
  }
});

router.post('/documents', requireAuth, (req: AuthRequest, res) => {
  upload.single('file')(req, res, async (uploadErr) => {
    if (uploadErr) {
      return res.status(400).json({ error: uploadErr.message || 'File upload failed.' });
    }
    try {
      const file = req.file;
      if (!file) {
        return res.status(400).json({ error: 'Please select a file to upload (PDF, JPG, PNG, WEBP).' });
      }
      const documentCategory = String(req.body?.documentCategory || '').trim();
      if (!documentCategory) {
        return res.status(400).json({ error: 'Document category is required.' });
      }
      const expiresAt = req.body?.expiresAt ? String(req.body.expiresAt).trim() : null;
      const notes = String(req.body?.notes || '').trim();

      let storagePath: string;
      if (isSupabaseStorageConfigured()) {
        const supabase = getSupabaseAdmin()!;
        const bucket = await ensureSupabasePrivateBucket();
        if (!bucket) {
          throw new Error('Supabase storage bucket unavailable.');
        }
        const cleanName = path.basename(file.originalname).replace(/[^a-zA-Z0-9._-]/g, '_');
        const objectKey = `${req.authUser!.id}/${Date.now()}_${crypto.randomBytes(6).toString('hex')}_${cleanName}`;
        const { error: uploadError } = await supabase.storage
          .from(bucket)
          .upload(objectKey, file.buffer, {
            contentType: file.mimetype,
            upsert: false,
          });
        if (uploadError) {
          throw new Error(`Supabase upload failed: ${uploadError.message}`);
        }
        storagePath = `supabase:${bucket}:${objectKey}`;
      } else {
        const safePath = resolveSafeUserFilePath(req.authUser!.id, file.originalname);
        fs.writeFileSync(safePath, file.buffer);
        storagePath = safePath;
      }

      const [inserted] = await db
        .insert(studentDocuments)
        .values({
          userId: req.authUser!.id,
          documentCategory,
          fileName: path.basename(file.originalname),
          mimeType: file.mimetype,
          fileSizeBytes: file.size,
          storagePath,
          verifiedByStudent: false,
          expiresAt: expiresAt || null,
          notes,
        })
        .returning({
          id: studentDocuments.id,
          documentCategory: studentDocuments.documentCategory,
          fileName: studentDocuments.fileName,
          mimeType: studentDocuments.mimeType,
          fileSizeBytes: studentDocuments.fileSizeBytes,
          verifiedByStudent: studentDocuments.verifiedByStudent,
          expiresAt: studentDocuments.expiresAt,
          notes: studentDocuments.notes,
          uploadedAt: studentDocuments.uploadedAt,
        });

      return res.status(201).json({ document: inserted });
    } catch (err) {
      console.error('Save uploaded document error:', err);
      return res.status(500).json({ error: 'Failed to store document securely.' });
    }
  });
});

router.patch('/documents/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid document ID.' });

    const rows = await db
      .select()
      .from(studentDocuments)
      .where(and(eq(studentDocuments.id, id), eq(studentDocuments.userId, req.authUser!.id)));
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    const [updated] = await db
      .update(studentDocuments)
      .set({
        verifiedByStudent:
          typeof req.body?.verifiedByStudent === 'boolean'
            ? req.body.verifiedByStudent
            : rows[0].verifiedByStudent,
        expiresAt:
          req.body?.expiresAt !== undefined ? req.body.expiresAt || null : rows[0].expiresAt,
        notes: req.body?.notes !== undefined ? String(req.body.notes) : rows[0].notes,
      })
      .where(eq(studentDocuments.id, id))
      .returning({
        id: studentDocuments.id,
        documentCategory: studentDocuments.documentCategory,
        fileName: studentDocuments.fileName,
        mimeType: studentDocuments.mimeType,
        fileSizeBytes: studentDocuments.fileSizeBytes,
        verifiedByStudent: studentDocuments.verifiedByStudent,
        expiresAt: studentDocuments.expiresAt,
        notes: studentDocuments.notes,
        uploadedAt: studentDocuments.uploadedAt,
      });

    return res.json({ document: updated });
  } catch (err) {
    console.error('Patch document error:', err);
    return res.status(500).json({ error: 'Unable to update document.' });
  }
});

router.get('/documents/:id/download', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid document ID.' });

    const rows = await db
      .select()
      .from(studentDocuments)
      .where(and(eq(studentDocuments.id, id), eq(studentDocuments.userId, req.authUser!.id)));

    if (rows.length === 0) {
      return res.status(404).json({ error: 'Document not found or access denied.' });
    }

    const doc = rows[0];
    res.setHeader('Content-Type', doc.mimeType);
    res.setHeader(
      'Content-Disposition',
      `attachment; filename="${doc.fileName.replace(/["\r\n]/g, '')}"`
    );
    res.setHeader('Cache-Control', 'no-store');

    if (doc.storagePath.startsWith('supabase:')) {
      const supabase = getSupabaseAdmin();
      if (!supabase) {
        return res.status(503).json({ error: 'Supabase storage is not configured.' });
      }
      const [, bucketName, ...rest] = doc.storagePath.split(':');
      const objectKey = rest.join(':');
      const { data, error: dlErr } = await supabase.storage
        .from(bucketName || getSupabaseBucket())
        .download(objectKey);
      if (dlErr || !data) {
        return res.status(404).json({ error: 'Stored file unavailable in Supabase.' });
      }
      const buf = Buffer.from(await data.arrayBuffer());
      return res.send(buf);
    }

    const resolved = path.resolve(doc.storagePath);
    if (!resolved.startsWith(PRIVATE_UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
      return res.status(404).json({ error: 'Stored file unavailable.' });
    }

    return res.sendFile(resolved);
  } catch (err) {
    console.error('Download document error:', err);
    return res.status(500).json({ error: 'Unable to download document.' });
  }
});

router.delete('/documents/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid document ID.' });

    const rows = await db
      .select()
      .from(studentDocuments)
      .where(and(eq(studentDocuments.id, id), eq(studentDocuments.userId, req.authUser!.id)));
    if (rows.length === 0) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    const stored = rows[0].storagePath;
    if (stored.startsWith('supabase:')) {
      const supabase = getSupabaseAdmin();
      if (supabase) {
        const [, bucketName, ...rest] = stored.split(':');
        const objectKey = rest.join(':');
        await supabase.storage.from(bucketName || getSupabaseBucket()).remove([objectKey]);
      }
    } else {
      const resolved = path.resolve(stored);
      if (resolved.startsWith(PRIVATE_UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
        fs.unlinkSync(resolved);
      }
    }

    await db.delete(studentDocuments).where(eq(studentDocuments.id, id));
    return res.json({ deleted: true });
  } catch (err) {
    console.error('Delete document error:', err);
    return res.status(500).json({ error: 'Unable to delete document.' });
  }
});

// --- Scholarship Applications Tracker & Workflow ---
router.get('/applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        application: scholarshipApplications,
        scholarship: scholarships,
      })
      .from(scholarshipApplications)
      .innerJoin(scholarships, eq(scholarshipApplications.scholarshipId, scholarships.id))
      .where(eq(scholarshipApplications.userId, req.authUser!.id))
      .orderBy(desc(scholarshipApplications.updatedAt));

    const results = await Promise.all(
      rows.map(async (row) => {
        const history = await db
          .select()
          .from(applicationStatusHistory)
          .where(eq(applicationStatusHistory.applicationId, row.application.id))
          .orderBy(desc(applicationStatusHistory.changedAt));

        return {
          ...row.application,
          scholarship: row.scholarship,
          history,
        };
      })
    );

    return res.json({ applications: results });
  } catch (err) {
    console.error('Get applications error:', err);
    return res.status(500).json({ error: 'Unable to load applications.' });
  }
});

router.post('/applications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const scholarshipId = Number(req.body?.scholarshipId);
    const requestedStatus = String(req.body?.status || 'Application Started').trim();
    const referenceNumberInput = String(req.body?.referenceNumber || '').trim();
    const notes = String(req.body?.notes || '').trim();
    const nextActionInput = String(req.body?.nextAction || '').trim();
    const submittedData = req.body?.submittedData || null;

    if (!Number.isInteger(scholarshipId)) {
      return res.status(400).json({ error: 'Invalid scholarship ID.' });
    }

    const sRows = await db.select().from(scholarships).where(eq(scholarships.id, scholarshipId));
    const scholarship = sRows[0];
    if (!scholarship) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }

    if (scholarship.status === 'Expired' || scholarship.status === 'Closed') {
      return res.status(400).json({ error: 'This scholarship cycle is closed.' });
    }

    let finalStatus = requestedStatus;
    let finalRef = referenceNumberInput;
    let isStudentReported = scholarship.applicationMethod === 'external_portal';
    let appliedAt: Date | null = null;
    let nextAction = nextActionInput || 'Prepare required documents & complete portal steps';

    if (scholarship.applicationMethod === 'internal_form' && requestedStatus === 'Submitted') {
      // Validate required documents are uploaded before internal submission
      const reqDocs = await db
        .select()
        .from(scholarshipDocuments)
        .where(eq(scholarshipDocuments.scholarshipId, scholarshipId));
      const userDocs = await db
        .select()
        .from(studentDocuments)
        .where(eq(studentDocuments.userId, user.id));

      const missingDocs = reqDocs.filter(
        (rd) =>
          rd.isRequired &&
          !userDocs.some(
            (ud) => ud.documentCategory.toLowerCase() === rd.documentCategory.toLowerCase()
          )
      );

      if (missingDocs.length > 0 && !req.body?.acknowledgeMissingDocs) {
        return res.status(400).json({
          error: `Missing required documents: ${missingDocs.map((m) => m.documentLabel).join(', ')}. Please upload them in your Document Organizer first.`,
          missingDocs,
        });
      }

      finalStatus = 'Submitted';
      isStudentReported = false;
      finalRef = `SC-${new Date().getFullYear()}-${crypto.randomInt(100000, 999999)}`;
      appliedAt = new Date();
      nextAction = 'Wait for partner organization review';
    } else if (requestedStatus === 'Submitted') {
      appliedAt = new Date();
      nextAction = 'Check official portal periodically for review updates';
    }

    const existing = await db
      .select()
      .from(scholarshipApplications)
      .where(
        and(
          eq(scholarshipApplications.userId, user.id),
          eq(scholarshipApplications.scholarshipId, scholarshipId)
        )
      );

    let appRecord: typeof scholarshipApplications.$inferSelect;
    let prevStatus: string | null = null;

    if (existing.length > 0) {
      prevStatus = existing[0].status;
      const [updated] = await db
        .update(scholarshipApplications)
        .set({
          status: finalStatus,
          isStudentReported,
          referenceNumber: finalRef || existing[0].referenceNumber,
          submittedData: submittedData ?? existing[0].submittedData,
          notes: notes || existing[0].notes,
          nextAction,
          appliedAt: appliedAt ?? existing[0].appliedAt,
          updatedAt: new Date(),
        })
        .where(eq(scholarshipApplications.id, existing[0].id))
        .returning();
      appRecord = updated;
    } else {
      const [created] = await db
        .insert(scholarshipApplications)
        .values({
          userId: user.id,
          scholarshipId,
          applicationMethod: scholarship.applicationMethod,
          status: finalStatus,
          isStudentReported,
          referenceNumber: finalRef,
          submittedData,
          notes,
          nextAction,
          appliedAt,
        })
        .returning();
      appRecord = created;
    }

    await db.insert(applicationStatusHistory).values({
      applicationId: appRecord.id,
      previousStatus: prevStatus,
      newStatus: finalStatus,
      note:
        scholarship.applicationMethod === 'internal_form' && finalStatus === 'Submitted'
          ? `Submitted directly through ScholarConnect. Reference: ${finalRef}`
          : notes || `Marked as ${finalStatus}`,
      changedByRole: 'student',
    });

    if (finalStatus === 'Submitted') {
      await db.insert(notifications).values({
        userId: user.id,
        scholarshipId: scholarship.id,
        type: 'status_update',
        title: `Application Recorded: ${scholarship.title}`,
        message:
          scholarship.applicationMethod === 'internal_form'
            ? `Your direct application was submitted. Reference number: ${finalRef}.`
            : `Your external portal submission has been recorded as student-reported${finalRef ? ` (Ref: ${finalRef})` : ''}.`,
        channel: 'in_app',
      });
    }

    return res.status(201).json({ application: appRecord });
  } catch (err) {
    console.error('Create/update application error:', err);
    return res.status(500).json({ error: 'Unable to record scholarship application.' });
  }
});

router.patch('/applications/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid application ID.' });

    const existing = await db
      .select()
      .from(scholarshipApplications)
      .where(
        and(eq(scholarshipApplications.id, id), eq(scholarshipApplications.userId, req.authUser!.id))
      );

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Application not found.' });
    }

    const prev = existing[0];
    const nextStatus = String(req.body?.status || prev.status).trim();
    const referenceNumber =
      req.body?.referenceNumber !== undefined ? String(req.body.referenceNumber).trim() : prev.referenceNumber;
    const notes = req.body?.notes !== undefined ? String(req.body.notes).trim() : prev.notes;
    const nextAction =
      req.body?.nextAction !== undefined ? String(req.body.nextAction).trim() : prev.nextAction;

    const [updated] = await db
      .update(scholarshipApplications)
      .set({
        status: nextStatus,
        referenceNumber,
        notes,
        nextAction,
        appliedAt: nextStatus === 'Submitted' && !prev.appliedAt ? new Date() : prev.appliedAt,
        updatedAt: new Date(),
      })
      .where(eq(scholarshipApplications.id, id))
      .returning();

    if (nextStatus !== prev.status) {
      await db.insert(applicationStatusHistory).values({
        applicationId: id,
        previousStatus: prev.status,
        newStatus: nextStatus,
        note: notes || `Status updated to ${nextStatus}`,
        changedByRole: 'student',
      });
    }

    return res.json({ application: updated });
  } catch (err) {
    console.error('Patch application error:', err);
    return res.status(500).json({ error: 'Unable to update application.' });
  }
});

router.delete('/applications/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid application ID.' });

    const deleted = await db
      .delete(scholarshipApplications)
      .where(
        and(eq(scholarshipApplications.id, id), eq(scholarshipApplications.userId, req.authUser!.id))
      )
      .returning();

    if (deleted.length === 0) {
      return res.status(404).json({ error: 'Application not found.' });
    }
    return res.json({ deleted: true });
  } catch (err) {
    console.error('Delete application error:', err);
    return res.status(500).json({ error: 'Unable to remove application.' });
  }
});

// --- Notifications & Deadline Reminders (30d, 7d, 3d, 1d) ---
router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const user = req.authUser!;
    const prefs = user.notificationPrefs || { inApp: true, email: true, daysBefore: [30, 7, 3, 1] };

    // Generate smart reminders for saved or active scholarships (NEVER for expired scholarships)
    if (prefs.inApp) {
      const savedRows = await db
        .select({ scholarship: scholarships })
        .from(savedScholarships)
        .innerJoin(scholarships, eq(savedScholarships.scholarshipId, scholarships.id))
        .where(eq(savedScholarships.userId, user.id));

      const existingNotifs = await db
        .select()
        .from(notifications)
        .where(eq(notifications.userId, user.id));

      const now = new Date();
      for (const { scholarship } of savedRows) {
        if (scholarship.status === 'Expired' || scholarship.status === 'Closed') continue;
        const deadlineDate = new Date(`${scholarship.applicationDeadline}T23:59:59`);
        const daysLeft = Math.ceil((deadlineDate.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
        if (daysLeft < 0) continue; // Never send reminders for expired scholarships

        let reminderType: string | null = null;
        if (daysLeft <= 1 && prefs.daysBefore.includes(1)) reminderType = 'deadline_1d';
        else if (daysLeft <= 3 && prefs.daysBefore.includes(3)) reminderType = 'deadline_3d';
        else if (daysLeft <= 7 && prefs.daysBefore.includes(7)) reminderType = 'deadline_7d';
        else if (daysLeft <= 30 && prefs.daysBefore.includes(30)) reminderType = 'deadline_30d';

        if (reminderType) {
          const alreadyExists = existingNotifs.some(
            (n) => n.scholarshipId === scholarship.id && n.type === reminderType
          );
          if (!alreadyExists) {
            await db.insert(notifications).values({
              userId: user.id,
              scholarshipId: scholarship.id,
              type: reminderType,
              title: `Deadline Reminder (${daysLeft} day${daysLeft === 1 ? '' : 's'} left)`,
              message: `${scholarship.title} closes on ${scholarship.applicationDeadline}. Review your required documents before submitting.`,
              channel: 'in_app',
            });
          }
        }
      }
    }

    const list = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, user.id))
      .orderBy(desc(notifications.createdAt));

    return res.json({ notifications: list });
  } catch (err) {
    console.error('Get notifications error:', err);
    return res.status(500).json({ error: 'Unable to load notifications.' });
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid notification ID.' });

    await db
      .update(notifications)
      .set({ isRead: true })
      .where(and(eq(notifications.id, id), eq(notifications.userId, req.authUser!.id)));

    return res.json({ ok: true });
  } catch (err) {
    console.error('Mark notification read error:', err);
    return res.status(500).json({ error: 'Failed to update notification.' });
  }
});

router.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.authUser!.id));
    return res.json({ ok: true });
  } catch (err) {
    console.error('Mark all notifications read error:', err);
    return res.status(500).json({ error: 'Failed to update notifications.' });
  }
});

// --- Public Support Desk Info ---
router.get('/support-info', (_req, res) => {
  const status = getMailerStatus();
  return res.json({
    supportInbox: status.supportInbox,
    emailDeliveryEnabled: status.configured,
  });
});

// --- Feedback / Report Incorrect Info / Contact ---
router.post('/feedback', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const issueType = String(req.body?.issueType || 'general_feedback').trim();
    const subject = String(req.body?.subject || '').trim();
    const message = String(req.body?.message || '').trim();
    const contactEmail = String(req.body?.contactEmail || req.authUser?.email || '').trim();
    const scholarshipId = req.body?.scholarshipId ? Number(req.body.scholarshipId) : null;

    if (!subject || !message) {
      return res.status(400).json({ error: 'Subject and message are required.' });
    }
    if (
      issueType === 'contact_inquiry' &&
      (!contactEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail))
    ) {
      return res.status(400).json({ error: 'Please enter a valid contact email address.' });
    }

    const [created] = await db
      .insert(feedback)
      .values({
        userId: req.authUser?.id ?? null,
        scholarshipId,
        issueType,
        subject,
        message,
        contactEmail,
      })
      .returning();

    // Notify admin users inside the platform as well
    const admins = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, 'admin'));
    if (admins.length > 0) {
      await db.insert(notifications).values(
        admins.map((a) => ({
          userId: a.id,
          scholarshipId,
          type: 'status_update',
          title: `New Support Inquiry: ${subject.slice(0, 80)}`,
          message: `From ${contactEmail || 'Anonymous'}: ${message.slice(0, 180)}`,
          channel: 'in_app',
        }))
      );
    }

    const supportInbox = getSupportInboxEmail();
    const safeEmail = escapeHtml(contactEmail || 'Not provided');
    const safeSubject = escapeHtml(subject);
    const safeMessage = escapeHtml(message).replace(/\n/g, '<br/>');
    const safeType = escapeHtml(issueType);

    const inboxResult = await sendEmail({
      to: supportInbox,
      replyTo: contactEmail || undefined,
      subject: `[ScholarConnect Support #${created.id}] ${subject}`,
      text: `New ${issueType} inquiry (#${created.id})\nFrom: ${contactEmail || 'Not provided'}\nSubject: ${subject}\n\n${message}`,
      html: `<div style="font-family:sans-serif;max-width:600px;line-height:1.5;color:#0f172a">
        <h2 style="margin:0 0 12px">ScholarConnect Support Inquiry #${created.id}</h2>
        <p style="margin:4px 0"><strong>Type:</strong> ${safeType}</p>
        <p style="margin:4px 0"><strong>From:</strong> ${safeEmail}</p>
        <p style="margin:4px 0"><strong>Subject:</strong> ${safeSubject}</p>
        <hr style="border:none;border-top:1px solid #e2e8f0;margin:16px 0"/>
        <p style="margin:0">${safeMessage}</p>
      </div>`,
    });

    let confirmationSent = false;
    if (inboxResult.delivered && contactEmail && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contactEmail)) {
      const confirmResult = await sendEmail({
        to: contactEmail,
        replyTo: supportInbox,
        subject: `We received your inquiry: ${subject}`,
        text: `Thank you for contacting ScholarConnect Verification Support.\n\nReference ID: #${created.id}\nSubject: ${subject}\n\nOur verification team has received your message and will reply to this email address.`,
        html: `<div style="font-family:sans-serif;max-width:600px;line-height:1.5;color:#0f172a">
          <h2 style="margin:0 0 12px">Inquiry Received (#${created.id})</h2>
          <p>Thank you for contacting ScholarConnect Verification Support.</p>
          <p><strong>Subject:</strong> ${safeSubject}</p>
          <p>Our verification team has received your message and will reply directly to your inbox.</p>
        </div>`,
      });
      confirmationSent = confirmResult.delivered;
    }

    return res.status(201).json({
      feedback: created,
      emailDelivered: inboxResult.delivered,
      confirmationSent,
      supportInbox,
    });
  } catch (err) {
    console.error('Submit feedback error:', err);
    return res.status(500).json({ error: 'Unable to submit feedback.' });
  }
});

export default router;
