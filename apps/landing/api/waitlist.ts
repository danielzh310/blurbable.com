import {
  applyEmailAction,
  confirmRejoin,
  joinWaitlist,
  recordReceipt,
  recordVerification,
} from '../server/waitlist-store.js';
import {
  waitlistReceipt,
  rejoinMessage,
  sendWaitlistMail,
} from '../server/waitlist-mail.js';
import { acceptsOrigin, deploymentMode } from '../server/waitlist-config.js';

// Same-origin Vercel Function. The browser can request beta emails only after
// the visitor confirms the adult declaration.
const maxBodyBytes = 1024;

function reply(status: number, error: string) {
  const headers = new Headers({ 'Cache-Control': 'no-store' });
  if (status === 405) headers.set('Allow', 'POST');
  return Response.json({ error }, { status, headers });
}

function isEmail(value: unknown): value is string {
  if (typeof value !== 'string' || value.length > 254) return false;
  const parts = value.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (
    !local ||
    local.length > 64 ||
    local.startsWith('.') ||
    local.endsWith('.') ||
    local.includes('..') ||
    !/^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/i.test(local)
  )
    return false;

  const labels = domain.split('.');
  return (
    labels.length >= 2 &&
    labels.every((label) =>
      /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(label),
    )
  );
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
      if (data.action === 'rejoin') {
        if (!localTest && deploymentMode() !== 'open')
          return reply(503, 'signup_paused');
        const signup = await confirmRejoin(data.token);
        if (!signup) return reply(410, 'link_unavailable');
        const fixture =
          localTest && signup.recipient.toLowerCase().endsWith('@example.com');
        const receipt = waitlistReceipt(
          signup.signup_id,
          fixture ? url : undefined,
        );
        const receiptFailed =
          !fixture &&
          !(await deliverReceipt(signup.recipient, signup.signup_id, receipt));
        return Response.json(
          {
            status: 'done',
            preview: fixture ? receipt : undefined,
            receiptFailed: receiptFailed || undefined,
          },
          { headers: { 'Cache-Control': 'no-store' } },
        );
      }
      const applied = await applyEmailAction(data.action, data.token);
      if (!applied) return reply(410, 'link_unavailable');
      return Response.json(
        { status: 'done' },
        { headers: { 'Cache-Control': 'no-store' } },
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

  if ('website' in data && data.website !== '')
    return reply(422, 'signup_unavailable');

  if (
    (process.env.WAITLIST_LINK_SECRET?.length ?? 0) < 32 ||
    (!preview && (!process.env.RESEND_API_KEY || !process.env.WAITLIST_FROM))
  ) {
    return reply(503, 'signup_paused');
  }

  try {
    const signup = await joinWaitlist(request, email);
    if (signup.retry_after > 0) {
      const response = reply(429, 'rate_limited');
      response.headers.set('Retry-After', String(signup.retry_after));
      return response;
    }
    if (signup.outcome === 'closed') return reply(503, 'signup_paused');
    if (signup.outcome === 'verify_rejoin') {
      let message;
      if (signup.receipt_id && signup.recipient) {
        message = rejoinMessage(signup.receipt_id, preview ? url : undefined);
        if (!preview) {
          try {
            await sendWaitlistMail(
              signup.recipient,
              signup.receipt_id,
              message,
            );
            await recordVerification(signup.receipt_id);
          } catch {
            return reply(503, 'verification_failed');
          }
        }
      }
      return Response.json(
        { status: 'check_email', preview: preview ? message : undefined },
        { headers: { 'Cache-Control': 'no-store' } },
      );
    }
    if (signup.outcome !== 'joined') return reply(422, 'signup_unavailable');
    // Only the allowlisted Preview inbox can get a membership-specific reply.
    // Public requests stay idempotent without exposing a lookup by email.
    if (!signup.receipt_id || !signup.recipient) {
      if (onPreview && mode === 'verify') return reply(409, 'already_joined');
      return joinedResponse();
    }
    const message = waitlistReceipt(
      signup.receipt_id,
      preview ? url : undefined,
    );
    if (preview) return joinedResponse(message);
    if (
      !(await deliverReceipt(
        mode === 'verify' ? email : signup.recipient,
        signup.receipt_id,
        message,
      ))
    ) {
      return joinedResponse(undefined, true);
    }
  } catch {
    // Database errors can include addresses or credentials.
    return reply(503, 'storage_unavailable');
  }

  return joinedResponse();
}

// Membership is already durable. A delivery outage must not undo it.
async function deliverReceipt(
  email: string,
  id: string,
  receipt: ReturnType<typeof waitlistReceipt>,
) {
  try {
    await sendWaitlistMail(email, id, receipt);
    await recordReceipt(id);
    return true;
  } catch {
    console.error('Waitlist receipt delivery or recording failed');
    return false;
  }
}

function joinedResponse(
  preview?: ReturnType<typeof waitlistReceipt>,
  receiptFailed?: boolean,
) {
  return Response.json(
    { status: 'joined', preview, receiptFailed },
    { headers: { 'Cache-Control': 'no-store' } },
  );
}

export default { fetch: handleWaitlist };
