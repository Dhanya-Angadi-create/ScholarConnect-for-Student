import { Router } from 'express';
import { count, desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  feedback,
  notifications,
  scholarshipApplications,
  scholarshipDocuments,
  scholarshipEligibility,
  scholarshipProviders,
  scholarships,
  users,
  verificationRecords,
} from '../../db/schema.ts';
import { type AuthRequest, requireAdmin } from '../auth.ts';
import { escapeHtml, getSupportInboxEmail, sendEmail } from '../mailer.ts';

const router = Router();

router.use(requireAdmin);

router.get('/overview', async (_req, res) => {
  try {
    const [{ value: totalScholarships }] = await db.select({ value: count() }).from(scholarships);
    const [{ value: totalUsers }] = await db.select({ value: count() }).from(users);
    const [{ value: totalApplications }] = await db
      .select({ value: count() })
      .from(scholarshipApplications);
    const [{ value: openFeedback }] = await db
      .select({ value: count() })
      .from(feedback)
      .where(eq(feedback.status, 'open'));

    const allScholarships = await db
      .select()
      .from(scholarships)
      .orderBy(desc(scholarships.updatedAt));
    const providers = await db.select().from(scholarshipProviders);
    const feedbackList = await db.select().from(feedback).orderBy(desc(feedback.createdAt));

    return res.json({
      stats: {
        totalScholarships: Number(totalScholarships),
        verifiedScholarships: allScholarships.filter(
          (s) => s.verificationStatus === 'Officially Verified'
        ).length,
        totalUsers: Number(totalUsers),
        totalApplications: Number(totalApplications),
        openFeedback: Number(openFeedback),
      },
      providers,
      feedbackList,
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    return res.status(500).json({ error: 'Unable to load admin overview.' });
  }
});

router.get('/users', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: users.id,
        email: users.email,
        fullName: users.fullName,
        role: users.role,
        emailVerified: users.emailVerified,
        preferredLanguage: users.preferredLanguage,
        createdAt: users.createdAt,
      })
      .from(users)
      .orderBy(desc(users.createdAt));

    return res.json({ users: rows });
  } catch (err) {
    console.error('Admin users error:', err);
    return res.status(500).json({ error: 'Unable to load user directory.' });
  }
});

router.post('/scholarships', async (req: AuthRequest, res) => {
  try {
    const body = req.body || {};
    const title = String(body.title || '').trim();
    const providerName = String(body.providerName || '').trim();
    const officialSourceUrl = String(body.officialSourceUrl || '').trim();
    const applicationUrl = String(body.applicationUrl || officialSourceUrl).trim();

    if (!title || !providerName || !officialSourceUrl) {
      return res.status(400).json({
        error: 'Scholarship title, provider name, and official source URL are required.',
      });
    }

    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/(^-|-$)/g, '') +
      '-' +
      Date.now().toString().slice(-4);

    const [provider] = await db
      .insert(scholarshipProviders)
      .values({
        name: providerName,
        providerType: String(body.providerType || 'Government'),
        websiteUrl: officialSourceUrl,
        verified: true,
      })
      .onConflictDoUpdate({
        target: scholarshipProviders.name,
        set: { websiteUrl: officialSourceUrl },
      })
      .returning();

    const today = new Date().toISOString().slice(0, 10);
    const [created] = await db
      .insert(scholarships)
      .values({
        providerId: provider.id,
        slug,
        title,
        providerName,
        providerType: String(body.providerType || 'Government'),
        country: String(body.country || 'India'),
        category: String(body.category || 'Merit-Based'),
        description: String(body.description || '').trim(),
        financialBenefit: String(body.financialBenefit || '').trim(),
        benefitAmountInr: Number(body.benefitAmountInr) || 0,
        eligibleCourses: Array.isArray(body.eligibleCourses) ? body.eligibleCourses : ['All Courses'],
        eligibleStates: Array.isArray(body.eligibleStates) ? body.eligibleStates : ['All India'],
        eligibleInstitutions: Array.isArray(body.eligibleInstitutions)
          ? body.eligibleInstitutions
          : ['Recognized Institutions'],
        educationLevels: Array.isArray(body.educationLevels)
          ? body.educationLevels
          : ['Undergraduate'],
        applicationStartDate: String(body.applicationStartDate || today),
        applicationDeadline: String(body.applicationDeadline || today),
        selectionProcedure: String(body.selectionProcedure || 'Merit & document verification'),
        renewalCriteria: String(body.renewalCriteria || 'Annual academic progression'),
        officialSourceUrl,
        applicationUrl,
        applicationMethod:
          body.applicationMethod === 'internal_form' ? 'internal_form' : 'external_portal',
        verificationStatus: String(body.verificationStatus || 'Officially Verified'),
        lastVerifiedDate: today,
        status: String(body.status || 'Open'),
        isDemoRecord: Boolean(body.isDemoRecord ?? false),
        featured: Boolean(body.featured ?? false),
      })
      .returning();

    const elig = body.eligibility || {};
    await db.insert(scholarshipEligibility).values({
      scholarshipId: created.id,
      minPercentage:
        elig.minPercentage !== undefined && elig.minPercentage !== '' && elig.minPercentage !== null
          ? Number(elig.minPercentage)
          : null,
      maxFamilyIncome:
        elig.maxFamilyIncome !== undefined && elig.maxFamilyIncome !== '' && elig.maxFamilyIncome !== null
          ? Number(elig.maxFamilyIncome)
          : null,
      allowedStates: Array.isArray(elig.allowedStates) ? elig.allowedStates : created.eligibleStates,
      allowedDistricts: [],
      allowedEducationLevels: Array.isArray(elig.allowedEducationLevels)
        ? elig.allowedEducationLevels
        : created.educationLevels,
      allowedCourses: Array.isArray(elig.allowedCourses)
        ? elig.allowedCourses
        : created.eligibleCourses,
      allowedInstitutionTypes: Array.isArray(elig.allowedInstitutionTypes)
        ? elig.allowedInstitutionTypes
        : ['All'],
      allowedCategories: Array.isArray(elig.allowedCategories) ? elig.allowedCategories : ['All'],
      requiresDisability: Boolean(elig.requiresDisability),
      genderRequirement: String(elig.genderRequirement || 'All'),
      incomeCertificateRequired: Boolean(elig.incomeCertificateRequired ?? true),
      additionalRules: Array.isArray(elig.additionalRules) ? elig.additionalRules : [],
    });

    if (Array.isArray(body.requiredDocuments) && body.requiredDocuments.length > 0) {
      await db.insert(scholarshipDocuments).values(
        body.requiredDocuments.map(
          (doc: { documentCategory: string; documentLabel: string; isRequired?: boolean; reason?: string }) => ({
            scholarshipId: created.id,
            documentCategory: doc.documentCategory,
            documentLabel: doc.documentLabel,
            isRequired: doc.isRequired ?? true,
            reason: doc.reason || 'Required by official provider guidelines.',
          })
        )
      );
    }

    await db.insert(verificationRecords).values({
      scholarshipId: created.id,
      verifiedByAdminId: req.authUser!.id,
      sourceUrl: officialSourceUrl,
      verificationStatus: created.verificationStatus,
      notes: 'Created and verified via Admin Dashboard.',
    });

    return res.status(201).json({ scholarship: created });
  } catch (err) {
    console.error('Admin create scholarship error:', err);
    return res.status(500).json({ error: 'Unable to create scholarship.' });
  }
});

