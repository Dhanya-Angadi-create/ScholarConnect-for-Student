import type {
  scholarshipDocuments,
  scholarshipEligibility,
  scholarships,
  studentDocuments,
  studentProfiles,
} from '../db/schema.ts';

export type ScholarshipRow = typeof scholarships.$inferSelect;
export type EligibilityRow = typeof scholarshipEligibility.$inferSelect;
export type ScholarshipDocRow = typeof scholarshipDocuments.$inferSelect;
export type StudentProfileRow = typeof studentProfiles.$inferSelect;
export type StudentDocumentRow = typeof studentDocuments.$inferSelect;

export interface CriterionCheck {
  criterion: string;
  status: 'satisfied' | 'missing' | 'not_met';
  detail: string;
}

export interface DocumentCheckItem {
  id: number;
  documentCategory: string;
  documentLabel: string;
  isRequired: boolean;
  reason: string;
  status: 'verified' | 'uploaded' | 'missing' | 'expired';
  studentDocumentId?: number;
  fileName?: string;
}

export interface EligibilityEvaluation {
  matchGroup: 'matched' | 'possible' | 'not_matched';
  matchPercentage: number | null;
  satisfiedCount: number;
  totalCriteria: number;
  reasonsMatched: string[];
  reasonsNotMatched: string[];
  reasonsMissing: string[];
  criteriaChecklist: CriterionCheck[];
  documentChecklist: DocumentCheckItem[];
  missingRequiredDocsCount: number;
  daysRemaining: number | null;
}

function normalizeScoreToPercentage(score: number | null, scoreType: string): number | null {
  if (score === null || score === undefined || Number.isNaN(score)) return null;
  if (scoreType === 'cgpa') {
    return Math.min(100, Number((score * 9.5).toFixed(1)));
  }
  return score;
}

function calculateAge(dobStr: string): number | null {
  if (!dobStr) return null;
  const dob = new Date(dobStr);
  if (Number.isNaN(dob.getTime())) return null;
  const today = new Date();
  let age = today.getFullYear() - dob.getFullYear();
  const m = today.getMonth() - dob.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < dob.getDate())) {
    age--;
  }
  return age;
}

