import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync, statSync} from 'node:fs';

const maxPdfBytes = 2_500_000;
const maxPage = 24;
const dpi = 300;
const maxDimension = 3000;
const language = 'eng';
const segmentation = '6';
const pngSignature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
const childOptions = {
  env: {...process.env, LC_ALL: 'C', OMP_THREAD_LIMIT: '1'},
  maxBuffer: 16 * 1024 * 1024,
  timeout: 20_000,
};

const sha256 = bytes => createHash('sha256').update(bytes).digest('hex');

function run(command, args, input) {
  const result = spawnSync(command, args, {...childOptions, input});
  if (result.error) throw Error(`${command}: ${result.error.message}`);
  if (result.status !== 0) {
    const detail = result.stderr.toString().trim().slice(0, 400);
    throw Error(`${command} failed${detail ? `: ${detail}` : ''}`);
  }
  return result;
}

function readOcr(tsv) {
  const [header, ...rows] = tsv.trimEnd().split('\n');
  if (!header.startsWith('level\tpage_num\tblock_num\t')) {
    throw Error('Tesseract did not provide page coordinates');
  }

  const words = [];
  const lines = new Map();
  for (const row of rows) {
    const [level, , block, paragraph, line, word, left, top, width, height, confidence, text] = row.split('\t');
    if (level !== '5' || !text?.trim()) continue;
    const lineKey = `${block}:${paragraph}:${line}`;
    if (!lines.has(lineKey)) lines.set(lineKey, []);
    lines.get(lineKey).push(text);
    words.push({
      block: Number(block), paragraph: Number(paragraph), line: Number(line), word: Number(word),
      box: [left, top, width, height].map(Number), confidence: Number(confidence), text,
    });
  }
  if (!words.length) throw Error('Tesseract found no readable text on this page');
  return {
    provisional_text: [...lines.values()].map(line => line.join(' ')).join('\n'),
    words,
  };
}

try {
  const [filename, expectedSha, page] = process.argv.slice(2);
  if (process.argv.length !== 5 || !filename || !/^[a-f0-9]{64}$/i.test(expectedSha ?? '') ||
    !/^[1-9]\d?$/.test(page ?? '') || Number(page) > maxPage) {
    throw Error(`Usage: node ops/source-review/ocr-page.mjs <local-pdf> <expected-sha256> <page 1–${maxPage}>`);
  }

  const stat = statSync(filename);
  if (!stat.isFile() || stat.size < 1 || stat.size > maxPdfBytes) {
    throw Error(`Expected a local PDF of 1–${maxPdfBytes} bytes`);
  }
  const pdf = readFileSync(filename);
  if (pdf.length !== stat.size) throw Error('Source PDF size changed while reading');
  const sourceSha = sha256(pdf);
  if (sourceSha !== expectedSha.toLowerCase()) throw Error('Source PDF SHA-256 mismatch');

  // Render the checked bytes directly, without reopening the input path.
  const rendering = ['-f', page, '-l', page, '-singlefile', '-r', String(dpi),
    '-scale-to', String(maxDimension), '-png', '-'];
  const image = run('pdftoppm', rendering, pdf).stdout;
  if (image.length < 24 || !image.subarray(0, 8).equals(pngSignature)) {
    throw Error('The requested page did not render as a PNG');
  }
  const tsv = run('tesseract', ['stdin', 'stdout', '-l', language, '--psm', segmentation, 'tsv'], image).stdout;
  const text = readOcr(tsv.toString());
  const poppler = run('pdftoppm', ['-v']).stderr.toString().split('\n')[0];
  const tesseract = run('tesseract', ['--version']).stdout.toString().split('\n')[0];

  process.stdout.write(`${JSON.stringify({
    status: 'PROVISIONAL_OCR_REQUIRES_REVIEW',
    source_sha256: sourceSha,
    page: Number(page),
    rendering: {
      engine: poppler, requested_dpi: dpi, max_dimension: maxDimension, image_sha256: sha256(image),
      width: image.readUInt32BE(16), height: image.readUInt32BE(20),
    },
    ocr: {engine: tesseract, language, page_segmentation_mode: Number(segmentation)},
    ...text,
  }, null, 2)}\n`);
} catch (error) {
  process.stderr.write(`${error.message}\n`);
  process.exitCode = 1;
}
