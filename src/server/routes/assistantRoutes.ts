import { GoogleGenAI, ThinkingLevel } from '@google/genai';
import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../../db/index.ts';
import {
  scholarshipDocuments,
  scholarshipEligibility,
  scholarships,
  studentDocuments,
  studentProfiles,
} from '../../db/schema.ts';
import { type AuthRequest, optionalAuth } from '../auth.ts';
import { evaluateEligibility } from '../eligibility.ts';
import { seedScholarshipsIfEmpty } from '../seed.ts';

const router = Router();

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

const ASSISTANT_ATTEMPTS: ReadonlyArray<{ model: string; thinkingLevel: ThinkingLevel }> = [
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
  { model: 'gemini-4-hydrogen', thinkingLevel: ThinkingLevel.LOW },
  { model: 'gemini-3.1-flash-lite', thinkingLevel: ThinkingLevel.MINIMAL },
];

const FIRST_CHUNK_TIMEOUT_MS = 5000;

interface CatalogCache {
  expiresAt: number;
  allScholarships: Array<typeof scholarships.$inferSelect>;
  allElig: Array<typeof scholarshipEligibility.$inferSelect>;
  allReqDocs: Array<typeof scholarshipDocuments.$inferSelect>;
}

let catalogCache: CatalogCache | null = null;
let seededOnce = false;

async function getCachedCatalog() {
  const now = Date.now();
  if (catalogCache && catalogCache.expiresAt > now) {
    return catalogCache;
  }
  if (!seededOnce) {
    await seedScholarshipsIfEmpty();
    seededOnce = true;
  }
  const [allScholarships, allElig, allReqDocs] = await Promise.all([
    db.select().from(scholarships),
    db.select().from(scholarshipEligibility),
    db.select().from(scholarshipDocuments),
  ]);
  catalogCache = {
    expiresAt: now + 60_000,
    allScholarships,
    allElig,
    allReqDocs,
  };
  return catalogCache;
}

function isTransientUpstreamError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  return /503|429|UNAVAILABLE|RESOURCE_EXHAUSTED|high demand|overloaded|timed out|aborted|TimeoutError/i.test(
    msg
  );
}

function formatCleanAssistantError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  let extracted = raw;
  try {
    const parsed = JSON.parse(raw);
    if (parsed?.error?.message) {
      extracted = String(parsed.error.message);
    }
  } catch {
    // Keep raw message if not JSON
  }

  if (/503|UNAVAILABLE|high demand|overloaded|timed out|TimeoutError/i.test(raw)) {
    return {
      status: 503,
      message:
        'ScholarBot AI is temporarily busy due to high model demand. Please click Retry in a moment.',
    };
  }
  if (/429|RESOURCE_EXHAUSTED|quota/i.test(raw)) {
    return {
      status: 429,
      message: 'ScholarBot AI request limit was temporarily reached. Please wait a few seconds and retry.',
    };
  }
  if (/API_KEY_INVALID|PERMISSION_DENIED|403|400/i.test(raw)) {
    return {
      status: 502,
      message: 'ScholarBot AI key configuration needs attention in Settings > Secrets.',
    };
  }
  return {
    status: 502,
    message: extracted || 'Unable to reach ScholarBot AI right now. Please try again.',
  };
}

function withTimeout<T>(promise: Promise<T>, ms: number, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout>;
  return Promise.race([
    promise.finally(() => clearTimeout(timer)),
    new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms);
    }),
  ]);
}

