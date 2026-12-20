import type { LegalTab } from './features/legal/LegalPages';

/** Keep the footer and mobile navigation pointed at the same policy pages. */
export const policyLinks = [
  { page: 'privacy', label: 'privacy' },
  { page: 'terms', label: 'terms' },
  { page: 'refunds', label: 'refunds' },
  { page: 'cookies', label: 'cookies' },
  { page: 'contact', label: 'contact & data requests' },
  { page: 'accessibility', label: 'accessibility' },
  { page: 'credits', label: 'credits' },
] as const satisfies readonly { page: LegalTab; label: string }[];
