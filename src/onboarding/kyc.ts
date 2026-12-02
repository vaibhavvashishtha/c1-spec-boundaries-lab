// Checks the applicant's identity against the eKYC service.
// compareWithEkyc() does the field-by-field comparison; verifyIdentity() turns it into a status.
import type { Application, AuditEntry, KycComparison } from './types.js';

export interface EkycRecord {
  name: string;
  dob: string;
}

export interface EkycClient {
  lookup(pan: string): Promise<EkycRecord | null>;
}

export async function verifyIdentity(application: Application, ekyc: EkycClient, now = new Date()): Promise<Application> {
  const record = await ekyc.lookup(application.pan);
  const comparison = compareWithEkyc(application, record);

  if (isFullMatch(comparison)) {
    return withStatus(application, 'SCREENING', audit(now, 'KYC_MATCHED'));
  }
  return withStatus(application, 'DECLINED', audit(now, 'KYC_MISMATCH', describe(comparison)));
}

/** Names are compared exactly: "Ravi Kumar" and "RAVI  KUMAR" do not match. */
export function compareWithEkyc(application: Pick<Application, 'name' | 'dob'>, record: EkycRecord | null): KycComparison {
  if (!record) return { recordFound: false, name: 'MISMATCH', dob: 'MISMATCH' };
  return {
    recordFound: true,
    name: record.name === application.name ? 'MATCH' : 'MISMATCH',
    dob: record.dob === application.dob ? 'MATCH' : 'MISMATCH',
  };
}

export function isFullMatch(comparison: KycComparison): boolean {
  return comparison.recordFound && comparison.name === 'MATCH' && comparison.dob === 'MATCH';
}

/** A short, internal description for the audit trail. Never shown to the customer. */
export function describe(comparison: KycComparison): string {
  if (!comparison.recordFound) return 'no eKYC record';
  const fields = (['name', 'dob'] as const).filter((field) => comparison[field] === 'MISMATCH');
  return `mismatch: ${fields.join(', ')}`;
}

function withStatus(application: Application, status: Application['status'], entry: AuditEntry): Application {
  return {
    ...application,
    status,
    updatedAt: entry.at,
    audit: [...(application.audit ?? []), entry],
  };
}

function audit(at: Date, event: AuditEntry['event'], detail?: string): AuditEntry {
  return detail === undefined ? { at, event } : { at, event, detail };
}
