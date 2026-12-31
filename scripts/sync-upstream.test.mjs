import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { mergeUpstream } from './sync-upstream.mjs';

function git(cwd, args, { allowFailure = false } = {}) {
  const result = spawnSync('git', args, { cwd, encoding: 'utf8' });
  if (!allowFailure && result.status !== 0) assert.fail(`git ${args.join(' ')} failed: ${result.stderr || result.stdout}`);
  return result;
}

function ok(cwd, args) {
  return git(cwd, args).stdout.trim();
}

function configure(cwd) {
  ok(cwd, ['config', 'user.name', 'Sync Test']);
  ok(cwd, ['config', 'user.email', 'sync-test@example.com']);
}

function init(cwd) {
  fs.mkdirSync(cwd, { recursive: true });
  ok(cwd, ['init', '-q', '-b', 'main']);
  configure(cwd);
}

function write(cwd, name, content) {
  const target = path.join(cwd, name);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.writeFileSync(target, content);
}

function read(cwd, name) {
  return fs.readFileSync(path.join(cwd, name), 'utf8');
}

function commit(cwd, message) {
  ok(cwd, ['add', '-A']);
  ok(cwd, ['commit', '-qm', message]);
}

function clone(root, source, destination) {
  ok(root, ['clone', '-q', source, destination]);
  configure(destination);
}

test('upstream sync updates old files, preserves fork conflicts, and can sync again', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hongguo-upstream-sync-'));
  try {
    const seed = path.join(root, 'seed');
    init(seed);
    for (const name of ['old.txt', 'own.txt', 'conflict.txt', 'remove.txt', 'own-delete.txt']) write(seed, name, 'base\n');
    write(seed, 'auto.txt', 'line 1\nline 2\nline 3\nline 4\nline 5\n');
    commit(seed, 'base');

    const fork = path.join(root, 'fork');
    const upstream = path.join(root, 'upstream');
    clone(root, seed, fork);
    clone(root, seed, upstream);

    write(fork, 'own.txt', 'fork own\n');
    write(fork, 'conflict.txt', 'fork conflict\n');
    write(fork, 'auto.txt', 'fork line 1\nline 2\nline 3\nline 4\nline 5\n');
    ok(fork, ['rm', '-q', 'own-delete.txt']);
    commit(fork, 'fork changes');

    write(upstream, 'old.txt', 'upstream old\n');
    write(upstream, 'conflict.txt', 'upstream conflict\n');
    write(upstream, 'auto.txt', 'line 1\nline 2\nline 3\nline 4\nupstream line 5\n');
    write(upstream, 'new.txt', 'new file\n');
    write(upstream, 'own-delete.txt', 'upstream edit\n');
    ok(upstream, ['rm', '-q', 'remove.txt']);
    commit(upstream, 'upstream changes');
    const firstUpstream = ok(upstream, ['rev-parse', 'HEAD']);

    ok(fork, ['remote', 'add', 'upstream', upstream]);
    ok(fork, ['fetch', '-q', 'upstream', 'main']);
    assert.throws(() => mergeUpstream({ cwd: fork, upstreamRef: 'upstream/main' }), /sync\/upstream/);
    ok(fork, ['checkout', '-qb', 'sync/upstream-test']);

    const reportPath = path.join(root, 'report.json');
    const markdownPath = path.join(root, 'report.md');
    const report = mergeUpstream({ cwd: fork, upstreamRef: 'upstream/main', reportPath, markdownPath });
    assert.equal(report.upToDate, false);
    assert.deepEqual([...report.conflicts].sort(), ['auto.txt', 'conflict.txt', 'own-delete.txt']);
    assert.equal(read(fork, 'old.txt'), 'upstream old\n');
    assert.equal(read(fork, 'new.txt'), 'new file\n');
    assert.equal(read(fork, 'own.txt'), 'fork own\n');
    assert.equal(read(fork, 'conflict.txt'), 'fork conflict\n');
    assert.equal(read(fork, 'auto.txt'), 'fork line 1\nline 2\nline 3\nline 4\nline 5\n');
    assert.equal(fs.existsSync(path.join(fork, 'remove.txt')), false);
    assert.equal(fs.existsSync(path.join(fork, 'own-delete.txt')), false);
    assert.equal(ok(fork, ['diff', '--name-only', '--diff-filter=U']), '');
    assert.match(fs.readFileSync(markdownPath, 'utf8'), /conflict\.txt/);
    assert.deepEqual(JSON.parse(fs.readFileSync(reportPath, 'utf8')).conflicts, report.conflicts);

    // The merge commit retains the upstream parent, so the next sync has a new base.
    ok(fork, ['commit', '-qm', 'sync merge']);
    const parents = ok(fork, ['rev-list', '--parents', '-n', '1', 'HEAD']).split(/\s+/);
    assert.equal(parents.length, 3);
    assert.ok(parents.includes(firstUpstream));

    write(upstream, 'old.txt', 'upstream old 2\n');
    write(upstream, 'auto.txt', 'line 1\nline 2\nline 3\nline 4\nupstream line 5 second\n');
    commit(upstream, 'upstream second update');
    ok(fork, ['fetch', '-q', 'upstream', 'main']);
    ok(fork, ['checkout', '-qb', 'sync/upstream-test-2']);
    const second = mergeUpstream({ cwd: fork, upstreamRef: 'upstream/main' });
    assert.equal(second.upToDate, false);
    assert.equal(read(fork, 'old.txt'), 'upstream old 2\n');
    assert.equal(read(fork, 'conflict.txt'), 'fork conflict\n');
    assert.equal(read(fork, 'auto.txt'), 'fork line 1\nline 2\nline 3\nline 4\nline 5\n');
    assert.ok(second.conflicts.includes('auto.txt'));
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});

test('sync refuses a dirty worktree before merging', () => {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'hongguo-upstream-dirty-'));
  try {
    const repository = path.join(root, 'repository');
    init(repository);
    write(repository, 'file.txt', 'base\n');
    commit(repository, 'base');
    ok(repository, ['checkout', '-qb', 'sync/upstream-dirty']);
    write(repository, 'untracked.txt', 'do not overwrite\n');
    assert.throws(() => mergeUpstream({ cwd: repository, upstreamRef: 'HEAD' }), /dirty worktree/);
    assert.equal(read(repository, 'untracked.txt'), 'do not overwrite\n');
  } finally {
    fs.rmSync(root, { recursive: true, force: true });
  }
});