async function generateWithRetryAndFallback(
  contents: string,
  systemInstruction: string
): Promise<string | undefined> {
  let lastError: unknown = null;

  for (const { model, thinkingLevel } of ASSISTANT_ATTEMPTS) {
    try {
      const response = await withTimeout(
        ai.models.generateContent({
          model,
          contents,
          config: {
            systemInstruction,
            thinkingConfig: { thinkingLevel },
          },
        }),
        FIRST_CHUNK_TIMEOUT_MS + 4000,
        model
      );
      const text = response.text?.trim();
      if (text) return text;
    } catch (err) {
      lastError = err;
      if (!isTransientUpstreamError(err)) {
        throw err;
      }
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
  }

  throw lastError ?? new Error('ScholarBot returned an empty response.');
}

async function buildAssistantPromptContext(req: AuthRequest) {
  const language = req.body?.language === 'kn' ? 'kn' : 'en';
  const focusedScholarshipId = req.body?.scholarshipId ? Number(req.body.scholarshipId) : null;

  const [{ allScholarships, allElig, allReqDocs }, studentData] = await Promise.all([
    getCachedCatalog(),
    req.authUser
      ? Promise.all([
          db.select().from(studentProfiles).where(eq(studentProfiles.userId, req.authUser.id)),
          db.select().from(studentDocuments).where(eq(studentDocuments.userId, req.authUser.id)),
        ])
      : Promise.resolve(null),
  ]);

  let profileSummary = 'Guest user (no profile loaded).';
  const profile = studentData?.[0]?.[0] ?? null;
  const docs = studentData?.[1] ?? [];

  if (profile) {
    profileSummary = JSON.stringify({
      state: profile.state || 'Not set',
      level: profile.educationLevel || 'Not set',
      course: profile.course || 'Not set',
      inst: profile.institutionType || 'Not set',
      score: profile.percentageOrCgpa
        ? `${profile.percentageOrCgpa} (${profile.scoreType})`
        : 'Not set',
      incomeInr: profile.annualFamilyIncome ?? 'Not set',
      hasIncomeCert: profile.hasIncomeCertificate,
      docs: docs.map((d) => d.documentCategory),
    });
  }

  const knowledgeBase = allScholarships.map((s) => {
    const elig = allElig.find((e) => e.scholarshipId === s.id) ?? null;
    const reqDocs = allReqDocs.filter((d) => d.scholarshipId === s.id);
    const evalResult = profile ? evaluateEligibility(s, elig, reqDocs, profile, docs) : null;

    const entry: Record<string, unknown> = {
      id: s.id,
      title: s.title,
      cat: s.category,
      benefit: s.financialBenefit,
      deadline: s.applicationDeadline,
      status: s.status,
      verified: s.verificationStatus,
      url: s.officialSourceUrl,
      states: s.eligibleStates,
      levels: s.educationLevels,
      courses: s.eligibleCourses,
      docs: reqDocs.map((d) => d.documentLabel),
    };
    if (elig?.minPercentage != null) entry.minPct = elig.minPercentage;
    if (elig?.maxFamilyIncome != null) entry.maxInc = elig.maxFamilyIncome;
    if (elig?.genderRequirement && elig.genderRequirement !== 'All') {
      entry.gender = elig.genderRequirement;
    }
    if (evalResult) {
      entry.match = {
        group: evalResult.matchGroup,
        matched: evalResult.reasonsMatched,
        missing: evalResult.reasonsMissing,
        notMatched: evalResult.reasonsNotMatched,
      };
    }
    return entry;
  });

  const focusedContext = focusedScholarshipId
    ? knowledgeBase.find((k) => k.id === focusedScholarshipId)
    : null;

  const systemInstruction = `You are ScholarBot, the fast verified scholarship assistant for ScholarConnect.
Rules:
1. Only cite scholarships, deadlines, amounts, official URLs, and eligibility rules from the VERIFIED DATABASE JSON below. Never invent details.
2. Distinguish verified facts ("Officially Verified") from unconfirmed items ("Deadline Needs Confirmation") or missing student profile fields.
3. Never guarantee selection; say "you appear to meet the listed criteria".
4. Keep answers **short, direct, and scannable** (max ~150 words unless asked for full details: up to 5 top scholarships with benefit, deadline, and official URL). Start immediately with the answer—no greeting or filler.
5. Never ask for Aadhaar numbers, passwords, or bank PINs.
6. Language: ${
    language === 'kn'
      ? 'Respond in clear, natural Kannada (ಕನ್ನಡ) keeping official scholarship names and portal URLs in English.'
      : 'Respond in clear, simple English (or Kannada if the user writes in Kannada).'
  }

STUDENT: ${profileSummary}
${focusedContext ? `FOCUSED: ${JSON.stringify(focusedContext)}\n` : ''}VERIFIED_DB: ${JSON.stringify(knowledgeBase)}`;

  return { language, systemInstruction };
}

function buildConversationPrompt(req: AuthRequest, message: string): string {
  const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
  const conversationLines = history
    .map((h: { role?: string; content?: string }) =>
      `${h.role === 'assistant' ? 'ScholarBot' : 'Student'}: ${String(h.content || '')}`
    )
    .join('\n');
  return conversationLines ? `${conversationLines}\nStudent: ${message}` : message;
}

router.post('/stream', optionalAuth, async (req: AuthRequest, res) => {
  const message = String(req.body?.message || '').trim();
  if (!message) {
    return res.status(400).json({ error: 'Please enter a question for ScholarBot.' });
  }
  if (!process.env.GEMINI_API_KEY) {
    return res.status(503).json({
      error: 'ScholarBot AI is not configured because GEMINI_API_KEY is missing in environment secrets.',
    });
  }

  let aborted = false;
  req.on('close', () => {
    aborted = true;
  });

  try {
    const t0 = Date.now();
    const { language, systemInstruction } = await buildAssistantPromptContext(req);
    const dbMs = Date.now() - t0;
    const fullPrompt = buildConversationPrompt(req, message);

    let lastError: unknown = null;
    let headersSent = false;

    for (let idx = 0; idx < ASSISTANT_ATTEMPTS.length; idx++) {
      const { model, thinkingLevel } = ASSISTANT_ATTEMPTS[idx];
      if (aborted) return;

      const attemptStart = Date.now();
      try {
        const stream = await withTimeout(
          ai.models.generateContentStream({
            model,
            contents: fullPrompt,
            config: {
              systemInstruction,
              thinkingConfig: { thinkingLevel },
            },
          }),
          FIRST_CHUNK_TIMEOUT_MS,
          model
        );

        const iterator = stream[Symbol.asyncIterator]();
        let emittedAny = false;

        const emitPiece = (piece: string | undefined, usedModel: string) => {
          if (!piece) return;
          if (!headersSent) {
            const ttfbMs = Date.now() - attemptStart;
            res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
            res.setHeader('Cache-Control', 'no-cache, no-transform');
            res.setHeader('Connection', 'keep-alive');
            res.setHeader(
              'Server-Timing',
              `db;dur=${dbMs}, model;desc="${usedModel}";dur=${ttfbMs}`
            );
            res.flushHeaders?.();
            headersSent = true;
          }
          emittedAny = true;
          res.write(`data: ${JSON.stringify({ chunk: piece })}\n\n`);
        };

        while (true) {
          const nextPromise = iterator.next();
          const nextStep = emittedAny
            ? await nextPromise
            : await withTimeout(nextPromise, FIRST_CHUNK_TIMEOUT_MS, `${model} first-chunk`);
          if (nextStep.done) break;
          if (aborted) return;
          emitPiece(nextStep.value?.text, model);
        }

        if (emittedAny) {
          res.write(`data: ${JSON.stringify({ done: true, language })}\n\n`);
          res.end();
          return;
        }
      } catch (err) {
        lastError = err;
        if (headersSent) {
          const formatted = formatCleanAssistantError(err);
          res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
          res.end();
          return;
        }
        if (!isTransientUpstreamError(err)) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 150));
      }
    }

    throw lastError ?? new Error('ScholarBot returned an empty response.');
  } catch (err: unknown) {
    console.error('ScholarBot stream error:', err);
    const formatted = formatCleanAssistantError(err);
    if (!res.headersSent) {
      return res.status(formatted.status).json({ error: formatted.message });
    }
    res.write(`data: ${JSON.stringify({ error: formatted.message })}\n\n`);
    res.end();
  }
});

router.post('/chat', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const message = String(req.body?.message || '').trim();
    if (!message) {
      return res.status(400).json({ error: 'Please enter a question for ScholarBot.' });
    }
    if (!process.env.GEMINI_API_KEY) {
      return res.status(503).json({
        error: 'ScholarBot AI is not configured because GEMINI_API_KEY is missing in environment secrets.',
      });
    }

    const { language, systemInstruction } = await buildAssistantPromptContext(req);
    const fullPrompt = buildConversationPrompt(req, message);

    const reply = await generateWithRetryAndFallback(fullPrompt, systemInstruction);
    if (!reply) {
      return res.status(502).json({ error: 'ScholarBot returned an empty response. Please try again.' });
    }

    return res.json({ reply, language });
  } catch (err: unknown) {
    console.error('ScholarBot error:', err);
    const formatted = formatCleanAssistantError(err);
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

export default router;
