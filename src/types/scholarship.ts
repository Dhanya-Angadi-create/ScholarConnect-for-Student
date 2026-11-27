export interface UserAccount {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: 'student' | 'admin' | string;
  emailVerified: boolean;
  preferredLanguage: 'en' | 'kn';
  notificationPrefs: {
    inApp: boolean;
    email: boolean;
    daysBefore: number[];
  };
  createdAt: string;
}

export interface StudentProfile {
  id: number;
  userId: number;
  fullName: string;
  phone: string;
  dateOfBirth: string;
  gender: string;
  state: string;
  district: string;
  educationLevel: string;
  course: string;
  institution: string;
  institutionType: string;
  academicYear: string;
  percentageOrCgpa: number | null;
  scoreType: 'percentage' | 'cgpa';
  boardOrUniversity: string;
  annualFamilyIncome: number | null;
  hasIncomeCertificate: boolean | null;
  category: string;
  hasDisability: boolean;
  disabilityPercentage: number | null;
  preferences: string[];
  completionPercentage: number;
  updatedAt: string;
}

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

export interface ScholarshipEligibility {
  id: number;
  scholarshipId: number;
  minPercentage: number | null;
  maxFamilyIncome: number | null;
  allowedStates: string[];
  allowedDistricts: string[];
  allowedEducationLevels: string[];
  allowedCourses: string[];
  allowedInstitutionTypes: string[];
  allowedCategories: string[];
  requiresDisability: boolean;
  minAge: number | null;
  maxAge: number | null;
  genderRequirement: string;
  incomeCertificateRequired: boolean;
  additionalRules: string[];
}

export interface ScholarshipDocumentRequirement {
  id: number;
  scholarshipId: number;
  documentCategory: string;
  documentLabel: string;
  isRequired: boolean;
  reason: string;
}

export interface ScholarshipApplication {
  id: number;
  userId: number;
  scholarshipId: number;
  applicationMethod: 'external_portal' | 'internal_form';
  status: string;
  isStudentReported: boolean;
  referenceNumber: string;
  submittedData?: Record<string, unknown> | null;
  notes: string;
  nextAction: string;
  appliedAt: string | null;
  createdAt: string;
  updatedAt: string;
  scholarship?: ScholarshipItem;
  history?: Array<{
    id: number;
    previousStatus: string | null;
    newStatus: string;
    note: string;
    changedByRole: string;
    changedAt: string;
  }>;
}

export interface ScholarshipItem {
  id: number;
  providerId: number | null;
  slug: string;
  title: string;
  providerName: string;
  providerType: string;
  country: string;
  category: string;
  description: string;
  financialBenefit: string;
  benefitAmountInr: number;
  eligibleCourses: string[];
  eligibleStates: string[];
  eligibleInstitutions: string[];
  educationLevels: string[];
  applicationStartDate: string;
  applicationDeadline: string;
  selectionProcedure: string;
  renewalCriteria: string;
  officialSourceUrl: string;
  applicationUrl: string;
  applicationMethod: 'external_portal' | 'internal_form';
  verificationStatus: string;
  lastVerifiedDate: string;
  status: string;
  isDemoRecord: boolean;
  featured: boolean;
  createdAt: string;
  eligibility: ScholarshipEligibility | null;
  requiredDocuments: ScholarshipDocumentRequirement[];
  evaluation: EligibilityEvaluation;
  isSaved: boolean;
  application: ScholarshipApplication | null;
}

export interface StudentDocument {
  id: number;
  documentCategory: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  verifiedByStudent: boolean;
  expiresAt: string | null;
  notes: string;
  uploadedAt: string;
}

export interface NotificationItem {
  id: number;
  userId: number;
  scholarshipId: number | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  channel: string;
  createdAt: string;
}

export type AppView =
  | 'landing'
  | 'dashboard'
  | 'discover'
  | 'match'
  | 'documents'
  | 'applications'
  | 'compare'
  | 'profile'
  | 'sanctuary'
  | 'admin';