router.put('/scholarships/:id', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid scholarship ID.' });

    const body = req.body || {};
    const existing = await db.select().from(scholarships).where(eq(scholarships.id, id));
    if (existing.length === 0) return res.status(404).json({ error: 'Scholarship not found.' });

    const cur = existing[0];
    const [updated] = await db
      .update(scholarships)
      .set({
        title: body.title ?? cur.title,
        providerName: body.providerName ?? cur.providerName,
        providerType: body.providerType ?? cur.providerType,
        category: body.category ?? cur.category,
        description: body.description ?? cur.description,
        financialBenefit: body.financialBenefit ?? cur.financialBenefit,
        benefitAmountInr:
          body.benefitAmountInr !== undefined ? Number(body.benefitAmountInr) : cur.benefitAmountInr,
        applicationStartDate: body.applicationStartDate ?? cur.applicationStartDate,
        applicationDeadline: body.applicationDeadline ?? cur.applicationDeadline,
        officialSourceUrl: body.officialSourceUrl ?? cur.officialSourceUrl,
        applicationUrl: body.applicationUrl ?? cur.applicationUrl,
        applicationMethod: body.applicationMethod ?? cur.applicationMethod,
        verificationStatus: body.verificationStatus ?? cur.verificationStatus,
        status: body.status ?? cur.status,
        featured: body.featured !== undefined ? Boolean(body.featured) : cur.featured,
        lastVerifiedDate: new Date().toISOString().slice(0, 10),
        updatedAt: new Date(),
      })
      .where(eq(scholarships.id, id))
      .returning();

    if (body.eligibility) {
      const elig = body.eligibility;
      await db
        .update(scholarshipEligibility)
        .set({
          minPercentage:
            elig.minPercentage !== undefined && elig.minPercentage !== '' && elig.minPercentage !== null
              ? Number(elig.minPercentage)
              : null,
          maxFamilyIncome:
            elig.maxFamilyIncome !== undefined && elig.maxFamilyIncome !== '' && elig.maxFamilyIncome !== null
              ? Number(elig.maxFamilyIncome)
              : null,
          genderRequirement: elig.genderRequirement ?? 'All',
        })
        .where(eq(scholarshipEligibility.scholarshipId, id));
    }

    return res.json({ scholarship: updated });
  } catch (err) {
    console.error('Admin update scholarship error:', err);
    return res.status(500).json({ error: 'Unable to update scholarship.' });
  }
});

