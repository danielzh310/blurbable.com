import { transitionContent } from '../../motion';
import { useEffect, useRef, useState } from 'react';
import { siteDetails, waitlistCopy } from '../../siteDetails';
import { WaitlistMark } from './WaitlistMark';
import { retryNotice } from './retryNotice';

// Signed links share the endpoint but must work independently of the
// signup-only browser challenge, even after opening the form in this tab.
const sendEmailAction = globalThis.fetch.bind(globalThis);

export type EmailLink = {
  action: 'confirm' | 'unsubscribe' | 'rejoin';
  token: string;
};

export function EmailAction({ link }: { link: EmailLink }) {
  const [state, setState] = useState<
    'ready' | 'sending' | 'done' | 'expired' | 'error' | 'limited' | 'paused'
  >('ready');
  const confirming = link.action === 'confirm';
  const rejoining = link.action === 'rejoin';
  const [receiptFailed, setReceiptFailed] = useState(false);
  const finished = state === 'done' || state === 'expired';
  const heading = useRef<HTMLHeadingElement>(null);
  const pending = useRef<AbortController | null>(null);
  const [limitMessage, setLimitMessage] = useState('');
  const progress = confirming
    ? 'confirming your email…'
    : rejoining
      ? 'rejoining the waitlist…'
      : 'stopping beta emails…';
  useEffect(() => () => pending.current?.abort(), []);
  let title = confirming ? 'confirm your email.' : 'stop beta emails?';
  let description =
    confirming || rejoining
      ? waitlistCopy.consent
      : 'we’ll remove your request or waitlist entry and stop all beta emails, including updates.';
  if (rejoining) {
    title = 'rejoin the waitlist?';
  }
  if (state === 'expired') {
    title = 'this link isn’t available.';
    description =
      confirming || rejoining
        ? 'this link was used or expired. if you didn’t confirm within 24 hours, request a new link to join.'
        : 'it may have expired or already been used.';
  } else if (state === 'done') {
    title = rejoining
      ? 'you’re back on the waitlist.'
      : confirming
        ? waitlistCopy.title
        : 'you’re unsubscribed.';
    description =
      confirming || rejoining
        ? waitlistCopy.next
        : 'you won’t get any more beta emails.';
  }

  useEffect(() => {
    document.title = title + ' · blurbable';
    // The action button leaves the page once the request is resolved.
    if (finished) heading.current?.focus();
  }, [finished, title]);

  async function submit() {
    // Block a second activation even before React paints the pending state.
    if (pending.current || finished) return;
    const controller = new AbortController();
    pending.current = controller;
    setState('sending');
    try {
      const response = await sendEmailAction('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(
          link.action === 'unsubscribe'
            ? link
            : { ...link, notice: siteDetails.policyEdition },
        ),
        signal: controller.signal,
      });
      if (response.status === 429) {
        setLimitMessage(retryNotice(response));
        setState('limited');
      } else if (response.status === 410) {
        await transitionContent(() => setState('expired'));
      } else {
        const result = await response.json();
        if (response.ok && result.status === 'done') {
          setReceiptFailed(Boolean(result.receiptFailed));
          await transitionContent(() => setState('done'));
        } else if (result.error === 'signup_paused') {
          setState('paused');
        } else {
          setState('error');
        }
      }
    } catch {
      if (!controller.signal.aborted) setState('error');
    } finally {
      pending.current = null;
    }
  }

  return (
    <main className="site-shell email-action">
      <article
        className="waitlist-form"
        data-state={state}
        aria-labelledby="email-title"
      >
        <WaitlistMark />
        <div
          className="email-action-content"
          key={finished ? 'result' : 'request'}
        >
          <h1
            id="email-title"
            ref={heading}
            tabIndex={-1}
            aria-describedby="email-description"
          >
            {title}
          </h1>
          <p id="email-description">{description}</p>
          <span className="sr-only" role="status">
            {state === 'sending' ? progress : ''}
          </span>
          {receiptFailed && (
            <p className="waitlist-note" role="status">
              we couldn’t confirm delivery of your receipt.
            </p>
          )}
          {state === 'limited' && (
            <p className="waitlist-note" role="alert">
              {limitMessage}
            </p>
          )}
          {state === 'paused' && (
            <p className="waitlist-note" role="alert">
              signups are paused. please try again later.
            </p>
          )}
          {state === 'error' && (
            <p className="waitlist-note" role="alert">
              couldn’t save that change. please try again.
            </p>
          )}
          {finished ? (
            (confirming || rejoining) && state === 'expired' ? (
              <a className="primary-button" href="/join">
                request a new link
              </a>
            ) : (
              <a className="primary-button" href="/">
                back to blurbable
              </a>
            )
          ) : (
            <button
              type="button"
              className="primary-button"
              onClick={submit}
              aria-disabled={state === 'sending'}
            >
              {state === 'sending'
                ? progress
                : rejoining
                  ? 'rejoin the waitlist'
                  : confirming
                    ? 'confirm and join'
                    : 'unsubscribe'}
            </button>
          )}
          <div className="email-action-links">
            {!finished && <a href="/">back to blurbable</a>}
            <a href="/contact">contact us</a>
          </div>
        </div>
      </article>
    </main>
  );
}
