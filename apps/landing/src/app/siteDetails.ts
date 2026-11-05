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
  signupBackendReady: false,
  emailConsentReviewed: false,
  emailFooterReviewed: false,
  // Keep false until the provider workflows and deletion process are tested.
  retentionReviewed: false,
  policyDate: 'November 4, 2026',
};

/** Policy limits, not a deletion scheduler. The future backend must enforce these. */
export const retentionPolicy = {
  unconfirmedDays: 30,
  confirmedMonths: 12,
  closedWaitlistDays: 30,
  requestTargetDays: 30,
};

export const signupReady = Boolean(
  siteDetails.contactEmail &&
    siteDetails.operatorLabel &&
    siteDetails.agePolicyConfirmed &&
    siteDetails.signupBackendReady &&
    siteDetails.emailConsentReviewed &&
    siteDetails.emailFooterReviewed &&
    siteDetails.retentionReviewed,
);
