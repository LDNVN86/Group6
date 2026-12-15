import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { after, before, test } from 'node:test';

// Keep test uploads out of the real uploads folder.
const uploadDir = fs.mkdtempSync(path.join(os.tmpdir(), 'group6-uploads-'));
process.env.UPLOAD_DIR = uploadDir;

const { default: express } = await import('express');
const { errorHandler } = await import('../src/middleware/error.middleware.js');
const { MEDIA_RULES, extensionMatches, mediaKindOf, sniffMediaType } = await import('../src/middleware/upload.middleware.js');
const { createUploadRouter, createUploadsStatic } = await import('../src/modules/uploads/uploads.routes.js');

const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 0x18]), Buffer.from('ftypmp42'), Buffer.alloc(2048, 7)]);
const WEBM = Buffer.concat([Buffer.from([0x1a, 0x45, 0xdf, 0xa3]), Buffer.alloc(256, 1)]);
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);

let server;
let baseUrl;

before(async () => {
  const app = express();
  const fakeAuth = (req, _res, next) => {
    req.user = { userId: 1, role: 2 };
    next();
  };
  app.use('/api/upload', createUploadRouter({ authenticate: fakeAuth }));
  app.use('/api/uploads', createUploadsStatic());
  app.use(errorHandler);
  await new Promise((resolve) => {
    server = app.listen(0, '127.0.0.1', resolve);
  });
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  await new Promise((resolve) => server.close(resolve));
  fs.rmSync(uploadDir, { recursive: true, force: true });
});

async function upload(parts) {
  const form = new FormData();
  for (const { data, type, name } of parts) form.append('files', new Blob([data], { type }), name);
  const response = await fetch(`${baseUrl}/api/upload/post-media`, { method: 'POST', body: form });
  return { status: response.status, body: await response.json() };
}

// Optional disk-backed boundary check. Stream one chunk at a time, never allocate a 10 GiB Buffer.
test('real multipart boundary: 10 GiB accepted, one extra byte rejected', {
  skip: process.env.LARGE_UPLOAD_TEST !== '1', timeout: 600000,
}, async () => {
  const chunk = Buffer.alloc(1024 ** 2);
  const size = 10 * 1024 ** 3;
  for (const extra of [0, 1]) {
    async function* body() {
      yield Buffer.from('--g6test\r\nContent-Disposition: form-data; name="files"; filename="limit.mp4"\r\nContent-Type: video/mp4\r\n\r\n');
      yield MP4;
      for (let n = size - MP4.length + extra; n > 0; n -= chunk.length) yield chunk.subarray(0, n);
      yield Buffer.from('\r\n--g6test--\r\n');
    }
    const res = await fetch(baseUrl + '/api/upload/post-media', {
      method: 'POST', duplex: 'half', body: body(), headers: { 'Content-Type': 'multipart/form-data; boundary=g6test' },
    });
    const json = await res.json();
    assert.equal(res.status, extra ? 413 : 201);
    if (!extra) {
      const file = json.data.files[0];
      const saved = path.join(uploadDir, 'videos', path.basename(file.url));
      assert.equal(fs.statSync(saved).size, size);
      fs.unlinkSync(saved);
    }
  }
});

function storedFiles() {
  return fs.readdirSync(uploadDir, { recursive: true }).filter((name) => /\.\w+$/.test(String(name)));
}

test('media type helpers accept only MP4/WebM videos and common images', () => {
  assert.equal(mediaKindOf('video/mp4'), 'video');
  assert.equal(mediaKindOf('video/webm'), 'video');
  assert.equal(mediaKindOf('image/png'), 'image');
  assert.equal(mediaKindOf('video/ogg'), null);
  assert.equal(mediaKindOf('video/x-msvideo'), null);
  assert.equal(mediaKindOf('application/x-msdownload'), null);
  assert.equal(extensionMatches('video/mp4', 'clip.MP4'), true);
  assert.equal(extensionMatches('video/mp4', 'clip.exe'), false);
  assert.equal(sniffMediaType(MP4), 'video/mp4');
  assert.equal(sniffMediaType(WEBM), 'video/webm');
  assert.equal(sniffMediaType(PNG), 'image/png');
  assert.equal(sniffMediaType(Buffer.from('MZ this is not a video file')), null);
});