function computeDaysRemaining(deadlineStr: string): number | null {
  if (!deadlineStr) return null;
  const deadline = new Date(`${deadlineStr}T23:59:59`);
  if (Number.isNaN(deadline.getTime())) return null;
  const now = new Date();
  const diffMs = deadline.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

function matchesAnyToken(value: string, allowedList: string[]): boolean {
  if (!allowedList || allowedList.length === 0) return true;
  if (allowedList.some((item) => item.toLowerCase() === 'all' || item.toLowerCase() === 'all india')) {
    return true;
  }
  const normalizedVal = value.trim().toLowerCase();
  if (!normalizedVal) return false;
  return allowedList.some((allowed) => {
    const normAllowed = allowed.trim().toLowerCase();
    return (
      normalizedVal === normAllowed ||
      normalizedVal.includes(normAllowed) ||
      normAllowed.includes(normalizedVal)
    );
  });
}

export function calculateProfileCompletion(profile: Partial<StudentProfileRow>): number {
  const fields: Array<keyof StudentProfileRow> = [
    'fullName',
    'state',
    'district',
    'dateOfBirth',
    'gender',
    'educationLevel',
    'course',
    'institution',
    'institutionType',
    'academicYear',
    'percentageOrCgpa',
    'boardOrUniversity',
    'annualFamilyIncome',
  ];
  let filled = 0;
  for (const key of fields) {
    const val = profile[key];
    if (val !== null && val !== undefined && val !== '') {
      filled++;
    }
  }
  if (profile.hasIncomeCertificate !== null && profile.hasIncomeCertificate !== undefined) {
    filled++;
  }
  if (Array.isArray(profile.preferences) && profile.preferences.length > 0) {
    filled++;
  }
  const total = fields.length + 2;
  return Math.min(100, Math.round((filled / total) * 100));
}

export function evaluateEligibility(
  scholarship: ScholarshipRow,
  eligibility: EligibilityRow | null,
  reqDocs: ScholarshipDocRow[],
  profile: StudentProfileRow | null,
  studentDocs: StudentDocumentRow[]
): EligibilityEvaluation {
  const reasonsMatched: string[] = [];
  const reasonsNotMatched: string[] = [];
  const reasonsMissing: string[] = [];
  const criteriaChecklist: CriterionCheck[] = [];

  const daysRemaining = computeDaysRemaining(scholarship.applicationDeadline);

  // Document checklist comparison
  const nowIso = new Date().toISOString().slice(0, 10);
  const documentChecklist: DocumentCheckItem[] = reqDocs.map((reqDoc) => {
    const matchedDoc = studentDocs.find(
      (sd) => sd.documentCategory.toLowerCase() === reqDoc.documentCategory.toLowerCase()
    );
    let status: DocumentCheckItem['status'] = 'missing';
    if (matchedDoc) {
      if (matchedDoc.expiresAt && matchedDoc.expiresAt < nowIso) {
        status = 'expired';
      } else if (matchedDoc.verifiedByStudent) {
        status = 'verified';
      } else {
        status = 'uploaded';
      }
    }
    return {
      id: reqDoc.id,
      documentCategory: reqDoc.documentCategory,
      documentLabel: reqDoc.documentLabel,
      isRequired: reqDoc.isRequired,
      reason: reqDoc.reason,
      status,
      studentDocumentId: matchedDoc?.id,
      fileName: matchedDoc?.fileName,
    };
  });

  const missingRequiredDocsCount = documentChecklist.filter(
    (d) => d.isRequired && (d.status === 'missing' || d.status === 'expired')
  ).length;

  // Check deadline status first
  if (scholarship.status === 'Expired' || scholarship.status === 'Closed' || (daysRemaining !== null && daysRemaining < 0)) {
    const msg = `Applications for this cycle closed on ${scholarship.applicationDeadline}.`;
    reasonsNotMatched.push(msg);
    criteriaChecklist.push({
      criterion: 'Application Window',
      status: 'not_met',
      detail: msg,
    });
  } else {
    const msg = `Applications are ${scholarship.status.toLowerCase()} (deadline: ${scholarship.applicationDeadline}).`;
    reasonsMatched.push(msg);
    criteriaChecklist.push({
      criterion: 'Application Window',
      status: 'satisfied',
      detail: msg,
    });
  }

  if (!profile) {
    reasonsMissing.push('Create and complete your student profile to verify exact eligibility.');
    return {
      matchGroup: 'possible',
      matchPercentage: null,
      satisfiedCount: criteriaChecklist.filter((c) => c.status === 'satisfied').length,
      totalCriteria: criteriaChecklist.length + 1,
      reasonsMatched,
      reasonsNotMatched,
      reasonsMissing,
      criteriaChecklist,
      documentChecklist,
      missingRequiredDocsCount,
      daysRemaining,
    };
  }

  // 1. State criterion
  const allowedStates = eligibility?.allowedStates?.length
    ? eligibility.allowedStates
    : scholarship.eligibleStates;
  if (allowedStates && allowedStates.length > 0 && !allowedStates.includes('All India')) {
    if (!profile.state) {
      const msg = `Domicile state required (${allowedStates.join(', ')}); your state is not specified.`;
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Domicile State', status: 'missing', detail: msg });
    } else if (matchesAnyToken(profile.state, allowedStates)) {
      const msg = `Your state (${profile.state}) is eligible.`;
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Domicile State', status: 'satisfied', detail: msg });
    } else {
      const msg = `Restricted to students from ${allowedStates.join(', ')}; your profile lists ${profile.state}.`;
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Domicile State', status: 'not_met', detail: msg });
    }
  } else {
    const msg = 'Open to students across all Indian states and union territories.';
    reasonsMatched.push(msg);
    criteriaChecklist.push({ criterion: 'Domicile State', status: 'satisfied', detail: msg });
  }

  // 2. Education level criterion
  const allowedLevels = eligibility?.allowedEducationLevels?.length
    ? eligibility.allowedEducationLevels
    : scholarship.educationLevels;
  if (allowedLevels && allowedLevels.length > 0 && !allowedLevels.includes('All')) {
    if (!profile.educationLevel) {
      const msg = `Education level required (${allowedLevels.join(', ')}); not yet entered in profile.`;
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Education Level', status: 'missing', detail: msg });
    } else if (matchesAnyToken(profile.educationLevel, allowedLevels)) {
      const msg = `Your education level (${profile.educationLevel}) meets the requirement.`;
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Education Level', status: 'satisfied', detail: msg });
    } else {
      const msg = `Requires ${allowedLevels.join(' or ')}; your current level is ${profile.educationLevel}.`;
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Education Level', status: 'not_met', detail: msg });
    }
  }

  // 3. Course criterion
  const allowedCourses = eligibility?.allowedCourses?.length
    ? eligibility.allowedCourses
    : scholarship.eligibleCourses;
  if (allowedCourses && allowedCourses.length > 0 && !allowedCourses.includes('All Courses')) {
    if (!profile.course) {
      const msg = `Course of study confirmation needed (eligible: ${allowedCourses.slice(0, 3).join(', ')}).`;
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Course of Study', status: 'missing', detail: msg });
    } else if (matchesAnyToken(profile.course, allowedCourses)) {
      const msg = `Your course (${profile.course}) is eligible.`;
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Course of Study', status: 'satisfied', detail: msg });
    } else {
      const msg = `Restricted to ${allowedCourses.join(', ')}; your course is ${profile.course}.`;
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Course of Study', status: 'not_met', detail: msg });
    }
  } else {
    const msg = 'Eligible across recognized courses.';
    reasonsMatched.push(msg);
    criteriaChecklist.push({ criterion: 'Course of Study', status: 'satisfied', detail: msg });
  }

  // 4. Academic performance criterion
  if (eligibility?.minPercentage !== null && eligibility?.minPercentage !== undefined) {
    const studentPct = normalizeScoreToPercentage(profile.percentageOrCgpa, profile.scoreType);
    if (studentPct === null) {
      const msg = `Minimum academic score is ${eligibility.minPercentage}%; your previous exam score is not entered.`;
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Academic Performance', status: 'missing', detail: msg });
    } else if (studentPct >= eligibility.minPercentage) {
      const msg = `Your academic score (${studentPct}%) meets the ${eligibility.minPercentage}% requirement.`;
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Academic Performance', status: 'satisfied', detail: msg });
    } else {
      const msg = `Required minimum percentage is ${eligibility.minPercentage}%; your percentage is ${studentPct}%.`;
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Academic Performance', status: 'not_met', detail: msg });
    }
  }

  // 5. Family income criterion
  if (eligibility?.maxFamilyIncome !== null && eligibility?.maxFamilyIncome !== undefined) {
    const maxFormatted = eligibility.maxFamilyIncome.toLocaleString('en-IN');
    if (profile.annualFamilyIncome === null || profile.annualFamilyIncome === undefined) {
      const msg = `Annual family income must be ≤ ₹${maxFormatted}; your income is not entered.`;
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Annual Family Income', status: 'missing', detail: msg });
    } else if (profile.annualFamilyIncome <= eligibility.maxFamilyIncome) {
      const msg = `Your family income (₹${profile.annualFamilyIncome.toLocaleString('en-IN')}) is within the ₹${maxFormatted} limit.`;
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Annual Family Income', status: 'satisfied', detail: msg });
    } else {
      const msg = `Family income (₹${profile.annualFamilyIncome.toLocaleString('en-IN')}) exceeds the ₹${maxFormatted} limit.`;
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Annual Family Income', status: 'not_met', detail: msg });
    }
  }

  // 6. Income certificate confirmation
  if (eligibility?.incomeCertificateRequired) {
    if (profile.hasIncomeCertificate === true) {
      const msg = 'Required valid income certificate confirmed.';
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Income Certificate', status: 'satisfied', detail: msg });
    } else if (profile.hasIncomeCertificate === false) {
      const msg = 'Official income certificate is required for verification.';
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Income Certificate', status: 'not_met', detail: msg });
    } else {
      const msg = 'Official income certificate availability not yet confirmed.';
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Income Certificate', status: 'missing', detail: msg });
    }
  }

  // 7. Gender criterion (where official criteria restrict, e.g. AICTE Pragati)
  if (eligibility?.genderRequirement && eligibility.genderRequirement !== 'All') {
    if (!profile.gender) {
      const msg = `Scheme is designated for ${eligibility.genderRequirement} applicants; gender not specified.`;
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Applicant Eligibility', status: 'missing', detail: msg });
    } else if (profile.gender.toLowerCase() === eligibility.genderRequirement.toLowerCase()) {
      const msg = `Meets designated ${eligibility.genderRequirement} applicant criterion.`;
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Applicant Eligibility', status: 'satisfied', detail: msg });
    } else {
      const msg = `This official scheme is exclusively for ${eligibility.genderRequirement} students.`;
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Applicant Eligibility', status: 'not_met', detail: msg });
    }
  }

  // 8. Category criterion (only when official criteria require it)
  if (eligibility?.allowedCategories && eligibility.allowedCategories.length > 0 && !eligibility.allowedCategories.includes('All')) {
    if (!profile.category) {
      const msg = `Category confirmation required by scheme rules (${eligibility.allowedCategories.join(', ')}).`;
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Category Criterion', status: 'missing', detail: msg });
    } else if (matchesAnyToken(profile.category, eligibility.allowedCategories)) {
      const msg = `Category criterion (${profile.category}) satisfied.`;
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Category Criterion', status: 'satisfied', detail: msg });
    } else {
      const msg = `Scheme applies to ${eligibility.allowedCategories.join(', ')} categories; profile lists ${profile.category}.`;
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Category Criterion', status: 'not_met', detail: msg });
    }
  }

  // 9. Disability criterion (only when official scheme requires it)
  if (eligibility?.requiresDisability) {
    if (profile.hasDisability) {
      const msg = 'Disability eligibility criterion confirmed.';
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Disability Eligibility', status: 'satisfied', detail: msg });
    } else {
      const msg = 'This scheme is designated for students with benchmark disabilities.';
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Disability Eligibility', status: 'not_met', detail: msg });
    }
  }

  // 10. Age bounds (where official criteria require it)
  if (eligibility?.minAge || eligibility?.maxAge) {
    const age = calculateAge(profile.dateOfBirth);
    if (age === null) {
      const msg = 'Date of birth required to verify age eligibility.';
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Age Requirement', status: 'missing', detail: msg });
    } else {
      const minOk = eligibility.minAge ? age >= eligibility.minAge : true;
      const maxOk = eligibility.maxAge ? age <= eligibility.maxAge : true;
      if (minOk && maxOk) {
        const msg = `Your age (${age}) satisfies the scheme age criterion.`;
        reasonsMatched.push(msg);
        criteriaChecklist.push({ criterion: 'Age Requirement', status: 'satisfied', detail: msg });
      } else {
        const msg = `Age requirement is ${eligibility.minAge ?? 0}–${eligibility.maxAge ?? 'any'} years; calculated age is ${age}.`;
        reasonsNotMatched.push(msg);
        criteriaChecklist.push({ criterion: 'Age Requirement', status: 'not_met', detail: msg });
      }
    }
  }

  // 11. Institution type criterion
  if (eligibility?.allowedInstitutionTypes && eligibility.allowedInstitutionTypes.length > 0 && !eligibility.allowedInstitutionTypes.includes('All')) {
    if (!profile.institutionType) {
      const msg = `Institution type (${eligibility.allowedInstitutionTypes.join(', ')}) needs confirmation.`;
      reasonsMissing.push(msg);
      criteriaChecklist.push({ criterion: 'Institution Type', status: 'missing', detail: msg });
    } else if (matchesAnyToken(profile.institutionType, eligibility.allowedInstitutionTypes)) {
      const msg = `Your institution type (${profile.institutionType}) is eligible.`;
      reasonsMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Institution Type', status: 'satisfied', detail: msg });
    } else {
      const msg = `Restricted to ${eligibility.allowedInstitutionTypes.join(', ')} institutions.`;
      reasonsNotMatched.push(msg);
      criteriaChecklist.push({ criterion: 'Institution Type', status: 'not_met', detail: msg });
    }
  }

  const totalCriteria = criteriaChecklist.length;
  const satisfiedCount = criteriaChecklist.filter((c) => c.status === 'satisfied').length;
  const matchPercentage = totalCriteria > 0 ? Math.round((satisfiedCount / totalCriteria) * 100) : null;

  let matchGroup: EligibilityEvaluation['matchGroup'] = 'matched';
  if (reasonsNotMatched.length > 0) {
    matchGroup = 'not_matched';
  } else if (reasonsMissing.length > 0) {
    matchGroup = 'possible';
  }

  return {
    matchGroup,
    matchPercentage,
    satisfiedCount,
    totalCriteria,
    reasonsMatched,
    reasonsNotMatched,
    reasonsMissing,
    criteriaChecklist,
    documentChecklist,
    missingRequiredDocsCount,
    daysRemaining,
  };
}
