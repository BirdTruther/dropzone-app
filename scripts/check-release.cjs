const { readFileSync } = require('node:fs');
const { version } = require('../package.json');
const [major, minor, patch] = version.split('.');
// Dropzone displays 1.0.1 as v1.01, following the v1.00 release.
const expected = `v${major}.${minor}${patch}`;
const notes = readFileSync('CHANGELOG.md', 'utf8');
const latest = notes.match(/^## (v[\d.]+) - .+\r?\n- \S/m)?.[1];
if (latest !== expected) {
  throw new Error(`Expected CHANGELOG.md to start with notes for ${expected} (package ${version})`);
}
