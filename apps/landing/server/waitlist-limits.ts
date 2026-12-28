import { createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import ipaddr from 'ipaddr.js';

function digest(value: string) {
  const secret = process.env.WAITLIST_RATE_LIMIT_SECRET;
  if (!secret || secret.length < 32)
    throw new Error('Missing rate limit secret');
  return createHmac('sha256', secret).update(value).digest();
}

export function emailBucket(email: string) {
  const address = email.toLowerCase();
  const [local, domain] = address.split('@');
  // Only the abuse counter is shared. Keep the submitted address for
  // verification, delivery, consent and opt-outs, including any plus tag.
  if (domain === 'gmail.com' || domain === 'googlemail.com') {
    const mailbox = local.split('+', 1)[0].replace(/\./g, '');
    return digest('email:' + mailbox + '@gmail.com');
  }
  return digest('email:' + address);
}

// Vercel supplies the client address. Vite sets this same header from the
// socket and discards any forwarding headers submitted by the browser.
function networkAddress(request: Request) {
  const address = request.headers.get('x-vercel-forwarded-for');
  if (!address || !isIP(address)) {
    throw new Error('Waitlist limits unavailable');
  }

  // Treat mapped IPv4 as IPv4. Group temporary IPv6 addresses within one /64.
  const ip = ipaddr.process(address);
  return ip.kind() === 'ipv6'
    ? ip.toByteArray().slice(0, 8).join(':')
    : ip.toString();
}

export function actionBucket(
  request: Request,
  action: 'confirm' | 'rejoin' | 'unsubscribe',
) {
  return digest('link:' + action + ':' + networkAddress(request));
}

export function signupBuckets(request: Request, email: string) {
  return {
    networkKey: digest('network:' + networkAddress(request)),
    emailKey: emailBucket(email),
  };
}
