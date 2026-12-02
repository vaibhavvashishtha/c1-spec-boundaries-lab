// Who may apply: an adult (18+ on the application date), living in India, with a valid PAN.
// checkEligibility() says why someone isn't eligible; isEligible() keeps the old yes/no answer.
import type { EligibilityReason, EligibilityResult } from './types.js';

/** Five letters, four digits, one letter, e.g. ABCDE1234F. */
const PAN_FORMAT = /^[A-Z]{5}[0-9]{4}[A-Z]$/;

const ADULT_AGE = 18;
const INDIA = 'IN';

export function isEligible(dob: string, residency: string, pan: string, applicationDate = new Date()): boolean {
  return checkEligibility({ dob, residency, pan }, applicationDate).eligible;
}

export function checkEligibility(
  input: { dob: string; residency: string; pan: string },
  applicationDate = new Date(),
): EligibilityResult {
  const reasons: EligibilityReason[] = [];

  const birth = parseDate(input.dob);
  if (!birth) {
    reasons.push('INVALID_DATE_OF_BIRTH');
  } else if (ageOn(birth, applicationDate) < ADULT_AGE) {
    reasons.push('UNDER_18');
  }

  if (normaliseCountry(input.residency) !== INDIA) reasons.push('NOT_RESIDENT_IN_INDIA');
  if (!isValidPan(input.pan)) reasons.push('INVALID_PAN');

  return reasons.length === 0 ? { eligible: true } : { eligible: false, reasons };
}

export function isValidPan(pan: string): boolean {
  return PAN_FORMAT.test(normalisePan(pan));
}

export function normalisePan(pan: string): string {
  return pan.replace(/\s+/g, '').toUpperCase();
}

export function normaliseCountry(country: string): string {
  return country.trim().toUpperCase();
}

/** Parses YYYY-MM-DD as a UTC date. Returns null for anything else, including 2001-02-30. */
export function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value.trim());
  if (!match) return null;
  const [, y, m, d] = match.map(Number) as [number, number, number, number];
  const date = new Date(Date.UTC(y, m - 1, d));
  const sameDay = date.getUTCFullYear() === y && date.getUTCMonth() === m - 1 && date.getUTCDate() === d;
  return sameDay ? date : null;
}

/** Whole years between birth and the given day, counting the birthday itself as reached. */
export function ageOn(birth: Date, on: Date): number {
  let age = on.getUTCFullYear() - birth.getUTCFullYear();
  const beforeBirthday =
    on.getUTCMonth() < birth.getUTCMonth() ||
    (on.getUTCMonth() === birth.getUTCMonth() && on.getUTCDate() < birth.getUTCDate());
  if (beforeBirthday) age -= 1;
  return age;
}

/** A polite message for the customer, as the brief asks. Never shows the internal reason codes. */
export function ineligibleMessage(reasons: EligibilityReason[]): string {
  if (reasons.includes('UNDER_18')) {
    return 'Online accounts are for customers aged 18 or over. Please visit a branch to talk about other options.';
  }
  if (reasons.includes('NOT_RESIDENT_IN_INDIA')) {
    return 'Online accounts are for customers living in India. Please visit a branch for help.';
  }
  return 'We could not check your details online. Please check them, or visit a branch for help.';
}
