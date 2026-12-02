// Starts an application: eligibility, then the duplicate rules from T-101 (brief section A).
// Input is normalised first, so " abcde1234f " and "ABCDE1234F" are the same PAN.
import { randomUUID } from 'node:crypto';
import { checkEligibility, ineligibleMessage, normaliseCountry, normalisePan } from './eligibility.js';
import { isOpenStatus } from './types.js';
import type {
  Applicant,
  Application,
  ApplicationStore,
  AuditEntry,
  EligibilityReason,
  NormalisedApplicant,
  StartResult,
} from './types.js';

export class IneligibleError extends Error {
  readonly status = 422;

  constructor(readonly reasons: EligibilityReason[]) {
    super(ineligibleMessage(reasons));
  }
}

// One start per PAN at a time, so two starts within a second can't both create an application.
const inFlight = new Map<string, Promise<unknown>>();

export function startApplication(applicant: Applicant, store: ApplicationStore, now = new Date()): Promise<StartResult> {
  const input = normalise(applicant);
  return oneAtATime(input.pan, () => decide(input, store, now));
}

function oneAtATime<T>(key: string, work: () => Promise<T>): Promise<T> {
  const previous = inFlight.get(key) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(work);
  inFlight.set(key, run);
  void run
    .finally(() => {
      if (inFlight.get(key) === run) inFlight.delete(key);
    })
    .catch(() => undefined);
  return run;
}

async function decide(applicant: NormalisedApplicant, store: ApplicationStore, now: Date): Promise<StartResult> {
  const eligibility = checkEligibility(applicant, now);
  if (!eligibility.eligible) throw new IneligibleError(eligibility.reasons);

  const existing = await store.findByPan(applicant.pan);
  if (existing.some((a) => a.status === 'ACTIVE')) {
    return { outcome: 'EXISTING_CUSTOMER', redirectTo: '/existing-customer' };
  }

  const open = existing.find((a) => isOpenStatus(a.status));
  if (open && sameContact(open, applicant)) {
    return { outcome: 'RESUMED', application: open };
  }

  // Different contact details for an open PAN: a human decides (fraud review).
  const held = open !== undefined;
  const application = await store.insert(
    newApplication(applicant, held ? 'PENDING_FRAUD_REVIEW' : 'STARTED', now, held ? 'HELD_FOR_FRAUD_REVIEW' : 'STARTED'),
  );
  return { outcome: held ? 'HELD_FOR_FRAUD_REVIEW' : 'STARTED', application };
}

/** Same customer coming back: the mobile number matches. Email alone is not enough. */
function sameContact(existing: Application, applicant: NormalisedApplicant): boolean {
  return normaliseMobile(existing.mobile) === applicant.mobile;
}

function newApplication(
  applicant: NormalisedApplicant,
  status: Application['status'],
  now: Date,
  event: AuditEntry['event'],
): Application {
  const { normalised: _ignored, ...fields } = applicant;
  return { ...fields, id: randomUUID(), status, createdAt: now, updatedAt: now, audit: [{ at: now, event }] };
}

function normalise(applicant: Applicant): NormalisedApplicant {
  return {
    ...applicant,
    name: applicant.name.trim().replace(/\s+/g, ' '),
    dob: applicant.dob.trim(),
    residency: normaliseCountry(applicant.residency),
    pan: normalisePan(applicant.pan),
    mobile: normaliseMobile(applicant.mobile),
    email: applicant.email.trim().toLowerCase(),
    normalised: true,
  };
}

/** Keeps digits and a leading +, and adds +91 to a bare 10-digit Indian number. */
function normaliseMobile(mobile: string): string {
  const compact = mobile.replace(/[^\d+]/g, '');
  return /^\d{10}$/.test(compact) ? `+91${compact}` : compact;
}
