import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const [pdf] = process.argv.slice(2);
assert.equal(process.argv.length, 3, 'Usage: node ops/acceptance/ocr-page-8353993.mjs <official-canary-pdf>');

const reviewer = fileURLToPath(new URL('../source-review/ocr-page.mjs', import.meta.url));
const expectedSha = '9d270dc32a2c5b1ebb404c908b36df87445eeee4aeef009444ae71e3c13f2903';
const verify = (sha, page = '1') => spawnSync(process.execPath, [reviewer, pdf, sha, page], {
  encoding: 'utf8', timeout: 60_000,
});

const accepted = verify(expectedSha);
assert.equal(accepted.status, 0, accepted.stderr);
const report = JSON.parse(accepted.stdout);
assert.equal(report.status, 'PROVISIONAL_OCR_REQUIRES_REVIEW');
assert.equal(report.source_sha256, expectedSha);
assert.equal(report.page, 1);
assert.match(report.rendering.image_sha256, /^[a-f0-9]{64}$/);
assert.match(report.ocr.engine, /^tesseract /);
assert.match(report.provisional_text, /1\.8\s*mm internal Hexagon/i);
assert.match(report.provisional_text, /Multiunit Analog with Dia 4\.9\s*mm Length 12\s+2\s*mm/i);
assert.match(report.provisional_text, /Multiunit Healing Cap Dia 4\.9\s*mm Length 5\s*mm/i);
const analog = report.words.find(word => word.text === 'Analog');
assert.ok(analog?.box.length === 4 && analog.box.every(Number.isFinite));

const repeated = verify(expectedSha);
assert.equal(repeated.status, 0, repeated.stderr);
assert.equal(repeated.stdout, accepted.stdout, 'Pinned source and toolchain must produce the same review output');

const rejected = verify(`0${expectedSha.slice(1)}`);
assert.equal(rejected.status, 1);
assert.equal(rejected.stdout, '');
assert.match(rejected.stderr, /SHA-256 mismatch/);

const absent = verify(expectedSha, '2');
assert.equal(absent.status, 1);
assert.equal(absent.stdout, '');

process.stdout.write('GEM/2026/B/8353993: pinned page OCR is repeatable, ambiguous length is preserved, and wrong hash and absent page are rejected.\n');
