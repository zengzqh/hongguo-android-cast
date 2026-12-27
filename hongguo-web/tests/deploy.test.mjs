import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');

test('Cloudflare deployment targets Pages and explicitly publishes main', () => {
  const pkg = JSON.parse(read('package.json'));
  assert.equal(pkg.scripts.deploy, 'npm run build && wrangler pages deploy dist --project-name hongguo-web --branch main');
  assert.match(pkg.scripts['pages:dev'], /--compatibility-date 2025-12-01 --compatibility-flags nodejs_compat/);
  assert.doesNotMatch(pkg.scripts['pages:dev'], /--d1|DB=/);
  assert.equal(pkg.scripts['db:local'], undefined);
  assert.equal(pkg.scripts['db:migrate'], undefined);
  assert.equal(pkg.scripts['pages:setup'], 'node scripts/pages-setup.mjs');
  assert.equal(read('.node-version').trim(), '22');
});

test('production Pages has no database or default Wrangler config and keeps secrets out of Git', () => {
  for (const name of ['wrangler.toml', 'wrangler.json', 'wrangler.jsonc', 'wrangler.local.toml', 'migrations']) assert.equal(existsSync(new URL(name, root)), false, name);
  assert.match(read('.gitignore'), /^wrangler\.toml$/m);
  assert.match(read('.gitignore'), /^\.env\.\*$/m);
  assert.match(read('.gitignore'), /^\.dev\.vars$/m);
  assert.match(read('.env.example'), /^SITE_PASSWORD=$/m);
  assert.match(read('public/_headers'), /^\/\n  Cache-Control: no-cache$/m);
  assert.match(read('README.md'), /无需创建或绑定 D1/);
});

test('the installed Wrangler supports the Pages deployment command and branch option', () => {
  const result = spawnSync(process.execPath, [fileURLToPath(new URL('node_modules/wrangler/bin/wrangler.js', root)), 'pages', 'deploy', '--help'], {
    cwd: fileURLToPath(root), encoding: 'utf8', env: { ...process.env, WRANGLER_SEND_METRICS: 'false' }, timeout: 15_000,
  });
  assert.equal(result.status, 0, result.stderr || String(result.error || ''));
  assert.match(result.stdout, /wrangler pages deploy \[directory\]/);
  assert.match(result.stdout, /--project-name/);
  assert.match(result.stdout, /--branch/);
});
