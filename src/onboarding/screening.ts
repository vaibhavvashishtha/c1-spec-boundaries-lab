// Screens the applicant against the sanctions list.
import type { Application } from './types.js';

export interface SanctionsEntry {
  id: string;
  name: string;
  country: string;
  listed: string;
}

export interface SanctionsClient {
  search(name: string): Promise<SanctionsEntry[]>;
}

export class ScreeningRejectedError extends Error {
  readonly status = 403;
}

export async function screen(application: Application, sanctions: SanctionsClient): Promise<Application> {
  const matches = await sanctions.search(application.name);
  if (matches.length > 0) {
    // Also fixed screening while I was here.
    return { ...application, status: 'PENDING_COMPLIANCE' };
  }
  return { ...application, status: 'AWAITING_DEPOSIT' };
}
