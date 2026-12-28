import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

// Backend upgrades are explicit, so rebuilding a website release is repeatable.
const revision = '790484ebcc28cc817deb2de474a682a840512609';
const output = resolve('backend-runtime');
mkdirSync(output, { recursive: true });
const handler = join(output, 'waitlist.mjs');

if (process.env.VERCEL_ENV === 'production') {
  await prepareProduction();
} else {
  writeFileSync(
    handler,
    `export default {
    fetch() {
      return Response.json({error: 'signup_paused'}, {status: 503, headers: {'Cache-Control':'no-store'}});
    }
  };`,
  );
}

async function prepareProduction() {
  const { BACKEND_READ_KEY: key, BACKEND_REPOSITORY: repo } = process.env;
  if (!key || !/^[a-z0-9-]+\/[a-z0-9_.-]+$/i.test(repo ?? ''))
    throw new Error('Missing production backend configuration');

  const temp = mkdtempSync(join(tmpdir(), 'waitlist-'));
  try {
    const identity = join(temp, 'identity');
    const hosts = join(temp, 'known_hosts');
    writeFileSync(identity, Buffer.from(key, 'base64'), { mode: 0o600 });
    // Published github.com Ed25519 host key, also used by ssh.github.com on 443.
    writeFileSync(
      hosts,
      'github.com ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIOMqqnkVzrm0SdG6UOoqKLsabgH5C9okWi0dh2l9GKJl\n',
    );
    const env = {
      PATH: process.env.PATH,
      HOME: temp,
      GIT_TERMINAL_PROMPT: '0',
      GIT_SSH_COMMAND: [
        'ssh -l git -F /dev/null -o BatchMode=yes -o IdentitiesOnly=yes',
        '-o ConnectTimeout=15 -o StrictHostKeyChecking=yes -o HostKeyAlias=github.com',
        '-o GlobalKnownHostsFile=/dev/null -o UserKnownHostsFile=' + hosts,
        '-i ' + identity,
      ].join(' '),
    };
    function git(...args) {
      try {
        return execFileSync('git', args, {
          cwd: temp,
          env,
          timeout: 45000,
          stdio: ['ignore', 'pipe', 'pipe'],
        });
      } catch (error) {
        const message = String(error.stderr);
        const cause = /ssh: (not found|No such file)/i.test(message)
          ? 'SSH missing'
          : /permission denied/i.test(message)
            ? 'read access'
            : /host key verification/i.test(message)
              ? 'host verification'
              : /timed out|connection|resolve hostname/i.test(message)
                ? 'connection'
                : 'revision unavailable';
        // eslint-disable-next-line preserve-caught-error -- Git errors include private URLs and command arguments.
        throw new Error('Private backend checkout failed (' + cause + ')');
      }
    }
    git('init', '-q');
    git(
      'fetch',
      '--no-tags',
      '--depth=1',
      'ssh://ssh.github.com:443/' + repo + '.git',
      revision,
    );
    if (git('rev-parse', 'FETCH_HEAD').toString().trim() !== revision)
      throw new Error('Unexpected backend revision');
    // Do not check out migrations, tests, administration tools or repo scripts.
    for (const file of [
      'api/waitlist.ts',
      'server/waitlist-config.ts',
      'server/waitlist-db.ts',
      'server/waitlist-limits.ts',
      'server/waitlist-mail.ts',
      'server/waitlist-receipt.ts',
      'server/waitlist-store.ts',
      'shared/email.ts',
      'src/app/siteDetails.ts',
    ]) {
      const target = join(temp, file);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, git('show', revision + ':' + file));
    }
    writeFileSync(
      join(output, 'supabase-root-2021.crt'),
      git('show', revision + ':server/supabase-root-2021.crt'),
    );
    // Fail a misconfigured open release before Vercel replaces a working build.
    if (process.env.WAITLIST_MODE === 'open') {
      const config = pathToFileURL(join(temp, 'server/waitlist-config.ts'));
      const { deploymentMode } = await import(config.href);
      if (deploymentMode() !== 'open')
        throw new Error('Check production signup settings before deploying');
    }
    await build({
      entryPoints: [join(temp, 'api/waitlist.ts')],
      outfile: handler,
      bundle: true,
      platform: 'node',
      packages: 'external',
      format: 'esm',
      target: 'node22',
      minify: true,
    });
    console.log('Prepared pinned production service.');
  } finally {
    rmSync(temp, { recursive: true, force: true });
  }
}
