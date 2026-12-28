/** Confirm these operational details before enabling public signup. */
export const siteDetails = {
  project: 'blurbable',
  // Public copy uses the project identity. Never infer a personal identity from Git.
  operatorLabel: 'blurbable',
  operatorType: 'individual',
  contactEmail: 'blurbable.contact@gmail.com',
  contactInboxVerified: true,
  betaPrice: 0,
  minimumAge: 18,
  agePolicyConfirmed: true,
  policyDate: 'November 4, 2026',
};

export const waitlistCopy = {
  title: 'you’re on the waitlist.',
  next: 'we’ll email your invite.',
};

/** Keep these limits in sync with the waitlist migrations. */
export const retentionPolicy = {
  legacyGraceDays: 14,
  unconfirmedDays: 30,
  joinedMonths: 12,
  closedWaitlistDays: 30,
  requestTargetDays: 30,
};
