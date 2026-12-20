import { useState } from 'react';
import { BrandMark } from '../../shell/BrandMark';
import { waitlistCopy } from '../../siteDetails';

export type EmailLink = { action: 'confirm' | 'unsubscribe'; token: string };

export function EmailAction({ link }: { link: EmailLink }) {
  const [state, setState] = useState<
    'ready' | 'sending' | 'done' | 'expired' | 'error'
  >('ready');
  const confirming = link.action === 'confirm';
  const finished = state === 'done' || state === 'expired';
  let title = confirming ? 'confirm your email.' : 'stop beta emails?';
  let description = confirming
    ? 'join the blurbable waitlist for beta emails. you can unsubscribe anytime.'
    : 'we’ll remove your address from the waitlist and stop beta emails.';
  if (state === 'expired') {
    title = 'link unavailable.';
    description = 'this link is invalid, expired or already used.';
  } else if (state === 'done') {
    title = confirming ? waitlistCopy.title : 'you’re unsubscribed.';
    description = confirming
      ? waitlistCopy.next
      : 'beta emails have been stopped.';
  }

  async function submit() {
    if (state === 'sending' || finished) return;
    setState('sending');
    try {
      const response = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(link),
      });
      if (response.status === 410) {
        setState('expired');
      } else if (response.ok && (await response.json()).status === 'done') {
        setState('done');
      } else {
        setState('error');
      }
    } catch {
      setState('error');
    }
  }

  return (
    <main className="email-action">
      <article aria-labelledby="email-title">
        <span className="waitlist-mark" aria-hidden="true">
          <BrandMark />
        </span>
        <div role="status" aria-live="polite">
          <h1 id="email-title">{title}</h1>
          <p>{description}</p>
          {state === 'error' && (
            <p>couldn’t save that change. please try again.</p>
          )}
        </div>
        {!finished && (
          <button
            type="button"
            className="primary-button"
            onClick={submit}
            disabled={state === 'sending'}
          >
            {state === 'sending'
              ? 'saving…'
              : confirming
                ? 'confirm email'
                : 'unsubscribe'}
          </button>
        )}
        <div className="waitlist-preview-links">
          <a href="#home">back to blurbable</a>
          <a href="#contact">contact us</a>
        </div>
      </article>
    </main>
  );
}
