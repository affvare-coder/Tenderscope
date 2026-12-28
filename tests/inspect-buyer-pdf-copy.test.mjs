import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync, truncateSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {fileURLToPath} from 'node:url';
import {PDFDocument} from 'pdf-lib';

const script = fileURLToPath(new URL('../ops/acceptance/inspect-buyer-pdf-copy.mjs', import.meta.url));
const source = 'https://bidplus.gem.gov.in/showbidDocument/1234';
const document = await PDFDocument.create();
document.addPage();
document.addPage();
const pdf = await document.save();
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
const path = () => join(mkdtempSync(join(tmpdir(), 'tenderscope-buyer-pdf-')), 'attachment.pdf');

function inspect(file, url = source, expectedHash) {
  return spawnSync(process.execPath, [script, url, file, ...(expectedHash ? [expectedHash] : [])],
    {encoding: 'utf8'});
}

test('counts PDF pages offline and keeps an unpinned or hash-matched copy provisional', () => {
  const file = path();
  writeFileSync(file, pdf);
  for (const [expected, status] of [
    [undefined, 'PROVISIONAL_COPY_ONLY'],
    [hash(pdf).toUpperCase(), 'HASH_MATCHED_PAGE_REVIEW_REQUIRED'],
  ]) {
    const r = inspect(file, source, expected);
    assert.equal(r.status, 0, r.stderr);
    assert.deepEqual(JSON.parse(r.stdout), {status, bytes: pdf.length, sha256: hash(pdf), page_count: 2});
  }
});

test('suppresses the page count when original bytes differ or fail PDF parsing', () => {
  const file = path();
  writeFileSync(file, pdf);
  const mismatch = inspect(file, source, '0'.repeat(64));
  assert.equal(mismatch.status, 1);
  assert.equal(JSON.parse(mismatch.stdout).status, 'SOURCE_HASH_MISMATCH');
  assert.equal(JSON.parse(mismatch.stdout).page_count, null);
  for (const invalid of ['<html>Unavailable</html>', '%PDF-1.7\n1 0 obj']) {
    writeFileSync(file, invalid);
    const r = inspect(file, source, hash(invalid));
    assert.equal(r.status, 1);
    assert.equal(JSON.parse(r.stdout).status, 'PDF_PAGE_COUNT_UNRESOLVED');
    assert.equal(JSON.parse(r.stdout).page_count, null);
  }
});

test('rejects unrelated origins, embedded credentials and oversized local files', () => {
  const file = path();
  writeFileSync(file, '');
  for (const url of ['http://bidplus.gem.gov.in/file.pdf', 'https://gem.gov.in.example.test/file.pdf',
    'https://user@bidplus.gem.gov.in/file.pdf']) {
    const r = inspect(file, url);
    assert.equal(r.status, 2);
    assert.equal(r.stdout, '');
  }
  truncateSync(file, 24 * 1024 * 1024 + 1);
  const r = inspect(file);
  assert.equal(r.status, 1);
  assert.equal(r.stdout, '');
  assert.equal(r.stderr.trim(), 'pdf_copy_too_large');
});
