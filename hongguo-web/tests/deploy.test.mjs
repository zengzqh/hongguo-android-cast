import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = new URL('../', import.meta.url);
const read = name => readFileSync(new URL(name, root), 'utf8');

test('Cloudflare deployment targets Pages and explicitly publishes main', () => {
  const config = read('wrangler.toml');
  const pkg = JSON.parse(read('package.json'));
  assert.match(config, /^pages_build_output_dir\s*=\s*"dist"$/m);
  assert.match(config, /^compatibility_flags\s*=\s*\["nodejs_compat"\]$/m);
  assert.doesNotMatch(config, /^main\s*=/m);
  assert.equal(pkg.scripts.deploy, 'npm run build && wrangler pages deploy dist --project-name hongguo-web --branch main');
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
