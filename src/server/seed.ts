import { count } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  scholarshipDocuments,
  scholarshipEligibility,
  scholarshipProviders,
  scholarships,
  verificationRecords,
} from '../db/schema.ts';

function futureDate(daysAhead: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysAhead);
  return d.toISOString().slice(0, 10);
}

function pastDate(daysAgo: number): string {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  return d.toISOString().slice(0, 10);
}

interface SeedScholarshipInput {
  slug: string;
  title: string;
  providerName: string;
  providerType: 'Government' | 'State Government' | 'University' | 'NGO' | 'Corporate';
  providerWebsite: string;
  category:
    | 'Merit-Based'
    | 'Need-Based'
    | 'Government'
    | 'Private'
    | 'Course-Specific'
    | 'Institution-Specific';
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
  verificationStatus:
    | 'Officially Verified'
    | 'Verification Pending'
    | 'Information Updated'
    | 'Deadline Needs Confirmation';
  lastVerifiedDate: string;
  status: 'Open' | 'Upcoming' | 'Closed' | 'Expired';
  featured: boolean;
  eligibility: {
    minPercentage?: number | null;
    maxFamilyIncome?: number | null;
    allowedStates: string[];
    allowedEducationLevels: string[];
    allowedCourses: string[];
    allowedInstitutionTypes: string[];
    allowedCategories: string[];
    requiresDisability?: boolean;
    minAge?: number | null;
    maxAge?: number | null;
    genderRequirement?: string;
    incomeCertificateRequired?: boolean;
    additionalRules: string[];
  };
  documents: Array<{
    documentCategory: string;
    documentLabel: string;
    isRequired: boolean;
    reason: string;
  }>;
}

