import assert from 'node:assert/strict';
import { createHmac, randomBytes } from 'node:crypto';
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
      if (file.endsWith('_verified_waitlist.sql')) {
        await db.query(
          'select * from waitlist_private.request_membership($1,$2,$3,$4,$5)',
          [
            randomBytes(32),
            randomBytes(32),
            randomBytes(32),
            'earlier@example.com',
            'beta-waitlist-v2',
          ],
        );
      }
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
  let botVerdict = { isBot: false };
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    if (
      String(url).startsWith('https://api.vercel.com/bot-protection/v1/is-bot?')
    ) {
      assert.equal(JSON.parse(options.body).forceCheckLevel, 'basic');
      if (!botVerdict) throw Error('test outage');
      return Response.json(botVerdict);
    }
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
  async function post(body, expected = 200, source = origin) {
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
  await t.test(
    'legacy cleanup has one 14-day deadline and a private summary',
    async () => {
      const {
        rows: [monitor],
      } = await db.query(`
      select legacy_unverified::int, legacy_cleanup_at - now() between interval '335 hours' and interval '336 hours' as grace,
        not has_table_privilege('anon','waitlist_private.signup_monitor','select')
          and not has_table_privilege('authenticated','waitlist_private.signup_monitor','select') as restricted
      from waitlist_private.signup_monitor`);
      assert.deepEqual(monitor, {
        legacy_unverified: 1,
        grace: true,
        restricted: true,
      });
      await db.exec('select waitlist_private.cleanup()');
      assert.equal(await count('signups'), 1);
      await db.exec(
        'begin; update waitlist_private.settings set legacy_cleanup_at = now(); select waitlist_private.cleanup()',
      );
      assert.equal(await count('signups'), 0);
      await db.exec('rollback');
    },
  );
  await t.test(
    'personal Gmail variants hit the same hourly limit',
    async () => {
      const { emailBucket } = await vite.ssrLoadModule(
        '/server/waitlist-limits.ts',
      );
      const mailbox = (name, domain = 'gmail.com') =>
        emailBucket(name + '@' + domain);
      assert.notDeepEqual(mailbox('sample'), mailbox('sample2'));
      assert.notDeepEqual(
        mailbox('sam.ple', 'example.org'),
        mailbox('sample', 'example.org'),
      );
      assert.notDeepEqual(
        mailbox('sample+tag', 'example.org'),
        mailbox('sample', 'example.org'),
      );
      for (const [index, key] of [
        mailbox('sa.mple'),
        mailbox('SAMPLE+test'),
        mailbox('sample', 'googlemail.com'),
        mailbox('sample'),
      ].entries()) {
        const {
          rows: [row],
        } = await db.query(
          'select waitlist_private.reserve_signup_attempt($1,$2) as retry',
          [randomBytes(32), key],
        );
        assert.equal(row.retry > 0, index === 3);
      }
      await db.exec('delete from waitlist_private.rate_limits');
    },
  );
  await t.test(
    'previous direct signups keep their ID and need verification before invitations',
    async () => {
      const entries = async () =>
        (
          await db.query(
            'select id,joined_at,confirmed_at from waitlist_private.signups',
          )
        ).rows;
      const [before] = await entries();
      assert.ok(before.joined_at);
      assert.equal(before.confirmed_at, null);
      assert.equal(await count('invitees'), 0);
      const pending = await post(signup('earlier@example.com'));
      await db.exec(
        'update waitlist_private.settings set legacy_cleanup_at = now(); select waitlist_private.cleanup()',
      );
      assert.deepEqual(await entries(), [
        { id: before.id, joined_at: null, confirmed_at: null },
      ]);
      await post(action(pending.preview.confirm));
      await db.exec('select waitlist_private.cleanup()');
      assert.equal(await count('invitees'), 1);
      assert.equal((await entries())[0].id, before.id);
      await db.exec(
        'delete from waitlist_private.signups; delete from waitlist_private.rate_limits',
      );
    },
  );
  const first = signup('person@example.com');
  await t.test('pause, origin, consent, decoy and request bounds', async () => {
    assert.equal((await get(endpoint)).status, 405);
    await post(first, 403, 'https://example.org');
    await post({ ...first, adult: false }, 422);
    await post({ ...first, betaEmails: false }, 422);
    await post({ ...first, email: 'invalid' }, 422);
    await post({ ...first, website: 'x'.repeat(1024) }, 413);
    await post({ ...first, website: 'bot' }, 422);
    await post(signup('inbox@example.org'), 503);
    await post(signup('other@example.org'), 503);
    process.env.VERCEL = '1';
    await post(first, 503);
    delete process.env.VERCEL;
    assert.equal(await count('signups'), 0);
    assert.equal(await count('rate_limits'), 0);
  });
  await t.test(
    'only a signed, explicit confirmation activates membership and sends a receipt',
    async () => {
      const { status, preview } = await post(first);
      assert.equal(status, 'check_email');
      assert.match(preview.text, /24 hours/);
      assert.ok(preview.confirm.includes('/#confirm/'));
      const retry = await post(signup(first.email.toUpperCase()));
      assert.deepEqual(retry.preview, preview);
      await get(preview.confirm);
      assert.equal(await count('invitees'), 0);
      const records = await db.query(
        "select consent_version, joined_at, confirmed_at, expires_at = requested_at + interval '24 hours' as valid from waitlist_private.signups",
      );
      assert.deepEqual(records.rows, [
        {
          consent_version: 'beta-waitlist-v3',
          joined_at: null,
          confirmed_at: null,
          valid: true,
        },
      ]);
      const confirm = action(preview.confirm);
      await post({ ...confirm, token: confirm.token + 'x' }, 410);
      assert.equal(await count('invitees'), 0);
      const confirmed = await post(confirm);
      assert.equal(confirmed.status, 'done');
      assert.match(confirmed.preview.text, /install link or an invite code/);
      assert.equal(await count('invitees'), 1);
      await post(confirm, 410);
      assert.equal(confirmed.preview.unsubscribe, preview.unsubscribe);
      await get(preview.unsubscribe);
      assert.equal(await count('signups'), 1);
      const stop = action(preview.unsubscribe);
      await post({ ...stop, action: 'confirm' }, 410);
      await post(
        {
          ...stop,
          token:
            stop.token.slice(0, -1) + (stop.token.endsWith('a') ? 'b' : 'a'),
        },
        410,
      );
      await post(first);
      await post(first, 429);
      await post(stop, 200);
      await post(stop, 200);
      assert.equal(await count('signups'), 0);
      assert.equal(await count('suppressions'), 1);
      await db.exec('delete from waitlist_private.rate_limits');
      const pending = await post(signup(first.email.toUpperCase()));
      assert.equal(pending.status, 'check_email');
      const link = pending.preview.rejoin;
      assert.equal((await post(first)).preview.rejoin, link);
      assert.equal(await count('rejoin_requests'), 1);
      const rejoin = action(link);
      await get(link);
      await post({ ...rejoin, action: 'unsubscribe' }, 410);
      await post({ ...rejoin, token: rejoin.token + 'x' }, 410);
      assert.equal(await count('suppressions'), 1);
      assert.equal(await count('signups'), 0);
      assert.equal(deliveries.length, 0);
      await db.exec(
        "update waitlist_private.rejoin_requests set expires_at = now() - interval '1 second'",
      );
      await post(rejoin, 410);
      await db.exec('select waitlist_private.cleanup()');
      assert.equal(await count('rejoin_requests'), 0);
      assert.equal(await count('suppressions'), 1);
      const fresh = action((await post(first)).preview.rejoin);
      assert.notEqual(fresh.token, rejoin.token);
      await post(rejoin, 410);
      const returned = await post(fresh);
      assert.equal(returned.status, 'done');
      await post(fresh, 410);
      assert.equal(await count('rejoin_requests'), 0);
      assert.equal(await count('suppressions'), 0);
      assert.equal(await count('signups'), 1);
      await post(stop);
      assert.equal(await count('signups'), 1);
      await post(action(returned.preview.unsubscribe));
      await post(fresh, 410);
      assert.equal(await count('signups'), 0);
      assert.equal(await count('suppressions'), 1);
      await db.exec('delete from waitlist_private.rate_limits');
    },
  );
  await t.test(
    'legacy confirmation links remain usable once and honor opt-outs',
    async () => {
      async function previous(email) {
        const key = createHmac(
          'sha256',
          process.env.WAITLIST_SUPPRESSION_SECRET,
        )
          .update(email)
          .digest();
        const args = [
          randomBytes(32),
          randomBytes(32),
          key,
          email,
          'beta-emails-v1',
        ];
        const query =
          'select * from waitlist_private.request_signup($1,$2,$3,$4,$5)';
        const { signup_id, challenge_id } = (await db.query(query, args))
          .rows[0];
        const id = signup_id + '.' + challenge_id;
        const token =
          id +
          '.' +
          createHmac('sha256', process.env.WAITLIST_LINK_SECRET)
            .update('confirm:' + id)
            .digest('base64url');
        return {
          confirm: { action: 'confirm', token },
        };
      }
      const body = signup("o'brien@example.com");
      const old = await previous(body.email);
      const { preview } = await post(body);
      assert.deepEqual(action(preview.confirm), old.confirm);
      await post(action(preview.unsubscribe));
      await post(old.confirm, 410);
      const legacy = await previous('legacy@example.com');
      await post(legacy.confirm);
      await post(legacy.confirm, 410);
      assert.deepEqual(await post(signup('legacy@example.com')), {
        status: 'check_email',
      });
      await db.exec(
        "delete from waitlist_private.signups where email='legacy@example.com'",
      );
      assert.equal(await count('signups'), 0);
    },
  );
  await t.test(
    'delivery failure and idempotent retry with a simulated provider',
    async () => {
      process.env.RESEND_API_KEY = 'fake';
      process.env.WAITLIST_FROM = 'beta@example.org';
      const body = signup('inbox@example.org');
      assert.deepEqual(await post(body, 503), { error: 'verification_failed' });
      assert.equal(await count('signups'), 0);
      assert.deepEqual(await post(body), { status: 'test_sent' });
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
      assert.equal(mail.from, 'blurbable <beta@example.org>');
      assert.match(mail.html, /your test arrived/);
      assert.equal(
        (await db.query('select email_attempts from waitlist_private.settings'))
          .rows[0].email_attempts,
        2,
      );
      assert.doesNotMatch(retried.body, /#confirm|localhost|127\.0\.0\.1/);
    },
  );
  await t.test('Vercel preview, production and emergency pause', async (t) => {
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
    const context = Symbol.for('@vercel/request-context');
    const original = globalThis[context];
    t.after(() => {
      if (original) globalThis[context] = original;
      else delete globalThis[context];
    });
    let country = 'US';
    let challenge = true;
    const client = async (host, body, status, expected = 'check_email') => {
      const request = new Request(host + '/api/waitlist', {
        method: 'POST',
        headers: {
          origin: host,
          'content-type': 'application/json',
          'x-vercel-forwarded-for': '192.0.2.40',
          ...(body.action
            ? { 'x-vercel-ip-country': 'CA' }
            : {
                ...(country && { 'x-vercel-ip-country': country }),
                ...(challenge && { 'x-is-human': 'test' }),
              }),
        },
        body: JSON.stringify(body),
      });
      globalThis[context] = {
        get: () => ({
          headers: {
            ...Object.fromEntries(request.headers),
            'x-vercel-oidc-token': 'test',
          },
          url: request.url,
          mutateResponseHeadersBeforeFlush: () => {},
        }),
      };
      const response = await handler.fetch(request);
      const result = await response.json();
      assert.equal(response.status, status, result.error);
      if (status === 200 && body.email)
        assert.deepEqual(result, { status: expected });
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
      process.env.WAITLIST_FROM = 'Personal Name <beta@mail.blurbable.com>';
      await client(branch, signup('Owner@EXAMPLE.org'), 200, 'test_sent');
      const testMail = JSON.parse(deliveries.at(-1).body);
      assert.deepEqual(testMail.to, ['owner@example.org']);
      assert.equal(testMail.from, 'blurbable <beta@mail.blurbable.com>');
      assert.equal(testMail.reply_to, 'blurbable.contact@gmail.com');
      assert.match(testMail.html, /your test arrived/);
      assert.doesNotMatch(
        deliveries.at(-1).body,
        /Personal Name|vercel\.app|#confirm|#unsubscribe|<img/i,
      );
      assert.equal(await count('signups'), 0);
      assert.equal(await count('invitees'), 0);
      await client(preview, { action: 'confirm', token: 'x' }, 503);
      process.env.WAITLIST_MODE = 'open';
      await client(preview, owner, 503);
      process.env.VERCEL_ENV = 'production';
      await client(live, visitor, 503);
      delete process.env.WAITLIST_TEST_RECIPIENT;
      await client(branch, visitor, 503);
      await client(preview, visitor, 503);
      const { deploymentChecks } = await vite.ssrLoadModule(
        '/server/waitlist-config.ts',
      );
      assert.deepEqual(deploymentChecks(), []);
      await t.test(
        'paused build names the problems without logging values',
        () => {
          const saved = process.env.WAITLIST_LINK_SECRET;
          try {
            process.env.WAITLIST_LINK_SECRET = 'placeholder';
            process.env.WAITLIST_TEST_RECIPIENT = 'private@example.org';
            assert.deepEqual(deploymentChecks(), [
              'WAITLIST_LINK_SECRET needs 32+ characters',
              'remove WAITLIST_TEST_RECIPIENT',
            ]);
            process.env.WAITLIST_LINK_SECRET =
              process.env.WAITLIST_SUPPRESSION_SECRET;
            assert.deepEqual(deploymentChecks(), [
              'WAITLIST_SUPPRESSION_SECRET duplicates another secret',
              'remove WAITLIST_TEST_RECIPIENT',
            ]);
          } finally {
            process.env.WAITLIST_LINK_SECRET = saved;
            delete process.env.WAITLIST_TEST_RECIPIENT;
          }
        },
      );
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
      await t.test(
        'only US signups with a valid human verdict reach storage or mail',
        async () => {
          const buckets = await count('rate_limits');
          for (country of ['CA', '', 'US, CA']) {
            assert.deepEqual(await client(live, visitor, 403), {
              error: 'us_only',
            });
          }
          country = 'US';
          challenge = false;
          assert.deepEqual(await client(live, visitor, 403), {
            error: 'check_required',
          });
          challenge = true;
          for (botVerdict of [
            { isBot: true },
            { isBot: false, isVerifiedBot: true },
            { isBot: false, bypassed: true },
            {},
          ]) {
            assert.deepEqual(await client(live, visitor, 403), {
              error: 'check_required',
            });
          }
          botVerdict = null;
          assert.deepEqual(await client(live, visitor, 503), {
            error: 'check_unavailable',
          });
          botVerdict = { isBot: false };
          assert.equal(await count('signups'), 0);
          assert.equal(await count('rate_limits'), buckets);
          assert.equal(deliveries.length, initialCount + 1);
        },
      );
      await client(live, visitor, 200);
      const verification = JSON.parse(deliveries.at(-1).body);
      assert.deepEqual(verification.to, [visitor.email]);
      const url = verification.text.split('\n\n')[2];
      assert.ok(url.startsWith(live + '/#confirm/'));
      assert.ok(verification.html.includes('href="' + url + '"'));
      assert.doesNotMatch(
        verification.html,
        /vercel\.app|visitor@example|<img/i,
      );
      assert.equal(await count('invitees'), 0);
      await client(live, visitor, 200);
      assert.equal(deliveries.length, initialCount + 2);
      await client(live, action(url), 200);
      await client(live, action(url), 410);
      assert.equal(await count('invitees'), 1);
      const message = JSON.parse(deliveries.at(-1).body);
      assert.deepEqual(message.to, [visitor.email]);
      await t.test(
        'public repeats keep one spot, one receipt and the original expiry',
        async () => {
          const entries = async () =>
            (
              await db.query(
                'select id, joined_at, receipt_sent_at, expires_at from waitlist_private.signups where lower(email) = lower($1)',
                [visitor.email],
              )
            ).rows;
          const original = await entries();
          assert.equal(original.length, 1);
          assert.ok(original[0].receipt_sent_at);
          await client(live, signup(visitor.email.toUpperCase()), 200);
          await client(live, visitor, 429);
          await client(live, { ...visitor, test: true }, 400);
          assert.deepEqual(await entries(), original);
          assert.equal(deliveries.length, initialCount + 3);
        },
      );
      const unsubscribe = message.text.split('\n\n').at(-1);
      assert.ok(unsubscribe.startsWith(live + '/#unsubscribe/'));
      assert.equal(message.from, 'blurbable <beta@mail.blurbable.com>');
      assert.doesNotMatch(
        deliveries.at(-1).body,
        /Personal Name|vercel\.app|#confirm|<img/i,
      );
      assert.deepEqual(
        [...message.html.matchAll(/href="([^"]+)"/g)].map((match) => match[1]),
        [unsubscribe],
      );
      assert.match(message.html, /install link or an invite code/);
      assert.doesNotMatch(message.html.replace(/<[^>]*>/g, ''), /https?:\/\//);
      process.env.WAITLIST_MODE = 'paused';
      await client(live, signup('late@example.org'), 503);
      await client(live, action(unsubscribe), 200);
      assert.equal(deliveries.length, initialCount + 3);
      await t.test(
        'only a valid rejoin link restores a live signup',
        async () => {
          await db.exec('delete from waitlist_private.rate_limits');
          process.env.WAITLIST_MODE = 'open';
          const before = await count('signups');
          await client(live, visitor, 200, 'check_email');
          const verification = JSON.parse(deliveries.at(-1).body);
          assert.deepEqual(verification.to, [visitor.email]);
          assert.match(verification.text, /24 hours/);
          const url = verification.text.split('\n\n')[2];
          assert.ok(url.startsWith(live + '/#rejoin/'));
          assert.ok(verification.html.includes('href="' + url + '"'));
          assert.doesNotMatch(
            verification.html,
            /vercel\.app|#unsubscribe|visitor@example/,
          );
          await client(
            live,
            signup(visitor.email.toUpperCase()),
            200,
            'check_email',
          );
          assert.equal(deliveries.length, initialCount + 4);
          assert.equal(await count('signups'), before);
          process.env.WAITLIST_MODE = 'paused';
          await client(live, action(url), 503);
          process.env.WAITLIST_MODE = 'open';
          await client(live, action(url), 200);
          await client(live, action(url), 410);
          assert.equal(await count('signups'), before + 1);
          assert.equal(deliveries.length, initialCount + 5);
          const receipt = JSON.parse(deliveries.at(-1).body);
          const stopAgain = receipt.text.split('\n\n').at(-1);
          assert.notEqual(stopAgain, unsubscribe);
          assert.ok(stopAgain.startsWith(live + '/#unsubscribe/'));
          await client(live, action(stopAgain), 200);
          assert.equal(await count('signups'), before);
        },
      );
      await t.test(
        'a shared UTC cutoff protects all sends without blocking opt-outs or activation',
        async () => {
          await db.exec(
            'delete from waitlist_private.rate_limits; update waitlist_private.settings set daily_email_limit=1, email_attempts=0',
          );
          const start = deliveries.length;
          const body = signup('lastslot@example.org');
          await client(live, body, 200);
          const mail = JSON.parse(deliveries.at(-1).body);
          const confirm = action(mail.text.split('\n\n')[2]);
          const stop = action(mail.text.split('\n\n').at(-1));
          assert.deepEqual(
            await client(live, signup('other@example.org'), 503),
            { error: 'email_limit' },
          );
          assert.deepEqual(await client(live, visitor, 503), {
            error: 'email_limit',
          });
          assert.deepEqual(await client(live, confirm, 200), {
            status: 'done',
            receiptFailed: true,
          });
          assert.equal(await count('invitees'), 1);
          await client(live, stop, 200);
          assert.equal(await count('invitees'), 0);
          assert.equal(deliveries.length, start + 1);
          await db.exec(
            "update waitlist_private.settings set email_day=(now() at time zone 'utc')::date - 1",
          );
          await client(live, body, 200);
          assert.equal(deliveries.length, start + 2);
          const rejoin = action(
            JSON.parse(deliveries.at(-1).body).text.split('\n\n')[2],
          );
          assert.deepEqual(await client(live, rejoin, 200), {
            status: 'done',
            receiptFailed: true,
          });
          assert.equal(deliveries.length, start + 2);
          assert.equal(await count('invitees'), 1);
          await db.exec(
            "delete from waitlist_private.signups where email='lastslot@example.org'; update waitlist_private.settings set daily_email_limit=90, email_attempts=89",
          );
          const { sendWaitlistMail, MailBudgetExceeded } =
            await vite.ssrLoadModule('/server/waitlist-mail.ts');
          const results = await Promise.allSettled(
            [1, 2, 3].map((i) =>
              sendWaitlistMail(body.email, 'race/' + i, mail),
            ),
          );
          assert.equal(
            results.filter((r) => r.status === 'fulfilled').length,
            1,
          );
          assert.equal(
            results.filter((r) => r.reason instanceof MailBudgetExceeded)
              .length,
            2,
          );
          assert.equal(deliveries.length, start + 3);
          await db.exec(
            'update waitlist_private.settings set email_attempts=0',
          );
        },
      );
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
    'confirmation, rejoin and unsubscribe each have independent limits and reset',
    async () => {
      await db.exec('delete from waitlist_private.rate_limits');
      const pending = await post(signup('independent@example.com'));
      for (const type of ['confirm', 'rejoin', 'unsubscribe']) {
        const bad = { action: type, token: 'invalid' };
        for (let i = 0; i < 20; i++) await post(bad, 410);
        await post(bad, 429);
        if (type === 'confirm') {
          await post(action(pending.preview.confirm), 429);
          assert.equal(await count('invitees'), 0);
        }
      }
      await db.exec(
        "update waitlist_private.rate_limits set expires_at = now() - interval '1 second'",
      );
      await post(action(pending.preview.confirm));
      assert.equal(await count('invitees'), 1);
      await db.exec(
        "delete from waitlist_private.signups where email='independent@example.com'; delete from waitlist_private.rate_limits",
      );
    },
  );
  await t.test(
    'expired requests are deleted and a new request requires a new link',
    async () => {
      const expired = signup('expired@example.com');
      const old = action((await post(expired)).preview.confirm);
      await db.exec(
        "update waitlist_private.signups set requested_at=now()-interval '25 hours', challenge_until=now()-interval '1 hour', expires_at=now()-interval '1 hour'",
      );
      await post(old, 410);
      await db.exec('select waitlist_private.cleanup()');
      assert.equal(await count('signups'), 0);
      const fresh = action((await post(expired)).preview.confirm);
      assert.notEqual(fresh.token, old.token);
      await post(old, 410);
      await post(fresh);
      assert.equal(await count('invitees'), 1);
      await db.exec(
        "delete from waitlist_private.signups where email='expired@example.com'",
      );
    },
  );
  await t.test(
    'verified inbox deletion removes only the requested entry',
    async () => {
      const pool = new Pool({ connectionString: process.env.POSTGRES_URL });
      try {
        const body = signup('request@example.com');
        await post(body);
        assert.equal(await handleRequest(pool, body.email), 'pending');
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
        const pending = await post(body);
        assert.equal(pending.status, 'check_email');
        await handleRequest(pool, body.email, true);
        await post(action(pending.preview.rejoin), 410);
        assert.equal(await handleRequest(pool, body.email), 'no signup found');
        assert.equal(await count('signups'), 0);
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
        "update waitlist_private.rate_limits set expires_at=now()-interval '1 second'; select waitlist_private.cleanup()",
      );
      assert.equal(await count('rate_limits'), 0);
      assert.equal(await count('signups'), 10);
      await db.exec(
        "update waitlist_private.settings set closed_at=now()-interval '31 days'; select waitlist_private.cleanup()",
      );
      assert.deepEqual(await post(first, 503), { error: 'signup_paused' });
      assert.equal(await count('signups'), 0);
      assert.equal(await count('suppressions'), 4);
      for (const role of ['anon', 'authenticated']) {
        await db.exec('set role ' + role);
        await assert.rejects(
          db.query('select * from waitlist_private.signups'),
          { code: '42501' },
        );
        await assert.rejects(
          db.query('select * from waitlist_private.rejoin_requests'),
          { code: '42501' },
        );
        await assert.rejects(
          db.query('select waitlist_private.confirm_rejoin(gen_random_uuid())'),
          { code: '42501' },
        );
        await assert.rejects(
          db.query('select * from waitlist_private.invitees'),
          { code: '42501' },
        );
        await assert.rejects(
          db.query('select waitlist_private.reserve_email()'),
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
