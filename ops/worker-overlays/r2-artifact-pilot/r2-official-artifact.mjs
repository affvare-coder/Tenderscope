const maxArtifactBytes = 12 * 1024 * 1024;
const hashPattern = /^[0-9a-f]{64}$/;
function normalizeArtifactHash(value) {
  if (typeof value !== 'string') return null;
  const normalized = value.toLowerCase();
  return hashPattern.test(normalized) ? normalized : null;
}
const documentIdPattern = /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const publicKinds = new Set(['bid', 'boq', 'specification', 'atc', 'corrigendum', 'amendment']);

export function readArtifactConfiguration(readEnv) {
  if (readEnv('TENDERSCOPE_R2_ENABLED') !== 'true') return {status: 'r2_disabled'};
  const accountId = readEnv('TENDERSCOPE_R2_ACCOUNT_ID');
  const bucket = readEnv('TENDERSCOPE_R2_BUCKET');
  const accessKeyId = readEnv('TENDERSCOPE_R2_ACCESS_KEY_ID');
  const secretAccessKey = readEnv('TENDERSCOPE_R2_SECRET_ACCESS_KEY');
  if (!/^[0-9a-f]{32}$/.test(accountId ?? '') ||
      !/^[a-z0-9][a-z0-9-]{1,61}[a-z0-9]$/.test(bucket ?? '') ||
      !/^[A-Za-z0-9_+=/-]{16,128}$/.test(accessKeyId ?? '') ||
      !/^[A-Za-z0-9_+=/-]{16,128}$/.test(secretAccessKey ?? '')) {
    return {status: 'r2_config_incomplete'};
  }
  return {status: 'configured', endpoint: `https://${accountId}.r2.cloudflarestorage.com/${bucket}`,
    accessKeyId, secretAccessKey};
}

export async function checkOfficialArtifact({documentId, getDocument, download, hash, endpoint, request,
  verifyOnly = false}) {
  if (typeof documentId !== 'string' || !documentIdPattern.test(documentId)) {
    return {status: 'invalid_document_id'};
  }
  const source = await getDocument(documentId);
  const expected = normalizeArtifactHash(source?.content_hash);
  if (!source || source.availability !== 'available' || !publicKinds.has(source.kind) ||
      !expected) return {status: 'source_evidence_unavailable'};

  const key = `gem-artifacts/sha256/${expected}`;
  const url = `${endpoint}/${key}`;
  let expectedBytes = null;
  let reused = false;
  if (!verifyOnly) {
    const received = await download(source.official_url, {maxBytes: maxArtifactBytes});
    const bytes = received.bytes;
    if (received.status !== 'verified' || normalizeArtifactHash(received.content_hash) !== expected ||
        !(bytes instanceof Uint8Array) || bytes.byteLength < 1 ||
        bytes.byteLength > maxArtifactBytes || await hash(bytes) !== expected) {
      return {status: 'source_hash_mismatch'};
    }
    expectedBytes = bytes.byteLength;
    const write = await request(url, {
      method: 'PUT',
      headers: {
        'content-type': 'application/octet-stream',
        'if-none-match': '*',
        'x-amz-content-sha256': expected,
        'x-amz-storage-class': 'STANDARD'
      },
      body: bytes
    });
    await write.body?.cancel();
    if (write.status !== 200 && write.status !== 412) {
      return {status: 'r2_write_failed', http_status: write.status};
    }
    reused = write.status === 412;
  }

  const read = await request(url, {method: 'GET'});
  if (read.status !== 200 || !read.body || read.headers.has('content-range')) {
    await read.body?.cancel();
    return {status: 'r2_readback_failed', http_status: read.status};
  }
  const chunks = [];
  const limit = expectedBytes ?? maxArtifactBytes;
  const reader = read.body.getReader();
  let size = 0;
  try {
    while (true) {
      const {value, done} = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > limit) {
        await reader.cancel();
        return {status: 'r2_readback_mismatch'};
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  if (size < 1 || (expectedBytes !== null && size !== expectedBytes)) {
    return {status: 'r2_readback_mismatch'};
  }
  const restored = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    restored.set(chunk, offset);
    offset += chunk.byteLength;
  }
  if (await hash(restored) !== expected) {
    return {status: 'r2_readback_mismatch'};
  }

  const current = await getDocument(documentId);
  if (normalizeArtifactHash(current?.content_hash) !== expected || current?.official_url !== source.official_url ||
      current?.availability !== 'available' || current?.kind !== source.kind) {
    return {status: verifyOnly ? 'source_changed_during_readback' : 'source_changed_during_copy'};
  }
  const receipt = {sha256: expected, bytes: size, key};
  return verifyOnly ? {status: 'r2_stored_copy_verified', ...receipt}
    : {status: 'r2_copy_verified', ...receipt, reused};
}
