import { createHmac, timingSafeEqual } from 'node:crypto';
import { siteDetails, waitlistCopy } from '../src/app/siteDetails.js';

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

export function waitlistReceipt(origin: string, signupId: string) {
  const signature = sign('unsubscribe:' + signupId);
  const unsubscribe = origin + '/#unsubscribe/' + signupId + '.' + signature;
  return {
    subject: 'you’re on the blurbable beta waitlist',
    text: [
      'you’re on the blurbable beta waitlist. there’s nothing else to do for now.',
      waitlistCopy.next,
      'didn’t sign up or changed your mind? unsubscribe to leave the waitlist.',
      unsubscribe,
    ].join('\n\n'),
    unsubscribe,
  };
}

export async function sendReceipt(
  email: string,
  signupId: string,
  message: ReturnType<typeof waitlistReceipt>,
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
      'Idempotency-Key': 'beta-receipt/' + signupId,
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
    throw new Error('Receipt delivery failed');
  }
}
