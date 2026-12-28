import {createReadStream} from 'node:fs';

export async function readSourceCopy(path, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of createReadStream(path, {end: maxBytes})) {
    size += chunk.length;
    if (size > maxBytes) return null;
    chunks.push(chunk);
  }
  return Buffer.concat(chunks, size);
}
