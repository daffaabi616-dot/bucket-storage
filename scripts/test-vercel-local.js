'use strict';

/**
 * Pengujian offline untuk handler API mode Vercel (api/index.mjs -> src/vercel-handler.js).
 * Vercel Blob diganti dengan klien tiruan di memori, sehingga seluruh alur
 * (seeding, upload, pencarian, unduh, hapus) dapat diuji tanpa akun Vercel.
 *
 * Jalankan: node scripts/test-vercel-local.js   (atau: bun scripts/test-vercel-local.js)
 */

const assert = require('assert');
const path = require('path');

const config = require('../src/config');

// Paksa mode "tanpa folder seed-assets" agar jalur aset inline (base64) ikut teruji,
// sama seperti kondisi di Vercel.
config.SEED_ASSETS_DIR = path.join(config.ROOT, '__seed_assets_tidak_ada__');

const blobStore = require('../src/blob-store');
const handler = require('../src/vercel-handler').fetch;

const BLOB_BASE = 'http://stub.blob.local/';

function createStubBlobClient() {
  const files = new Map();
  const toPath = (url) => String(url).slice(BLOB_BASE.length);

  return {
    files,
    async put(pathname, body, contentType) {
      const buffer = Buffer.from(body);
      files.set(pathname, { buffer, contentType });
      return { url: `${BLOB_BASE}${pathname}`, pathname, size: buffer.length };
    },
    async list(prefix) {
      return Array.from(files.entries())
        .filter(([p]) => p.startsWith(prefix))
        .map(([pathname, v]) => ({ pathname, url: `${BLOB_BASE}${pathname}`, size: v.buffer.length }));
    },
    async del(urlOrUrls) {
      const list = Array.isArray(urlOrUrls) ? urlOrUrls : [urlOrUrls];
      for (const url of list) files.delete(toPath(url));
    },
    async read(url) {
      const entry = files.get(toPath(url));
      if (!entry) throw new Error(`404 stub: ${url}`);
      return entry.buffer;
    },
  };
}

const stub = createStubBlobClient();
blobStore.setClient(stub);

async function call(method, endpoint, options = {}) {
  const headers = { ...(options.headers || {}) };
  const init = { method, headers };
  if (options.json !== undefined) {
    init.body = JSON.stringify(options.json);
    headers['Content-Type'] = 'application/json';
  } else if (options.body !== undefined) {
    init.body = options.body;
  }
  const response = await handler(new Request(`https://demo.vercel.app${endpoint}`, init));
  const buffer = Buffer.from(await response.arrayBuffer());
  let data = null;
  try {
    data = JSON.parse(buffer.toString('utf8'));
  } catch (err) {
    data = null;
  }
  return { status: response.status, headers: response.headers, data, buffer };
}

let passed = 0;
function check(name, condition, detail = '') {
  if (!condition) {
    console.error(`GAGAL: ${name} ${detail}`);
    process.exitCode = 1;
    return;
  }
  passed += 1;
  console.log(`OK: ${name}`);
}

