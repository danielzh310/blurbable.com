import { createInterface } from 'node:readline/promises';
import { pathToFileURL } from 'node:url';
import { database } from '../server/waitlist-db.ts';
import { emailBucket } from '../server/waitlist-limits.ts';

// Private terminal only. No public route, bulk export or addresses in arguments.
export async function handleRequest(pool, email, remove = false) {
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254)
    throw new Error('Invalid email');
  const client = await pool.connect();
  try {
    await client.query('begin');
    await client.query("set local lock_timeout = '3s'");
    await client.query(
      'select pg_advisory_xact_lock(hashtextextended(lower($1), 0))',
      [email],
    );
    const result = await client.query(
      `select confirmed_at is not null as confirmed, joined_at is not null as joined, expires_at <= now() as expired
       from waitlist_private.signups where lower(email) = lower($1)`,
      [email],
    );
    const row = result.rows[0];
    if (remove) {
      await client.query(
        'delete from waitlist_private.rejoin_requests where lower(email) = lower($1)',
        [email],
      );
      // Use the same opt-out as the signed link. Never remove an existing
      // suppression, and leave shared network limits to expire normally.
      await client.query(
        `select waitlist_private.unsubscribe(id) from waitlist_private.signups
         where lower(email) = lower($1)`,
        [email],
      );
      await client.query(
        'delete from waitlist_private.rate_limits where bucket = $1',
        [emailBucket(email)],
      );
    }
    await client.query('commit');
    if (remove) return row ? 'removed and opted out' : 'no signup found';
    if (!row) return 'no signup found';
    if (row.expired) return 'expired';
    if (row.confirmed) return 'confirmed';
    return row.joined ? 'joined (email unverified)' : 'pending';
  } catch (error) {
    await client.query('rollback').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

async function run() {
  if (!process.stdin.isTTY || process.argv.length !== 2)
    throw new Error('Use an interactive terminal without arguments');
  const pool = database();
  const input = createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  try {
    const email = (await input.question('Verified requester email? ')).trim();
    console.log(await handleRequest(pool, email));
    const answer = await input.question(
      'Type REMOVE to delete this signup and stop beta emails, or press Enter to exit. ',
    );
    if (answer === 'REMOVE') {
      console.log(await handleRequest(pool, email, true));
      console.log(
        'Review mailbox, provider records and any remaining retention obligations separately.',
      );
    }
  } finally {
    input.close();
    await pool.end();
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  run().catch(() => {
    console.error(
      'Request failed. Check the address and private database settings.',
    );
    process.exitCode = 1;
  });
}
