import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  savedScholarships,
  scholarshipApplications,
  scholarshipDocuments,
  scholarshipEligibility,
  scholarships,
  studentDocuments,
  studentProfiles,
  verificationRecords,
} from '../../db/schema.ts';
import { type AuthRequest, optionalAuth, requireAuth } from '../auth.ts';
import { evaluateEligibility } from '../eligibility.ts';
import { seedScholarshipsIfEmpty } from '../seed.ts';

const router = Router();

async function fetchScholarshipsWithMeta(userId?: number) {
  await seedScholarshipsIfEmpty();

  const allScholarships = await db
    .select()
    .from(scholarships)
    .orderBy(desc(scholarships.featured), scholarships.applicationDeadline);

  const allEligibility = await db.select().from(scholarshipEligibility);
  const allReqDocs = await db.select().from(scholarshipDocuments);

  let profile: typeof studentProfiles.$inferSelect | null = null;
  let docs: Array<typeof studentDocuments.$inferSelect> = [];
  let savedIds = new Set<number>();
  let appMap = new Map<number, typeof scholarshipApplications.$inferSelect>();

  if (userId) {
    const pRows = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, userId));
    profile = pRows[0] ?? null;

    docs = await db
      .select()
      .from(studentDocuments)
      .where(eq(studentDocuments.userId, userId));

    const savedRows = await db
      .select()
      .from(savedScholarships)
      .where(eq(savedScholarships.userId, userId));
    savedIds = new Set(savedRows.map((s) => s.scholarshipId));

    const appRows = await db
      .select()
      .from(scholarshipApplications)
      .where(eq(scholarshipApplications.userId, userId));
    for (const app of appRows) {
      appMap.set(app.scholarshipId, app);
    }
  }

  return allScholarships.map((s) => {
    const elig = allEligibility.find((e) => e.scholarshipId === s.id) ?? null;
    const reqDocs = allReqDocs.filter((d) => d.scholarshipId === s.id);
    const evaluation = evaluateEligibility(s, elig, reqDocs, profile, docs);

    return {
      ...s,
      eligibility: elig,
      requiredDocuments: reqDocs,
      evaluation,
      isSaved: savedIds.has(s.id),
      application: appMap.get(s.id) ?? null,
    };
  });
}

