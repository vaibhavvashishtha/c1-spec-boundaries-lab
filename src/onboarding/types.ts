// Shared types for online current-account opening (OCA-1).
// Grouped by journey step: applicant input, application state, results of each step, storage.

// ---------------------------------------------------------------------------
// Application state
// ---------------------------------------------------------------------------

/** Where the application can go next without a human. */
export const AUTOMATIC_STATUSES = ['STARTED', 'IN_KYC', 'SCREENING', 'AWAITING_DEPOSIT', 'ACTIVE'] as const;

/** Statuses where a person, not the system, makes the next decision. */
export const HUMAN_STATUSES = [
  'PENDING_KYC_REVIEW',
  'PENDING_COMPLIANCE',
  'PENDING_PEP_APPROVAL',
  'PENDING_FRAUD_REVIEW',
] as const;

/** Statuses an application never leaves. */
export const FINAL_STATUSES = ['DECLINED', 'EXPIRED'] as const;

export type AutomaticStatus = (typeof AUTOMATIC_STATUSES)[number];
export type HumanStatus = (typeof HUMAN_STATUSES)[number];
export type FinalStatus = (typeof FINAL_STATUSES)[number];
export type ApplicationStatus = AutomaticStatus | HumanStatus | FinalStatus;

export function isHumanStatus(status: ApplicationStatus): status is HumanStatus {
  return (HUMAN_STATUSES as readonly string[]).includes(status);
}

export function isFinalStatus(status: ApplicationStatus): status is FinalStatus {
  return (FINAL_STATUSES as readonly string[]).includes(status);
}

/** An application that still counts as "in progress" for duplicate checks. */
export function isOpenStatus(status: ApplicationStatus): boolean {
  return !isFinalStatus(status) && status !== 'ACTIVE';
}

/** Which status may follow which. Anything not listed here is a bug. */
export const ALLOWED_TRANSITIONS: Record<ApplicationStatus, readonly ApplicationStatus[]> = {
  STARTED: ['IN_KYC', 'EXPIRED', 'PENDING_FRAUD_REVIEW'],
  IN_KYC: ['SCREENING', 'PENDING_KYC_REVIEW', 'DECLINED', 'EXPIRED'],
  SCREENING: ['AWAITING_DEPOSIT', 'PENDING_COMPLIANCE', 'PENDING_PEP_APPROVAL'],
  AWAITING_DEPOSIT: ['ACTIVE', 'EXPIRED'],
  ACTIVE: [],
  PENDING_KYC_REVIEW: ['SCREENING', 'DECLINED'],
  PENDING_COMPLIANCE: ['AWAITING_DEPOSIT', 'DECLINED'],
  PENDING_PEP_APPROVAL: ['AWAITING_DEPOSIT', 'DECLINED'],
  PENDING_FRAUD_REVIEW: ['IN_KYC', 'DECLINED'],
  DECLINED: [],
  EXPIRED: [],
};

export function canMove(from: ApplicationStatus, to: ApplicationStatus): boolean {
  return ALLOWED_TRANSITIONS[from].includes(to);
}

// ---------------------------------------------------------------------------
// Applicant input
// ---------------------------------------------------------------------------

/** Where the customer started. The brief says website or app. */
export type Channel = 'WEB' | 'APP';

/** What the customer types on the first screen. */
export interface Applicant {
  name: string;
  dob: string; // YYYY-MM-DD
  residency: string; // ISO country code, e.g. "IN"
  pan: string; // e.g. "ABCDE1234F"
  mobile: string;
  email: string;
  channel?: Channel;
}

/** The same input after trimming and normalising, ready to compare and store. */
export type NormalisedApplicant = Applicant & { readonly normalised: true };

// ---------------------------------------------------------------------------
// The application
// ---------------------------------------------------------------------------

export interface AuditEntry {
  at: Date;
  event: AuditEvent;
  detail?: string;
}

export type AuditEvent =
  | 'STARTED'
  | 'RESUMED'
  | 'HELD_FOR_FRAUD_REVIEW'
  | 'KYC_MATCHED'
  | 'KYC_MISMATCH'
  | 'STATUS_CHANGED';

export interface Application extends Applicant {
  id: string;
  status: ApplicationStatus;
  createdAt: Date;
  updatedAt?: Date;
  audit?: AuditEntry[];
}

// ---------------------------------------------------------------------------
// Step results
// ---------------------------------------------------------------------------

/** Why someone is not eligible. Shown to the customer as a polite message, never as a code. */
export type EligibilityReason = 'UNDER_18' | 'NOT_RESIDENT_IN_INDIA' | 'INVALID_PAN' | 'INVALID_DATE_OF_BIRTH';

export type EligibilityResult = { eligible: true } | { eligible: false; reasons: EligibilityReason[] };

/** Field-by-field result of comparing what the customer typed with what eKYC returned. */
export interface KycComparison {
  name: 'MATCH' | 'MISMATCH';
  dob: 'MATCH' | 'MISMATCH';
  recordFound: boolean;
}

/** What startApplication() tells the caller (T-101). */
export type StartResult =
  | { outcome: 'STARTED'; application: Application }
  | { outcome: 'RESUMED'; application: Application }
  | { outcome: 'HELD_FOR_FRAUD_REVIEW'; application: Application }
  | { outcome: 'EXISTING_CUSTOMER'; redirectTo: '/existing-customer' };

// ---------------------------------------------------------------------------
// Storage
// ---------------------------------------------------------------------------

/** Where applications are kept. The fake in src/fakes is in memory. */
export interface ApplicationStore {
  findByPan(pan: string): Promise<Application[]>;
  insert(application: Application): Promise<Application>;
}
