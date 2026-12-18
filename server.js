'use strict';

/**
 * Bucket Storage - Server aplikasi
 * Web server HTTP murni (modul bawaan Node.js, tanpa dependensi eksternal).
 */

const http = require('http');
const fs = require('fs');
const path = require('path');

const config = require('./src/config');
const store = require('./src/store');
const { parseMultipart } = require('./src/multipart');
const { AppError } = store;

const STATIC_MIME = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.ico': 'image/x-icon',
};

// ---------------------------------------------------------------------------
// Helper HTTP
// ---------------------------------------------------------------------------

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(body),
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function sendError(res, err) {
  const isApp = err instanceof AppError;
  if (!isApp) console.error('[server error]', err);
  sendJson(res, isApp ? err.status : 500, {
    error: isApp ? err.message : 'Terjadi kesalahan pada server.',
  });
}

function sendText(res, status, text) {
  res.writeHead(status, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
  });
  res.end(text);
}

function readBody(req, limit) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let aborted = false;
    req.on('data', (chunk) => {
      if (aborted) return;
      size += chunk.length;
      if (size > limit) {
        aborted = true;
        req.pause();
        reject(new AppError(413, 'Ukuran data yang dikirim terlalu besar.'));
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      if (!aborted) resolve(Buffer.concat(chunks));
    });
    req.on('error', (err) => {
      if (!aborted) reject(err);
    });
  });
}

async function readJson(req) {
  const raw = await readBody(req, 1024 * 1024);
  if (!raw.length) return {};
  try {
    return JSON.parse(raw.toString('utf8'));
  } catch (err) {
    throw new AppError(400, 'Format data JSON tidak valid.');
  }
}

// ---------------------------------------------------------------------------
// File statis (frontend)
// ---------------------------------------------------------------------------

function serveStatic(res, pathname) {
  let rel;
  try {
    rel = decodeURIComponent(pathname === '/' ? '/index.html' : pathname);
  } catch (err) {
    return sendText(res, 400, '400 - Permintaan tidak valid');
  }
  const filePath = path.normalize(path.join(config.PUBLIC_DIR, rel));
  if (filePath !== config.PUBLIC_DIR && !filePath.startsWith(config.PUBLIC_DIR + path.sep)) {
    return sendText(res, 403, '403 - Akses ditolak');
  }
  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) return sendText(res, 404, '404 - Halaman tidak ditemukan');
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      'Content-Type': STATIC_MIME[ext] || 'application/octet-stream',
      'Content-Length': stat.size,
      'Cache-Control': 'no-cache',
    });
    fs.createReadStream(filePath).pipe(res);
  });
}

// ---------------------------------------------------------------------------
// Akses publik file yang tersimpan di bucket
// ---------------------------------------------------------------------------

function serveStoredFile(res, params, searchParams) {
  const [bucketName, folderName, storedName] = params;
  const found = store.getStoredFile(bucketName, folderName, storedName);
  if (!found) return sendText(res, 404, '404 - File tidak ditemukan di bucket.');

  let stat;
  try {
    stat = fs.statSync(found.absPath);
  } catch (err) {
    return sendText(res, 404, '404 - File tidak ditemukan di penyimpanan.');
  }

  const download = searchParams.get('download') === '1';
  const asciiName = found.record.name.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, "'");
  res.writeHead(200, {
    'Content-Type': found.record.mime || 'application/octet-stream',
    'Content-Length': stat.size,
    'Content-Disposition': `${download ? 'attachment' : 'inline'}; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(found.record.name)}`,
    'Cache-Control': 'public, max-age=3600',
    'X-Content-Type-Options': 'nosniff',
  });
  fs.createReadStream(found.absPath).pipe(res);
}

// ---------------------------------------------------------------------------
// Handler unggah file
// ---------------------------------------------------------------------------

/**
 * Unggah file dengan body biner mentah (satu file per request).
 * Dipakai oleh frontend (agar sama dengan mode Vercel) :
 *   POST /api/buckets/:name/files?folder=...&name=...
 */
