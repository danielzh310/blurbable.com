import { createHmac, timingSafeEqual } from 'node:crypto';
import { siteDetails } from '../src/app/siteDetails.js';

type Action = 'confirm' | 'unsubscribe';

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

function actionLink(origin: string, action: Action, id: string) {
  const signature = sign(action + ':' + id);
  // Fragments stay out of HTTP access logs and link scanners can't act via GET.
  return origin + '/#' + action + '/' + id + '.' + signature;
}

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

export function confirmationMail(
  origin: string,
  signupId: string,
  challenge: string,
) {
  const confirm = actionLink(origin, 'confirm', signupId + '.' + challenge);
  const unsubscribe = actionLink(origin, 'unsubscribe', signupId);
  return {
    subject: 'confirm your blurbable beta request',
    text: [
      'confirm your email to join the free blurbable beta waitlist.',
      confirm,
      'this link is valid for up to 24 hours. if you didn’t request this, you can ignore this email.',
      'stop beta emails and remove this request:',
      unsubscribe,
    ].join('\n\n'),
    confirm,
    unsubscribe,
  };
}

export async function sendConfirmation(
  email: string,
  challenge: string,
  message: ReturnType<typeof confirmationMail>,
) {
  const key = process.env.RESEND_API_KEY;
  const from = process.env.WAITLIST_FROM;
  if (!key || !from) throw new Error('Email delivery is not configured');
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: 'Bearer ' + key,
      'Content-Type': 'application/json',
      'Idempotency-Key': 'beta-confirm/' + challenge,
    },
    body: JSON.stringify({
      from,
      to: [email],
      reply_to: siteDetails.contactEmail,
      subject: message.subject,
      text: message.text,
    }),
  });
  if (!response.ok || !(await response.json()).id) {
    throw new Error('Confirmation delivery failed');
  }
}
