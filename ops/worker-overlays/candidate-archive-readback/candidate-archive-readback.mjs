import {sha256} from './documents.mjs';

const bucket = 'tenderscope-cold-archive';
const compressedLimit = 6 * 1024 * 1024;
const uncompressedLimit = 12_000_000;
const keyPattern = /^candidates\/([0-9a-f]{64})\.json\.gz$/;

export async function checkCandidateArchive({storage, key, compressedBytes}) {
  const digest = typeof key === 'string' ? key.match(keyPattern)?.[1] : null;
  if (!digest || !Number.isSafeInteger(compressedBytes) || compressedBytes < 1 ||
      compressedBytes > compressedLimit) {
    throw new Error('invalid_candidate_archive_request');
  }
  const {data, error} = await storage.from(bucket).download(key);
  if (error || !data || data.size !== compressedBytes) {
    throw new Error('candidate_archive_download_mismatch');
  }

  const reader = data.stream().pipeThrough(new DecompressionStream('gzip')).getReader();
  const chunks = [];
  let restoredBytes = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      restoredBytes += value.byteLength;
      if (restoredBytes > uncompressedLimit) throw new Error('candidate_archive_too_large');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => {});
    throw error;
  }
  const raw = new Uint8Array(restoredBytes);
  let offset = 0;
  for (const chunk of chunks) {
    raw.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (await sha256(raw) !== digest) throw new Error('candidate_archive_sha256_mismatch');

  const restored = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(raw));
  const {version, scope, ids, data: entries} = restored;
  if (version !== 1 || scope !== 'candidates' || !Array.isArray(ids) ||
      !Array.isArray(entries) || ids.length < 1 || ids.length > 500 ||
      entries.length !== ids.length || ids.some(id => typeof id !== 'string' || !id) ||
      new Set(ids).size !== ids.length ||
      JSON.stringify([...ids].sort()) !==
        JSON.stringify(entries.map(entry => entry?.bid_number).sort())) {
    throw new Error('candidate_archive_members_mismatch');
  }
  return {status: 'verified_candidate_archive', rows: ids.length, compressedBytes, restoredBytes, sha256: digest};
}
