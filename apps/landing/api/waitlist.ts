import { checkBotId } from 'botid/server';
import { isEmail } from '../shared/email.js';
import {
  applyEmailAction,
  reserveLinkAttempt,
  reservePreview,
  joinWaitlist,
  recordReceipt,
  recordVerification,
} from '../server/waitlist-store.js';
import {
  confirmationMessage,
  MailBudgetExceeded,
  waitlistReceipt,
  rejoinMessage,
  sendWaitlistMail,
} from '../server/waitlist-mail.js';
import { renderPreview } from '../server/waitlist-receipt.js';
import { acceptsOrigin, deploymentMode } from '../server/waitlist-config.js';

// Same-origin Vercel Function. The browser can request beta emails only after
// the visitor confirms the adult declaration.
const maxBodyBytes = 1024;

function reply(status: number, error: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (status === 405) headers.set('Allow', 'POST');
  return Response.json({ error }, { status, headers });
}

function rateLimited(seconds: number) {
  console.info('waitlist.rate_limited');
  const response = reply(429, 'rate_limited');
  response.headers.set('Retry-After', String(seconds));
  return response;
}

// Production only. Vercel supplies the country and validates the browser
// challenge. Reject before opening a database connection or sending mail.
// Log fixed reasons only, never request details or vendor error objects.
async function screenSignup(request: Request) {
  const country = request.headers.get('x-vercel-ip-country');
  if (country !== 'US') {
    console.info(
      country ? 'waitlist.region_blocked' : 'waitlist.region_unknown',
    );
    return reply(403, 'us_only');
  }
  if (!request.headers.has('x-is-human')) {
    console.info('waitlist.challenge_missing');
    return reply(403, 'check_required');
  }
  try {
    const verdict = await checkBotId({
      developmentOptions: { isDevelopment: false },
      advancedOptions: { checkLevel: 'basic' },
    });
    if (
      verdict.isBot === false &&
      verdict.isHuman &&
      !verdict.isVerifiedBot &&
      !verdict.bypassed
    )
      return;
    console.info('waitlist.bot_blocked');
    return reply(403, 'check_required');
  } catch {
    console.warn('waitlist.check_unavailable');
    return reply(503, 'check_unavailable');
  }
}

