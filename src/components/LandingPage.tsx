import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  BellRing,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  FileCheck2,
  GraduationCap,
  Landmark,
  MessageSquare,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { apiFetch } from '../lib/api';
import type { AppView, ScholarshipItem } from '../types/scholarship';

interface LandingPageProps {
  scholarships: ScholarshipItem[];
  onFindForMe: () => void;
  onExplore: (categoryFilter?: string) => void;
  onViewScholarship: (scholarship: ScholarshipItem) => void;
  onOpenAuth: (mode: 'login' | 'signup') => void;
  onOpenBot: () => void;
  onNavigate: (view: AppView) => void;
}

const FAQS = [
  {
    q: 'How does ScholarConnect determine if I am eligible for a scholarship?',
    a: 'Every eligibility check compares your academic score, course, domicile state, education level, family income, and confirmed certificates against the scholarship provider’s documented rules. ScholarConnect always shows exact criteria satisfied, missing, or unmet—never hidden guesses.',
  },
  {
    q: 'Does clicking an official portal link submit my application automatically?',
    a: 'No. For government and foundation portals (like NSP, Karnataka SSP, or AICTE), ScholarConnect guides your document preparation, opens the official portal safely, and lets you record when you started or submitted your application along with your reference number.',
  },
  {
    q: 'Are my uploaded Aadhaar, marksheets, and income certificates safe?',
    a: 'Yes. Uploaded files are stored in private server storage outside public web directories, strictly tied to your authenticated account, and never exposed via public URLs or shared with other students.',
  },
  {
    q: 'Can ScholarBot answer questions in Kannada?',
    a: 'Yes. You can switch ScholarBot between English and Kannada (ಕನ್ನಡ) at any time to ask about eligibility rules, required documents, and upcoming deadlines.',
  },
];

const SAMPLE_TESTIMONIALS = [
  {
    name: 'Ananya Rao (Sample Story)',
    role: 'B.Tech Computer Science, Bengaluru',
    image: '/src/assets/images/avatar_student_ananya_1795755184476.jpg',
    quote:
      'Before using a centralized checklist, I missed two state deadlines because I did not realize my income certificate RD number needed renewal. Having every requirement mapped in one view kept my application on schedule.',
  },
  {
    name: 'Rohan Kulkarni (Sample Story)',
    role: 'MBBS 2nd Year, Pune',
    image: '/src/assets/images/avatar_student_rohan_1795755184067.jpg',
    quote:
      'Medical trust grants have strict document and fee-structure rules. Seeing why I qualified for specific NGO grants and tracking my student-reported reference numbers saved hours of portal hunting.',
  },
  {
    name: 'Kavya Gowda (Sample Story)',
    role: 'M.Sc Data Science, Mysuru',
    image: '/src/assets/images/avatar_student_kavya_1795755184812.jpg',
    quote:
      'Explaining complex central scheme rules in simple English and Kannada through ScholarBot made it much easier for my family to prepare the right bonafide and income documents in advance.',
  },
];

