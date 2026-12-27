import { database } from './waitlist-db.js';
import { actionBucket, signupBuckets } from './waitlist-limits.js';
import { addressKey, verifyLink } from './waitlist-mail.js';

const consentVersion = 'beta-waitlist-v3';

type Reservation = {
  retry_after: number;
  outcome: 'closed' | 'budget' | 'existing' | 'confirm' | 'rejoin' | null;
  request_id: string | null;
  challenge_id: string | null;
  recipient: string | null;
};

export async function joinWaitlist(request: Request, email: string) {
  const { networkKey, emailKey } = signupBuckets(request, email);
  const result = await database().query<Reservation>(
    'select * from waitlist_private.request_verified_membership($1, $2, $3, $4, $5)',
    [networkKey, emailKey, addressKey(email), email, consentVersion],
  );
  return result.rows[0];
}

// Preview may share the production database. It must never consume a challenge.
export async function reservePreview(request: Request, email: string) {
  const { networkKey, emailKey } = signupBuckets(request, email);
  const result = await database().query<{ seconds: number }>(
    'select waitlist_private.reserve_signup_attempt($1, $2) as seconds',
    [networkKey, emailKey],
  );
  return { retry: result.rows[0].seconds, key: emailKey.toString('hex') };
}

type Action = 'confirm' | 'rejoin' | 'unsubscribe';

export async function reserveLinkAttempt(request: Request, action: Action) {
  const result = await database().query<{ seconds: number }>(
    'select waitlist_private.reserve_link_attempt($1) as seconds',
    [actionBucket(request, action)],
  );
  return result.rows[0].seconds;
}

export async function recordVerification(id: string, challenge: string | null) {
  if (challenge) {
    await database().query(
      'update waitlist_private.signups set verification_sent_at = now() where id = $1 and challenge = $2 and verification_sent_at is null',
      [id, challenge],
    );
    return;
  }
  await database().query(
    'update waitlist_private.rejoin_requests set sent_at = now() where id = $1 and sent_at is null',
    [id],
  );
}

export async function recordReceipt(id: string) {
  await database().query(
    'update waitlist_private.signups set receipt_sent_at = now() where id = $1 and receipt_sent_at is null',
    [id],
  );
}

type Member = { signup_id: string; recipient: string };

export async function applyEmailAction(
  action: Action,
  token: string,
): Promise<Member | true | null> {
  const link = verifyLink(action, token);
  if (!link) return null;
  if (action === 'unsubscribe') {
    await database().query('select waitlist_private.unsubscribe($1)', [
      link.id,
    ]);
    return true;
  }
  if (action === 'rejoin') {
    const result = await database().query<Member>(
      'select * from waitlist_private.confirm_rejoin($1)',
      [link.id],
    );
    return result.rows[0] ?? null;
  }
  const result = await database().query<Member>(
    `update waitlist_private.signups
     set joined_at = now(), confirmed_at = now(), expires_at = now() + interval '12 months',
         challenge = null, challenge_until = null
     where id = $1 and challenge = $2 and confirmed_at is null
       and challenge_until > clock_timestamp() and expires_at > clock_timestamp()
       and not exists (select from waitlist_private.settings where closed_at <= now())
       and not exists (select from waitlist_private.suppressions s where s.address_key = signups.address_key)
     returning id as signup_id, email as recipient`,
    [link.id, link.challenge],
  );
  return result.rows[0] ?? null;
}
