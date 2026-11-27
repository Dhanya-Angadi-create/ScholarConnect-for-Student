-- ScholarConnect PostgreSQL Schema (14 Relational Tables)
-- Run this in Supabase SQL Editor if migrating/hosting the PostgreSQL database on Supabase.

CREATE TABLE IF NOT EXISTS "users" (
  "id" serial PRIMARY KEY NOT NULL,
  "uid" text NOT NULL UNIQUE,
  "email" text NOT NULL UNIQUE,
  "password_hash" text,
  "full_name" text NOT NULL,
  "role" text DEFAULT 'student' NOT NULL,
  "email_verified" boolean DEFAULT false NOT NULL,
  "verification_code" text,
  "reset_code" text,
  "reset_expires_at" timestamp,
  "preferred_language" text DEFAULT 'en' NOT NULL,
  "notification_prefs" jsonb DEFAULT '{"inApp":true,"email":true,"daysBefore":[30,7,3,1]}'::jsonb NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "student_profiles" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "full_name" text DEFAULT '' NOT NULL,
  "phone" text DEFAULT '' NOT NULL,
  "date_of_birth" text DEFAULT '' NOT NULL,
  "gender" text DEFAULT '' NOT NULL,
  "state" text DEFAULT '' NOT NULL,
  "district" text DEFAULT '' NOT NULL,
  "education_level" text DEFAULT '' NOT NULL,
  "course" text DEFAULT '' NOT NULL,
  "institution" text DEFAULT '' NOT NULL,
  "institution_type" text DEFAULT '' NOT NULL,
  "academic_year" text DEFAULT '' NOT NULL,
  "percentage_or_cgpa" real,
  "score_type" text DEFAULT 'percentage' NOT NULL,
  "board_or_university" text DEFAULT '' NOT NULL,
  "annual_family_income" integer,
  "has_income_certificate" boolean,
  "category" text DEFAULT '' NOT NULL,
  "has_disability" boolean DEFAULT false NOT NULL,
  "disability_percentage" integer,
  "preferences" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "completion_percentage" integer DEFAULT 0 NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "scholarship_providers" (
  "id" serial PRIMARY KEY NOT NULL,
  "name" text NOT NULL UNIQUE,
  "provider_type" text NOT NULL,
  "website_url" text NOT NULL,
  "contact_email" text DEFAULT '' NOT NULL,
  "country" text DEFAULT 'India' NOT NULL,
  "verified" boolean DEFAULT true NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "scholarships" (
  "id" serial PRIMARY KEY NOT NULL,
  "provider_id" integer REFERENCES "scholarship_providers"("id") ON DELETE SET NULL,
  "slug" text NOT NULL UNIQUE,
  "title" text NOT NULL,
  "provider_name" text NOT NULL,
  "provider_type" text NOT NULL,
  "country" text DEFAULT 'India' NOT NULL,
  "category" text NOT NULL,
  "description" text NOT NULL,
  "financial_benefit" text NOT NULL,
  "benefit_amount_inr" integer DEFAULT 0 NOT NULL,
  "eligible_courses" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "eligible_states" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "eligible_institutions" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "education_levels" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "application_start_date" text NOT NULL,
  "application_deadline" text NOT NULL,
  "selection_procedure" text NOT NULL,
  "renewal_criteria" text NOT NULL,
  "official_source_url" text NOT NULL,
  "application_url" text NOT NULL,
  "application_method" text DEFAULT 'external_portal' NOT NULL,
  "verification_status" text DEFAULT 'Officially Verified' NOT NULL,
  "last_verified_date" text NOT NULL,
  "status" text DEFAULT 'Open' NOT NULL,
  "is_demo_record" boolean DEFAULT true NOT NULL,
  "featured" boolean DEFAULT false NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "scholarship_eligibility" (
  "id" serial PRIMARY KEY NOT NULL,
  "scholarship_id" integer NOT NULL UNIQUE REFERENCES "scholarships"("id") ON DELETE CASCADE,
  "min_percentage" real,
  "max_family_income" integer,
  "allowed_states" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "allowed_districts" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "allowed_education_levels" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "allowed_courses" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "allowed_institution_types" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "allowed_categories" jsonb DEFAULT '[]'::jsonb NOT NULL,
  "requires_disability" boolean DEFAULT false NOT NULL,
  "min_age" integer,
  "max_age" integer,
  "gender_requirement" text DEFAULT 'All' NOT NULL,
  "income_certificate_required" boolean DEFAULT false NOT NULL,
  "additional_rules" jsonb DEFAULT '[]'::jsonb NOT NULL
);

CREATE TABLE IF NOT EXISTS "scholarship_documents" (
  "id" serial PRIMARY KEY NOT NULL,
  "scholarship_id" integer NOT NULL REFERENCES "scholarships"("id") ON DELETE CASCADE,
  "document_category" text NOT NULL,
  "document_label" text NOT NULL,
  "is_required" boolean DEFAULT true NOT NULL,
  "reason" text NOT NULL
);

CREATE TABLE IF NOT EXISTS "student_documents" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "document_category" text NOT NULL,
  "file_name" text NOT NULL,
  "mime_type" text NOT NULL,
  "file_size_bytes" integer NOT NULL,
  "storage_path" text NOT NULL,
  "verified_by_student" boolean DEFAULT false NOT NULL,
  "expires_at" text,
  "notes" text DEFAULT '' NOT NULL,
  "uploaded_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "saved_scholarships" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "scholarship_id" integer NOT NULL REFERENCES "scholarships"("id") ON DELETE CASCADE,
  "created_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "saved_user_scholarship_idx" ON "saved_scholarships" ("user_id", "scholarship_id");

CREATE TABLE IF NOT EXISTS "scholarship_applications" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "scholarship_id" integer NOT NULL REFERENCES "scholarships"("id") ON DELETE CASCADE,
  "application_method" text DEFAULT 'external_portal' NOT NULL,
  "status" text DEFAULT 'Saved' NOT NULL,
  "is_student_reported" boolean DEFAULT true NOT NULL,
  "reference_number" text DEFAULT '' NOT NULL,
  "submitted_data" jsonb,
  "notes" text DEFAULT '' NOT NULL,
  "next_action" text DEFAULT 'Review eligibility & prepare documents' NOT NULL,
  "applied_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);
CREATE UNIQUE INDEX IF NOT EXISTS "app_user_scholarship_idx" ON "scholarship_applications" ("user_id", "scholarship_id");

CREATE TABLE IF NOT EXISTS "application_status_history" (
  "id" serial PRIMARY KEY NOT NULL,
  "application_id" integer NOT NULL REFERENCES "scholarship_applications"("id") ON DELETE CASCADE,
  "previous_status" text,
  "new_status" text NOT NULL,
  "note" text DEFAULT '' NOT NULL,
  "changed_by_role" text DEFAULT 'student' NOT NULL,
  "changed_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "notifications" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "scholarship_id" integer REFERENCES "scholarships"("id") ON DELETE SET NULL,
  "type" text NOT NULL,
  "title" text NOT NULL,
  "message" text NOT NULL,
  "is_read" boolean DEFAULT false NOT NULL,
  "channel" text DEFAULT 'in_app' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "verification_records" (
  "id" serial PRIMARY KEY NOT NULL,
  "scholarship_id" integer NOT NULL REFERENCES "scholarships"("id") ON DELETE CASCADE,
  "verified_by_admin_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "source_url" text NOT NULL,
  "verification_status" text NOT NULL,
  "notes" text DEFAULT '' NOT NULL,
  "verified_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "feedback" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer REFERENCES "users"("id") ON DELETE SET NULL,
  "scholarship_id" integer REFERENCES "scholarships"("id") ON DELETE SET NULL,
  "issue_type" text NOT NULL,
  "subject" text NOT NULL,
  "message" text NOT NULL,
  "contact_email" text DEFAULT '' NOT NULL,
  "status" text DEFAULT 'open' NOT NULL,
  "admin_notes" text DEFAULT '' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "admin_users" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer NOT NULL UNIQUE REFERENCES "users"("id") ON DELETE CASCADE,
  "admin_level" text DEFAULT 'super_admin' NOT NULL,
  "passcode_hash" text,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- Performance Indexes
CREATE INDEX IF NOT EXISTS "scholarships_status_deadline_idx" ON "scholarships" ("status", "application_deadline");
CREATE INDEX IF NOT EXISTS "scholarships_category_idx" ON "scholarships" ("category");
CREATE INDEX IF NOT EXISTS "scholarship_documents_scholarship_idx" ON "scholarship_documents" ("scholarship_id");
CREATE INDEX IF NOT EXISTS "student_documents_user_idx" ON "student_documents" ("user_id");
CREATE INDEX IF NOT EXISTS "applications_user_idx" ON "scholarship_applications" ("user_id");
CREATE INDEX IF NOT EXISTS "application_history_app_idx" ON "application_status_history" ("application_id");
CREATE INDEX IF NOT EXISTS "notifications_user_read_idx" ON "notifications" ("user_id", "is_read");
CREATE INDEX IF NOT EXISTS "feedback_status_idx" ON "feedback" ("status");

-- Enable Row Level Security (RLS) on all tables.
-- Express backend (service_role / direct Postgres) bypasses RLS,
-- while public PostgREST access via publishable key is locked down.
ALTER TABLE "users" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scholarship_providers" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scholarships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scholarship_eligibility" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scholarship_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "student_documents" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "saved_scholarships" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "scholarship_applications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "application_status_history" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "notifications" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "verification_records" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "feedback" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "admin_users" ENABLE ROW LEVEL SECURITY;

-- Public read-only policies for non-sensitive scholarship catalog tables
DROP POLICY IF EXISTS "Public read scholarship_providers" ON "scholarship_providers";
CREATE POLICY "Public read scholarship_providers"
  ON "scholarship_providers" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read scholarships" ON "scholarships";
CREATE POLICY "Public read scholarships"
  ON "scholarships" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read scholarship_eligibility" ON "scholarship_eligibility";
CREATE POLICY "Public read scholarship_eligibility"
  ON "scholarship_eligibility" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read scholarship_documents" ON "scholarship_documents";
CREATE POLICY "Public read scholarship_documents"
  ON "scholarship_documents" FOR SELECT USING (true);

DROP POLICY IF EXISTS "Public read verification_records" ON "verification_records";
CREATE POLICY "Public read verification_records"
  ON "verification_records" FOR SELECT USING (true);

-- Private Supabase Storage Bucket for student documents (idempotent)
INSERT INTO storage.buckets (id, name, public)
VALUES ('student-documents', 'student-documents', false)
ON CONFLICT (id) DO NOTHING;

