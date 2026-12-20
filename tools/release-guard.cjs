#!/usr/bin/env node
'use strict';

// Fast, offline release hygiene, not a full secret or malware scanner.
const { spawnSync } = require('node:child_process');
const { readFileSync, lstatSync, appendFileSync } = require('node:fs');
const { posix: { basename, extname } } = require('node:path');
const assert = require('node:assert/strict');

const credentialPatterns = [
  ['private key block', /-----BEGIN (?:[A-Z0-9]+ )*PRIVATE KEY-----/],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,255}|github_pat_[A-Za-z0-9_]{35,255})\b/],
  ['AWS access key ID', /\b(?:AKIA|ASIA)[A-Z0-9]{16}\b/],
  ['Stripe secret key', /\b(?:sk|rk)_(?:test|live)_[A-Za-z0-9]{20,}\b/],
  ['Slack credential', /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/],
  ['Google API key', /\bAIza[A-Za-z0-9_-]{35}\b/],
  ['quoted credential assignment', /(?:^|[^A-Za-z0-9_])["']?(?:api[_-]?key|client[_-]?secret|access[_-]?token)["']?\s*[:=]\s*["'][A-Za-z0-9_+/.=-]{24,}["']/i]
];
const textTypes = new Set('.cjs .css .csv .html .js .json .jsx .map .md .mjs .py .sh .svg .toml .ts .tsx .txt .webmanifest .xml .yaml .yml'.split(' '));

function classifyPath(path) {
  const leaf = basename(path).toLowerCase();
  if (/^(?:bitbloom|kitchen-why)(?:-journal)?-\d{4}-\d{2}-\d{2}\.json$/i.test(leaf)) return 'app backup export';
  if (/(?:^|\/)(?:\.aws|\.ssh|\.gnupg|\.private|private|secrets|backups)(?:\/|$)/i.test(path)) return 'private directory';
  if (/^\.env(?:[._-]|$)/.test(leaf) || ['.envrc', '.netrc', '.npmrc', '.pypirc', '.git-credentials', 'credentials.json', 'secrets.json'].includes(leaf)) return 'credential/config file';
  if (/\.(?:pem|key|p12|pfx|kdbx|sqlite3?|db|dump|bak)$/i.test(leaf)) return 'private key, local database or backup';
  if (/^(?:bitbloom|kitchen-why|kelpchime|roshan)[-_ ].*(?:backup|export|save).*\.(?:json|zip)$/i.test(leaf)) return 'possible personal app archive';
  return null;
}

function scanText(data) {
  return credentialPatterns.flatMap(([label, pattern]) => pattern.test(data) ? [label] : []);
}

function selfTest() {
  assert.equal(classifyPath('public/.env.local'), 'credential/config file');
  assert.equal(classifyPath('private/letter.txt'), 'private directory');
  assert.equal(classifyPath('data/draft.sqlite3'), 'private key, local database or backup');
  assert.equal(classifyPath('BitBloom-progress-backup.json'), 'possible personal app archive');
  assert.equal(classifyPath('docs/Bitbloom.epub'), null);
  assert.equal(classifyPath('docs/favicon.png'), null);
  assert.deepEqual(scanText(['ghp', 'a'.repeat(36)].join('_')), ['GitHub token']);
  assert.deepEqual(scanText(['-----BEGIN', ' PRIVATE KEY-----'].join('')), ['private key block']);
  assert.deepEqual(scanText('Use environment variables for your api_key.'), []);
  assert.deepEqual(scanText('const sha = "' + 'a'.repeat(40) + '";'), []);
}

function main() {
  selfTest();
  const listing = spawnSync('git', ['ls-files', '-z', '--cached'], { encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });
  if (listing.error || listing.status !== 0) throw new Error('Run the release guard in the repository checkout.');
  let count = 0, scanned = 0;
  const findings = [];
  for (const path of new Set(listing.stdout.split('\0').filter(Boolean))) {
    count++;
    const kind = classifyPath(path);
    if (kind) { findings.push([path, kind]); continue; }
    const file = lstatSync(path, { throwIfNoEntry: false });
    if (!file) { findings.push([path, 'tracked file missing from checkout']); continue; }
    if (!file.isFile()) { findings.push([path, 'tracked entry is not a regular file']); continue; }
    if (!textTypes.has(extname(path).toLowerCase())) continue;
    if (file.size > 16 * 1024 * 1024) { findings.push([path, 'text file exceeds scan size']); continue; }
    scanned++;
    for (const reason of scanText(readFileSync(path, 'utf8'))) findings.push([path, reason]);
  }
  for (const [path, reason] of findings) {
    const safeName = scanText(path).length ? '[filename redacted]' : JSON.stringify(path);
    console.error('Release hygiene finding:', reason, 'in', safeName);
  }
  console.log('Release hygiene: %d tracked files, %d text files, %d findings.', count, scanned, findings.length);
  if (process.env.GITHUB_STEP_SUMMARY && process.env.GITHUB_ACTOR && /^[A-Za-z0-9-]+(?:\[bot\])?$/.test(process.env.GITHUB_ACTOR)) {
    const sha = /^[0-9a-f]{40}$/.test(process.env.GITHUB_SHA || '') ? process.env.GITHUB_SHA : 'unavailable';
    const validUser = v => typeof v === 'string' && /^[A-Za-z0-9-]+(?:\[bot\])?$/.test(v) ? '@' + v : 'not applicable';
    const validSha = v => typeof v === 'string' && /^[0-9a-f]{40}$/.test(v) ? v : 'not applicable';
    const checked = spawnSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' });
    appendFileSync(process.env.GITHUB_STEP_SUMMARY, '### Release hygiene\n' +
      '- GitHub-reported workflow actor: @' + process.env.GITHUB_ACTOR + '\n' +
      '- GitHub-reported run trigger: ' + validUser(process.env.GITHUB_TRIGGERING_ACTOR) + '\n' +
      '- Pull request submitted by: ' + validUser(process.env.RELEASE_PR_OPENER) + '\n' +
      '- Pull request head: ' + validSha(process.env.RELEASE_PR_HEAD) + '\n' +
      '- Checked checkout revision: ' + validSha(checked.stdout?.trim()) + '\n' +
      '- GitHub event revision: ' + sha + '\n' +
      '- Tracked files: ' + count + '; text scanned: ' + scanned + '; findings: ' + findings.length + '\n' +
      '- The actor is an account or app recorded for this run, not proof of a human identity.\n');
  }
  if (findings.length) process.exitCode = 1;
}

main();
