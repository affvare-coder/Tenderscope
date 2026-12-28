// Offline check of a local buyer attachment. It emits no source URL or page text.
import {createHash} from 'node:crypto';
import {getDocument} from 'pdfjs-dist/legacy/build/pdf.mjs';
import {readSourceCopy} from './read-source-copy.mjs';

const maxBytes = 24 * 1024 * 1024;
const officialUrl = /^https:\/\/([a-z0-9-]+[.])*gem[.]gov[.]in\/[^\s#\\]+$/i;

async function pageCount(bytes) {
  if (bytes.subarray(0, 5).toString('ascii') !== '%PDF-') return null;
  const task = getDocument({
    data: new Uint8Array(bytes),
    disableFontFace: true,
    isEvalSupported: false,
    useWorkerFetch: false,
    useSystemFonts: false,
    stopAtErrors: true,
    verbosity: 0,
  });
  try {
    const pdf = await task.promise;
    return Number.isSafeInteger(pdf.numPages) && pdf.numPages > 0 ? pdf.numPages : null;
  } catch {
    return null;
  } finally {
    await task.destroy();
  }
}

const [url, path, expectedHash, extra] = process.argv.slice(2);
if (!url || url.trim() !== url || url.length > 2048 || !officialUrl.test(url) || !path || extra
  || (expectedHash !== undefined && !/^[a-f0-9]{64}$/i.test(expectedHash))) {
  process.stderr.write('Usage: node inspect-buyer-pdf-copy.mjs GEM_ATTACHMENT_URL LOCAL_PDF [EXPECTED_SHA256]\n');
  process.exitCode = 2;
} else {
  try {
    const bytes = await readSourceCopy(path, maxBytes);
    if (!bytes) {
      process.stderr.write('pdf_copy_too_large\n');
      process.exitCode = 1;
    } else {
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      const mismatch = expectedHash !== undefined && sha256 !== expectedHash.toLowerCase();
      const pages = mismatch ? null : await pageCount(bytes);
      const status = mismatch ? 'SOURCE_HASH_MISMATCH'
        : pages === null ? 'PDF_PAGE_COUNT_UNRESOLVED'
        : expectedHash ? 'HASH_MATCHED_PAGE_REVIEW_REQUIRED' : 'PROVISIONAL_COPY_ONLY';
      process.stdout.write(JSON.stringify({status, bytes: bytes.length, sha256, page_count: pages}) + '\n');
      if (pages === null) process.exitCode = 1;
    }
  } catch {
    process.stderr.write('pdf_copy_unreadable\n');
    process.exitCode = 1;
  }
}