async function handleRawUpload(req, res, bucketName, query) {
  const folder = query.get('folder') || '';
  const originalName = query.get('name') || '';
  if (!originalName) throw new AppError(400, 'Nama file wajib diisi.');
  const raw = await readBody(req, config.MAX_FILE_SIZE + 1024 * 1024);
  if (!raw.length) throw new AppError(400, `File "${originalName}" kosong.`);
  const mime = String(req.headers['content-type'] || 'application/octet-stream').split(';')[0].trim();
  const uploaded = store.saveUpload(bucketName, folder, { originalName, mime, data: raw });
  sendJson(res, 201, {
    message: `1 file berhasil diunggah ke folder "${folder}".`,
    folder,
    uploaded: [uploaded],
    errors: [],
  });
}

async function handleUpload(req, res, bucketName, query) {
  const contentType = req.headers['content-type'] || '';
  if (!contentType.toLowerCase().startsWith('multipart/form-data')) {
    throw new AppError(400, 'Gunakan multipart/form-data untuk mengunggah file.');
  }
  const raw = await readBody(req, config.MAX_BODY_SIZE);
  const parsed = parseMultipart(raw, contentType);
  if (!parsed) throw new AppError(400, 'Data unggahan tidak valid.');

  const folder = parsed.fields.folder || query.get('folder') || '';
  const files = parsed.files.filter((f) => f.fieldName === 'files' || f.fieldName === 'file');
  if (!files.length) throw new AppError(400, 'Pilih minimal satu file untuk diunggah.');
  if (files.length > config.MAX_FILES_PER_UPLOAD) {
    throw new AppError(400, `Maksimal ${config.MAX_FILES_PER_UPLOAD} file dalam satu kali unggah.`);
  }

  const uploaded = [];
  const errors = [];
  for (const file of files) {
    try {
      uploaded.push(
        store.saveUpload(bucketName, folder, {
          originalName: file.filename,
          mime: file.contentType,
          data: file.data,
        })
      );
    } catch (err) {
      if (err instanceof AppError) errors.push({ name: file.filename, message: err.message });
      else throw err;
    }
  }

  if (!uploaded.length) throw new AppError(400, errors.map((e) => e.message).join(' '));

  const message = `${uploaded.length} file berhasil diunggah ke folder "${folder}"${
    errors.length ? `, ${errors.length} file gagal` : ''
  }.`;
  sendJson(res, errors.length ? 207 : 201, { message, folder, uploaded, errors });
}

// ---------------------------------------------------------------------------
// Router API
// ---------------------------------------------------------------------------