test('uploads a valid MP4 and streams it with HTTP Range (206)', async () => {
  const { status, body } = await upload([{ data: MP4, type: 'video/mp4', name: 'canh-chua.mp4' }]);
  assert.equal(status, 201);
  const [file] = body.data.files;
  assert.equal(file.type, 'video');
  assert.equal(file.mimeType, 'video/mp4');
  assert.equal(file.size, MP4.length);
  assert.match(file.url, /\/api\/uploads\/videos\/[\w-]+\.mp4$/);

  const ranged = await fetch(file.url, { headers: { Range: 'bytes=0-99' } });
  assert.equal(ranged.status, 206);
  assert.equal(ranged.headers.get('accept-ranges'), 'bytes');
  assert.equal(ranged.headers.get('content-range'), `bytes 0-99/${MP4.length}`);
  assert.equal(ranged.headers.get('content-type'), 'video/mp4');
  assert.equal(ranged.headers.get('cross-origin-resource-policy'), 'cross-origin');
  assert.equal((await ranged.arrayBuffer()).byteLength, 100);
});

test('uploads WebM videos and images together', async () => {
  const { status, body } = await upload([
    { data: WEBM, type: 'video/webm', name: 'pho.webm' },
    { data: PNG, type: 'image/png', name: 'bia.png' },
  ]);
  assert.equal(status, 201);
  assert.deepEqual(body.data.files.map((file) => file.type), ['video', 'image']);
});

test('rejects unsupported formats with 415', async () => {
  const avi = await upload([{ data: Buffer.alloc(64, 1), type: 'video/x-msvideo', name: 'clip.avi' }]);
  assert.equal(avi.status, 415);
  assert.equal(avi.body.success, false);
  assert.equal(avi.body.details.code, 'UNSUPPORTED_MEDIA_TYPE');

  const wrongExtension = await upload([{ data: MP4, type: 'video/mp4', name: 'clip.exe' }]);
  assert.equal(wrongExtension.status, 415);
});

test('rejects a file whose content is not really a video and removes it', async () => {
  const before = storedFiles().length;
  const fake = await upload([
    { data: PNG, type: 'image/png', name: 'ok.png' },
    { data: Buffer.from('MZ' + 'x'.repeat(200)), type: 'video/mp4', name: 'virus.mp4' },
  ]);
  assert.equal(fake.status, 415);
  assert.equal(fake.body.details.code, 'INVALID_FILE_SIGNATURE');
  assert.equal(storedFiles().length, before, 'rejected uploads must not stay on disk');
});

test('accepts uploads beyond both old limits and enforces 10 GiB per file', async () => {
  const { validateImageFile, validateVideoFile } = await import('../../client/src/utils/postAttachments.js');
  const limit = 10 * 1024 ** 3;
  for (const [kind, type, validate] of [['image', 'image/png', validateImageFile], ['video', 'video/mp4', validateVideoFile]]) {
    assert.equal(MEDIA_RULES[kind].maxBytes, limit);
    assert.equal(validate({ type, size: limit }), '');
    assert.match(validate({ type, size: limit + 1 }), /10 GB/);
  }
  const image = await upload([{ data: Buffer.concat([PNG, Buffer.alloc(10 * 1024 ** 2)]), type: 'image/png', name: 'big.png' }]);
  assert.equal(image.status, 201);
  const video = await upload([{ data: Buffer.concat([MP4, Buffer.alloc(50 * 1024 ** 2)]), type: 'video/mp4', name: 'big.mp4' }]);
  assert.equal(video.status, 201);
});

test('rejects requests without files or with too many files', async () => {
  const empty = await fetch(`${baseUrl}/api/upload/post-media`, { method: 'POST', body: new FormData() });
  assert.equal(empty.status, 400);

  const many = await upload(Array.from({ length: 7 }, (_, index) => ({ data: PNG, type: 'image/png', name: `${index}.png` })));
  assert.equal(many.status, 400);
  assert.equal(many.body.details.code, 'TOO_MANY_FILES');
});
