import { createHmac, timingSafeEqual } from 'node:crypto';
import { siteDetails } from '../src/app/siteDetails.js';
import { publicOrigin } from './waitlist-config.js';
import {
  renderConfirmation,
  renderReceipt,
  renderRejoin,
} from './waitlist-receipt.js';
import { database } from './waitlist-db.js';

type Action = 'confirm' | 'unsubscribe' | 'rejoin';

function sign(value: string) {
  const secret = process.env.WAITLIST_LINK_SECRET;
  if (!secret || secret.length < 32) throw new Error('Missing link secret');
  return createHmac('sha256', secret).update(value).digest('base64url');
}

// A separate key keeps opt-outs effective across link and rate-limit rotations.
export function addressKey(email: string) {
  const secret = process.env.WAITLIST_SUPPRESSION_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('Missing suppression secret');
  return createHmac('sha256', secret).update(email.toLowerCase()).digest();
}

// Continue honoring confirmation links issued before direct signup.
export function verifyLink(action: Action, token: string) {
  const parts = token.split('.');
  const signature = parts.pop();
  if (!signature || !/^[\w-]{43}$/.test(signature)) return null;
  if (parts.length !== (action === 'confirm' ? 2 : 1)) return null;
  const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/;
  if (!parts.every((part) => uuid.test(part))) return null;
  const expected = sign(action + ':' + parts.join('.'));
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature)))
    return null;
  return { id: parts[0], challenge: parts[1] };
}

function fixtureOrigin(localFixture?: URL) {
  return localFixture &&
    ['localhost', '127.0.0.1'].includes(localFixture.hostname)
    ? localFixture.origin
    : null;
}

export function confirmationMessage(
  id: string,
  challenge: string,
  localFixture?: URL,
) {
  const origin = fixtureOrigin(localFixture) ?? publicOrigin;
  const value = id + '.' + challenge;
  return renderConfirmation(
    origin + '/#confirm/' + value + '.' + sign('confirm:' + value),
    unsubscribeLink(origin, id),
  );
}

function unsubscribeLink(origin: string, id: string) {
  return origin + '/#unsubscribe/' + id + '.' + sign('unsubscribe:' + id);
}

export function rejoinMessage(requestId: string, localFixture?: URL) {
  const origin = fixtureOrigin(localFixture) ?? publicOrigin;
  return renderRejoin(
    origin + '/#rejoin/' + requestId + '.' + sign('rejoin:' + requestId),
  );
}

export function waitlistReceipt(signupId: string, localFixture?: URL) {
  // Preview URLs can include the account owner's name. Preview and production
  // may also use different signing keys, so test mail uses the project inbox.
  const local = fixtureOrigin(localFixture);
  if (!local && process.env.VERCEL_ENV !== 'production') {
    return renderReceipt(
      `mailto:${siteDetails.contactEmail}?subject=unsubscribe`,
    );
  }
  return renderReceipt(unsubscribeLink(local ?? publicOrigin, signupId));
}

export class MailBudgetExceeded extends Error {}

export async function sendWaitlistMail(
  email: string,
  deliveryKey: string,
  message: { subject: string; text: string; html: string },
) {
  const key = process.env.RESEND_API_KEY;
  const sender = process.env.WAITLIST_FROM?.trim();
  const mailbox = sender?.match(/^(?:[^<>\r\n]*<([^<>\s]+)>|([^<>\s]+))$/);
  const address = mailbox?.[1] ?? mailbox?.[2];
  if (!key || !address || !/^[a-z0-9._+-]+@[a-z0-9.-]+$/i.test(address))
    throw new Error('Email delivery is not configured');
  // Reserve immediately before every provider call, including retries and receipts.
  const budget = await database().query<{ allowed: boolean }>(
    'select waitlist_private.reserve_email() as allowed',
  );
  if (budget.rows[0]?.allowed !== true) throw new MailBudgetExceeded();
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
      'Idempotency-Key': deliveryKey,
    },
    body: JSON.stringify({
      from: `blurbable <${address}>`,
      to: [email],
      reply_to: siteDetails.contactEmail,
      subject: message.subject,
      text: message.text,
      html: message.html,
    }),
  });
  if (!response.ok || !(await response.json()).id) {
    throw new Error('Waitlist email delivery failed');
  }
}