export async function seedScholarshipsIfEmpty() {
  const [{ value }] = await db.select({ value: count() }).from(scholarships);
  if (Number(value) > 0) return;

  const seedData: SeedScholarshipInput[] = [
    {
      slug: 'central-sector-scheme-college-university',
      title: 'Central Sector Scheme of Scholarship for College & University Students',
      providerName: 'Department of Higher Education, Ministry of Education (NSP)',
      providerType: 'Government',
      providerWebsite: 'https://scholarships.gov.in',
      category: 'Merit-Based',
      description:
        'Demonstration record modeled on the Ministry of Education national merit-cum-means scholarship administered via the National Scholarship Portal (NSP) for students above the 80th percentile in Class 12.',
      financialBenefit: '₹12,000/year (UG Years 1–3) · ₹20,000/year (PG & Professional Year 4–5)',
      benefitAmountInr: 20000,
      eligibleCourses: ['B.Tech / B.E.', 'B.Sc', 'B.Com', 'B.A.', 'MBBS', 'M.Sc', 'M.Tech', 'All Courses'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['AICTE / UGC Recognized Universities & Colleges'],
      educationLevels: ['Undergraduate', 'Postgraduate'],
      applicationStartDate: pastDate(30),
      applicationDeadline: futureDate(24),
      selectionProcedure:
        'Merit list prepared from Class 12 board examination scores (80th percentile and above) subject to family income ceiling and state-wise quota.',
      renewalCriteria:
        'Minimum 50% marks in annual university examinations and 75% attendance required for yearly renewal on NSP.',
      officialSourceUrl: 'https://scholarships.gov.in',
      applicationUrl: 'https://scholarships.gov.in',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(5),
      status: 'Open',
      featured: true,
      eligibility: {
        minPercentage: 80,
        maxFamilyIncome: 450000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Undergraduate', 'Postgraduate'],
        allowedCourses: ['All Courses'],
        allowedInstitutionTypes: ['Government', 'Aided', 'Private Recognized'],
        allowedCategories: ['All'],
        incomeCertificateRequired: true,
        additionalRules: [
          'Must be enrolled in a regular degree course (not correspondence/distance).',
          'Should not be availing any other central/state scholarship simultaneously.',
        ],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Class 12 / Previous Examination Marksheet',
          isRequired: true,
          reason: 'Verifies 80th percentile / 80%+ academic merit eligibility.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Family Annual Income Certificate',
          isRequired: true,
          reason: 'Confirms annual family income does not exceed ₹4,50,000.',
        },
        {
          documentCategory: 'bonafide_certificate',
          documentLabel: 'Institute Bonafide / Admission Verification',
          isRequired: true,
          reason: 'Confirms regular full-time enrollment at a recognized college.',
        },
        {
          documentCategory: 'bank_details',
          documentLabel: 'Aadhaar-seeded Bank Passbook Front Page',
          isRequired: true,
          reason: 'Required for Direct Benefit Transfer (DBT) disbursement.',
        },
      ],
    },
    {
      slug: 'aicte-pragati-girls-technical',
      title: 'AICTE Pragati Scholarship Scheme for Girl Students (Technical Degree)',
      providerName: 'All India Council for Technical Education (AICTE)',
      providerType: 'Government',
      providerWebsite: 'https://www.aicte-india.org',
      category: 'Course-Specific',
      description:
        'Demonstration record modeled on AICTE Pragati supporting female students admitted to the first year or lateral entry second year of AICTE-approved technical degree courses.',
      financialBenefit: '₹50,000 per annum towards tuition, books, and equipment',
      benefitAmountInr: 50000,
      eligibleCourses: ['B.Tech / B.E.', 'B.Arch', 'B.Pharm', 'Engineering & Technology'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['AICTE-Approved Institutions'],
      educationLevels: ['Undergraduate', 'Diploma'],
      applicationStartDate: pastDate(20),
      applicationDeadline: futureDate(6),
      selectionProcedure:
        'Selection strictly on the basis of merit in the qualifying Class 12 / Diploma examination.',
      renewalCriteria:
        'Promotion to the next academic semester/year and verification by the host technical institution.',
      officialSourceUrl: 'https://www.aicte-india.org/schemes/students-development-schemes/Pragati',
      applicationUrl: 'https://scholarships.gov.in',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(3),
      status: 'Open',
      featured: true,
      eligibility: {
        minPercentage: 60,
        maxFamilyIncome: 800000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Undergraduate', 'Diploma'],
        allowedCourses: ['B.Tech / B.E.', 'B.Arch', 'B.Pharm', 'Computer Science', 'Engineering'],
        allowedInstitutionTypes: ['Government', 'Aided', 'Private Recognized'],
        allowedCategories: ['All'],
        genderRequirement: 'Female',
        incomeCertificateRequired: true,
        additionalRules: [
          'Maximum two girl children per family are eligible.',
          'Institution must hold valid AICTE approval for the academic session.',
        ],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Class 10 & Class 12 / Diploma Marksheets',
          isRequired: true,
          reason: 'Used to compute merit rank in qualifying examination.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Income Certificate issued by Tahsildar/Competent Authority',
          isRequired: true,
          reason: 'Verifies family income ceiling of ₹8,00,000 per annum.',
        },
        {
          documentCategory: 'college_id',
          documentLabel: 'Admission Letter & College ID Card',
          isRequired: true,
          reason: 'Confirms admission into an AICTE-approved technical program.',
        },
        {
          documentCategory: 'aadhaar',
          documentLabel: 'Aadhaar Verification Document',
          isRequired: true,
          reason: 'Required by NSP portal for DBT identity verification.',
        },
      ],
    },
    {
      slug: 'karnataka-ssp-post-matric',
      title: 'Karnataka State Scholarship Portal (SSP) Post-Matric Scholarship',
      providerName: 'Government of Karnataka — Centre for e-Governance',
      providerType: 'State Government',
      providerWebsite: 'https://ssp.postmatric.karnataka.gov.in',
      category: 'Government',
      description:
        'Demonstration record modeled on the Karnataka State Scholarship Portal consolidated post-matric financial aid scheme for Karnataka domicile students pursuing PUC, Degree, Engineering, or Medical studies.',
      financialBenefit: 'Full/Partial Tuition Fee Reimbursement + Maintenance Allowance (up to ₹35,000/yr)',
      benefitAmountInr: 35000,
      eligibleCourses: ['B.Tech / B.E.', 'MBBS', 'B.Sc', 'B.Com', 'B.A.', 'PUC / Class 11-12', 'M.Tech', 'All Courses'],
      eligibleStates: ['Karnataka'],
      eligibleInstitutions: ['Karnataka Recognized Colleges & Universities'],
      educationLevels: ['Higher Secondary (11-12)', 'Diploma', 'Undergraduate', 'Postgraduate'],
      applicationStartDate: pastDate(40),
      applicationDeadline: futureDate(18),
      selectionProcedure:
        'Automated e-attestation and department verification via SATS / UUCMS academic records and Kutumba/income database.',
      renewalCriteria:
        'Successful promotion to subsequent academic year verified through institutional e-attestation officer.',
      officialSourceUrl: 'https://ssp.postmatric.karnataka.gov.in',
      applicationUrl: 'https://ssp.postmatric.karnataka.gov.in',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(4),
      status: 'Open',
      featured: true,
      eligibility: {
        minPercentage: 50,
        maxFamilyIncome: 250000,
        allowedStates: ['Karnataka'],
        allowedEducationLevels: ['Higher Secondary (11-12)', 'Diploma', 'Undergraduate', 'Postgraduate'],
        allowedCourses: ['All Courses'],
        allowedInstitutionTypes: ['Government', 'Aided', 'Private Recognized'],
        allowedCategories: ['SC', 'ST', 'OBC', 'Minority', 'EWS'],
        incomeCertificateRequired: true,
        additionalRules: [
          'Applicant must be a permanent resident / domicile of Karnataka.',
          'Valid RD number for Caste and Income Certificate is required on SSP.',
        ],
      },
      documents: [
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Karnataka Revenue Income Certificate (RD Number)',
          isRequired: true,
          reason: 'Verifies family annual income within state department slab.',
        },
        {
          documentCategory: 'category_certificate',
          documentLabel: 'Caste / Category Certificate',
          isRequired: true,
          reason: 'Required by the state welfare department scheme rules.',
        },
        {
          documentCategory: 'bonafide_certificate',
          documentLabel: 'College Fee Receipt / Bonafide Study Certificate',
          isRequired: true,
          reason: 'Confirms current enrollment and tuition fee paid.',
        },
        {
          documentCategory: 'aadhaar',
          documentLabel: 'Aadhaar e-KYC Consent',
          isRequired: true,
          reason: 'Used by SSP to link bank account via NPCI mapper.',
        },
      ],
    },
    {
      slug: 'reliance-foundation-ug-scholarship',
      title: 'Reliance Foundation Undergraduate Scholarship',
      providerName: 'Reliance Foundation',
      providerType: 'Corporate',
      providerWebsite: 'https://www.scholarships.reliancefoundation.org',
      category: 'Merit-Based',
      description:
        'Demonstration record modeled on Reliance Foundation merit-cum-means scholarship supporting bright first-year undergraduate students across all streams in India.',
      financialBenefit: 'Up to ₹2,00,000 over the duration of the degree + mentorship network',
      benefitAmountInr: 200000,
      eligibleCourses: ['B.Tech / B.E.', 'B.Sc', 'B.Com', 'B.A.', 'BBA', 'MBBS', 'All Courses'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['All UGC / AICTE Recognized Indian Colleges'],
      educationLevels: ['Undergraduate'],
      applicationStartDate: pastDate(15),
      applicationDeadline: futureDate(28),
      selectionProcedure:
        'Online aptitude test combined with Class 12 academic scores and household income verification.',
      renewalCriteria:
        'Continued full-time enrollment, passing all semester subjects, and annual academic progress submission.',
      officialSourceUrl: 'https://www.scholarships.reliancefoundation.org',
      applicationUrl: 'https://www.scholarships.reliancefoundation.org',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(2),
      status: 'Open',
      featured: true,
      eligibility: {
        minPercentage: 60,
        maxFamilyIncome: 1500000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Undergraduate'],
        allowedCourses: ['All Courses'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        incomeCertificateRequired: true,
        additionalRules: [
          'Preference is given to households with annual income under ₹2,50,000.',
          'Mandatory 60-minute online aptitude assessment.',
        ],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Class 12 Board Examination Marksheet',
          isRequired: true,
          reason: 'Verifies minimum 60% Class 12 score requirement.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Family Income Proof / Certificate',
          isRequired: true,
          reason: 'Required for merit-cum-means financial prioritization.',
        },
        {
          documentCategory: 'bonafide_certificate',
          documentLabel: 'Current College Bonafide Certificate',
          isRequired: true,
          reason: 'Confirms first-year full-time undergraduate enrollment.',
        },
        {
          documentCategory: 'photo',
          documentLabel: 'Passport-Size Photograph',
          isRequired: true,
          reason: 'Used on applicant profile and online proctored aptitude test.',
        },
      ],
    },
    {
      slug: 'infosys-stem-stars-scholarship',
      title: 'Infosys Foundation STEM Stars Scholarship',
      providerName: 'Infosys Foundation',
      providerType: 'NGO',
      providerWebsite: 'https://www.infosys.org/infosys-foundation.html',
      category: 'Course-Specific',
      description:
        'Demonstration record modeled on Infosys Foundation STEM Stars supporting women students pursuing 4-year undergraduate STEM, Engineering, or Medical degrees.',
      financialBenefit: 'Up to ₹1,00,000/year covering tuition, living expenses & study materials',
      benefitAmountInr: 100000,
      eligibleCourses: ['B.Tech / B.E.', 'MBBS', 'B.Sc (STEM)', 'Computer Science', 'Engineering'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['NIRF Ranked & Accredited Engineering/Medical Colleges'],
      educationLevels: ['Undergraduate'],
      applicationStartDate: pastDate(10),
      applicationDeadline: futureDate(12),
      selectionProcedure:
        'Shortlisting based on Class 12 / JEE / NEET scores, family financial need, and document verification.',
      renewalCriteria:
        'Maintain a minimum CGPA of 7.0 (or equivalent) every academic year without backlogs.',
      officialSourceUrl: 'https://www.infosys.org/infosys-foundation.html',
      applicationUrl: 'https://www.infosys.org/infosys-foundation.html',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(6),
      status: 'Open',
      featured: false,
      eligibility: {
        minPercentage: 75,
        maxFamilyIncome: 800000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Undergraduate'],
        allowedCourses: ['B.Tech / B.E.', 'MBBS', 'B.Sc', 'Computer Science', 'Engineering'],
        allowedInstitutionTypes: ['Government', 'Aided', 'Private Recognized'],
        allowedCategories: ['All'],
        genderRequirement: 'Female',
        incomeCertificateRequired: true,
        additionalRules: [
          'Enrolled in first year of NIRF-accredited STEM or Medical program.',
        ],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Class 12 Marksheet & Entrance Scorecard',
          isRequired: true,
          reason: 'Validates STEM academic excellence.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Annual Family Income Certificate',
          isRequired: true,
          reason: 'Verifies household income ≤ ₹8,00,000.',
        },
        {
          documentCategory: 'bank_details',
          documentLabel: 'Student Bank Passbook / Cancelled Cheque',
          isRequired: true,
          reason: 'Enables direct fee/stipend reimbursement.',
        },
      ],
    },
    {
      slug: 'dst-inspire-she-scholarship',
      title: 'DST INSPIRE Scholarship for Higher Education (SHE)',
      providerName: 'Department of Science & Technology, Govt. of India',
      providerType: 'Government',
      providerWebsite: 'https://online-inspire.gov.in',
      category: 'Merit-Based',
      description:
        'Demonstration record modeled on DST INSPIRE-SHE encouraging top 1% Class 12 science rankers to pursue Natural and Basic Sciences at B.Sc / Integrated M.Sc levels.',
      financialBenefit: '₹80,000/year (₹60,000 cash + ₹20,000 summer research mentorship grant)',
      benefitAmountInr: 80000,
      eligibleCourses: ['B.Sc (Physics/Chemistry/Mathematics/Biology)', 'B.Sc', 'Integrated M.Sc'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['UGC Recognized Universities & IISERs/IITs/NITs'],
      educationLevels: ['Undergraduate', 'Postgraduate'],
      applicationStartDate: pastDate(25),
      applicationDeadline: futureDate(42),
      selectionProcedure:
        'Selection based on top 1% merit in Class 12 board exams or JEE/NEET top 10,000 rank pursuing Basic Sciences.',
      renewalCriteria:
        'Minimum 60% marks or 7.0 CGPA in annual university science examinations.',
      officialSourceUrl: 'https://online-inspire.gov.in',
      applicationUrl: 'https://online-inspire.gov.in',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(8),
      status: 'Open',
      featured: false,
      eligibility: {
        minPercentage: 90,
        maxFamilyIncome: null,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Undergraduate', 'Postgraduate'],
        allowedCourses: ['B.Sc', 'M.Sc', 'Basic Sciences', 'Physics', 'Mathematics'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        minAge: 17,
        maxAge: 22,
        incomeCertificateRequired: false,
        additionalRules: [
          'Must be enrolled in natural/basic science subjects (excluding engineering/medicine).',
        ],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Class 12 Advisory Note / Marksheet',
          isRequired: true,
          reason: 'Confirms top 1% board rank eligibility.',
        },
        {
          documentCategory: 'bonafide_certificate',
          documentLabel: 'Endorsement Form signed by Principal/Dean',
          isRequired: true,
          reason: 'Confirms enrollment in basic/natural science subjects.',
        },
      ],
    },
    {
      slug: 'hdfc-parivartan-ecss',
      title: 'HDFC Bank Parivartan ECSS Merit-Cum-Means Scholarship',
      providerName: 'HDFC Bank CSR',
      providerType: 'Corporate',
      providerWebsite: 'https://www.hdfcbank.com',
      category: 'Need-Based',
      description:
        'Demonstration record modeled on HDFC Parivartan Educational Crisis Scholarship Support helping meritorious students facing personal or family financial distress continue school or college.',
      financialBenefit: '₹30,000 (UG General) to ₹75,000 (Professional UG/PG)',
      benefitAmountInr: 75000,
      eligibleCourses: ['B.Tech / B.E.', 'MBBS', 'B.Com', 'B.A.', 'B.Sc', 'Diploma', 'All Courses'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['Recognized Indian Schools, Colleges & Universities'],
      educationLevels: ['Higher Secondary (11-12)', 'Diploma', 'Undergraduate', 'Postgraduate'],
      applicationStartDate: pastDate(18),
      applicationDeadline: futureDate(3),
      selectionProcedure:
        'Evaluation of financial crisis documentation, academic track record, and telephonic verification.',
      renewalCriteria: 'One-time annual grant; students may re-apply next cycle with updated marks.',
      officialSourceUrl: 'https://www.hdfcbank.com/personal/about-us/corporate-social-responsibility',
      applicationUrl: 'https://www.buddy4study.com/page/hdfc-bank-parivartan-ecss-scholarship',
      applicationMethod: 'external_portal',
      verificationStatus: 'Information Updated',
      lastVerifiedDate: pastDate(2),
      status: 'Open',
      featured: true,
      eligibility: {
        minPercentage: 55,
        maxFamilyIncome: 250000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Higher Secondary (11-12)', 'Diploma', 'Undergraduate', 'Postgraduate'],
        allowedCourses: ['All Courses'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        incomeCertificateRequired: true,
        additionalRules: ['Minimum 55% in previous qualifying examination required.'],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Previous Year Academic Marksheet',
          isRequired: true,
          reason: 'Confirms minimum 55% academic standing.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Family Income Certificate / Crisis Proof',
          isRequired: true,
          reason: 'Verifies household income ≤ ₹2,50,000.',
        },
        {
          documentCategory: 'college_id',
          documentLabel: 'Current Year Fee Receipt / College ID',
          isRequired: true,
          reason: 'Validates active enrollment for fee reimbursement.',
        },
      ],
    },
    {
      slug: 'mahadbt-post-matric-maharashtra',
      title: 'Maharashtra MahaDBT Post-Matric Tuition & Exam Fee Scholarship',
      providerName: 'Government of Maharashtra — Social Justice & Special Assistance',
      providerType: 'State Government',
      providerWebsite: 'https://mahadbt.maharashtra.gov.in',
      category: 'Government',
      description:
        'Demonstration record modeled on MahaDBT state scholarship offering 100% tuition and examination fee coverage for eligible Maharashtra domicile students.',
      financialBenefit: '100% Approved Tuition & Exam Fees + Maintenance Allowance',
      benefitAmountInr: 45000,
      eligibleCourses: ['B.Tech / B.E.', 'B.Sc', 'B.Com', 'B.A.', 'MBA', 'M.Tech', 'All Courses'],
      eligibleStates: ['Maharashtra'],
      eligibleInstitutions: ['Maharashtra State Recognized Colleges'],
      educationLevels: ['Diploma', 'Undergraduate', 'Postgraduate'],
      applicationStartDate: pastDate(22),
      applicationDeadline: futureDate(35),
      selectionProcedure:
        'CAP round admission allotment verification and Aadhaar-authenticated MahaDBT scrutiny.',
      renewalCriteria: '75% attendance and passing previous academic year examination.',
      officialSourceUrl: 'https://mahadbt.maharashtra.gov.in',
      applicationUrl: 'https://mahadbt.maharashtra.gov.in',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(7),
      status: 'Open',
      featured: false,
      eligibility: {
        minPercentage: 50,
        maxFamilyIncome: 800000,
        allowedStates: ['Maharashtra'],
        allowedEducationLevels: ['Diploma', 'Undergraduate', 'Postgraduate'],
        allowedCourses: ['All Courses'],
        allowedInstitutionTypes: ['Government', 'Aided', 'Private Recognized'],
        allowedCategories: ['SC', 'ST', 'OBC', 'EWS', 'VJNT'],
        incomeCertificateRequired: true,
        additionalRules: ['Maharashtra domicile certificate mandatory.'],
      },
      documents: [
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Maharashtra Tahsildar Income Certificate',
          isRequired: true,
          reason: 'Verifies state income threshold.',
        },
        {
          documentCategory: 'category_certificate',
          documentLabel: 'Caste Validity / Category Certificate',
          isRequired: true,
          reason: 'Mandatory for MahaDBT category schemes.',
        },
        {
          documentCategory: 'marksheet',
          documentLabel: 'Previous Year Marksheet & CAP Allotment',
          isRequired: true,
          reason: 'Verifies merit admission status.',
        },
      ],
    },
    {
      slug: 'tata-trusts-medical-healthcare',
      title: 'Tata Trusts Medical & Healthcare Education Grant',
      providerName: 'Tata Trusts',
      providerType: 'NGO',
      providerWebsite: 'https://www.tatatrusts.org',
      category: 'Course-Specific',
      description:
        'Demonstration record modeled on Tata Trusts Education Grants for meritorious Indian students enrolled in MBBS, BDS, B.Pharm, Nursing, or Allied Health Sciences.',
      financialBenefit: '30%–80% of Annual Tuition Fee (up to ₹1,20,000/year)',
      benefitAmountInr: 120000,
      eligibleCourses: ['MBBS', 'BDS', 'B.Pharm', 'B.Sc Nursing', 'MD / MS'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['MCI / NMC / PCI Recognized Indian Medical Colleges'],
      educationLevels: ['Undergraduate', 'Postgraduate'],
      applicationStartDate: pastDate(12),
      applicationDeadline: futureDate(21),
      selectionProcedure:
        'Academic merit evaluation followed by interview with the Tata Trusts education panel.',
      renewalCriteria: 'Annual submission of mark sheets and fee receipts.',
      officialSourceUrl: 'https://www.tatatrusts.org/our-work/individual-grants-programme/education-grants',
      applicationUrl: 'https://www.tatatrusts.org/our-work/individual-grants-programme/education-grants',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(4),
      status: 'Open',
      featured: false,
      eligibility: {
        minPercentage: 65,
        maxFamilyIncome: 600000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Undergraduate', 'Postgraduate'],
        allowedCourses: ['MBBS', 'BDS', 'B.Pharm', 'Nursing', 'Medical'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        incomeCertificateRequired: true,
        additionalRules: ['Only for full-time medical and healthcare students in India.'],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'NEET / University Academic Transcripts',
          isRequired: true,
          reason: 'Confirms minimum 65% academic performance.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Household Income Statement',
          isRequired: true,
          reason: 'Assesses financial support need.',
        },
        {
          documentCategory: 'bonafide_certificate',
          documentLabel: 'College Fee Structure & Bonafide Letter',
          isRequired: true,
          reason: 'Determines exact tuition grant amount.',
        },
      ],
    },
    {
      slug: 'sitaram-jindal-foundation-scholarship',
      title: 'Sitaram Jindal Foundation Merit-Cum-Means Scholarship',
      providerName: 'Sitaram Jindal Foundation',
      providerType: 'NGO',
      providerWebsite: 'https://www.sitaramjindalfoundation.org',
      category: 'Need-Based',
      description:
        'Demonstration record modeled on the year-round Sitaram Jindal Foundation scholarship supporting Class 11–12, ITI, Diploma, Graduate, and Postgraduate students.',
      financialBenefit: '₹1,200 to ₹3,200 per month based on course category',
      benefitAmountInr: 38400,
      eligibleCourses: ['PUC / Class 11-12', 'Diploma', 'B.Tech / B.E.', 'B.Com', 'B.Sc', 'B.A.', 'M.Sc', 'All Courses'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['Government & Private Aided / Recognized Colleges'],
      educationLevels: ['Higher Secondary (11-12)', 'Diploma', 'Undergraduate', 'Postgraduate'],
      applicationStartDate: pastDate(30),
      applicationDeadline: futureDate(55),
      selectionProcedure:
        'Application scrutiny based on academic percentage thresholds and family income verification.',
      renewalCriteria: 'Half-yearly progress and attendance report certified by Head of Institution.',
      officialSourceUrl: 'https://www.sitaramjindalfoundation.org/scholarships-for-students-in-india.php',
      applicationUrl: 'https://www.sitaramjindalfoundation.org/scholarships-for-students-in-india.php',
      applicationMethod: 'external_portal',
      verificationStatus: 'Deadline Needs Confirmation',
      lastVerifiedDate: pastDate(14),
      status: 'Open',
      featured: false,
      eligibility: {
        minPercentage: 65,
        maxFamilyIncome: 250000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Higher Secondary (11-12)', 'Diploma', 'Undergraduate', 'Postgraduate'],
        allowedCourses: ['All Courses'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        maxAge: 30,
        incomeCertificateRequired: true,
        additionalRules: ['Lower percentage threshold (60%) applies to female students in certain categories.'],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Attested Previous Exam Marksheet',
          isRequired: true,
          reason: 'Verifies merit cutoff.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Family Income Certificate',
          isRequired: true,
          reason: 'Confirms income limit of ₹2,50,000.',
        },
        {
          documentCategory: 'photo',
          documentLabel: 'Passport Photograph & Signature',
          isRequired: true,
          reason: 'Required for printed application dossier.',
        },
      ],
    },
    {
      slug: 'saksham-disability-technical-scholarship',
      title: 'AICTE Saksham Scholarship Scheme for Differently Abled Students',
      providerName: 'All India Council for Technical Education (AICTE)',
      providerType: 'Government',
      providerWebsite: 'https://www.aicte-india.org',
      category: 'Government',
      description:
        'Demonstration record modeled on AICTE Saksham providing dedicated financial support to differently abled students pursuing AICTE-approved technical diploma or degree courses.',
      financialBenefit: '₹50,000 per annum for every year of study',
      benefitAmountInr: 50000,
      eligibleCourses: ['B.Tech / B.E.', 'Diploma Engineering', 'B.Arch', 'B.Pharm'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['AICTE-Approved Technical Colleges'],
      educationLevels: ['Diploma', 'Undergraduate'],
      applicationStartDate: pastDate(20),
      applicationDeadline: futureDate(15),
      selectionProcedure:
        'All eligible applicants with ≥40% benchmark disability admitted in AICTE institutions are considered.',
      renewalCriteria: 'Annual promotion and institutional verification on NSP.',
      officialSourceUrl: 'https://www.aicte-india.org/schemes/students-development-schemes/Saksham',
      applicationUrl: 'https://scholarships.gov.in',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(5),
      status: 'Open',
      featured: false,
      eligibility: {
        minPercentage: 50,
        maxFamilyIncome: 800000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Diploma', 'Undergraduate'],
        allowedCourses: ['B.Tech / B.E.', 'Diploma', 'B.Arch', 'B.Pharm', 'Engineering'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        requiresDisability: true,
        incomeCertificateRequired: true,
        additionalRules: ['Benchmark disability of not less than 40% required.'],
      },
      documents: [
        {
          documentCategory: 'disability_certificate',
          documentLabel: 'UDID / Medical Disability Certificate (≥40%)',
          isRequired: true,
          reason: 'Confirms benchmark disability eligibility under official scheme norms.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Annual Family Income Certificate',
          isRequired: true,
          reason: 'Verifies family income ≤ ₹8,00,000.',
        },
        {
          documentCategory: 'marksheet',
          documentLabel: 'Qualifying Examination Marksheet',
          isRequired: true,
          reason: 'Confirms admission eligibility.',
        },
      ],
    },
    {
      slug: 'scholarconnect-partner-ngo-merit-grant',
      title: 'VidyaSetu Foundation Partner Merit Grant (Direct Application)',
      providerName: 'VidyaSetu Education Trust (Authorized ScholarConnect Partner)',
      providerType: 'NGO',
      providerWebsite: 'https://scholarconnect.demo/vidyasetu',
      category: 'Private',
      description:
        'Demonstration partner scholarship accepting direct applications through ScholarConnect. Supports first-generation college learners across India with tuition & laptop support.',
      financialBenefit: '₹40,000 Annual Grant + Laptop Stipend',
      benefitAmountInr: 40000,
      eligibleCourses: ['B.Tech / B.E.', 'B.Sc', 'B.Com', 'B.A.', 'BCA', 'Diploma', 'All Courses'],
      eligibleStates: ['All India'],
      eligibleInstitutions: ['All UGC / AICTE / State Recognized Colleges'],
      educationLevels: ['Diploma', 'Undergraduate', 'Postgraduate'],
      applicationStartDate: pastDate(10),
      applicationDeadline: futureDate(29),
      selectionProcedure:
        'Direct application review on ScholarConnect evaluating academic consistency, statement of need, and verified documents.',
      renewalCriteria: 'Annual academic score submission of 60% or 6.5 CGPA.',
      officialSourceUrl: 'https://scholarconnect.demo/vidyasetu',
      applicationUrl: '#internal-apply',
      applicationMethod: 'internal_form',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(1),
      status: 'Open',
      featured: true,
      eligibility: {
        minPercentage: 65,
        maxFamilyIncome: 500000,
        allowedStates: ['All India'],
        allowedEducationLevels: ['Diploma', 'Undergraduate', 'Postgraduate'],
        allowedCourses: ['All Courses'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        incomeCertificateRequired: true,
        additionalRules: [
          'Authorized partner accepting direct digital submission via ScholarConnect.',
        ],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Latest Academic Marksheet',
          isRequired: true,
          reason: 'Verifies 65% minimum academic standing.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Family Income Certificate',
          isRequired: true,
          reason: 'Verifies annual income ≤ ₹5,00,000.',
        },
        {
          documentCategory: 'college_id',
          documentLabel: 'College Identity Card',
          isRequired: true,
          reason: 'Confirms active college enrollment.',
        },
      ],
    },
    {
      slug: 'karnataka-tech-bridge-bursary-internal',
      title: 'Deccan Civic Tech Bridge Bursary (Direct Application)',
      providerName: 'Deccan Civic Education Initiative (Authorized Partner)',
      providerType: 'NGO',
      providerWebsite: 'https://scholarconnect.demo/deccan-bursary',
      category: 'Institution-Specific',
      description:
        'Demonstration partner bursary for Karnataka & Telangana undergraduate engineering and science students from tier-2/tier-3 districts, accepting direct ScholarConnect applications.',
      financialBenefit: '₹25,000 Semester Tuition & Hostel Support',
      benefitAmountInr: 25000,
      eligibleCourses: ['B.Tech / B.E.', 'BCA', 'B.Sc (Computer Science)', 'Data Science', 'Engineering'],
      eligibleStates: ['Karnataka', 'Telangana'],
      eligibleInstitutions: ['State Universities, VTU, JNTU & Autonomous Colleges'],
      educationLevels: ['Undergraduate'],
      applicationStartDate: pastDate(7),
      applicationDeadline: futureDate(9),
      selectionProcedure:
        'Direct application review by the Deccan Civic Education panel using ScholarConnect verified student dossiers.',
      renewalCriteria: 'Satisfactory semester attendance and passing grades.',
      officialSourceUrl: 'https://scholarconnect.demo/deccan-bursary',
      applicationUrl: '#internal-apply',
      applicationMethod: 'internal_form',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(1),
      status: 'Open',
      featured: false,
      eligibility: {
        minPercentage: 70,
        maxFamilyIncome: 600000,
        allowedStates: ['Karnataka', 'Telangana'],
        allowedEducationLevels: ['Undergraduate'],
        allowedCourses: ['B.Tech / B.E.', 'BCA', 'B.Sc', 'Computer Science', 'Engineering'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        incomeCertificateRequired: true,
        additionalRules: ['Direct internal application supported via ScholarConnect.'],
      },
      documents: [
        {
          documentCategory: 'marksheet',
          documentLabel: 'Previous Semester / Class 12 Marksheet',
          isRequired: true,
          reason: 'Verifies 70% academic threshold.',
        },
        {
          documentCategory: 'bonafide_certificate',
          documentLabel: 'College Bonafide Certificate',
          isRequired: true,
          reason: 'Confirms enrollment in Karnataka or Telangana institution.',
        },
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Income Certificate',
          isRequired: true,
          reason: 'Verifies household income ≤ ₹6,00,000.',
        },
      ],
    },
    {
      slug: 'ugc-ishan-uday-ner-upcoming',
      title: 'UGC Ishan Uday Special Scholarship Scheme for North Eastern Region',
      providerName: 'University Grants Commission (UGC)',
      providerType: 'Government',
      providerWebsite: 'https://www.ugc.gov.in',
      category: 'Government',
      description:
        'Demonstration record modeled on UGC Ishan Uday promoting higher education access for domiciled students of North Eastern states entering general, technical, and professional degrees.',
      financialBenefit: '₹5,400/month (General Degree) · ₹7,800/month (Technical/Medical/Professional)',
      benefitAmountInr: 93600,
      eligibleCourses: ['B.A.', 'B.Sc', 'B.Com', 'B.Tech / B.E.', 'MBBS', 'All Courses'],
      eligibleStates: ['Assam', 'Arunachal Pradesh', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Sikkim', 'Tripura'],
      eligibleInstitutions: ['UGC Recognized Indian Universities'],
      educationLevels: ['Undergraduate'],
      applicationStartDate: futureDate(10),
      applicationDeadline: futureDate(70),
      selectionProcedure: 'State-wise merit quota based on Class 12 marks and verified NER domicile.',
      renewalCriteria: 'Annual promotion and attendance compliance.',
      officialSourceUrl: 'https://www.ugc.gov.in',
      applicationUrl: 'https://scholarships.gov.in',
      applicationMethod: 'external_portal',
      verificationStatus: 'Officially Verified',
      lastVerifiedDate: pastDate(10),
      status: 'Upcoming',
      featured: false,
      eligibility: {
        minPercentage: 50,
        maxFamilyIncome: 450000,
        allowedStates: ['Assam', 'Arunachal Pradesh', 'Manipur', 'Meghalaya', 'Mizoram', 'Nagaland', 'Sikkim', 'Tripura'],
        allowedEducationLevels: ['Undergraduate'],
        allowedCourses: ['All Courses'],
        allowedInstitutionTypes: ['All'],
        allowedCategories: ['All'],
        incomeCertificateRequired: true,
        additionalRules: ['Domicile of one of the eight North Eastern states mandatory.'],
      },
      documents: [
        {
          documentCategory: 'income_certificate',
          documentLabel: 'Parental Income Certificate',
          isRequired: true,
          reason: 'Verifies annual income ≤ ₹4,50,000.',
        },
        {
          documentCategory: 'marksheet',
          documentLabel: 'Class 12 Marksheet',
          isRequired: true,
          reason: 'Used for state merit ranking.',
        },
      ],
    },
  ];

  for (const item of seedData) {
    const [provider] = await db
      .insert(scholarshipProviders)
      .values({
        name: item.providerName,
        providerType: item.providerType,
        websiteUrl: item.providerWebsite,
        country: 'India',
        verified: true,
      })
      .onConflictDoUpdate({
        target: scholarshipProviders.name,
        set: { websiteUrl: item.providerWebsite },
      })
      .returning();

    const [createdScholarship] = await db
      .insert(scholarships)
      .values({
        providerId: provider.id,
        slug: item.slug,
        title: item.title,
        providerName: item.providerName,
        providerType: item.providerType,
        country: 'India',
        category: item.category,
        description: item.description,
        financialBenefit: item.financialBenefit,
        benefitAmountInr: item.benefitAmountInr,
        eligibleCourses: item.eligibleCourses,
        eligibleStates: item.eligibleStates,
        eligibleInstitutions: item.eligibleInstitutions,
        educationLevels: item.educationLevels,
        applicationStartDate: item.applicationStartDate,
        applicationDeadline: item.applicationDeadline,
        selectionProcedure: item.selectionProcedure,
        renewalCriteria: item.renewalCriteria,
        officialSourceUrl: item.officialSourceUrl,
        applicationUrl: item.applicationUrl,
        applicationMethod: item.applicationMethod,
        verificationStatus: item.verificationStatus,
        lastVerifiedDate: item.lastVerifiedDate,
        status: item.status,
        isDemoRecord: true,
        featured: item.featured,
      })
      .onConflictDoNothing()
      .returning();

    if (!createdScholarship) continue;

    await db.insert(scholarshipEligibility).values({
      scholarshipId: createdScholarship.id,
      minPercentage: item.eligibility.minPercentage ?? null,
      maxFamilyIncome: item.eligibility.maxFamilyIncome ?? null,
      allowedStates: item.eligibility.allowedStates,
      allowedDistricts: [],
      allowedEducationLevels: item.eligibility.allowedEducationLevels,
      allowedCourses: item.eligibility.allowedCourses,
      allowedInstitutionTypes: item.eligibility.allowedInstitutionTypes,
      allowedCategories: item.eligibility.allowedCategories,
      requiresDisability: item.eligibility.requiresDisability ?? false,
      minAge: item.eligibility.minAge ?? null,
      maxAge: item.eligibility.maxAge ?? null,
      genderRequirement: item.eligibility.genderRequirement ?? 'All',
      incomeCertificateRequired: item.eligibility.incomeCertificateRequired ?? false,
      additionalRules: item.eligibility.additionalRules,
    });

    if (item.documents.length > 0) {
      await db.insert(scholarshipDocuments).values(
        item.documents.map((doc) => ({
          scholarshipId: createdScholarship.id,
          documentCategory: doc.documentCategory,
          documentLabel: doc.documentLabel,
          isRequired: doc.isRequired,
          reason: doc.reason,
        }))
      );
    }

    await db.insert(verificationRecords).values({
      scholarshipId: createdScholarship.id,
      sourceUrl: item.officialSourceUrl,
      verificationStatus: item.verificationStatus,
      notes: 'Demonstration record verified against official portal guidelines.',
    });
  }
}
