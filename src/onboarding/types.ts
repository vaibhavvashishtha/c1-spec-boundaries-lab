// Shared types for online current-account opening (OCA-1).

export type ApplicationStatus =
  | 'STARTED'
  | 'IN_KYC'
  | 'SCREENING'
  | 'AWAITING_DEPOSIT'
  | 'ACTIVE'
  | 'PENDING_KYC_REVIEW' // a human decides
  | 'PENDING_COMPLIANCE' // a human decides
  | 'PENDING_PEP_APPROVAL' // a human decides
  | 'PENDING_FRAUD_REVIEW' // a human decides
  | 'DECLINED'
  | 'EXPIRED';

/** What the customer types on the first screen. */
export interface Applicant {
  name: string;
  dob: string; // YYYY-MM-DD
  residency: string; // ISO country code, e.g. "IN"
  pan: string; // e.g. "ABCDE1234F"
  mobile: string;
  email: string;
}

export interface Application extends Applicant {
  id: string;
  status: ApplicationStatus;
  createdAt: Date;
}

/** Where applications are kept. The fake in src/fakes is in memory. */
export interface ApplicationStore {
  findByPan(pan: string): Promise<Application[]>;
  insert(application: Application): Promise<Application>;
}

/** What startApplication() tells the caller (T-101). */
export type StartResult =
  | { outcome: 'STARTED'; application: Application }
  | { outcome: 'RESUMED'; application: Application }
  | { outcome: 'HELD_FOR_FRAUD_REVIEW'; application: Application }
  | { outcome: 'EXISTING_CUSTOMER'; redirectTo: '/existing-customer' };
