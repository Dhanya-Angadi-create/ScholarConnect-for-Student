import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

// 1. Users
export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  passwordHash: text('password_hash'),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('student'), // 'student' | 'admin'
  emailVerified: boolean('email_verified').notNull().default(false),
  verificationCode: text('verification_code'),
  resetCode: text('reset_code'),
  resetExpiresAt: timestamp('reset_expires_at'),
  preferredLanguage: text('preferred_language').notNull().default('en'), // 'en' | 'kn'
  notificationPrefs: jsonb('notification_prefs')
    .$type<{ inApp: boolean; email: boolean; daysBefore: number[] }>()
    .notNull()
    .default({ inApp: true, email: true, daysBefore: [30, 7, 3, 1] }),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// 2. StudentProfiles
export const studentProfiles = pgTable('student_profiles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  fullName: text('full_name').notNull().default(''),
  phone: text('phone').notNull().default(''),
  dateOfBirth: text('date_of_birth').notNull().default(''),
  gender: text('gender').notNull().default(''),
  state: text('state').notNull().default(''),
  district: text('district').notNull().default(''),
  educationLevel: text('education_level').notNull().default(''),
  course: text('course').notNull().default(''),
  institution: text('institution').notNull().default(''),
  institutionType: text('institution_type').notNull().default(''),
  academicYear: text('academic_year').notNull().default(''),
  percentageOrCgpa: real('percentage_or_cgpa'),
  scoreType: text('score_type').notNull().default('percentage'), // 'percentage' | 'cgpa'
  boardOrUniversity: text('board_or_university').notNull().default(''),
  annualFamilyIncome: integer('annual_family_income'),
  hasIncomeCertificate: boolean('has_income_certificate'),
  category: text('category').notNull().default(''), // Optional, only when scholarship requires
  hasDisability: boolean('has_disability').notNull().default(false),
  disabilityPercentage: integer('disability_percentage'),
  preferences: jsonb('preferences').$type<string[]>().notNull().default([]),
  completionPercentage: integer('completion_percentage').notNull().default(0),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// 11. ScholarshipProviders (referenced by Scholarships)
export const scholarshipProviders = pgTable('scholarship_providers', {
  id: serial('id').primaryKey(),
  name: text('name').notNull().unique(),
  providerType: text('provider_type').notNull(), // 'Government' | 'State Government' | 'University' | 'NGO' | 'Corporate'
  websiteUrl: text('website_url').notNull(),
  contactEmail: text('contact_email').notNull().default(''),
  country: text('country').notNull().default('India'),
  verified: boolean('verified').notNull().default(true),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// 3. Scholarships
export const scholarships = pgTable('scholarships', {
  id: serial('id').primaryKey(),
  providerId: integer('provider_id').references(() => scholarshipProviders.id, {
    onDelete: 'set null',
  }),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  providerName: text('provider_name').notNull(),
  providerType: text('provider_type').notNull(), // 'Government' | 'State Government' | 'University' | 'NGO' | 'Corporate'
  country: text('country').notNull().default('India'),
  category: text('category').notNull(), // 'Merit-Based' | 'Need-Based' | 'Government' | 'Private' | 'Course-Specific' | 'Institution-Specific'
  description: text('description').notNull(),
  financialBenefit: text('financial_benefit').notNull(),
  benefitAmountInr: integer('benefit_amount_inr').notNull().default(0),
  eligibleCourses: jsonb('eligible_courses').$type<string[]>().notNull().default([]),
  eligibleStates: jsonb('eligible_states').$type<string[]>().notNull().default([]),
  eligibleInstitutions: jsonb('eligible_institutions').$type<string[]>().notNull().default([]),
  educationLevels: jsonb('education_levels').$type<string[]>().notNull().default([]),
  applicationStartDate: text('application_start_date').notNull(),
  applicationDeadline: text('application_deadline').notNull(), // YYYY-MM-DD
  selectionProcedure: text('selection_procedure').notNull(),
  renewalCriteria: text('renewal_criteria').notNull(),
  officialSourceUrl: text('official_source_url').notNull(),
  applicationUrl: text('application_url').notNull(),
  applicationMethod: text('application_method').notNull().default('external_portal'), // 'external_portal' | 'internal_form'
  verificationStatus: text('verification_status').notNull().default('Officially Verified'), // 'Officially Verified' | 'Verification Pending' | 'Information Updated' | 'Deadline Needs Confirmation'
  lastVerifiedDate: text('last_verified_date').notNull(),
  status: text('status').notNull().default('Open'), // 'Open' | 'Upcoming' | 'Closed' | 'Expired'
  isDemoRecord: boolean('is_demo_record').notNull().default(true),
  featured: boolean('featured').notNull().default(false),
  createdAt: timestamp('created_at').notNull().defaultNow(),
  updatedAt: timestamp('updated_at').notNull().defaultNow(),
});

// 4. ScholarshipEligibility
export const scholarshipEligibility = pgTable('scholarship_eligibility', {
  id: serial('id').primaryKey(),
  scholarshipId: integer('scholarship_id')
    .notNull()
    .unique()
    .references(() => scholarships.id, { onDelete: 'cascade' }),
  minPercentage: real('min_percentage'),
  maxFamilyIncome: integer('max_family_income'),
  allowedStates: jsonb('allowed_states').$type<string[]>().notNull().default([]),
  allowedDistricts: jsonb('allowed_districts').$type<string[]>().notNull().default([]),
  allowedEducationLevels: jsonb('allowed_education_levels').$type<string[]>().notNull().default([]),
  allowedCourses: jsonb('allowed_courses').$type<string[]>().notNull().default([]),
  allowedInstitutionTypes: jsonb('allowed_institution_types').$type<string[]>().notNull().default([]),
  allowedCategories: jsonb('allowed_categories').$type<string[]>().notNull().default([]),
  requiresDisability: boolean('requires_disability').notNull().default(false),
  minAge: integer('min_age'),
  maxAge: integer('max_age'),
  genderRequirement: text('gender_requirement').notNull().default('All'), // 'All' | 'Female' | 'Male'
  incomeCertificateRequired: boolean('income_certificate_required').notNull().default(false),
  additionalRules: jsonb('additional_rules').$type<string[]>().notNull().default([]),
});

// 5. ScholarshipDocuments
export const scholarshipDocuments = pgTable('scholarship_documents', {
  id: serial('id').primaryKey(),
  scholarshipId: integer('scholarship_id')
    .notNull()
    .references(() => scholarships.id, { onDelete: 'cascade' }),
  documentCategory: text('document_category').notNull(),
  documentLabel: text('document_label').notNull(),
  isRequired: boolean('is_required').notNull().default(true),
  reason: text('reason').notNull(),
});

// 6. StudentDocuments
export const studentDocuments = pgTable('student_documents', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  documentCategory: text('document_category').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSizeBytes: integer('file_size_bytes').notNull(),
  storagePath: text('storage_path').notNull(),
  verifiedByStudent: boolean('verified_by_student').notNull().default(false),
  expiresAt: text('expires_at'),
  notes: text('notes').notNull().default(''),
  uploadedAt: timestamp('uploaded_at').notNull().defaultNow(),
});

// 7. SavedScholarships
export const savedScholarships = pgTable(
  'saved_scholarships',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    scholarshipId: integer('scholarship_id')
      .notNull()
      .references(() => scholarships.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('saved_user_scholarship_idx').on(table.userId, table.scholarshipId)]
);

// 8. ScholarshipApplications
export const scholarshipApplications = pgTable(
  'scholarship_applications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    scholarshipId: integer('scholarship_id')
      .notNull()
      .references(() => scholarships.id, { onDelete: 'cascade' }),
    applicationMethod: text('application_method').notNull().default('external_portal'),
    status: text('status').notNull().default('Saved'),
    isStudentReported: boolean('is_student_reported').notNull().default(true),
    referenceNumber: text('reference_number').notNull().default(''),
    submittedData: jsonb('submitted_data').$type<Record<string, unknown>>(),
    notes: text('notes').notNull().default(''),
    nextAction: text('next_action').notNull().default('Review eligibility & prepare documents'),
    appliedAt: timestamp('applied_at'),
    createdAt: timestamp('created_at').notNull().defaultNow(),
    updatedAt: timestamp('updated_at').notNull().defaultNow(),
  },
  (table) => [uniqueIndex('app_user_scholarship_idx').on(table.userId, table.scholarshipId)]
);

// 9. ApplicationStatusHistory
export const applicationStatusHistory = pgTable('application_status_history', {
  id: serial('id').primaryKey(),
  applicationId: integer('application_id')
    .notNull()
    .references(() => scholarshipApplications.id, { onDelete: 'cascade' }),
  previousStatus: text('previous_status'),
  newStatus: text('new_status').notNull(),
  note: text('note').notNull().default(''),
  changedByRole: text('changed_by_role').notNull().default('student'),
  changedAt: timestamp('changed_at').notNull().defaultNow(),
});

// 10. Notifications
export const notifications = pgTable('notifications', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .references(() => users.id, { onDelete: 'cascade' }),
  scholarshipId: integer('scholarship_id').references(() => scholarships.id, {
    onDelete: 'set null',
  }),
  type: text('type').notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  channel: text('channel').notNull().default('in_app'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// 12. VerificationRecords
export const verificationRecords = pgTable('verification_records', {
  id: serial('id').primaryKey(),
  scholarshipId: integer('scholarship_id')
    .notNull()
    .references(() => scholarships.id, { onDelete: 'cascade' }),
  verifiedByAdminId: integer('verified_by_admin_id').references(() => users.id, {
    onDelete: 'set null',
  }),
  sourceUrl: text('source_url').notNull(),
  verificationStatus: text('verification_status').notNull(),
  notes: text('notes').notNull().default(''),
  verifiedAt: timestamp('verified_at').notNull().defaultNow(),
});

// 13. Feedback
export const feedback = pgTable('feedback', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'set null' }),
  scholarshipId: integer('scholarship_id').references(() => scholarships.id, {
    onDelete: 'set null',
  }),
  issueType: text('issue_type').notNull(),
  subject: text('subject').notNull(),
  message: text('message').notNull(),
  contactEmail: text('contact_email').notNull().default(''),
  status: text('status').notNull().default('open'), // 'open' | 'reviewed' | 'resolved'
  adminNotes: text('admin_notes').notNull().default(''),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// 14. AdminUsers
export const adminUsers = pgTable('admin_users', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: 'cascade' }),
  adminLevel: text('admin_level').notNull().default('super_admin'),
  passcodeHash: text('passcode_hash'),
  createdAt: timestamp('created_at').notNull().defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(studentProfiles, { fields: [users.id], references: [studentProfiles.userId] }),
  documents: many(studentDocuments),
  savedScholarships: many(savedScholarships),
  applications: many(scholarshipApplications),
  notifications: many(notifications),
  adminRecord: one(adminUsers, { fields: [users.id], references: [adminUsers.userId] }),
}));

export const scholarshipsRelations = relations(scholarships, ({ one, many }) => ({
  provider: one(scholarshipProviders, {
    fields: [scholarships.providerId],
    references: [scholarshipProviders.id],
  }),
  eligibility: one(scholarshipEligibility, {
    fields: [scholarships.id],
    references: [scholarshipEligibility.scholarshipId],
  }),
  requiredDocuments: many(scholarshipDocuments),
  verificationRecords: many(verificationRecords),
}));

export const scholarshipApplicationsRelations = relations(
  scholarshipApplications,
  ({ one, many }) => ({
    user: one(users, { fields: [scholarshipApplications.userId], references: [users.id] }),
    scholarship: one(scholarships, {
      fields: [scholarshipApplications.scholarshipId],
      references: [scholarships.id],
    }),
    history: many(applicationStatusHistory),
  })
);
