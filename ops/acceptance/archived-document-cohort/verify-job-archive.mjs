import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {gunzipSync} from 'node:zlib';

const compressedLimit = 6 * 1024 * 1024;
const restoredLimit = 12_000_000;
const receiptLimit = 64 * 1024;
const uuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
const utf8 = new TextDecoder('utf-8', {fatal: true});

class ArchiveVerificationError extends Error {}

function hasExpectedIds(actual, expected) {
  return Array.isArray(actual) && actual.length === expected.size
    && new Set(actual).size === expected.size
    && actual.every(id => expected.has(id));
}

export function verifyJobArchive(compressed, receipt) {
  const {scope, object_key, sha256, compressed_bytes, ids} = receipt ?? {};
  if (scope !== 'jobs' || typeof sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(sha256)
    || object_key !== `jobs/${sha256}.json.gz`
    || !Number.isSafeInteger(compressed_bytes) || compressed_bytes < 1 || compressed_bytes > compressedLimit
    || !Array.isArray(ids) || ids.length < 1 || ids.length > 500
    || ids.some(id => typeof id !== 'string' || !uuid.test(id)) || new Set(ids).size !== ids.length) {
    throw new ArchiveVerificationError('invalid_job_archive_receipt');
  }
  if (!(compressed instanceof Uint8Array) || compressed.byteLength !== compressed_bytes) {
    throw new ArchiveVerificationError('job_archive_size_mismatch');
  }

  let raw;
  try {
    raw = gunzipSync(compressed, {maxOutputLength: restoredLimit});
  } catch {
    throw new ArchiveVerificationError('job_archive_gzip_unreadable_or_over_limit');
  }
  if (createHash('sha256').update(raw).digest('hex') !== sha256) {
    throw new ArchiveVerificationError('job_archive_hash_mismatch');
  }
  let archive;
  try {
    archive = JSON.parse(utf8.decode(raw));
  } catch {
    throw new ArchiveVerificationError('invalid_job_archive_json');
  }
  const expected = new Set(ids);
  if (archive?.version !== 1 || archive.scope !== 'jobs' || !hasExpectedIds(archive.ids, expected)
    || !Array.isArray(archive.data) || !hasExpectedIds(archive.data.map(row => row?.id), expected)) {
    throw new ArchiveVerificationError('job_archive_members_mismatch');
  }
  return {status: 'verified_job_archive', jobs: ids.length, compressedBytes: compressed.byteLength, restoredBytes: raw.length};
}

async function readBounded(file, limit) {
  const chunks = [];
  let length = 0;
  for await (const chunk of createReadStream(file, {end: limit})) {
    length += chunk.length;
    if (length > limit) throw new ArchiveVerificationError('job_archive_input_over_limit');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, length);
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const [receiptPath, archivePath, extra] = process.argv.slice(2);
  try {
    if (!receiptPath || !archivePath || extra) {
      throw new ArchiveVerificationError('usage: node verify-job-archive.mjs RECEIPT.json ARCHIVE.json.gz');
    }
    const receipt = JSON.parse(utf8.decode(await readBounded(receiptPath, receiptLimit)));
    const compressed = await readBounded(archivePath, compressedLimit);
    process.stdout.write(JSON.stringify(verifyJobArchive(compressed, receipt)) + '\n');
  } catch (error) {
    const message = error instanceof ArchiveVerificationError ? error.message : 'job_archive_input_unreadable';
    process.stderr.write(message + '\n');
    process.exitCode = 1;
  }
}
