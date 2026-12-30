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
  policyEdition: '2027',
  policyEffectiveDate: 'december 28, 2026',
};

export const waitlistCopy = {
  consent:
    'confirm to join the waitlist and get occasional emails about beta access, privacy settings, new features and development. unsubscribe anytime.',
  title: 'you’re on the waitlist.',
  next: 'your email is confirmed. if a spot opens, we’ll email your invite.',
};

/** Keep these limits in sync with the waitlist migrations. */
export const retentionPolicy = {
  joinedMonths: 12,
  closedWaitlistDays: 30,
  requestTargetDays: 30,
};
