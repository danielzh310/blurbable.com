/*
  Blurbable © 2025–2026 Daniel Zhu

  This file is part of the Blurbable project.
  All rights reserved.

  Proprietary. Reuse requires written permission and credit to
  Blurbable and Daniel Zhu, subject to the terms and exceptions
  in the repository's LICENSE. Credit alone is not permission.
*/

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check } from 'lucide-react';
import { siteDetails } from '../../siteDetails';
import { BrandMark } from '../../shell/BrandMark';

/** Local form review only. Production stays paused until collection is ready. */
export function WaitlistForm({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  if (import.meta.env.DEV)
    return <WaitlistPreview open={open} onDismiss={onDismiss} />;

  return (
    <div className="signup-paused">
      <h2 id="join-title" tabIndex={-1} autoFocus>
        signups are paused.
      </h2>
      <p id="join-description">
        we’re getting things ready. you can still try the demo.
      </p>
      <button type="button" className="primary-button" onClick={onDismiss}>
        got it
      </button>
    </div>
  );
}

function WaitlistPreview({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  const [adult, setAdult] = useState(false);
  const [confirmAge, setConfirmAge] = useState(false);
  const [email, setEmail] = useState('');
  const [unavailable, setUnavailable] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, confirmAge]);

  useEffect(() => {
    if (open) return;
    setConfirmAge(false);
    setAdult(false);
    setUnavailable(false);
  }, [open]);

  const submitSignup = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!confirmAge) {
      setAdult(false);
      setConfirmAge(true);
      return;
    }
    // The eventual API must independently validate eligibility and consent.
    if (!adult) return;
    // Never fetch, persist, or claim registration while there is no backend.
    setUnavailable(true);
  };

  return (
    <form
      className={`waitlist-form${confirmAge ? ' is-confirming-age' : ''}`}
      onSubmit={submitSignup}
      onChange={() => setUnavailable(false)}
    >
      <header className="waitlist-heading">
        <span className="waitlist-mark" aria-hidden="true">
          <BrandMark />
        </span>
        <h2 ref={heading} id="join-title" tabIndex={-1} autoFocus>
          {confirmAge ? 'confirm your age.' : 'join the beta.'}
        </h2>
        <p id="join-description">
          {confirmAge
            ? 'the beta is for adults.'
            : 'we’ll email you when it’s ready.'}
        </p>
      </header>

      {!confirmAge ? (
        <div className="waitlist-email-field">
          <label className="waitlist-email-label" htmlFor="waitlist-email">
            email address
          </label>
          <input
            id="waitlist-email"
            name="email"
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            autoComplete="email"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            required
            placeholder="you@example.com"
          />
        </div>
      ) : (
        <label className="waitlist-age-confirm">
          <input
            type="checkbox"
            name="adult"
            checked={adult}
            onChange={(event) => setAdult(event.target.checked)}
            required
          />
          <span className="waitlist-age-check" aria-hidden="true">
            <Check size={14} strokeWidth={2.25} />
          </span>
          <span>i’m {siteDetails.minimumAge} or older.</span>
        </label>
      )}
      <button
        type="submit"
        className="primary-button"
        disabled={confirmAge && !adult}
        aria-describedby="waitlist-email-consent"
      >
        {confirmAge ? 'confirm' : 'join'}
      </button>
      {confirmAge && (
        <button
          type="button"
          className="waitlist-edit-email text-link"
          onClick={() => {
            setConfirmAge(false);
            setAdult(false);
            setUnavailable(false);
          }}
        >
          edit email
        </button>
      )}
      <p id="waitlist-email-consent" className="waitlist-email-consent">
        join for beta emails. unsubscribe anytime.
      </p>
      <p className="waitlist-privacy">
        by joining, you agree to our{' '}
        <a className="text-link" href="#terms" onClick={onDismiss}>
          terms
        </a>
        . read our{' '}
        <a className="text-link" href="#privacy" onClick={onDismiss}>
          privacy policy
        </a>
        .
      </p>
      {unavailable && (
        <p className="waitlist-note" role="alert">
          signups aren’t open yet. please check back soon.
        </p>
      )}
    </form>
  );
}
