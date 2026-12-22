#!/usr/bin/env node
'use strict';

// Keep the existing command. Python's standard library handles EPUB and Pages archives.
const {spawnSync} = require('node:child_process');
const {join} = require('node:path');
const python = process.platform === 'win32' ? 'python' : 'python3';
const run = spawnSync(python, ['-I', join(__dirname, 'release-guard.py'), ...process.argv.slice(2)], {
  stdio: 'inherit'
});
if (run.error) console.error('Unable to run the release guard. Install Python 3.9 or newer.');
process.exitCode = run.status ?? 1;
