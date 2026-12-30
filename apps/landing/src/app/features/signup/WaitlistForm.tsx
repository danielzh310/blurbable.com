/*
  Blurbable © 2025–2027

  This file is part of the Blurbable project.
  All rights reserved.

  Proprietary. Reuse requires written permission and credit to
  Blurbable, subject to the terms and exceptions
  in the repository's LICENSE. Credit alone is not permission.
*/

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { initBotId } from 'botid/client/core';
import { isEmail } from '../../../../shared/email';
import { retryNotice } from './retryNotice';
import { Check } from 'lucide-react';
import { siteDetails, waitlistCopy } from '../../siteDetails';
import { WaitlistMark } from './WaitlistMark';

type Receipt = 'test_sent' | 'check_email';

let protectedSignup = false;
function protectSignup() {
  if (protectedSignup || import.meta.env.WAITLIST_MODE !== 'open') return;
  initBotId({
    protect: [
      {
        path: '/api/waitlist',
        method: 'POST',
        advancedOptions: { checkLevel: 'basic' },
      },
    ],
  });
  protectedSignup = true;
}

// Preserve the mailbox, including plus tags. Only normalize the domain.
function cleanEmail(value: string) {
  return value
    .trim()
    .replace(/\s*@\s*/g, '@')
    .replace(/@[^@]+$/, (domain) => domain.toLowerCase());
}