export function LandingPage({
  scholarships,
  onFindForMe,
  onExplore,
  onViewScholarship,
  onOpenAuth,
  onOpenBot,
}: LandingPageProps) {
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactEmail, setContactEmail] = useState('');
  const [contactSubject, setContactSubject] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactStatus, setContactStatus] = useState<'idle' | 'sending' | 'sent' | 'error'>('idle');
  const [contactError, setContactError] = useState('');
  const [contactResultNote, setContactResultNote] = useState('');
  const [supportInbox, setSupportInbox] = useState('dhanyaangadi126@gmail.com');
  const [lastSubmittedDraft, setLastSubmittedDraft] = useState<{
    subject: string;
    message: string;
  } | null>(null);

  useEffect(() => {
    apiFetch<{ supportInbox: string }>('/api/support-info')
      .then((info) => {
        if (info?.supportInbox) setSupportInbox(info.supportInbox);
      })
      .catch(() => {});
  }, []);

  const featuredScholarships = scholarships.filter((s) => s.featured).slice(0, 4);
  const openCount = scholarships.filter((s) => s.status === 'Open').length;
  const verifiedCount = scholarships.filter((s) => s.verificationStatus === 'Officially Verified').length;

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setContactStatus('sending');
    setContactError('');
    setContactResultNote('');
    const draftSubject = contactSubject;
    const draftMessage = contactMessage;
    try {
      const res = await apiFetch<{
        feedback: { id: number };
        emailDelivered: boolean;
        confirmationSent?: boolean;
        supportInbox?: string;
      }>('/api/feedback', {
        method: 'POST',
        body: JSON.stringify({
          issueType: 'contact_inquiry',
          contactEmail,
          subject: contactSubject,
          message: contactMessage,
        }),
      });
      if (res.supportInbox) setSupportInbox(res.supportInbox);
      setContactStatus('sent');
      if (res.emailDelivered) {
        setLastSubmittedDraft(null);
        setContactResultNote(
          res.confirmationSent
            ? `Message #${res.feedback.id} delivered to our support mailbox (${res.supportInbox || supportInbox}) and a confirmation email was sent to your inbox.`
            : `Message #${res.feedback.id} delivered to our support mailbox (${res.supportInbox || supportInbox}).`
        );
      } else {
        setLastSubmittedDraft({ subject: draftSubject, message: draftMessage });
        setContactResultNote(
          `Inquiry #${res.feedback.id} was saved to our Verification Support Desk for admin review. Direct mailbox delivery is not configured yet—you can also email ${res.supportInbox || supportInbox} directly below.`
        );
      }
      setContactEmail('');
      setContactSubject('');
      setContactMessage('');
    } catch (err) {
      setContactStatus('error');
      setContactError(err instanceof Error ? err.message : 'Unable to send inquiry.');
    }
  };

  return (
    <div className="bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* HERO SECTION */}
      <section id="hero" className="border-b border-slate-200 dark:border-slate-800 bg-gradient-to-b from-slate-50 to-white dark:from-slate-900 dark:to-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20">
          <div className="grid lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
            <div className="lg:col-span-6 flex flex-col justify-center space-y-6">
              <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                ScholarConnect · Your Future. Your Scholarship. One Platform.
              </p>
              <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-950 dark:text-white leading-[1.12] [text-wrap:balance]">
                Don&apos;t Let Money Stop Your Education.
              </h1>
              <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                Discover scholarships you qualify for, complete your applications, and stay ahead of every deadline—all in one place.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={onFindForMe}
                  className="px-6 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="h-4 w-4" />
                  <span>Find Scholarships for Me</span>
                </button>
                <button
                  type="button"
                  onClick={() => onExplore()}
                  className="px-6 py-3.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0"
                >
                  <span>Explore Scholarships</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-400 pt-1">
                Create your profile once. Discover opportunities matched to your eligibility.
              </p>
            </div>

            <div className="lg:col-span-6">
              <div className="h-full min-h-[300px] lg:min-h-[420px] rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-slate-100 dark:bg-slate-900 relative">
                <img
                  src="/src/assets/images/hero_student_scholarship_1795755182936.jpg"
                  alt="Student discovering verified scholarships on a laptop in a modern study hall"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
            </div>
          </div>

          {/* Verified Platform Metrics Strip */}
          <div className="mt-12 pt-8 border-t border-slate-200 dark:border-slate-800 grid grid-cols-2 lg:grid-cols-4 gap-6">
            <div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {scholarships.length}
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                Structured Demo &amp; Official Portal Listings ({openCount} Open)
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                {verifiedCount}
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                Source-Linked Scheme Entries in Database
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                30 / 7 / 3 / 1d
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                Automated Deadline Reminder Cadence
              </p>
            </div>
            <div>
              <p className="text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white">
                [Placeholder]
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-400 mt-1">
                Total National Disbursement Stat (Pending Live NSP API Sync)
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* HOW IT WORKS */}
      <section id="how-it-works" className="py-16 lg:py-20 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-12">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              How ScholarConnect Works
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mt-2">
              Five structured steps from profile setup to tracked submission.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-6">
            {[
              {
                num: '01',
                title: 'Create your student profile',
                desc: 'Enter your state, course, institution, academic score, and family income once.',
              },
              {
                num: '02',
                title: 'Discover matching scholarships',
                desc: 'Click Find Scholarships for Me to see exact criteria-by-criteria match explanations.',
              },
              {
                num: '03',
                title: 'Prepare documents with our checklist',
                desc: 'Upload marksheets, income certificates, and bonafide letters to your private vault.',
              },
              {
                num: '04',
                title: 'Apply via official or partner portals',
                desc: 'Follow step-by-step official portal guides or submit directly on authorized partner forms.',
              },
              {
                num: '05',
                title: 'Track applications and deadlines',
                desc: 'Save reference numbers, monitor review stages, and receive timely deadline alerts.',
              },
            ].map((step) => (
              <div
                key={step.num}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-5 space-y-2"
              >
                <p className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                  Step {step.num}
                </p>
                <h3 className="text-base font-bold text-slate-900 dark:text-white leading-snug">
                  {step.title}
                </h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {step.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* CORE CAPABILITIES */}
      <section className="py-16 lg:py-20 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
                Built for Clarity, Privacy, and Action
              </h2>
              <p className="text-slate-600 dark:text-slate-400 mt-2 max-w-2xl">
                Every workflow is designed so students never miss an opportunity due to scattered portals or unclear criteria.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenBot}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 text-indigo-700 dark:text-indigo-300 text-sm font-semibold hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition-colors shrink-0"
            >
              <MessageSquare className="h-4 w-4" />
              <span>Ask ScholarBot (EN / ಕನ್ನಡ)</span>
            </button>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-6">
            {[
              {
                icon: Sparkles,
                title: 'Personalized Recommendations',
                desc: 'Groups opportunities into Matched, Possible (missing info), and Not Currently Matched with transparent rules.',
              },
              {
                icon: CheckCircle2,
                title: 'Rule-Based Eligibility Checker',
                desc: 'Inspects percentage, income ceilings, domicile state, course, and certificate status with zero guesswork.',
              },
              {
                icon: BellRing,
                title: 'Scholarship Deadline Reminders',
                desc: 'Schedules reminders 30, 7, 3, and 1 day before closing dates—and never alerts on expired cycles.',
              },
              {
                icon: FileCheck2,
                title: 'Private Document Organizer',
                desc: 'Matches your uploaded marksheets, income certificates, and college IDs directly against each scheme.',
              },
              {
                icon: Search,
                title: 'Multi-Filter Search & Comparison',
                desc: 'Filter by state, course, income limit, provider type, and compare up to four scholarships side by side.',
              },
              {
                icon: BookOpen,
                title: 'ScholarBot AI Assistant',
                desc: 'Grounded strictly in verified database records with source links and English + Kannada guidance.',
              },
            ].map((feat) => (
              <div
                key={feat.title}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-2.5"
              >
                <feat.icon className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                <h3 className="text-base font-bold text-slate-900 dark:text-white">{feat.title}</h3>
                <p className="text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                  {feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* FEATURED SCHOLARSHIPS */}
      <section className="py-16 lg:py-20 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-10">
            <div>
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
                Featured Scholarships
              </h2>
              <p className="text-slate-600 dark:text-slate-400 mt-1">
                Sample demonstration records modeled on major Central, State, Corporate, and NGO schemes.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onExplore()}
              className="text-sm font-semibold text-blue-600 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              <span>Browse all {scholarships.length} scholarships</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>

          <div className="grid md:grid-cols-2 gap-6">
            {featuredScholarships.map((s) => (
              <div
                key={s.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <span>{s.providerName}</span>
                    <span className="text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-1">
                      <ShieldCheck className="h-3.5 w-3.5" />
                      {s.verificationStatus}
                    </span>
                  </div>
                  <h3 className="text-lg font-bold text-slate-900 dark:text-white">{s.title}</h3>
                  <p className="text-sm font-semibold text-blue-700 dark:text-blue-400 tabular-nums">
                    {s.financialBenefit}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {s.educationLevels.join(', ')} · {s.eligibleStates.slice(0, 2).join(', ')} · Deadline {s.applicationDeadline}
                  </p>
                </div>
                <div className="flex items-center justify-between pt-3 border-t border-slate-100 dark:border-slate-800">
                  <span className="text-xs text-slate-500 dark:text-slate-400">
                    Last verified on {s.lastVerifiedDate}
                  </span>
                  <button
                    type="button"
                    onClick={() => onViewScholarship(s)}
                    className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-blue-600 hover:bg-slate-800 dark:hover:bg-blue-700 text-white text-xs font-semibold transition-colors"
                  >
                    View Details
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* SCHOLARSHIP CATEGORIES */}
      <section id="categories" className="py-16 lg:py-20 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl mb-10">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
              Explore by Scholarship Category
            </h2>
            <p className="text-slate-600 dark:text-slate-400 mt-1">
              Filter verified opportunities across central ministries, state portals, and private trusts.
            </p>
          </div>
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {[
              { name: 'Government', desc: 'Central Ministry, NSP, AICTE & State Welfare Portals', icon: Landmark },
              { name: 'Merit-Based', desc: 'High board percentile, JEE/NEET & university toppers', icon: GraduationCap },
              { name: 'Need-Based', desc: 'Income-calibrated tuition & living crisis support', icon: ShieldCheck },
              { name: 'Course-Specific', desc: 'Engineering, MBBS, Nursing, Basic Sciences & STEM', icon: BookOpen },
              { name: 'Private', desc: 'Corporate CSR & NGO educational foundation grants', icon: Sparkles },
              { name: 'Institution-Specific', desc: 'University & regional autonomous college bursaries', icon: FileCheck2 },
            ].map((cat) => (
              <button
                key={cat.name}
                type="button"
                onClick={() => onExplore(cat.name)}
                className="text-left rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 hover:border-blue-500 dark:hover:border-blue-500 transition-colors flex items-start gap-4"
              >
                <cat.icon className="h-5 w-5 text-blue-600 dark:text-blue-400 shrink-0 mt-0.5" />
                <div>
                  <h3 className="text-base font-bold text-slate-900 dark:text-white">{cat.name}</h3>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{cat.desc}</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* ABOUT + SAMPLE TESTIMONIALS */}
      <section id="about" className="py-16 lg:py-20 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-16">
          <div className="grid lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6 rounded-2xl overflow-hidden border border-slate-200 dark:border-slate-800">
              <img
                src="/src/assets/images/campus_academic_study_1795755184151.jpg"
                alt="Students walking across a sunlit university campus"
                referrerPolicy="no-referrer"
                className="w-full h-72 sm:h-80 object-cover"
              />
            </div>
            <div className="lg:col-span-6 space-y-4">
              <h2 className="text-2xl sm:text-3xl font-bold text-slate-950 dark:text-white">
                Solving Scattered Scholarship Access Across India
              </h2>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                Financial aid opportunities exist across central portals (NSP), state systems (like Karnataka SSP and Maharashtra MahaDBT), universities, and charitable trusts—yet students routinely lose scholarships due to scattered rules, missing certificates, or forgotten deadlines.
              </p>
              <p className="text-slate-600 dark:text-slate-300 leading-relaxed">
                ScholarConnect centralizes transparent rule matching, private document checklists, bilingual guidance, and application status tracking while always directing students through authorized official portals.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signup')}
                  className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-600 text-white text-sm font-semibold hover:bg-slate-800 dark:hover:bg-blue-700 transition-colors"
                >
                  Create Free Student Profile
                </button>
              </div>
            </div>
          </div>

          {/* Sample Student Testimonials */}
          <div>
            <div className="mb-8">
              <h2 className="text-2xl font-bold text-slate-950 dark:text-white">
                Student Stories (Sample Demonstration Data)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                Representative sample stories illustrating how students organize documents and track applications.
              </p>
            </div>
            <div className="grid md:grid-cols-3 gap-6">
              {SAMPLE_TESTIMONIALS.map((t) => (
                <div
                  key={t.name}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-900 p-6 flex flex-col justify-between gap-4"
                >
                  <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
                    &ldquo;{t.quote}&rdquo;
                  </p>
                  <div className="flex items-center gap-3 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                    <img
                      src={t.image}
                      alt={t.name}
                      referrerPolicy="no-referrer"
                      className="h-10 w-10 rounded-full object-cover shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
                        {t.name}
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                        {t.role}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* FAQ + CONTACT */}
      <section className="py-16 lg:py-20 bg-slate-50/70 dark:bg-slate-900/40 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 grid lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 space-y-4">
            <h2 className="text-2xl font-bold text-slate-950 dark:text-white mb-6">
              Frequently Asked Questions
            </h2>
            {FAQS.map((item, idx) => (
              <div
                key={item.q}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setOpenFaq(openFaq === idx ? null : idx)}
                  className="w-full px-5 py-4 text-left flex items-center justify-between gap-4 text-sm font-semibold text-slate-900 dark:text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-5 pb-4 text-sm text-slate-600 dark:text-slate-400 leading-relaxed">
                    {item.a}
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="lg:col-span-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h2 className="text-xl font-bold text-slate-950 dark:text-white">
                Contact &amp; Verification Support
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-400">
                Have a question about scholarship verification or want to partner with ScholarConnect? Send us a message.
              </p>

              {contactStatus === 'sent' && (
                <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-900 text-xs text-emerald-700 dark:text-emerald-300 space-y-2">
                  <p>{contactResultNote || 'Inquiry received. Our verification team will review your message.'}</p>
                  {lastSubmittedDraft && (
                    <a
                      href={`mailto:${encodeURIComponent(supportInbox)}?subject=${encodeURIComponent(lastSubmittedDraft.subject)}&body=${encodeURIComponent(lastSubmittedDraft.message)}`}
                      className="inline-block font-semibold underline text-emerald-800 dark:text-emerald-200"
                    >
                      Open in Email App ({supportInbox})
                    </a>
                  )}
                </div>
              )}
              {contactStatus === 'error' && (
                <div className="p-3 rounded-lg bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300">
                  {contactError}
                </div>
              )}

              <form onSubmit={handleContactSubmit} className="space-y-3">
                <input
                  type="email"
                  required
                  value={contactEmail}
                  onChange={(e) => setContactEmail(e.target.value)}
                  placeholder="Your email address"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                />
                <input
                  type="text"
                  required
                  value={contactSubject}
                  onChange={(e) => setContactSubject(e.target.value)}
                  placeholder="Subject"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                />
                <textarea
                  rows={3}
                  required
                  value={contactMessage}
                  onChange={(e) => setContactMessage(e.target.value)}
                  placeholder="How can we help?"
                  className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm text-slate-900 dark:text-white"
                />
                <button
                  type="submit"
                  disabled={contactStatus === 'sending'}
                  className="w-full py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors"
                >
                  {contactStatus === 'sending' ? 'Sending...' : 'Send Message'}
                </button>
              </form>

              <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <p>
                  Support Desk:{' '}
                  <a
                    href={`mailto:${encodeURIComponent(supportInbox)}`}
                    className="text-blue-600 dark:text-blue-400 hover:underline font-medium"
                  >
                    {supportInbox}
                  </a>
                </p>
                <p>Bengaluru · New Delhi · All-India Student Support</p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-10 bg-white dark:bg-slate-950">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
          <div>
            <p className="text-base font-bold text-slate-900 dark:text-white">ScholarConnect</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Your Future. Your Scholarship. One Platform.
            </p>
          </div>
          <div className="flex flex-wrap gap-6 text-xs text-slate-600 dark:text-slate-400">
            <button type="button" onClick={() => onExplore()} className="hover:text-slate-900 dark:hover:text-white">
              Explore Scholarships
            </button>
            <button type="button" onClick={onFindForMe} className="hover:text-slate-900 dark:hover:text-white">
              Eligibility Matcher
            </button>
            <button type="button" onClick={onOpenBot} className="hover:text-slate-900 dark:hover:text-white">
              ScholarBot
            </button>
            <button type="button" onClick={() => onOpenAuth('signup')} className="hover:text-slate-900 dark:hover:text-white">
              Student Registration
            </button>
          </div>
          <p className="text-xs text-slate-400 dark:text-slate-500">
            © {new Date().getFullYear()} ScholarConnect. Always verify final deadlines on official portals.
          </p>
        </div>
      </footer>
    </div>
  );
}