router.post('/scholarships/:id/verify', async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid scholarship ID.' });

    const rows = await db.select().from(scholarships).where(eq(scholarships.id, id));
    if (rows.length === 0) return res.status(404).json({ error: 'Scholarship not found.' });

    const today = new Date().toISOString().slice(0, 10);
    const verificationStatus = String(req.body?.verificationStatus || 'Officially Verified');
    const sourceUrl = String(req.body?.sourceUrl || rows[0].officialSourceUrl);
    const notes = String(req.body?.notes || 'Verified by administrator.');

    const [updated] = await db
      .update(scholarships)
      .set({
        verificationStatus,
        officialSourceUrl: sourceUrl,
        lastVerifiedDate: today,
        updatedAt: new Date(),
      })
      .where(eq(scholarships.id, id))
      .returning();

    await db.insert(verificationRecords).values({
      scholarshipId: id,
      verifiedByAdminId: req.authUser!.id,
      sourceUrl,
      verificationStatus,
      notes,
    });

    return res.json({ scholarship: updated });
  } catch (err) {
    console.error('Verify scholarship error:', err);
    return res.status(500).json({ error: 'Unable to verify scholarship.' });
  }
});

router.delete('/scholarships/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid scholarship ID.' });

    const archiveOnly = req.query.archive === 'true';
    if (archiveOnly) {
      await db
        .update(scholarships)
        .set({ status: 'Closed', updatedAt: new Date() })
        .where(eq(scholarships.id, id));
      return res.json({ archived: true });
    }

    await db.delete(scholarships).where(eq(scholarships.id, id));
    return res.json({ deleted: true });
  } catch (err) {
    console.error('Delete scholarship error:', err);
    return res.status(500).json({ error: 'Unable to remove scholarship.' });
  }
});

router.patch('/feedback/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) return res.status(400).json({ error: 'Invalid feedback ID.' });

    const existingRows = await db.select().from(feedback).where(eq(feedback.id, id));
    if (existingRows.length === 0) {
      return res.status(404).json({ error: 'Feedback item not found.' });
    }
    const existing = existingRows[0];
    const adminNotes = String(req.body?.adminNotes || '').trim();
    const sendReplyEmail = Boolean(req.body?.sendReplyEmail);

    const [updated] = await db
      .update(feedback)
      .set({
        status: String(req.body?.status || 'reviewed'),
        adminNotes,
      })
      .where(eq(feedback.id, id))
      .returning();

    let replyEmailDelivered = false;
    if (
      sendReplyEmail &&
      adminNotes &&
      existing.contactEmail &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(existing.contactEmail)
    ) {
      const supportInbox = getSupportInboxEmail();
      const mailRes = await sendEmail({
        to: existing.contactEmail,
        replyTo: supportInbox,
        subject: `Re: ${existing.subject} (ScholarConnect Support #${existing.id})`,
        text: `Hello,\n\nResponse from ScholarConnect Verification Support regarding "${existing.subject}":\n\n${adminNotes}\n\nRegards,\nScholarConnect Verification Support`,
        html: `<div style="font-family:sans-serif;max-width:600px;line-height:1.5;color:#0f172a">
          <h2 style="margin:0 0 12px">ScholarConnect Support Response (#${existing.id})</h2>
          <p style="margin:0 0 12px"><strong>Subject:</strong> ${escapeHtml(existing.subject)}</p>
          <p style="margin:0 0 16px">${escapeHtml(adminNotes).replace(/\n/g, '<br/>')}</p>
          <p style="font-size:12px;color:#64748b">You can reply directly to this email if you need further assistance.</p>
        </div>`,
      });
      replyEmailDelivered = mailRes.delivered;
    }

    return res.json({ feedback: updated, replyEmailDelivered });
  } catch (err) {
    console.error('Update feedback error:', err);
    return res.status(500).json({ error: 'Unable to update feedback item.' });
  }
});

router.post('/notifications/broadcast', async (req, res) => {
  try {
    const title = String(req.body?.title || '').trim();
    const message = String(req.body?.message || '').trim();
    const scholarshipId = req.body?.scholarshipId ? Number(req.body.scholarshipId) : null;

    if (!title || !message) {
      return res.status(400).json({ error: 'Notification title and message are required.' });
    }

    const allUsers = await db.select({ id: users.id }).from(users);
    if (allUsers.length > 0) {
      await db.insert(notifications).values(
        allUsers.map((u) => ({
          userId: u.id,
          scholarshipId,
          type: 'new_scholarship',
          title,
          message,
          channel: 'in_app',
        }))
      );
    }

    return res.json({ sentCount: allUsers.length });
  } catch (err) {
    console.error('Broadcast notification error:', err);
    return res.status(500).json({ error: 'Unable to broadcast notification.' });
  }
});

export default router;