function checkEmail(value: string) {
  if (!value.includes('@'))
    return 'include @ and a domain, like you@example.com.';
  if (isEmail(value)) return '';
  return 'check the address for spaces or missing parts, like you@example.com.';
}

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
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const hasEmail = Boolean(email.trim());
  const previousHeight = useRef(0);
  const surface = useRef<HTMLDivElement>(null);

  // Let the bubble stay in place within the form while the card contracts.
  function showReceipt(result: Receipt) {
    previousHeight.current = surface.current?.offsetHeight ?? 0;
    setReceipt(result);
    setEmail('');
  }

  useLayoutEffect(() => {
    const node = surface.current;
    if (
      !node ||
      !receipt ||
      !previousHeight.current ||
      matchMedia('(prefers-reduced-motion: reduce)').matches
    )
      return;
    const resize = node.animate(
      [
        { height: previousHeight.current + 'px' },
        { height: node.offsetHeight + 'px' },
      ],
      { duration: 220, easing: 'ease-in-out' },
    );
    return () => resize.cancel();
  }, [receipt]);

  useEffect(() => {
    if (!open) return;
    protectSignup();
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, receipt]);

  useEffect(() => {
    if (open) {
      return () => {
        pending.current?.abort();
        pending.current = null;
      };
    }
    // Keep the receipt visible while the native dialog fades out.
    const dialog = heading.current?.closest('dialog');
    const clear = () => {
      setEmailError('');
      setAdult(false);
      setReceipt(null);
      setEmail('');
      setSending(false);
      setNotice('');
      setPreview(null);
    };
    const animations = dialog?.getAnimations() ?? [];
    if (!animations.length) return clear();
    let waiting = true;
    void Promise.allSettled(
      animations.map((animation) => animation.finished),
    ).then(() => {
      if (waiting) clear();
      waiting = false;
    });
    // An immediate reopen must start with a fresh form as well.
    return () => {
      if (waiting) clear();
      waiting = false;
    };
  }, [open]);

  const submitSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adult || !hasEmail || emailError || receipt || pending.current) return;
    const address = cleanEmail(email);
    setEmail(address);
    const issue = checkEmail(address);
    if (issue) {
      setEmailError(issue);
      emailInput.current?.focus();
      return;
    }
    const controller = new AbortController();
    pending.current = controller;
    setSending(true);
    setNotice('');
    setPreview(null);
    const failure = 'couldn’t reach signup. please try again.';
    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Waitlist-Notice': 'verification-reminder-v1',
        },
        body: JSON.stringify({
          email: address,
          adult,
          betaEmails: true,
          website: new FormData(event.currentTarget).get('website'),
        }),
        signal: controller.signal,
      });
      if (response.status === 429) {
        if (!controller.signal.aborted) setNotice(retryNotice(response));
        return;
      }
      const result = await response.json();
      if (controller.signal.aborted) return;
      if (response.ok && result.status === 'check_email') {
        if (import.meta.env.DEV)
          setPreview(result.preview?.confirm ?? result.preview?.rejoin ?? null);
        showReceipt('check_email');
      } else if (response.ok && result.status === 'test_sent') {
        showReceipt('test_sent');
      } else if (result.error === 'us_only') {
        setNotice('we can only accept signups from u.s. networks right now.');
      } else if (result.error === 'check_required') {
        setNotice('we couldn’t verify your browser. refresh and try again.');
      } else if (result.error === 'check_unavailable') {
        setNotice('our signup check is unavailable. please try again later.');
      } else if (result.error === 'email_limit') {
        setNotice('we hit our daily email limit. please try again tomorrow.');
      } else if (result.error === 'verification_failed') {
        setNotice('we couldn’t send the link. please try again.');
      } else if (
        import.meta.env.WAITLIST_MODE === 'verify' &&
        result.error === 'preview_recipient'
      ) {
        setEmailError('use the designated test email for this preview.');
      } else if (
        import.meta.env.WAITLIST_MODE === 'verify' &&
        (result.error === 'preview_origin' ||
          result.error === 'preview_unconfigured')
      ) {
        setNotice('signup is unavailable in this preview.');
      } else if (result.error === 'signup_unavailable') {
        setNotice('we couldn’t add this address. contact us for help.');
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
      ref={surface}
      className="waitlist-form"
      data-state={
        receipt
          ? 'joined'
          : sending
            ? 'sending'
            : hasEmail
              ? 'editing'
              : 'empty'
      }
    >
      <WaitlistMark />
      <span className="sr-only" role="status">
        {sending ? 'requesting a link…' : ''}
      </span>
      {receipt ? (
        <div className="waitlist-success">
          <h2 ref={heading} id="join-title" tabIndex={-1}>
            {receipt === 'test_sent' ? 'test email sent.' : 'check your inbox.'}
          </h2>
          <p id="join-description">
            {receipt === 'test_sent'
              ? 'this test leaves the waitlist unchanged.'
              : 'open the link in your email and confirm within 24 hours to join. already confirmed? you’re all set.'}
          </p>
          <button type="button" className="primary-button" onClick={onDismiss}>
            done
          </button>
          {import.meta.env.DEV && preview && (
            <div className="waitlist-preview-links">
              <a href={preview} target="_blank" rel="noreferrer">
                open confirmation page
              </a>
            </div>
          )}
        </div>
      ) : (
        <form onSubmit={submitSignup} aria-busy={sending} noValidate>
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
          <p id="join-description" className="waitlist-region">
            currently available in the u.s. only.
          </p>

          <div className="waitlist-email-field">
            <input
              ref={emailInput}
              id="waitlist-email"
              name="email"
              type="email"
              inputMode="email"
              enterKeyHint={adult ? 'send' : 'next'}
              onKeyDown={(event) => {
                if (
                  event.key !== 'Enter' ||
                  event.nativeEvent.isComposing ||
                  adult
                )
                  return;
                event.preventDefault();
                const issue = checkEmail(cleanEmail(event.currentTarget.value));
                if (issue) setEmailError(issue);
                else
                  event.currentTarget.form
                    ?.querySelector<HTMLInputElement>('input[name="adult"]')
                    ?.focus();
              }}
              value={email}
              readOnly={sending}
              aria-invalid={emailError ? true : undefined}
              aria-describedby={emailError ? 'waitlist-email-error' : undefined}
              onBlur={(event) => {
                const value = cleanEmail(event.currentTarget.value);
                setEmail(value);
                if (!emailError && value) setEmailError(checkEmail(value));
              }}
              onChange={(event) => {
                setEmail(event.target.value);
                if (!event.target.value.trim()) setAdult(false);
                if (emailError) {
                  const value = cleanEmail(event.target.value);
                  setEmailError(value ? checkEmail(value) : '');
                }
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
              <p>confirm by email to join.</p>
            )}
          </div>
          {emailError && (
            <p id="waitlist-email-error" className="waitlist-note" role="alert">
              {emailError}
            </p>
          )}
          {notice && (
            <p className="waitlist-note" role="alert">
              {notice}
            </p>
          )}
          <button
            type="submit"
            className="primary-button"
            disabled={!adult || !hasEmail || !!emailError}
            aria-disabled={sending || undefined}
            aria-describedby="waitlist-consent"
          >
            {sending ? 'requesting your link…' : 'send confirmation link'}
          </button>
          <p id="waitlist-consent" className="waitlist-email-consent">
            we’ll send a link and one reminder if needed. {waitlistCopy.consent}
          </p>
          <p className="waitlist-privacy">
            by joining, you agree to our{' '}
            <a
              className="text-link"
              href="/terms"
              target="_blank"
              rel="noopener"
            >
              terms<span className="sr-only"> (opens in a new tab)</span>
            </a>
            . read our{' '}
            <a
              className="text-link"
              href="/privacy"
              target="_blank"
              rel="noopener"
            >
              privacy policy
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
            .
          </p>
        </form>
      )}
    </div>
  );
}
