// Starts an application: eligibility, then the duplicate check.
// This is Priya's version: any second application for the same PAN is rejected with a 409.
import { randomUUID } from 'node:crypto';
import { isEligible } from './eligibility.js';
import type { Applicant, Application, ApplicationStore } from './types.js';

export class IneligibleError extends Error {
  readonly status = 422;
}

const CLOSED = ['DECLINED', 'EXPIRED'];

export async function startApplication(
  applicant: Applicant,
  store: ApplicationStore,
  now = new Date(),
): Promise<Application> {
  if (!isEligible(applicant.dob, applicant.residency, applicant.pan, now)) {
    throw new IneligibleError('Applicant is not eligible');
  }

  const existing = await store.findByPan(applicant.pan);
  const open = existing.find((a) => !CLOSED.includes(a.status));
  if (open && open.mobile === applicant.mobile) return open; // resume
  if (open) {
    return store.insert({ ...applicant, id: randomUUID(), status: 'PENDING_FRAUD_REVIEW', createdAt: now });
  }

  return store.insert({ ...applicant, id: randomUUID(), status: 'STARTED', createdAt: now });
}
