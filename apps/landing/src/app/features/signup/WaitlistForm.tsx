/*
  Blurbable © 2025–2026 Daniel Zhu

  This file is part of the Blurbable project.
  All rights reserved.

  Proprietary. Reuse requires written permission and credit to
  Blurbable and Daniel Zhu, subject to the terms and exceptions
  in the repository's LICENSE. Credit alone is not permission.
*/

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { Check } from 'lucide-react';
import { siteDetails, waitlistCopy } from '../../siteDetails';
import { WaitlistMark } from './WaitlistMark';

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
    return <SignupForm open={open} onDismiss={onDismiss} />;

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

function SignupForm({
  open,
  onDismiss,
}: {
  open: boolean;
  onDismiss: () => void;
}) {
  const [adult, setAdult] = useState(false);
  const [email, setEmail] = useState('');
  const [emailError, setEmailError] = useState('');
  const [notice, setNotice] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const formHeight = useRef(0);
  const hasEmail = Boolean(email.trim());

  // Let the sheet settle to the receipt's natural height without delaying signup.
  useLayoutEffect(() => {
    const element = panel.current;
    if (
      !open ||
      !submitted ||
      !element ||
      !formHeight.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const resize = element.animate(
      [
        { height: formHeight.current + 'px' },
        { height: element.offsetHeight + 'px' },
      ],
      { duration: 340, easing: 'cubic-bezier(.22, 1, .36, 1)' },
    );
    return () => resize.cancel();
  }, [open, submitted]);

  useEffect(() => {
    if (!open) return;
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, submitted]);

  useEffect(() => {
    if (open && emailError) emailInput.current?.focus();
  }, [open, emailError]);

  useEffect(() => {
    if (open) {
      return () => {
        pending.current?.abort();
        pending.current = null;
      };
    }
    setEmailError('');
    setAdult(false);
    setSubmitted(false);
    setEmail('');
    setSending(false);
    setNotice('');
    setPreview(null);
  }, [open]);

  const submitSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adult || !hasEmail || emailError || submitted || pending.current)
      return;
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
      if (response.ok && result.status === 'joined') {
        if (import.meta.env.DEV)
          setPreview(result.preview?.unsubscribe ?? null);
        if (result.receiptFailed) {
          setNotice(
            'your spot is saved, but we couldn’t confirm email delivery.',
          );
        }
        formHeight.current = panel.current?.offsetHeight ?? 0;
        setSubmitted(true);
        setEmail('');
      } else if (result.error === 'preview_recipient') {
        setEmailError('use the test email set for this preview in vercel.');
      } else if (result.error === 'preview_origin') {
        setNotice(
          'open the latest preview from vercel deployments and try again.',
        );
      } else if (result.error === 'preview_unconfigured') {
        setNotice(
          'preview signup is missing a setting. check the preview variables in vercel.',
        );
      } else if (result.error === 'signup_unavailable') {
        setNotice('we couldn’t add this address. contact us for help.');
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
        setEmailError('check your email address and try again.');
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

  return (
    <div
      className="waitlist-form"
      ref={panel}
      data-state={
        submitted
          ? 'joined'
          : sending
            ? 'sending'
            : hasEmail
              ? 'editing'
              : 'empty'
      }
    >
      <WaitlistMark />
      {submitted ? (
        <div className="waitlist-success">
          <h2 ref={heading} id="join-title" tabIndex={-1}>
            {waitlistCopy.title}
          </h2>
          <p id="join-description">we’ll email your invite.</p>
          {notice && (
            <p className="waitlist-note" role="status">
              {notice}
            </p>
          )}
          <button type="button" className="primary-button" onClick={onDismiss}>
            done
          </button>
          {import.meta.env.DEV && preview && (
            <div className="waitlist-preview-links">
              <a href={preview} target="_blank" rel="noreferrer">
                unsubscribe
              </a>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submitSignup} aria-busy={sending}>
          {/* Keep the spam trap outside the tab order. */}
          <label hidden aria-hidden="true">
            website
            <input
              type="text"
              name="website"
              tabIndex={-1}
              autoComplete="off"
            />
          </label>
          <h2 ref={heading} id="join-title" tabIndex={-1} autoFocus>
            join the waitlist.
          </h2>

          <div className="waitlist-email-field">
            <input
              ref={emailInput}
              id="waitlist-email"
              name="email"
              type="email"
              value={email}
              readOnly={sending}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? 'waitlist-email-error' : undefined}
              onChange={(event) => {
                setEmail(event.target.value);
                if (!event.target.value.trim()) setAdult(false);
                setEmailError('');
                setNotice('');
              }}
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              required
              placeholder=" "
            />
            <label className="waitlist-email-label" htmlFor="waitlist-email">
              email address
            </label>
            {emailError && (
              <p
                id="waitlist-email-error"
                className="waitlist-note"
                role="alert"
              >
                {emailError}
              </p>
            )}
          </div>
          <div className="waitlist-age-slot">
            {hasEmail ? (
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
            ) : (
              <p>we’ll email your free beta invite.</p>
            )}
          </div>
          {notice && (
            <p className="waitlist-note" role="alert">
              {notice}
            </p>
          )}
          <button
            type="submit"
            className="primary-button"
            disabled={sending || !adult || !hasEmail || !!emailError}
            aria-describedby="join-description"
          >
            {sending ? 'joining…' : 'join'}
          </button>
          <p id="join-description" className="waitlist-email-consent">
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
        </form>
      )}
    </div>
  );
}
