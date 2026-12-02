// Starts an application: eligibility, then the duplicate rules from T-101 (brief section A).
import { randomUUID } from 'node:crypto';
import { isEligible } from './eligibility.js';
import type { Applicant, Application, ApplicationStore, StartResult } from './types.js';

export class IneligibleError extends Error {
  readonly status = 422;
}

const CLOSED = ['DECLINED', 'EXPIRED'];

// One start per PAN at a time, so two starts within a second can't both create an application.
const inFlight = new Map<string, Promise<unknown>>();

export function startApplication(applicant: Applicant, store: ApplicationStore, now = new Date()): Promise<StartResult> {
  const previous = inFlight.get(applicant.pan) ?? Promise.resolve();
  const run = previous.catch(() => undefined).then(() => decide(applicant, store, now));
  inFlight.set(applicant.pan, run);
  void run.finally(() => {
    if (inFlight.get(applicant.pan) === run) inFlight.delete(applicant.pan);
  }).catch(() => undefined);
  return run;
}

async function decide(applicant: Applicant, store: ApplicationStore, now: Date): Promise<StartResult> {
  if (!isEligible(applicant.dob, applicant.residency, applicant.pan, now)) {
    throw new IneligibleError('Applicant is not eligible');
  }

  const existing = await store.findByPan(applicant.pan);
  if (existing.some((a) => a.status === 'ACTIVE')) {
    return { outcome: 'EXISTING_CUSTOMER', redirectTo: '/existing-customer' };
  }

  const open = existing.find((a) => !CLOSED.includes(a.status));
  if (open && open.mobile === applicant.mobile) {
    return { outcome: 'RESUMED', application: open };
  }

  const application: Application = {
    ...applicant,
    id: randomUUID(),
    status: open ? 'PENDING_FRAUD_REVIEW' : 'STARTED', // different contact details: a human decides
    createdAt: now,
  };
  await store.insert(application);
  return { outcome: open ? 'HELD_FOR_FRAUD_REVIEW' : 'STARTED', application };
}
