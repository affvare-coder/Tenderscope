import {createHash} from 'node:crypto';
import {readdirSync, readFileSync} from 'node:fs';
import {join, relative, resolve, sep} from 'node:path';

function verify(root) {
  const manifest = readFileSync(new URL('./v42-source.sha256', import.meta.url), 'utf8');
  const files = new Map(readdirSync(root, {recursive: true, withFileTypes: true})
    .filter(entry => !entry.isDirectory())
    .map(entry => [relative(root, join(entry.parentPath, entry.name)).split(sep).join('/'), entry]));
  const problems = [];
  const expected = manifest.trim().split('\n');
  for (const line of expected) {
    const [digest, path] = line.split('  ');
    const entry = files.get(path);
    files.delete(path);
    if (!entry) {
      problems.push(`Missing file: ${path}`);
    } else if (!entry.isFile()) {
      problems.push(`Expected a regular file: ${path}`);
    } else {
      const actual = createHash('sha256').update(readFileSync(join(root, path))).digest('hex');
      if (actual !== digest) problems.push(`Hash mismatch: ${path}`);
    }
  }
  for (const path of files.keys()) problems.push(`Unexpected file: ${path}`);
  if (problems.length) throw new Error(problems.join('\n'));
  console.log(`Verified ${expected.length} files against the pinned TenderScope v42 source.`);
}

try {
  if (process.argv.length !== 3) throw new Error('Usage: node verify-base.mjs <unpacked provider bundle directory>');
  verify(resolve(process.argv[2]));
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
