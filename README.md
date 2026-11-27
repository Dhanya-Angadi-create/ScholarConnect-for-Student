# ScholarConnect

**"Your Future. Your Scholarship. One Platform."**

ScholarConnect is a full-stack scholarship discovery, eligibility matching, document preparation, and application tracking platform built primarily for students in India, with an extensible architecture for multi-country schemes.

---

## Key Features

- **Find Scholarships for Me**: Deterministic, rule-based matching engine grouping opportunities into **Matched Opportunities**, **Possible Opportunities**, and **Not Currently Matched** with clear criterion-by-criterion explanations (`✓`, `?`, `✕`).
- **Advanced Search & Side-by-Side Comparison**: Filter by domicile state, education level, course, category, provider type, family income, scholarship amount, status, and application method; compare up to 4 scholarships side by side.
- **Guided Application Workflows**:
  - **Method A (External Official Portals)**: Step-by-step preparation, document readiness check, external portal launch, and honest student-reported status + reference number tracking.
  - **Method B (Direct Partner Submission)**: Profile-populated application form, document validation, preview, submission, and verifiable `SC-YYYY-XXXXXX` reference numbers.
- **Private Document Organizer**: Access-controlled server storage (`private_uploads/`) with MIME/size validation, no public file URLs, expiry tracking, and student verification toggles.
- **Smart Deadline Alerts**: Automated 30 / 7 / 3 / 1-day reminders for active saved scholarships (never firing for expired scholarships).
- **ScholarBot AI Assistant**: Multilingual (`English` & `Kannada / ಕನ್ನಡ`) assistant powered by server-side Gemini (`@google/genai`), strictly grounded in database records and official URLs.
- **Administrator Console**: Manage scholarships, verify official sources, review reported corrections/inquiries, inspect users, and broadcast platform notifications.

---

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (Light & Dark mode), Recharts, Lucide Icons
- **Backend**: Node.js + Express (`server.ts`), Drizzle ORM
- **Database**: PostgreSQL (Cloud SQL) across 14 relational tables
- **Authentication**: Firebase Google Auth (`signInWithPopup`) + Email/Password (`scrypt` hashing & HMAC Bearer sessions held in memory)
- **AI Integration**: Server-side `@google/genai` (`gemini-4-hydrogen`)

---

## Database Schema (14 Relational Tables)

1. `users`
2. `student_profiles`
3. `scholarships`
4. `scholarship_eligibility`
5. `scholarship_documents`
6. `student_documents`
7. `saved_scholarships`
8. `scholarship_applications`
9. `application_status_history`
10. `notifications`
11. `scholarship_providers`
12. `verification_records`
13. `feedback`
14. `admin_users`

---

## Environment Variables

Configure via `.env` or deployment Secrets (see `.env.example`):

- `GEMINI_API_KEY`: Required for ScholarBot AI Assistant (`/api/assistant/chat`)
- `APP_URL`: Hosted application URL
- `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`: PostgreSQL Cloud SQL connection parameters
- `ADMIN_PASSCODE` *(optional)*: Administrator console passcode (if unset, the first authenticated maintainer can claim an admin passcode via the Profile page; the project owner email also receives admin privileges on Google Sign-In)

---

## Installation & Running Locally

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
npm start
```

Type-check:

```bash
npm run lint
```

---

## Verification & Testing Checklist

1. **Registration & Profile**: Sign up via Email/Password or Google Sign-In, verify email code, and complete the 5-step Student Profile Wizard.
2. **Find Scholarships for Me**: Click *Find Scholarships for Me* and verify scholarships are grouped into Matched, Possible, and Not Currently Matched with exact reasons.
3. **Document Organizer**: Upload a sample PDF/JPG (≤ 5 MB), toggle verification, and test secure download and deletion.
4. **Application Flows**:
   - Open an external portal scholarship (e.g., Karnataka SSP / AICTE Pragati) and test marking Application Started & Student-Reported Submitted.
   - Open a direct partner scholarship (e.g., VidyaSetu Partner Grant) and submit the pre-populated internal form to receive a `SC-YYYY-XXXXXX` reference number.
5. **ScholarBot**: Open ScholarBot, toggle between English and ಕನ್ನಡ, and ask about deadlines or eligibility.
6. **Admin Console**: Log in as Admin, add/verify a scholarship, and review submitted feedback reports.
