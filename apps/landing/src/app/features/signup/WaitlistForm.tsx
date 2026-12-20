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

/** The API independently enforces the allowed origin, mode and recipient. */
export function WaitlistForm({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  if (
    import.meta.env.DEV ||
    import.meta.env.WAITLIST_MODE === 'open' ||
    import.meta.env.WAITLIST_MODE === 'verify'
  )
    return <SignupSteps open={open} onDismiss={onDismiss} />;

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

function SignupSteps({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  const [adult, setAdult] = useState(false);
  const [confirmAge, setConfirmAge] = useState(false);
  const [email, setEmail] = useState('');
  const [notice, setNotice] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [preview, setPreview] = useState<{
    confirm: string;
    unsubscribe: string;
  } | null>(null);
  const [sending, setSending] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, confirmAge, submitted]);

  useEffect(() => {
    if (open) {
      return () => {
        pending.current?.abort();
        pending.current = null;
      };
    }
    setConfirmAge(false);
    setAdult(false);
    setSubmitted(false);
    setEmail('');
    setSending(false);
    setNotice('');
    setPreview(null);
  }, [open]);

  const submitSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!confirmAge) {
      setAdult(false);
      setConfirmAge(true);
      return;
    }
    if (!adult || submitted || pending.current) return;
    const controller = new AbortController();
    pending.current = controller;
    setSending(true);
    setNotice('');
    setPreview(null);
    const failure = 'couldn’t reach signup. please try again.';
    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim(),
          adult,
          betaEmails: true,
          website: new FormData(event.currentTarget).get('website'),
        }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (response.status === 202 && result.status === 'pending') {
        if (import.meta.env.DEV && result.preview) {
          setPreview(result.preview);
          setNotice('test signup received. no email was sent.');
        } else {
          setSubmitted(true);
          setEmail('');
        }
      } else if (result.error === 'preview_recipient') {
        setConfirmAge(false);
        setAdult(false);
        setNotice('this preview only accepts the test email set in vercel.');
      } else if (result.error === 'preview_origin') {
        setNotice(
          'open the latest preview from vercel deployments and try again.',
        );
      } else if (result.error === 'preview_unconfigured') {
        setNotice(
          'preview signup is missing a setting. check the preview variables in vercel.',
        );
      } else if (result.error === 'delivery_unavailable') {
        setNotice('couldn’t deliver the confirmation. please try again.');
      } else if (response.status === 429) {
        const minutes = Math.max(
          1,
          Math.ceil(Number(response.headers.get('Retry-After')) / 60),
        );
        setNotice(
          `too many attempts. try again in ${minutes} ${minutes === 1 ? 'minute' : 'minutes'}.`,
        );
      } else if (result.error === 'signup_paused') {
        setNotice('signups aren’t open yet. please check back soon.');
      } else if (result.error === 'storage_unavailable') {
        setNotice('couldn’t save your request. please try again later.');
      } else if (result.error === 'invalid_email') {
        setConfirmAge(false);
        setAdult(false);
        setNotice('check your email address and try again.');
      } else {
        setNotice(failure);
      }
    } catch {
      if (!controller.signal.aborted) setNotice(failure);
    } finally {
      if (pending.current === controller) {
        pending.current = null;
        setSending(false);
      }
    }
  };

  if (submitted) {
    return (
      <div className="waitlist-form waitlist-heading">
        <span className="waitlist-mark" aria-hidden="true">
          <BrandMark />
        </span>
        <h2 ref={heading} id="join-title" tabIndex={-1}>
          check your inbox.
        </h2>
        <p id="join-description">
          if this is a new request, follow the link in your email to join the
          waitlist. it’s valid for up to 24 hours.
        </p>
        <button type="button" className="primary-button" onClick={onDismiss}>
          done
        </button>
      </div>
    );
  }

  return (
    <form
      className={`waitlist-form${confirmAge ? ' is-confirming-age' : ''}`}
      onSubmit={submitSignup}
      onChange={() => {
        setNotice('');
        setPreview(null);
      }}
      aria-busy={sending}
    >
      {/* Keep the decoy mounted across both steps and outside the tab order. */}
      <label hidden aria-hidden="true">
        website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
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
            disabled={sending}
            onChange={(event) => setAdult(event.target.checked)}
            required
          />
          <span className="waitlist-age-check" aria-hidden="true">
            <Check size={14} strokeWidth={2.25} />
          </span>
          <span>i’m {siteDetails.minimumAge} or older.</span>
        </label>
      )}
      {notice && !preview && (
        <p className="waitlist-note" role="alert">
          {notice}
        </p>
      )}
      <button
        type="submit"
        className="primary-button"
        disabled={sending || (confirmAge && !adult)}
        aria-describedby="waitlist-email-consent"
      >
        {sending ? 'sending…' : confirmAge ? 'confirm' : 'join'}
      </button>
      {confirmAge && (
        <button
          type="button"
          className="waitlist-edit-email text-link"
          disabled={sending}
          onClick={() => {
            setConfirmAge(false);
            setAdult(false);
            setNotice('');
            setPreview(null);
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
      {notice && preview && (
        <p className="waitlist-note" role="status">
          {notice}
        </p>
      )}
      {import.meta.env.DEV && preview && (
        <div className="waitlist-preview-links">
          <a href={preview.confirm} target="_blank" rel="noreferrer">
            confirm email
          </a>
          <a href={preview.unsubscribe} target="_blank" rel="noreferrer">
            unsubscribe
          </a>
        </div>
      )}
    </form>
  );
}