async function handleWaitlist(request: Request): Promise<Response> {
  if (request.method !== 'POST') return reply(405, 'method_not_allowed');
  if (request.headers.get('origin') !== new URL(request.url).origin) {
    return reply(403, 'invalid_origin');
  }
  const type = request.headers.get('content-type')?.split(';')[0].trim();
  if (type?.toLowerCase() !== 'application/json')
    return reply(415, 'json_required');
  if (!request.body) return reply(400, 'invalid_request');

  // Bound the actual stream even when the client omits Content-Length.
  const reader = request.body.getReader();
  const buffer = new Uint8Array(maxBodyBytes);
  let size = 0;
  let data: unknown;
  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      if (size + value.length > maxBodyBytes) {
        await reader.cancel();
        return reply(413, 'request_too_large');
      }
      buffer.set(value, size);
      size += value.length;
    }
    const decoder = new TextDecoder('utf-8', { fatal: true });
    data = JSON.parse(decoder.decode(buffer.subarray(0, size)));
  } catch {
    return reply(400, 'invalid_request');
  }

  if (!data || typeof data !== 'object') return reply(400, 'invalid_request');
  const url = new URL(request.url);
  const localTest =
    process.env.WAITLIST_TEST_MODE === '1' &&
    ['127.0.0.1', 'localhost'].includes(url.hostname) &&
    !process.env.VERCEL &&
    process.env.NODE_ENV !== 'production';

  // Link actions stay independent of new registrations so an opt-out still
  // works if intake is paused. Only an explicit POST consumes a link.
  if ('action' in data) {
    if (
      (data.action !== 'confirm' &&
        data.action !== 'unsubscribe' &&
        data.action !== 'rejoin') ||
      !('token' in data) ||
      typeof data.token !== 'string' ||
      Object.keys(data).length !== 2
    )
      return reply(400, 'invalid_request');
    if (!localTest && !acceptsOrigin(url.origin)) {
      return reply(403, 'invalid_origin');
    }
    try {
      if (
        data.action !== 'unsubscribe' &&
        !localTest &&
        deploymentMode() !== 'open'
      )
        return reply(503, 'signup_paused');
      const retry = await reserveLinkAttempt(request, data.action);
      if (retry > 0) return rateLimited(retry);

      const result = await applyEmailAction(data.action, data.token);
      if (!result) return reply(410, 'link_unavailable');
      const headers = { 'Cache-Control': 'no-store' };
      if (result === true)
        return Response.json({ status: 'done' }, { headers });

      const fixture =
        localTest && result.recipient.toLowerCase().endsWith('@example.com');
      const receipt = waitlistReceipt(
        result.signup_id,
        fixture ? url : undefined,
      );
      const receiptFailed =
        !fixture &&
        !(await deliverReceipt(result.recipient, result.signup_id, receipt));
      return Response.json(
        {
          status: 'done',
          preview: fixture ? receipt : undefined,
          receiptFailed: receiptFailed || undefined,
        },
        { headers },
      );
    } catch {
      return reply(503, 'storage_unavailable');
    }
  }
  if (
    Object.keys(data).some(
      (key) => !['email', 'adult', 'betaEmails', 'website'].includes(key),
    ) ||
    !('email' in data) ||
    !('adult' in data) ||
    !('betaEmails' in data)
  ) {
    return reply(400, 'invalid_request');
  }
  if (data.adult !== true || data.betaEmails !== true) {
    return reply(422, 'confirmation_required');
  }
  if (!isEmail(data.email)) return reply(422, 'invalid_email');

  // Local fixtures are the only requests allowed to receive links directly.
  const preview =
    localTest && data.email.toLowerCase().endsWith('@example.com');
  const mode = localTest ? 'verify' : deploymentMode();
  const onPreview = process.env.VERCEL_ENV === 'preview';
  if (mode === 'paused') {
    return reply(503, onPreview ? 'preview_unconfigured' : 'signup_paused');
  }
  if (!localTest && !acceptsOrigin(url.origin)) {
    return onPreview
      ? reply(403, 'preview_origin')
      : reply(503, 'signup_paused');
  }
  let email = data.email;
  if (mode === 'verify' && !preview) {
    const inbox = process.env.WAITLIST_TEST_RECIPIENT?.trim();
    if (!isEmail(inbox)) {
      return reply(503, onPreview ? 'preview_unconfigured' : 'signup_paused');
    }
    if (email.toLowerCase() !== inbox.toLowerCase()) {
      return onPreview
        ? reply(422, 'preview_recipient')
        : reply(503, 'signup_paused');
    }
    // Always send to the configured spelling of the one allowed address.
    email = inbox;
  }

  if ('website' in data && data.website !== '') {
    console.info('waitlist.trap_blocked');
    return reply(422, 'signup_unavailable');
  }

  if (mode === 'open') {
    const rejection = await screenSignup(request);
    if (rejection) return rejection;
  }

  if (
    (process.env.WAITLIST_LINK_SECRET?.length ?? 0) < 32 ||
    (!preview && (!process.env.RESEND_API_KEY || !process.env.WAITLIST_FROM))
  ) {
    return reply(503, 'signup_paused');
  }

  try {
    if (mode === 'verify' && !preview) {
      const { retry, key } = await reservePreview(request, email);
      if (retry > 0) return rateLimited(retry);
      await sendWaitlistMail(email, 'beta-test/' + key, renderPreview());
      return Response.json(
        { status: 'test_sent' },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }

    const signup = await joinWaitlist(request, email);
    if (signup.retry_after > 0) return rateLimited(signup.retry_after);
    if (signup.outcome === 'closed') return reply(503, 'signup_paused');
    if (signup.outcome === 'budget') return reply(503, 'email_limit');

    // Repeated and confirmed addresses receive the same public acknowledgement.
    const { request_id: id, recipient, challenge_id: challenge } = signup;
    let message;
    if (id && recipient) {
      const local = preview ? url : undefined;
      if (signup.outcome === 'confirm' && challenge) {
        message = confirmationMessage(id, challenge, local);
      } else if (signup.outcome === 'rejoin') {
        message = rejoinMessage(id, local);
      } else {
        return reply(503, 'storage_unavailable');
      }
      if (!preview) {
        const deliveryKey = challenge
          ? 'beta-confirm/' + challenge
          : 'beta-rejoin/' + id;
        await sendWaitlistMail(recipient, deliveryKey, message);
        await recordVerification(id, challenge);
      }
    }
    return Response.json(
      { status: 'check_email', preview: preview ? message : undefined },
      { headers: { 'Cache-Control': 'no-store' } },
    );
  } catch (error) {
    if (error instanceof MailBudgetExceeded) return reply(503, 'email_limit');
    // Database errors can include addresses or credentials.
    return reply(503, 'verification_failed');
  }
}

// Membership is already durable. A delivery outage must not undo it.
async function deliverReceipt(
  email: string,
  id: string,
  receipt: ReturnType<typeof waitlistReceipt>,
) {
  try {
    await sendWaitlistMail(email, 'beta-receipt/' + id, receipt);
    await recordReceipt(id);
    return true;
  } catch {
    console.error('Waitlist receipt delivery or recording failed');
    return false;
  }
}

export default { fetch: handleWaitlist };
