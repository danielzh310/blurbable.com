import { database } from './waitlist-db.js';
import { signupBuckets } from './waitlist-limits.js';
import { addressKey, verifyLink } from './waitlist-mail.js';

// Version 1 records the Join action for “join for beta emails. unsubscribe anytime.”
const consentVersion = 'beta-emails-v1';

type Reservation = {
  retry_after: number;
  signup_id: string | null;
  challenge_id: string | null;
  recipient: string | null;
};

export async function savePendingSignup(request: Request, email: string) {
  const { networkKey, emailKey } = signupBuckets(request, email);
  const result = await database().query<Reservation>(
    'select * from waitlist_private.request_signup($1, $2, $3, $4, $5)',
    [networkKey, emailKey, addressKey(email), email, consentVersion],
  );
  return result.rows[0];
}

export async function applyEmailAction(
  action: 'confirm' | 'unsubscribe',
  token: string,
) {
  const link = verifyLink(action, token);
  if (!link) return false;
  if (action === 'unsubscribe') {
    await database().query('select waitlist_private.unsubscribe($1)', [
      link.id,
    ]);
    return true;
  }
  const result = await database().query(
    `update waitlist_private.signups
     set confirmed_at = now(), expires_at = now() + interval '12 months',
         challenge = null, challenge_until = null
     where id = $1 and challenge = $2 and confirmed_at is null
       and challenge_until > now() and expires_at > now()
       and not exists (select from waitlist_private.settings where closed_at <= now())`,
    [link.id, link.challenge],
  );
  return result.rowCount === 1;
}