router.get('/', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const q = String(req.query.q || '').trim().toLowerCase();
    const state = String(req.query.state || '').trim().toLowerCase();
    const course = String(req.query.course || '').trim().toLowerCase();
    const educationLevel = String(req.query.educationLevel || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toLowerCase();
    const providerType = String(req.query.providerType || '').trim().toLowerCase();
    const statusFilter = String(req.query.status || '').trim().toLowerCase();
    const applicationMethod = String(req.query.applicationMethod || '').trim().toLowerCase();
    const maxIncome = req.query.maxIncome ? Number(req.query.maxIncome) : null;
    const minAmount = req.query.minAmount ? Number(req.query.minAmount) : null;
    const upcomingOnly = req.query.upcomingOnly === 'true';
    const sortBy = String(req.query.sortBy || 'best_match');

    let items = await fetchScholarshipsWithMeta(req.authUser?.id);

    if (q) {
      items = items.filter(
        (s) =>
          s.title.toLowerCase().includes(q) ||
          s.providerName.toLowerCase().includes(q) ||
          s.description.toLowerCase().includes(q) ||
          s.category.toLowerCase().includes(q) ||
          s.eligibleCourses.some((c) => c.toLowerCase().includes(q)) ||
          s.eligibleStates.some((st) => st.toLowerCase().includes(q))
      );
    }

    if (state && state !== 'all') {
      items = items.filter(
        (s) =>
          s.eligibleStates.some((st) => st.toLowerCase() === 'all india') ||
          s.eligibleStates.some((st) => st.toLowerCase().includes(state))
      );
    }

    if (course && course !== 'all') {
      items = items.filter(
        (s) =>
          s.eligibleCourses.some((c) => c.toLowerCase() === 'all courses') ||
          s.eligibleCourses.some((c) => c.toLowerCase().includes(course))
      );
    }

    if (educationLevel && educationLevel !== 'all') {
      items = items.filter((s) =>
        s.educationLevels.some((l) => l.toLowerCase().includes(educationLevel))
      );
    }

    if (category && category !== 'all') {
      items = items.filter((s) => s.category.toLowerCase() === category);
    }

    if (providerType && providerType !== 'all') {
      items = items.filter((s) => s.providerType.toLowerCase() === providerType);
    }

    if (statusFilter && statusFilter !== 'all') {
      items = items.filter((s) => s.status.toLowerCase() === statusFilter);
    }

    if (applicationMethod && applicationMethod !== 'all') {
      items = items.filter((s) => s.applicationMethod.toLowerCase() === applicationMethod);
    }

    if (maxIncome !== null && !Number.isNaN(maxIncome) && maxIncome > 0) {
      items = items.filter(
        (s) =>
          !s.eligibility?.maxFamilyIncome || s.eligibility.maxFamilyIncome >= maxIncome
      );
    }

    if (minAmount !== null && !Number.isNaN(minAmount) && minAmount > 0) {
      items = items.filter((s) => s.benefitAmountInr >= minAmount);
    }

    if (upcomingOnly) {
      items = items.filter(
        (s) =>
          s.evaluation.daysRemaining !== null &&
          s.evaluation.daysRemaining >= 0 &&
          s.evaluation.daysRemaining <= 14
      );
    }

    items.sort((a, b) => {
      if (sortBy === 'deadline') {
        return a.applicationDeadline.localeCompare(b.applicationDeadline);
      }
      if (sortBy === 'highest_benefit') {
        return b.benefitAmountInr - a.benefitAmountInr;
      }
      if (sortBy === 'recently_verified') {
        return b.lastVerifiedDate.localeCompare(a.lastVerifiedDate);
      }
      if (sortBy === 'newly_added') {
        return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
      }
      // best_match
      const rank = { matched: 0, possible: 1, not_matched: 2 };
      const rDiff = rank[a.evaluation.matchGroup] - rank[b.evaluation.matchGroup];
      if (rDiff !== 0) return rDiff;
      return (b.evaluation.matchPercentage ?? 0) - (a.evaluation.matchPercentage ?? 0);
    });

    return res.json({ scholarships: items });
  } catch (err) {
    console.error('Fetch scholarships failed:', err);
    return res.status(500).json({ error: 'Unable to load scholarships right now.' });
  }
});

router.get('/recommendations', requireAuth, async (req: AuthRequest, res) => {
  try {
    const items = await fetchScholarshipsWithMeta(req.authUser!.id);
    const pRows = await db
      .select()
      .from(studentProfiles)
      .where(eq(studentProfiles.userId, req.authUser!.id));
    const profile = pRows[0] ?? null;

    const matched = items.filter((s) => s.evaluation.matchGroup === 'matched');
    const possible = items.filter((s) => s.evaluation.matchGroup === 'possible');
    const notMatched = items.filter((s) => s.evaluation.matchGroup === 'not_matched');

    return res.json({
      profileCompletion: profile?.completionPercentage ?? 0,
      matched,
      possible,
      notMatched,
    });
  } catch (err) {
    console.error('Recommendations failed:', err);
    return res.status(500).json({ error: 'Unable to compute personalized matches.' });
  }
});

router.get('/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id)) {
      return res.status(400).json({ error: 'Invalid scholarship ID.' });
    }

    const items = await fetchScholarshipsWithMeta(req.authUser?.id);
    const found = items.find((s) => s.id === id);
    if (!found) {
      return res.status(404).json({ error: 'Scholarship not found.' });
    }

    const verifications = await db
      .select()
      .from(verificationRecords)
      .where(eq(verificationRecords.scholarshipId, id))
      .orderBy(desc(verificationRecords.verifiedAt));

    return res.json({ scholarship: found, verificationRecords: verifications });
  } catch (err) {
    console.error('Fetch scholarship detail failed:', err);
    return res.status(500).json({ error: 'Unable to load scholarship details.' });
  }
});

export default router;