async function handleApi(req, res, method, pathname, query) {
  const segments = pathname.split('/').filter(Boolean).map((s) => {
    try {
      return decodeURIComponent(s);
    } catch (err) {
      return s;
    }
  });

  // GET /api/health
  if (segments[1] === 'health' && method === 'GET') {
    return sendJson(res, 200, {
      status: 'ok',
      runtime: 'node',
      uptime: Math.round(process.uptime()),
      maxFileSize: config.MAX_FILE_SIZE,
    });
  }

  // GET /api/summary
  if (segments[1] === 'summary' && method === 'GET') {
    return sendJson(res, 200, store.getSummary());
  }

  // /api/buckets ...
  if (segments[1] === 'buckets') {
    // GET /api/buckets | POST /api/buckets
    if (segments.length === 2) {
      if (method === 'GET') {
        return sendJson(res, 200, {
          buckets: store.listBuckets(),
          summary: store.getSummary(),
          maxFileSize: config.MAX_FILE_SIZE,
        });
      }
      if (method === 'POST') {
        const body = await readJson(req);
        const bucket = store.createBucket(body.name, body.description);
        return sendJson(res, 201, { message: `Bucket "${bucket.name}" berhasil dibuat.`, bucket });
      }
      throw new AppError(405, 'Metode tidak didukung.');
    }

    const bucketName = segments[2];

    // GET /api/buckets/:name | DELETE /api/buckets/:name
    if (segments.length === 3) {
      if (method === 'GET') return sendJson(res, 200, { bucket: store.getBucket(bucketName) });
      if (method === 'DELETE') {
        const removed = store.deleteBucket(bucketName);
        return sendJson(res, 200, { message: `Bucket "${removed.name}" berhasil dihapus.`, bucket: removed });
      }
      throw new AppError(405, 'Metode tidak didukung.');
    }

    // POST /api/buckets/:name/folders
    if (segments[3] === 'folders' && segments.length === 4) {
      if (method === 'POST') {
        const body = await readJson(req);
        const folder = store.addFolder(bucketName, body.name);
        return sendJson(res, 201, { message: `Folder "${folder.name}" berhasil dibuat.`, folder });
      }
      throw new AppError(405, 'Metode tidak didukung.');
    }

    // POST /api/buckets/:name/files | DELETE /api/buckets/:name/files/:id
    if (segments[3] === 'files') {
      if (segments.length === 4 && method === 'POST') {
        const contentType = String(req.headers['content-type'] || '').toLowerCase();
        if (contentType.startsWith('multipart/form-data')) {
          return await handleUpload(req, res, bucketName, query);
        }
        return await handleRawUpload(req, res, bucketName, query);
      }
      if (segments.length === 5 && method === 'DELETE') {
        const removed = store.deleteFile(bucketName, segments[4]);
        return sendJson(res, 200, {
          message: `File "${removed.name}" berhasil dihapus.`,
          file: { id: removed.id, name: removed.name, folder: removed.folder },
        });
      }
    }

    throw new AppError(404, 'Endpoint API tidak ditemukan.');
  }

  // GET /api/search?q=...&bucket=...
  if (segments[1] === 'search' && segments.length === 2 && method === 'GET') {
    const q = query.get('q') || '';
    const bucket = query.get('bucket') || '';
    const results = store.search(q, bucket);
    return sendJson(res, 200, { query: q, bucket, count: results.length, results });
  }

  throw new AppError(404, 'Endpoint API tidak ditemukan.');
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;
    const method = req.method || 'GET';

    if (pathname.startsWith('/api/')) {
      return await handleApi(req, res, method, pathname, url.searchParams);
    }

    // Akses publik file: /files/:bucket/:folder/:storedName
    if (pathname.startsWith('/files/') && (method === 'GET' || method === 'HEAD')) {
      const parts = pathname.split('/').filter(Boolean);
      if (parts.length !== 4) return sendText(res, 404, '404 - File tidak ditemukan.');
      let params;
      try {
        params = parts.slice(1).map((p) => decodeURIComponent(p));
      } catch (err) {
        return sendText(res, 400, '400 - Permintaan tidak valid');
      }
      return serveStoredFile(res, params, url.searchParams);
    }

    if (method === 'GET' || method === 'HEAD') return serveStatic(res, pathname);

    return sendText(res, 405, '405 - Metode tidak didukung');
  } catch (err) {
    if (!res.headersSent) sendError(res, err);
    else res.end();
  }
});

function start() {
  store.load();
  if (store.listBuckets().length === 0) {
    const { runSeed } = require('./src/seed');
    const result = runSeed();
    console.log(`[init] Data awal dibuat: ${result.buckets} bucket, ${result.files} file contoh.`);
  }
  server.listen(config.PORT, config.HOST, () => {
    const shownHost = config.HOST === '0.0.0.0' ? 'localhost' : config.HOST;
    console.log(`Bucket Storage berjalan di http://${shownHost}:${config.PORT}`);
    console.log(`Penyimpanan file : ${config.STORAGE_DIR}`);
    console.log(`Metadata         : ${config.METADATA_FILE}`);
  });
}

if (require.main === module) start();

module.exports = { server, start };
