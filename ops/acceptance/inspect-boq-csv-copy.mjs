// Offline acceptance check. It does not fetch sources or write evidence to Project A.
import {createHash} from 'node:crypto';
import {officialScheduleCount} from '../source-review/official-count.mjs';
import {readSourceCopy} from './read-source-copy.mjs';

const maxBytes = 7_000_000;
const officialCsv = /^https:\/\/([a-z0-9-]+[.])*gem[.]gov[.]in\/[^\s?#\\]+[.]csv([?][^\s#\\]+)?$/i;

const [url, path, expectedHash, extra] = process.argv.slice(2);
if (!url || url.trim() !== url || url.length > 2048 || !officialCsv.test(url) || !path || extra
  || (expectedHash !== undefined && !/^[a-f0-9]{64}$/i.test(expectedHash))) {
  process.stderr.write('Usage: node inspect-boq-csv-copy.mjs GEM_CSV_URL LOCAL_CSV [EXPECTED_SHA256]\n');
  process.exitCode = 2;
} else {
  try {
    const bytes = await readSourceCopy(path, maxBytes);
    if (!bytes) {
      process.stderr.write('boq_copy_too_large\n');
      process.exitCode = 1;
    } else {
      const sha256 = createHash('sha256').update(bytes).digest('hex');
      let count = null;
      if (!expectedHash || sha256 === expectedHash.toLowerCase()) {
        try { count = officialScheduleCount(bytes); }
        catch { /* Invalid UTF-8 cannot establish a schedule count. */ }
      }
      const status = expectedHash && sha256 !== expectedHash.toLowerCase() ? 'SOURCE_HASH_MISMATCH'
        : count === null ? 'BOQ_RECORD_COUNT_UNRESOLVED'
        : expectedHash ? 'HASH_MATCHED_COUNT_REVIEW_REQUIRED' : 'PROVISIONAL_COPY_ONLY';
      process.stdout.write(JSON.stringify({status, bytes: bytes.length, sha256, schedule_count: count}) + '\n');
      if (count === null) process.exitCode = 1;
    }
  } catch {
    process.stderr.write('boq_copy_unreadable\n');
    process.exitCode = 1;
  }
}
