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

type Receipt = 'joined' | 'already_joined' | 'check_email';

// Start with the request. Keep the enlarged mark centered for the last
// part of the animation, then hold it there until the server responds.
function expandMark(panel: HTMLDivElement | null) {
  const mark = panel?.querySelector<HTMLElement>('.waitlist-emblem');
  if (
    !panel ||
    !mark?.animate ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
    return;

  const dialog = panel.closest('dialog');
  if (!dialog) return;
  dialog.scrollTop = 0;
  const offset =
    dialog.clientHeight / 2 - mark.offsetTop - mark.offsetHeight / 2;
  const centered = `translateY(${offset}px) scale(2.25)`;
  return mark.animate(
    [
      { transform: 'none', easing: 'cubic-bezier(.4, 0, .2, 1)' },
      { transform: centered, offset: 0.58 },
      { transform: centered },
    ],
    { duration: 1700, fill: 'forwards' },
  );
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
  const [settling, setSettling] = useState(false);
  const [preview, setPreview] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const pending = useRef<AbortController | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const emailInput = useRef<HTMLInputElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const markMotion = useRef<Animation>();
  const formHeight = useRef(0);
  // A previous join can change in another tab. Always ask the server first.
  const joinedHere = useRef(new Set<string>());
  const hasEmail = Boolean(email.trim());

  // Move the mark and resize the sheet together. Only reveal the receipt
  // once both animations have finished, even on a slow device.
  useLayoutEffect(() => {
    const element = panel.current;
    const mark = element?.querySelector<HTMLElement>('.waitlist-emblem');
    if (!open || !receipt || !settling) return;
    if (
      !mark?.animate ||
      !element?.animate ||
      !formHeight.current ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      markMotion.current?.cancel();
      setSettling(false);
      return;
    }
    const from = getComputedStyle(mark).transform;
    markMotion.current?.cancel();
    const timing = { duration: 820, easing: 'cubic-bezier(.35, 0, .2, 1)' };
    const returnMark = mark.animate(
      [{ transform: from }, { transform: 'none' }],
      timing,
    );
    const resize = element.animate(
      [
        { height: formHeight.current + 'px' },
        { height: element.offsetHeight + 'px' },
      ],
      timing,
    );
    let active = true;
    Promise.allSettled([returnMark.finished, resize.finished]).then(() => {
      if (active) setSettling(false);
    });
    return () => {
      active = false;
      returnMark.cancel();
      resize.cancel();
    };
  }, [open, receipt, settling]);

  useEffect(() => {
    if (!open || settling) return;
    const frame = requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true });
    });
    return () => cancelAnimationFrame(frame);
  }, [open, receipt, settling]);

  useEffect(() => {
    if (open && emailError) emailInput.current?.focus();
  }, [open, emailError]);

  useEffect(() => {
    if (open) {
      return () => {
        pending.current?.abort();
        pending.current = null;
        markMotion.current?.cancel();
        markMotion.current = undefined;
      };
    }
    setEmailError('');
    setAdult(false);
    setReceipt(null);
    setSettling(false);
    setEmail('');
    setSending(false);
    setNotice('');
    setPreview(null);
  }, [open]);

  const submitSignup = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!adult || !hasEmail || emailError || receipt || pending.current) return;
    const address = email.trim().toLowerCase();
    const controller = new AbortController();
    pending.current = controller;
    setSending(true);
    setNotice('');
    setPreview(null);
    markMotion.current?.cancel();
    let showReceipt = false;
    const failure = 'couldn’t reach signup. please try again.';
    try {
      const expansion = expandMark(panel.current);
      markMotion.current = expansion;
      const expanded = expansion?.finished.catch(() => undefined);

      // Keep the same transition for new, repeat and returning visitors.
      const reveal = async (outcome: Receipt, deliveryFailed = false) => {
        if (outcome === 'check_email') joinedHere.current.delete(address);
        else if (!deliveryFailed) joinedHere.current.add(address);
        await expanded;
        if (controller.signal.aborted) return;
        if (deliveryFailed) {
          setNotice(
            'your spot is saved, but we couldn’t confirm email delivery.',
          );
        }
        formHeight.current = panel.current?.offsetHeight ?? 0;
        setSettling(Boolean(expansion));
        showReceipt = true;
        setReceipt(outcome);
        setEmail('');
      };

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
        await reveal(
          joinedHere.current.has(address) ? 'already_joined' : 'joined',
          result.receiptFailed,
        );
      } else if (response.ok && result.status === 'check_email') {
        if (import.meta.env.DEV) setPreview(result.preview?.rejoin ?? null);
        await reveal('check_email');
      } else if (result.error === 'verification_failed') {
        setNotice('we couldn’t send the link. please try again.');
      } else if (result.error === 'already_joined') {
        await reveal('already_joined');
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
        if (!showReceipt) markMotion.current?.cancel();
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
        settling
          ? 'settling'
          : receipt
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
        {sending || settling ? 'joining the waitlist…' : ''}
      </span>
      {receipt ? (
        <div className="waitlist-success">
          <h2 ref={heading} id="join-title" tabIndex={-1}>
            {receipt === 'check_email'
              ? 'check your inbox.'
              : receipt === 'already_joined'
                ? 'you’re already on the waitlist.'
                : waitlistCopy.title}
          </h2>
          <p id="join-description">
            {receipt === 'check_email'
              ? 'use the link in your email to rejoin within 24 hours.'
              : waitlistCopy.next}
          </p>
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
                {receipt === 'check_email' ? 'review request' : 'unsubscribe'}
              </a>
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={submitSignup}
          aria-busy={sending}
          ref={(element) => {
            if (element) element.inert = sending;
          }}
        >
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
