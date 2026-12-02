# OCA-1: Online current account opening

**From:** Retail Onboarding (product) · **To:** Digital Engineering
**Approved by:** Compliance, 3 weeks ago · **Target:** live next quarter

## Background

Today, a customer who wants a current account has to visit a branch, bring paper documents and wait three to five working days for the account to open. About a third of people who start an application never finish it. Competitors open accounts online in minutes, and we are losing younger customers to them.

We want a fully digital journey on the website and the mobile app. Once it's live, we expect around 2,000 applications a week, rising after the marketing launch.

## Goal

Eligible customers can open a current account online, quickly and safely, without visiting a branch.

## The customer journey

**1. Start and eligibility.** The customer starts an application on the website or in the app. They enter their name, date of birth, mobile number, email, address and PAN. Eligible customers are adults who live in India and have a valid PAN. If the customer isn't eligible, we tell them politely and suggest visiting a branch.

**2. Identity verification.** The customer verifies their identity through our eKYC partner, using an Aadhaar OTP or a short video KYC call. The details from eKYC should match what the customer entered. Verification normally takes a few minutes.

**3. Checks and account creation.** We run the standard checks on every applicant. If anything looks unusual, the application is routed for review. Otherwise, the account is created straight away and the customer sees their account number on screen.

**4. Funding and activation.** The customer makes an initial deposit of at least ₹10,000 by UPI or net banking. Once the deposit arrives, the account is active, a debit card is ordered and the customer gets a welcome email and SMS.

## Things to keep in mind

- The system should not create duplicate applications or accounts.
- The journey should feel fast: in most cases, under 10 minutes from start to account number.
- Customers can save their progress and come back later.
- Data must be handled in line with our privacy policy and RBI guidelines.
- Rejected customers must be treated fairly and given a clear reason where we are allowed to give one.

## Compliance note

All applicants must pass KYC, sanctions and PEP screening in line with the bank's AML policy before an account is opened. Compliance has reviewed this brief and is comfortable with the approach.

## Success measures

- 70% of started applications completed (today: about 65% in branch, with a 3–5 day wait).
- Median time to account number under 10 minutes.
- Fewer than 1 in 200 opened accounts needing correction by operations in the first month.

## Out of scope for this release

Joint accounts, minors' accounts, business accounts and credit products.
