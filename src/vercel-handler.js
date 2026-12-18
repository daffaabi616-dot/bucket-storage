'use strict';

/**
 * Handler REST API untuk Vercel Functions (Web Standard fetch handler).
 * Semua path /api/* diarahkan ke fungsi ini lewat vercel.json (rewrites):
 *   GET/POST   /api/buckets
 *   GET/DELETE /api/buckets/:name
 *   POST       /api/buckets/:name/folders
 *   POST       /api/buckets/:name/files?folder=..&name=..   (body biner file)
 *   DELETE     /api/buckets/:name/files/:id
 *   GET        /api/files/:bucket/:id[?download=1]          (proxy unduhan Blob)
 *   GET        /api/search?q=..&bucket=..
 *   GET        /api/health
 */

const config = require('./config');
const blobStore = require('./blob-store');
const { AppError } = require('./store');

function json(status, payload) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

function plain(status, message) {
  return new Response(message, {
    status,
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' },
  });
}

async function readJsonBody(request) {
  const raw = await request.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new AppError(400, 'Format data JSON tidak valid.');
  }
}

function safeDecode(segment) {
  try {
    return decodeURIComponent(segment);
  } catch (err) {
    return segment;
  }
}

async function route(request, method, url) {
  const rawSegments = url.pathname.split('/').filter(Boolean).map(safeDecode);
  const segments = rawSegments[0] === 'api' ? rawSegments.slice(1) : rawSegments;

  // GET /api/health
  if (segments[0] === 'health' && segments.length === 1 && method === 'GET') {
    return json(200, { status: 'ok', runtime: 'vercel', maxFileSize: blobStore.MAX_FILE_SIZE });
  }

  // /api/buckets ...
  if (segments[0] === 'buckets') {
    // GET /api/buckets | POST /api/buckets
    if (segments.length === 1) {
      if (method === 'GET') {
        const overview = await blobStore.getOverview();
        return json(200, {
          buckets: overview.buckets,
          summary: overview.summary,
          maxFileSize: blobStore.MAX_FILE_SIZE,
        });
      }
      if (method === 'POST') {
        const body = await readJsonBody(request);
        const bucket = await blobStore.createBucket(body.name, body.description);
        return json(201, { message: `Bucket "${bucket.name}" berhasil dibuat.`, bucket });
      }
      throw new AppError(405, 'Metode tidak didukung.');
    }

    const bucketName = segments[1];

    // GET /api/buckets/:name | DELETE /api/buckets/:name
    if (segments.length === 2) {
      if (method === 'GET') {
        return json(200, { bucket: await blobStore.getBucket(bucketName) });
      }
      if (method === 'DELETE') {
        const removed = await blobStore.deleteBucket(bucketName);
        return json(200, { message: `Bucket "${removed.name}" berhasil dihapus.`, bucket: removed });
      }
      throw new AppError(405, 'Metode tidak didukung.');
    }

    // POST /api/buckets/:name/folders
    if (segments[2] === 'folders' && segments.length === 3) {
      if (method === 'POST') {
        const body = await readJsonBody(request);
        const folder = await blobStore.addFolder(bucketName, body.name);
        return json(201, { message: `Folder "${folder.name}" berhasil dibuat.`, folder });
      }
      throw new AppError(405, 'Metode tidak didukung.');
    }

    // POST /api/buckets/:name/files | DELETE /api/buckets/:name/files/:id
    if (segments[2] === 'files') {
      if (segments.length === 3 && method === 'POST') {
        const folder = url.searchParams.get('folder') || '';
        const originalName = url.searchParams.get('name') || '';
        if (!originalName) throw new AppError(400, 'Nama file wajib diisi.');
        const buffer = Buffer.from(await request.arrayBuffer());
        if (!buffer.length) throw new AppError(400, `File "${originalName}" kosong.`);
        const mime = (request.headers.get('content-type') || 'application/octet-stream').split(';')[0].trim();
        const uploaded = await blobStore.saveUpload(bucketName, folder, {
          originalName,
          mime,
          data: buffer,
        });
        return json(201, {
          message: `1 file berhasil diunggah ke folder "${folder}".`,
          folder,
          uploaded: [uploaded],
          errors: [],
        });
      }
      if (segments.length === 4 && method === 'DELETE') {
        const removed = await blobStore.deleteFile(bucketName, segments[3]);
        return json(200, {
          message: `File "${removed.name}" berhasil dihapus.`,
          file: { id: removed.id, name: removed.name, folder: removed.folder },
        });
      }
    }

    throw new AppError(404, 'Endpoint API tidak ditemukan.');
  }

  // GET /api/files/:bucket/:id[?download=1] -> unduh/tampilkan file dari Vercel Blob
  if (segments[0] === 'files' && segments.length === 3 && method === 'GET') {
    const bucketName = segments[1];
    const fileId = segments[2];
    const download = url.searchParams.get('download') === '1';
    const found = await blobStore.getFileContent(bucketName, fileId);
    if (!found) return plain(404, '404 - File tidak ditemukan.');

    const asciiName = found.record.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, "'");
    return new Response(found.buffer, {
      status: 200,
      headers: {
        'Content-Type': found.record.mime || 'application/octet-stream',
        'Content-Length': String(found.buffer.length),
        'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(found.record.name)}`,
        'Cache-Control': 'no-store',
        'X-Content-Type-Options': 'nosniff',
      },
    });
  }

  // GET /api/search?q=...&bucket=...
  if (segments[0] === 'search' && segments.length === 1 && method === 'GET') {
    const q = url.searchParams.get('q') || '';
    const bucket = url.searchParams.get('bucket') || '';
    const results = await blobStore.search(q, bucket);
    return json(200, { query: q, bucket, count: results.length, results });
  }

  throw new AppError(404, 'Endpoint API tidak ditemukan.');
}

async function handleRequest(request) {
  try {
    const url = new URL(request.url);
    const method = request.method || 'GET';
    return await route(request, method, url);
  } catch (err) {
    const isAppError = err instanceof AppError;
    if (!isAppError) console.error('[vercel api error]', err);
    return json(isAppError ? err.status : 500, {
      error: isAppError ? err.message : 'Terjadi kesalahan pada server.',
    });
  }
}

module.exports = { fetch: handleRequest };
