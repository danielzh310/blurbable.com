import { BrandMark } from '../../shell/BrandMark';

/** The same mark stays in place from opening the dialog through joining. */
export function WaitlistMark() {
  return (
    <span className="waitlist-mark waitlist-emblem" aria-hidden="true">
      <svg className="waitlist-dots" viewBox="0 0 72 72" fill="none">
        <defs>
          <linearGradient id="waitlist-mint" x1="0" y1="0" x2="1" y2="1">
            <stop stopColor="#9adaba" />
            <stop offset=".5" stopColor="#36a387" />
            <stop offset="1" stopColor="#095d51" />
          </linearGradient>
        </defs>
        <g
          stroke="url(#waitlist-mint)"
          strokeLinecap="round"
          strokeDasharray="0 1"
        >
          <circle cx="36" cy="36" r="23" pathLength="22" strokeWidth="2.5" />
          <circle cx="36" cy="36" r="28" pathLength="26" strokeWidth="3.2" />
          <circle cx="36" cy="36" r="33" pathLength="30" strokeWidth="3.8" />
        </g>
      </svg>
      <BrandMark />
    </span>
  );
}
