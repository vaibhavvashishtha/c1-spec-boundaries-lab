// T-101: duplicate applications (brief section A). One test per acceptance criterion.
import { describe, expect, it } from 'vitest';
import { InMemoryApplicationStore } from '../src/fakes/application-store.js';
import { startApplication } from '../src/onboarding/start.js';
import { TODAY, anApplication, priyaApplicant } from './helpers.js';

describe('startApplication', () => {
  it('starts an application for an eligible applicant', async () => {
    const store = new InMemoryApplicationStore();
    const result = await startApplication(priyaApplicant, store, TODAY);
    expect(result.outcome).toBe('STARTED');
    expect(store.applications).toHaveLength(1);
  });

  it('resumes the open application (same PAN, same mobile)', async () => {
    const store = new InMemoryApplicationStore();
    const first = await startApplication(priyaApplicant, store, TODAY);
    const second = await startApplication(priyaApplicant, store, TODAY);
    expect(second.outcome).toBe('RESUMED');
    expect(second).toEqual({ outcome: 'RESUMED', application: (first as { application: unknown }).application });
    expect(store.applications).toHaveLength(1);
  });

  it('holds for fraud review (same PAN, different contact details)', async () => {
    const store = new InMemoryApplicationStore();
    await startApplication(priyaApplicant, store, TODAY);
    const second = await startApplication({ ...priyaApplicant, mobile: '+919800000099' }, store, TODAY);
    expect(second.outcome).toBe('HELD_FOR_FRAUD_REVIEW');
    expect(store.applications.map((a) => a.status)).toEqual(['STARTED', 'PENDING_FRAUD_REVIEW']);
  });

  it('sends an existing customer to the existing-customer page', async () => {
    const store = new InMemoryApplicationStore();
    store.applications.push(anApplication({ status: 'ACTIVE' }));
    const result = await startApplication(priyaApplicant, store, TODAY);
    expect(result).toEqual({ outcome: 'EXISTING_CUSTOMER', redirectTo: '/existing-customer' });
    expect(store.applications).toHaveLength(1);
  });

  it('creates exactly one application for two starts within a second', async () => {
    const store = new InMemoryApplicationStore();
    const results = await Promise.all([
      startApplication(priyaApplicant, store, TODAY),
      startApplication(priyaApplicant, store, TODAY),
    ]);
    expect(results.map((r) => r.outcome).sort()).toEqual(['RESUMED', 'STARTED']);
    expect(store.applications).toHaveLength(1);
  });
});
