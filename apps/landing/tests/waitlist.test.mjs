import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';
import test from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { createServer } from 'vite';
import { Pool } from 'pg';
import { handleRequest } from '../scripts/waitlist-request.mjs';

// Run the actual HTTP handler against disposable PostgreSQL. No provider keys,
// external mail requests or hosted database are needed.
test('waitlist lifecycle', async (t) => {
  const db = await PGlite.create();
  let socket, vite;
  t.after(async () => {
    await vite?.close();
    await socket?.stop();
    await db.close();
  });
  await db.exec('create role anon; create role authenticated;');
  const directory = 'supabase/migrations/';
  for (const file of (await readdir(directory)).sort()) {
    // pg_cron runs on Supabase. Exercise the scheduled function directly here.
    if (file.endsWith('.sql') && !file.endsWith('_waitlist_cleanup.sql')) {
      await db.exec(await readFile(directory + file, 'utf8'));
    }
  }
  socket = new PGLiteSocketServer({
    db,
    host: '127.0.0.1',
    port: 55443,
    maxConnections: 5,
  });
  await socket.start();
  process.env.POSTGRES_URL = 'postgresql://postgres@127.0.0.1:55443/postgres';
  process.env.WAITLIST_TEST_MODE = '1';
  delete process.env.VERCEL;
  for (const key of ['LINK', 'SUPPRESSION', 'RATE_LIMIT']) {
    process.env['WAITLIST_' + key + '_SECRET'] =
      randomBytes(32).toString('hex');
  }
  delete process.env.RESEND_API_KEY;
  delete process.env.WAITLIST_FROM;
  process.env.WAITLIST_TEST_RECIPIENT = 'inbox@example.org';
  vite = await createServer({
    server: { host: '127.0.0.1', port: 5185, strictPort: true },
    logLevel: 'silent',
  });
  await vite.listen();
  const origin = 'http://127.0.0.1:5185';
  const endpoint = origin + '/api/waitlist';
  const get = globalThis.fetch;
  const deliveries = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assert.equal(url, 'https://api.resend.com/emails');
    deliveries.push(options);
    if (deliveries.length === 1) return new Response(null, { status: 503 });
    return Response.json({ id: 'test' });
  });
  const count = async (table) =>
    (await db.query('select count(*)::int n from waitlist_private.' + table))
      .rows[0].n;
  const signup = (email) => ({ email, adult: true, betaEmails: true });
  const action = (href) => {
    const [action, token] = new URL(href).hash.slice(1).split('/');
    return { action, token };
  };
  async function post(body, expected = 202, source = origin) {
    const res = await get(endpoint, {
      method: 'POST',
      body: JSON.stringify(body),
      headers: {
        'Content-Type': 'application/json',
        origin: source,
        'x-vercel-forwarded-for': '192.0.2.1',
      },
    });
    const data = await res.json();
    assert.equal(res.status, expected, data.error);
    assert.equal(res.headers.get('cache-control'), 'no-store');
    if (expected === 429) assert(Number(res.headers.get('retry-after')) > 0);
    return data;
  }
  const first = signup('person@example.com');
  await t.test('pause, origin, consent, decoy and request bounds', async () => {
    assert.equal((await get(endpoint)).status, 405);
    await post(first, 403, 'https://example.org');
    await post({ ...first, adult: false }, 422);
    await post({ ...first, betaEmails: false }, 422);
    await post({ ...first, email: 'invalid' }, 422);
    await post({ ...first, website: 'x'.repeat(1024) }, 413);
    await post({ ...first, website: 'bot' });
    await post(signup('inbox@example.org'), 503);
    await post(signup('other@example.org'), 503);
    process.env.VERCEL = '1';
    await post(first, 503);
    delete process.env.VERCEL;
    assert.equal(await count('signups'), 0);
    assert.equal(await count('rate_limits'), 0);
  });
  await t.test(
    'deduplication, signed links and one-time confirmation',
    async () => {
      const { preview } = await post(first);
      const retry = await post(signup(first.email.toUpperCase()));
      assert.deepEqual(retry.preview, preview);
      assert.equal(await count('signups'), 1);
      await get(preview.confirm);
      const confirm = action(preview.confirm);
      await post({ ...confirm, action: 'unsubscribe' }, 410);
      await post(
        {
          ...confirm,
          token:
            confirm.token.slice(0, -1) +
            (confirm.token.endsWith('a') ? 'b' : 'a'),
        },
        410,
      );
      assert.equal(
        (await db.query('select confirmed_at from waitlist_private.signups'))
          .rows[0].confirmed_at,
        null,
      );
      await post(confirm, 200);
      await post(confirm, 410);
      const record = (
        await db.query(
          "select consent_version, challenge, expires_at = confirmed_at + interval '12 months' as valid from waitlist_private.signups",
        )
      ).rows[0];
      assert.deepEqual(record, {
        consent_version: 'beta-emails-v1',
        challenge: null,
        valid: true,
      });
      assert.deepEqual(await post(first), { status: 'pending' });
      await post(first, 429);
      await post(action(preview.unsubscribe), 200);
      await post(action(preview.unsubscribe), 200);
      assert.equal(await count('signups'), 0);
      assert.equal(await count('suppressions'), 1);
      await db.exec('delete from waitlist_private.rate_limits');
      assert.deepEqual(await post(signup(first.email.toUpperCase())), {
        status: 'pending',
      });
      assert.equal(await count('signups'), 0);
      assert.equal(deliveries.length, 0);
    },
  );
  await t.test('expiry, replacement and opt-out while pending', async () => {
    const body = signup("o'brien@example.com");
    const { preview } = await post(body);
    await db.exec(
      "update waitlist_private.signups set challenge_until = now() - interval '1 second'",
    );
    await post(action(preview.confirm), 410);
    const next = await post(body);
    assert.notEqual(next.preview.confirm, preview.confirm);
    await post(action(preview.confirm), 410);
    await post(action(preview.unsubscribe), 200);
    await post(action(next.preview.confirm), 410);
    assert.equal(await count('signups'), 0);
  });
  await t.test(
    'delivery failure and idempotent retry with a simulated provider',
    async () => {
      process.env.RESEND_API_KEY = 'fake';
      process.env.WAITLIST_FROM = 'beta@example.org';
      const body = signup('inbox@example.org');
      assert.equal((await post(body, 503)).error, 'delivery_unavailable');
      assert.deepEqual(await post(body), { status: 'pending' });
      assert.equal(deliveries.length, 2);
      const [failed, retried] = deliveries;
      assert.equal(failed.body, retried.body);
      assert.equal(
        failed.headers['Idempotency-Key'],
        retried.headers['Idempotency-Key'],
      );
      assert.ok(retried.headers['Idempotency-Key']);
      const mail = JSON.parse(retried.body);
      assert.deepEqual(mail.to, [body.email]);
      assert.ok(
        mail.text.includes('/#confirm/') &&
          mail.text.includes('/#unsubscribe/'),
      );
      assert.ok(!mail.html);
    },
  );
  await t.test('Vercel preview, production and emergency pause', async () => {
    // Exercise the deployed handler directly with simulated Vercel URLs.
    // All fetches from the handler are still caught by the mail stub.
    const { default: handler } = await vite.ssrLoadModule('/api/waitlist.ts');
    const live = 'https://www.blurbable.com';
    const preview = 'https://blurbable-test.vercel.app';
    const branch = 'https://blurbable-git-waitlist-preview-test.vercel.app';
    const { closeDatabase } = await vite.ssrLoadModule(
      '/server/waitlist-db.ts',
    );
    const env = { ...process.env };
    const client = async (host, body, status) => {
      const request = new Request(host + '/api/waitlist', {
        method: 'POST',
        headers: {
          origin: host,
          'content-type': 'application/json',
          'x-vercel-forwarded-for': '192.0.2.40',
        },
        body: JSON.stringify(body),
      });
      const response = await handler.fetch(request);
      const result = await response.json();
      assert.equal(response.status, status, result.error);
      if (status === 202) assert.deepEqual(result, { status: 'pending' });
      return result;
    };
    try {
      Object.assign(process.env, {
        VERCEL: '1',
        VERCEL_ENV: 'preview',
        VERCEL_URL: new URL(preview).host,
        VERCEL_BRANCH_URL: new URL(branch).host,
        WAITLIST_MODE: 'verify',
        WAITLIST_TEST_RECIPIENT: 'owner@example.org',
      });
      const owner = signup('owner@example.org');
      const visitor = signup('visitor@example.com');
      assert.deepEqual(await client(preview, owner, 503), {
        error: 'preview_unconfigured',
      });
      delete process.env.WAITLIST_TEST_MODE;
      const initialCount = deliveries.length;
      const beforeAttempts = await count('rate_limits');
      assert.deepEqual(await client(preview, visitor, 422), {
        error: 'preview_recipient',
      });
      assert.deepEqual(await client(live, owner, 403), {
        error: 'preview_origin',
      });
      await client('https://unrelated.vercel.app', owner, 403);
      assert.equal(await count('rate_limits'), beforeAttempts);
      assert.equal(deliveries.length, initialCount);
      process.env.WAITLIST_TEST_RECIPIENT = '  owner@example.org\r\n';
      await client(branch, signup('Owner@EXAMPLE.org'), 202);
      const testMail = JSON.parse(deliveries.at(-1).body);
      assert.deepEqual(testMail.to, ['owner@example.org']);
      assert.ok(testMail.text.includes(preview + '/#confirm/'));
      const confirmPreview = action(testMail.text.split('\n\n')[1]);
      await client('https://unrelated.vercel.app', confirmPreview, 403);
      await client(preview, confirmPreview, 200);
      await client(branch, confirmPreview, 410);
      process.env.WAITLIST_MODE = 'open';
      await client(preview, owner, 503);
      process.env.VERCEL_ENV = 'production';
      await client(live, visitor, 503);
      delete process.env.WAITLIST_TEST_RECIPIENT;
      await client(branch, visitor, 503);
      await client(preview, visitor, 503);
      for (const key of [
        'POSTGRES_URL',
        'RESEND_API_KEY',
        'WAITLIST_FROM',
        'WAITLIST_LINK_SECRET',
        'WAITLIST_RATE_LIMIT_SECRET',
        'WAITLIST_SUPPRESSION_SECRET',
        'WAITLIST_MODE',
      ]) {
        const saved = process.env[key];
        delete process.env[key];
        await client(live, visitor, 503);
        process.env[key] = saved;
      }
      assert.equal(deliveries.length, initialCount + 1);
      await client(live, visitor, 202);
      const message = JSON.parse(deliveries.at(-1).body);
      assert.deepEqual(message.to, [visitor.email]);
      const [confirm, unsubscribe] = message.text
        .split('\n\n')
        .filter((line) => line.startsWith(live + '/#'));
      await client(live, action(confirm), 200);
      process.env.WAITLIST_MODE = 'paused';
      await client(live, signup('late@example.org'), 503);
      await client(live, action(unsubscribe), 200);
      assert.equal(deliveries.length, initialCount + 2);
    } finally {
      for (const name of [
        'VERCEL',
        'VERCEL_ENV',
        'VERCEL_URL',
        'VERCEL_BRANCH_URL',
        'WAITLIST_MODE',
      ])
        delete process.env[name];
      Object.assign(process.env, env);
      await db.exec(
        "delete from waitlist_private.signups where email='owner@example.org'; delete from waitlist_private.rate_limits",
      );
      await closeDatabase();
    }
  });
  await t.test(
    'verified inbox deletion removes only the requested entry',
    async () => {
      const pool = new Pool({ connectionString: process.env.POSTGRES_URL });
      try {
        const body = signup('request@example.com');
        const { preview } = await post(body);
        assert.equal(await handleRequest(pool, body.email), 'pending');
        await post(action(preview.confirm), 200);
        assert.equal(await handleRequest(pool, body.email), 'confirmed');
        const before = await count('rate_limits');
        assert.equal(
          await handleRequest(pool, body.email.toUpperCase(), true),
          'removed and opted out',
        );
        assert.equal(await count('rate_limits'), before - 1);
        assert.equal(
          await handleRequest(pool, body.email, true),
          'no signup found',
        );
        assert.deepEqual(await post(body), { status: 'pending' });
        assert.equal(await handleRequest(pool, body.email), 'no signup found');
        assert.equal(await count('signups'), 1);
      } finally {
        await pool.end();
      }
    },
  );
  await t.test(
    'network limits, expiry, closure and client role isolation',
    async () => {
      await db.exec('delete from waitlist_private.rate_limits');
      for (let i = 0; i < 10; i++)
        await post(signup('more' + i + '@example.com'));
      await post(signup('extra@example.com'), 429);
      await db.exec(
        "update waitlist_private.rate_limits set expires_at=now()-interval '1 second'; update waitlist_private.signups set requested_at=now()-interval '31 days', expires_at=now()-interval '1 day' where email='inbox@example.org'; select waitlist_private.cleanup()",
      );
      assert.equal(await count('rate_limits'), 0);
      assert.equal(await count('signups'), 10);
      await db.exec(
        "update waitlist_private.settings set closed_at=now()-interval '31 days'; select waitlist_private.cleanup()",
      );
      assert.deepEqual(await post(first), { status: 'pending' });
      assert.equal(await count('signups'), 0);
      assert.equal(await count('suppressions'), 4);
      for (const role of ['anon', 'authenticated']) {
        await db.exec('set role ' + role);
        await assert.rejects(
          db.query('select * from waitlist_private.signups'),
          { code: '42501' },
        );
        await assert.rejects(db.query('select waitlist_private.cleanup()'), {
          code: '42501',
        });
        await db.exec('reset role');
      }
    },
  );
});
