const maxArtifactBytes = 12 * 1024 * 1024;
const hashPattern = /^[0-9a-f]{64}$/;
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

export async function copyOfficialArtifact({documentId, getDocument, download, hash, endpoint, request}) {
  if (typeof documentId !== 'string' || !documentIdPattern.test(documentId)) {
    return {status: 'invalid_document_id'};
  }
  const source = await getDocument(documentId);
  if (!source || source.availability !== 'available' || !publicKinds.has(source.kind) ||
      !hashPattern.test(source.content_hash ?? '')) return {status: 'source_evidence_unavailable'};

  const expected = source.content_hash;
  const received = await download(source.official_url, {maxBytes: maxArtifactBytes});
  const bytes = received.bytes;
  if (received.status !== 'verified' || received.content_hash !== expected ||
      !(bytes instanceof Uint8Array) || bytes.byteLength < 1 ||
      bytes.byteLength > maxArtifactBytes || await hash(bytes) !== expected) {
    return {status: 'source_hash_mismatch'};
  }

  const key = `gem-artifacts/sha256/${expected}`;
  const url = `${endpoint}/${key}`;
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

  const read = await request(url, {method: 'GET'});
  if (read.status !== 200 || !read.body || read.headers.has('content-range')) {
    await read.body?.cancel();
    return {status: 'r2_readback_failed', http_status: read.status};
  }
  const restored = new Uint8Array(bytes.byteLength);
  const reader = read.body.getReader();
  let size = 0;
  while (true) {
    const {value, done} = await reader.read();
    if (done) break;
    if (size + value.byteLength > restored.byteLength) {
      await reader.cancel();
      return {status: 'r2_readback_mismatch'};
    }
    restored.set(value, size);
    size += value.byteLength;
  }
  if (size !== bytes.byteLength || await hash(restored) !== expected) {
    return {status: 'r2_readback_mismatch'};
  }

  const current = await getDocument(documentId);
  if (current?.content_hash !== expected || current?.official_url !== source.official_url ||
      current?.availability !== 'available' || current?.kind !== source.kind) {
    return {status: 'source_changed_during_copy'};
  }
  return {status: 'r2_copy_verified', sha256: expected, bytes: size, key, reused: write.status === 412};
}