async function main() {
  // 1. Health
  let r = await call('GET', '/api/health');
  check('health 200 & maxFileSize 4 MB', r.status === 200 && r.data.status === 'ok' && r.data.maxFileSize === 4 * 1024 * 1024);

  // 2. GET /api/buckets -> seeding otomatis ke Blob
  r = await call('GET', '/api/buckets');
  check('seeding otomatis: 5 bucket', r.status === 200 && r.data.buckets.length === 5, JSON.stringify(r.data).slice(0, 200));
  check('seeding: 16 folder & 22 file', r.data.summary.folderCount === 16 && r.data.summary.fileCount === 22, JSON.stringify(r.data.summary));
  const names = r.data.buckets.map((b) => b.name).sort().join(',');
  check('nama 5 bucket sesuai ketentuan', names === 'bucket-administrasi,bucket-akademik,bucket-arsip,bucket-dosen,bucket-materi', names);
  check('metadata.json + 22 blob file tersimpan', stub.files.size === 23, `ukuran=${stub.files.size}`);
  const jpgEntry = stub.files.get('bucket-administrasi/Surat_Menyurat/Scan_Surat_Tugas.jpg');
  check('aset JPG inline (cadangan) terunggah', Boolean(jpgEntry) && jpgEntry.contentType === 'image/jpeg' && jpgEntry.buffer.length > 1000, jpgEntry ? String(jpgEntry.buffer.length) : 'tidak ada');
  check('minimal 3 file tiap bucket', r.data.buckets.every((b) => b.fileCount >= 3));

  // 3. Detail bucket
  r = await call('GET', '/api/buckets/bucket-akademik');
  check('detail bucket-akademik: 4 folder, 6 file', r.status === 200 && r.data.bucket.folderCount === 4 && r.data.bucket.fileCount === 6);
  const krs = r.data.bucket.files.find((f) => f.name === 'KRS_Ahmad_Fauzan_2026.pdf');
  check('file punya URL Blob publik & downloadUrl', Boolean(krs) && krs.url.startsWith(BLOB_BASE) && krs.downloadUrl.startsWith('/api/files/bucket-akademik/'));

  // 4. Pencarian
  r = await call('GET', '/api/search?q=krs');
  check('pencarian "krs" -> 1 hasil', r.status === 200 && r.data.count === 1 && r.data.results[0].name === 'KRS_Ahmad_Fauzan_2026.pdf');
  r = await call('GET', '/api/search?q=cloud');
  check('pencarian "cloud" -> 7 hasil', r.status === 200 && r.data.count === 7, `count=${r.data && r.data.count}`);
  r = await call('GET', '/api/search?q=cloud&bucket=bucket-dosen');
  check(
    'pencarian "cloud" filter bucket-dosen -> 2 hasil',
    r.status === 200 && r.data.count === 2 && r.data.results.every((f) => f.bucket === 'bucket-dosen'),
    `count=${r.data && r.data.count}`
  );
  r = await call('GET', '/api/search?q=tidakadasamasekali');
  check('pencarian tanpa hasil -> 0', r.status === 200 && r.data.count === 0);

  // 5. Upload biner mentah
  const pdfBytes = Buffer.from('%PDF-1.4\n%uji upload vercel blob\n%%EOF\n');
  r = await call('POST', '/api/buckets/bucket-materi/files?folder=Tugas_Praktikum&name=Uji%20Upload%20Vercel.pdf', {
    headers: { 'Content-Type': 'application/pdf' },
    body: pdfBytes,
  });
  check('upload PDF ke folder -> 201', r.status === 201 && r.data.uploaded.length === 1 && r.data.uploaded[0].name === 'Uji Upload Vercel.pdf', JSON.stringify(r.data).slice(0, 200));
  const uploaded = r.data.uploaded[0];
  check('pathname blob aman (tanpa spasi)', stub.files.has('bucket-materi/Tugas_Praktikum/Uji_Upload_Vercel.pdf'));
  check('file tampil di detail bucket (5 file)', (await call('GET', '/api/buckets/bucket-materi')).data.bucket.fileCount === 5);
  check('file baru ditemukan pencarian', (await call('GET', '/api/search?q=vercel')).data.count === 1);

  // 6. Proxy unduh & lihat
  r = await call('GET', `/api/files/bucket-materi/${uploaded.id}?download=1`);
  check('unduh via /api/files -> isi sama & attachment', r.status === 200 && r.buffer.equals(pdfBytes) && String(r.headers.get('content-disposition')).startsWith('attachment;'), String(r.headers.get('content-disposition')));
  check('unduh: content-type application/pdf', r.headers.get('content-type') === 'application/pdf');
  r = await call('GET', `/api/files/bucket-materi/${uploaded.id}`);
  check('lihat inline tanpa download', r.status === 200 && String(r.headers.get('content-disposition')).startsWith('inline;'));

  // 7. Validasi upload
  r = await call('POST', '/api/buckets/bucket-materi/files?folder=Tugas_Praktikum&name=catatan.txt', {
    headers: { 'Content-Type': 'text/plain' },
    body: Buffer.from('teks'),
  });
  check('format TXT ditolak 400', r.status === 400 && /tidak diizinkan/.test(r.data.error));
  r = await call('POST', '/api/buckets/bucket-materi/files?folder=Folder_Tidak_Ada&name=a.pdf', {
    headers: { 'Content-Type': 'application/pdf' },
    body: pdfBytes,
  });
  check('folder tidak ada ditolak 400', r.status === 400 && /tidak ditemukan/.test(r.data.error));
  r = await call('POST', '/api/buckets/bucket-materi/files?folder=Tugas_Praktikum&name=besar.pdf', {
    headers: { 'Content-Type': 'application/pdf' },
    body: Buffer.alloc(4 * 1024 * 1024 + 10, 0x25),
  });
  check('file > 4 MB ditolak 413', r.status === 413, `status=${r.status}`);

  // 8. Upload nama sama -> mengganti file lama
  const pdfBytes2 = Buffer.from('%PDF-1.4\n%versi kedua\n%%EOF\n');
  r = await call('POST', '/api/buckets/bucket-materi/files?folder=Tugas_Praktikum&name=Uji%20Upload%20Vercel.pdf', {
    headers: { 'Content-Type': 'application/pdf' },
    body: pdfBytes2,
  });
  const replacedFile = r.data.uploaded[0];
  check('upload nama sama -> replaced=true', r.status === 201 && replacedFile.replaced === true);
  check('jumlah file tetap 5', (await call('GET', '/api/buckets/bucket-materi')).data.bucket.fileCount === 5);
  r = await call('GET', `/api/files/bucket-materi/${replacedFile.id}`);
  check('isi file terbaru yang tersimpan', r.buffer.equals(pdfBytes2));

  // 9. Hapus file
  r = await call('DELETE', `/api/buckets/bucket-materi/files/${replacedFile.id}`);
  check('hapus file -> 200', r.status === 200 && r.data.file.name === 'Uji Upload Vercel.pdf');
  check('file uji hilang dari pencarian', (await call('GET', '/api/search?q=vercel')).data.count === 0);
  check('file uji hilang dari Blob', !stub.files.has('bucket-materi/Tugas_Praktikum/Uji_Upload_Vercel.pdf'));
  check('jumlah file kembali 4', (await call('GET', '/api/buckets/bucket-materi')).data.bucket.fileCount === 4);

  // 10. Buat folder, buat bucket, hapus bucket
  r = await call('POST', '/api/buckets/bucket-materi/folders', { json: { name: 'Folder_Uji' } });
  check('buat folder -> 201', r.status === 201 && r.data.folder.name === 'Folder_Uji');
  r = await call('POST', '/api/buckets', { json: { name: 'bucket-uji-coba', description: 'Uji coba' } });
  check('buat bucket -> 201', r.status === 201 && r.data.bucket.name === 'bucket-uji-coba');
  // upload satu file ke bucket baru butuh folder dulu
  await call('POST', '/api/buckets/bucket-uji-coba/folders', { json: { name: 'Data' } });
  const up = await call('POST', '/api/buckets/bucket-uji-coba/files?folder=Data&name=contoh.jpg', {
    headers: { 'Content-Type': 'image/jpeg' },
    body: jpgEntry ? jpgEntry.buffer : Buffer.from([0xff, 0xd8, 0xff, 0xd9]),
  });
  check('upload ke bucket baru -> 201', up.status === 201);
  const beforeDelete = stub.files.size;
  r = await call('DELETE', '/api/buckets/bucket-uji-coba');
  check('hapus bucket -> 200', r.status === 200);
  check('blob bucket baru ikut terhapus', stub.files.size <= beforeDelete - 1, `sebelum=${beforeDelete} sesudah=${stub.files.size}`);
  check('bucket baru hilang dari daftar', (await call('GET', '/api/buckets')).data.buckets.length === 5);

  // 11. Validasi nama bucket & endpoint
  r = await call('POST', '/api/buckets', { json: { name: 'Bucket Salah!' } });
  check('nama bucket tidak valid -> 400', r.status === 400);
  r = await call('GET', '/api/tidak-ada');
  check('endpoint tak dikenal -> 404 JSON', r.status === 404 && Boolean(r.data && r.data.error));
  r = await call('GET', '/api/buckets/bucket-tidak-ada');
  check('bucket tidak ada -> 404', r.status === 404);

  console.log(`\nSelesai: ${passed} pemeriksaan lulus${process.exitCode ? ' (ADA YANG GAGAL)' : ''}.`);
}

main().catch((err) => {
  console.error('ERROR harness:', err);
  process.exit(1);
});
