import type { CSSProperties } from 'react';
import { siteDetails } from '../../siteDetails';

/** Keep the first letter visible as the bubble grows to fit the wordmark. */
export function WaitlistMark() {
  const [initial, ...letters] = siteDetails.project;
  return (
    <span className="waitlist-mark" aria-hidden="true">
      <span className="waitlist-bubble">
        {initial}
        {letters.map((letter, index) => (
          <span key={index} style={{ '--letter': index } as CSSProperties}>
            {letter}
          </span>
        ))}
        <svg viewBox="0 0 20 16" focusable="false">
          <path d="M0 8Q6 15 19 15Q12 10 12 0Z" />
        </svg>
      </span>
    </span>
  );
}
