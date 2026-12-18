'use strict';

/**
 * Penyimpanan bucket untuk mode Vercel (serverless):
 * - Isi file disimpan di Vercel Blob (object storage), publik.
 * - Metadata seluruh bucket disimpan sebagai satu blob JSON: "metadata.json".
 * - Path file di blob: "<bucket>/<folder>/<nama-file>".
 *
 * Fungsi-fungsinya setara dengan src/store.js (mode server lokal), tetapi async.
 */

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const config = require('./config');
const { AppError, EXTENSION_MIME } = require('./store');
const { DEFAULT_BUCKETS, buildSample } = require('./seed');

const METADATA_PATH = 'metadata.json';
const MAX_FILE_SIZE = 4 * 1024 * 1024; // Batas ukuran body Vercel Functions (4,5 MB)
const BLOB_EXTRA_OPTIONS = { cacheControlMaxAge: 60 };

let client = null;

function getClient() {
  if (!client) client = require('./vercel-blob-client');
  return client;
}

/** Dipakai oleh pengujian lokal untuk mengganti Vercel Blob dengan klien tiruan. */
function setClient(customClient) {
  client = customClient;
}

function nowIso() {
  return new Date().toISOString();
}

// ---------------------------------------------------------------------------
// Validasi & bentuk data
// ---------------------------------------------------------------------------

function validateBucketName(name) {
  if (typeof name !== 'string' || !config.BUCKET_NAME_REGEX.test(name)) {
    throw new AppError(
      400,
      'Nama bucket harus 3-63 karakter, hanya huruf kecil, angka, dan tanda hubung (-), serta diawali huruf atau angka.'
    );
  }
}

function validateFolderName(name) {
  if (typeof name !== 'string' || !config.FOLDER_NAME_REGEX.test(name)) {
    throw new AppError(
      400,
      'Nama folder hanya boleh berisi huruf, angka, spasi, garis bawah (_), atau tanda hubung (-), maksimal 64 karakter.'
    );
  }
}

/** Nama file aman untuk pathname blob (huruf, angka, titik, garis bawah, tanda hubung). */
function toBlobFileName(name) {
  const ext = path.extname(name);
  const stem = path.basename(name, ext);
  const cleanStem = stem.replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '') || 'file';
  return `${cleanStem}${ext.toLowerCase()}`;
}

function bucketSummary(b) {
  return {
    name: b.name,
    description: b.description,
    createdAt: b.createdAt,
    folders: b.folders.slice(),
    folderCount: b.folders.length,
    fileCount: b.files.length,
    totalSize: b.files.reduce((sum, f) => sum + f.size, 0),
  };
}

function publicFile(bucketName, file) {
  const proxyUrl = `/api/files/${encodeURIComponent(bucketName)}/${encodeURIComponent(file.id)}`;
  return {
    id: file.id,
    name: file.name,
    size: file.size,
    mime: file.mime,
    uploadedAt: file.uploadedAt,
    bucket: bucketName,
    folder: file.folder,
    url: file.url, // URL publik Vercel Blob (untuk melihat file)
    downloadUrl: `${proxyUrl}?download=1`, // unduhan dengan Content-Disposition: attachment
  };
}

function bucketDetail(b) {
  return {
    ...bucketSummary(b),
    folders: b.folders.map((name) => {
      const files = b.files.filter((f) => f.folder === name);
      return {
        name,
        fileCount: files.length,
        totalSize: files.reduce((sum, f) => sum + f.size, 0),
      };
    }),
    files: b.files
      .slice()
      .sort((x, y) => x.name.localeCompare(y.name))
      .map((f) => publicFile(b.name, f)),
  };
}

function summarize(state) {
  const buckets = state.buckets;
  return {
    bucketCount: buckets.length,
    folderCount: buckets.reduce((sum, b) => sum + b.folders.length, 0),
    fileCount: buckets.reduce((sum, b) => sum + b.files.length, 0),
    totalSize: buckets.reduce((sum, b) => sum + b.files.reduce((s, f) => s + f.size, 0), 0),
  };
}

function findBucket(state, name) {
  const bucket = state.buckets.find((b) => b.name === name);
  if (!bucket) throw new AppError(404, `Bucket "${name}" tidak ditemukan.`);
  return bucket;
}

// ---------------------------------------------------------------------------
// Metadata di Vercel Blob (metadata.json)
// ---------------------------------------------------------------------------

async function readState() {
  const blobs = await getClient().list(METADATA_PATH);
  const meta = blobs.find((b) => b.pathname === METADATA_PATH);
  if (!meta) return null;
  const raw = await getClient().read(meta.url);
  try {
    const parsed = JSON.parse(Buffer.isBuffer(raw) ? raw.toString('utf8') : String(raw));
    return { buckets: Array.isArray(parsed.buckets) ? parsed.buckets : [] };
  } catch (err) {
    return { buckets: [] };
  }
}

async function writeState(state) {
  await getClient().put(
    METADATA_PATH,
    Buffer.from(JSON.stringify(state), 'utf8'),
    'application/json',
    BLOB_EXTRA_OPTIONS
  );
}

/** Seeding awal: 5 bucket, 16 folder, dan 22 file contoh diunggah ke Vercel Blob. */
async function seedStore() {
  const c = getClient();
  const state = { buckets: [] };
  for (const def of DEFAULT_BUCKETS) {
    const bucket = {
      name: def.name,
      description: def.description,
      createdAt: nowIso(),
      folders: def.folders.slice(),
      files: [],
    };
    const records = await Promise.all(
      def.files.map(async (f) => {
        const data = buildSample(f);
        const ext = path.extname(f.name).toLowerCase();
        const mime = EXTENSION_MIME[ext] || 'application/octet-stream';
        const storedName = toBlobFileName(f.name);
        const blob = await c.put(`${def.name}/${f.folder}/${storedName}`, data, mime, BLOB_EXTRA_OPTIONS);
        return {
          id: crypto.randomUUID(),
          name: f.name,
          folder: f.folder,
          storedName,
          url: blob.url,
          size: data.length,
          mime,
          uploadedAt: nowIso(),
        };
      })
    );
    bucket.files.push(...records);
    state.buckets.push(bucket);
  }
  await writeState(state);
}

let seedingPromise = null;

/** Ambil state dari Blob; jika metadata belum ada, lakukan seeding otomatis. */
async function getState() {
  const existing = await readState();
  if (existing) return existing; // metadata ada (walau semua bucket sudah dihapus) -> jangan seed ulang

  if (!seedingPromise) {
    seedingPromise = seedStore().finally(() => {
      seedingPromise = null;
    });
  }
  await seedingPromise;
  const seeded = await readState();
  return seeded || { buckets: [] };
}

async function ensureSeeded() {
  await getState();
}

// ---------------------------------------------------------------------------
// Operasi bucket
// ---------------------------------------------------------------------------

async function getOverview() {
  const state = await getState();
  return {
    buckets: state.buckets.map(bucketSummary),
    summary: summarize(state),
  };
}

async function listBuckets() {
  const state = await getState();
  return state.buckets.map(bucketSummary);
}

async function getSummary() {
  const state = await getState();
  return summarize(state);
}

async function getBucket(name) {
  const state = await getState();
  return bucketDetail(findBucket(state, name));
}

async function createBucket(name, description = '') {
  const state = await getState();
  const cleanName = String(name || '').trim().toLowerCase();
  validateBucketName(cleanName);
  if (state.buckets.some((b) => b.name === cleanName)) {
    throw new AppError(409, `Bucket "${cleanName}" sudah ada. Gunakan nama lain.`);
  }
  const bucket = {
    name: cleanName,
    description: String(description || '').trim().slice(0, 200),
    createdAt: nowIso(),
    folders: [],
    files: [],
  };
  state.buckets.push(bucket);
  await writeState(state);
  return bucketSummary(bucket);
}

async function deleteBucket(name) {
  const state = await getState();
  const index = state.buckets.findIndex((b) => b.name === name);
  if (index === -1) throw new AppError(404, `Bucket "${name}" tidak ditemukan.`);
  const [removed] = state.buckets.splice(index, 1);
  const urls = removed.files.map((f) => f.url).filter(Boolean);
  await writeState(state);
  if (urls.length) {
    try {
      await getClient().del(urls);
    } catch (err) {
      console.error('[blob] gagal menghapus sebagian blob bucket:', err.message);
    }
  }
  return bucketSummary(removed);
}

// ---------------------------------------------------------------------------
// Operasi folder
// ---------------------------------------------------------------------------

async function addFolder(bucketName, folderName) {
  const state = await getState();
  const bucket = findBucket(state, bucketName);
  const clean = String(folderName || '').trim().replace(/\s+/g, ' ');
  validateFolderName(clean);
  if (bucket.folders.some((f) => f.toLowerCase() === clean.toLowerCase())) {
    throw new AppError(409, `Folder "${clean}" sudah ada di bucket ini.`);
  }
  bucket.folders.push(clean);
  await writeState(state);
  return { name: clean, fileCount: 0, totalSize: 0 };
}

// ---------------------------------------------------------------------------
// Operasi file
// ---------------------------------------------------------------------------

async function saveUpload(bucketName, folderName, { originalName, mime, data }) {
  const state = await getState();
  const bucket = findBucket(state, bucketName);
  const folder = bucket.folders.find((f) => f === folderName);
  if (!folder) {
    throw new AppError(400, `Folder "${folderName || ''}" tidak ditemukan di bucket "${bucket.name}".`);
  }

  const base = path.basename(String(originalName || '').replace(/\\/g, '/')).trim();
  if (!base || base === '.' || base === '..') throw new AppError(400, 'Nama file tidak valid.');

  const ext = path.extname(base).toLowerCase();
  if (!config.ALLOWED_EXTENSIONS.includes(ext)) {
    throw new AppError(400, `Format file "${base}" tidak diizinkan. Gunakan PDF, DOCX, XLSX, atau JPG.`);
  }
  if (!data || data.length === 0) throw new AppError(400, `File "${base}" kosong.`);
  if (data.length > MAX_FILE_SIZE) {
    throw new AppError(
      413,
      `Ukuran file "${base}" melebihi batas ${MAX_FILE_SIZE / (1024 * 1024)} MB (batas Vercel).`
    );
  }

  // Ganti file lama bila nama sama di folder yang sama.
  let replaced = false;
  const oldUrls = [];
  const existingIndex = bucket.files.findIndex(
    (f) => f.folder === folder && f.name.toLowerCase() === base.toLowerCase()
  );
  if (existingIndex !== -1) {
    const old = bucket.files[existingIndex];
    if (old.url) oldUrls.push(old.url);
    bucket.files.splice(existingIndex, 1);
    replaced = true;
  }

  let storedName = toBlobFileName(base);
  if (bucket.files.some((f) => f.folder === folder && f.storedName === storedName)) {
    storedName = `${toBlobFileName(path.basename(base, ext))}-${Date.now().toString(36)}${ext}`;
  }

  const mimeType = EXTENSION_MIME[ext] || mime || 'application/octet-stream';
  const blob = await getClient().put(
    `${bucket.name}/${folder}/${storedName}`,
    data,
    mimeType,
    BLOB_EXTRA_OPTIONS
  );

  const record = {
    id: crypto.randomUUID(),
    name: base,
    folder,
    storedName,
    url: blob.url,
    size: data.length,
    mime: mimeType,
    uploadedAt: nowIso(),
  };
  bucket.files.push(record);
  await writeState(state);

  // Hapus blob lama yang tidak lagi dipakai (kecuali URL-nya sama dengan blob baru).
  const oldToDelete = oldUrls.filter((url) => url !== blob.url);
  if (oldToDelete.length) {
    try {
      await getClient().del(oldToDelete);
    } catch (err) {
      console.error('[blob] gagal menghapus blob lama:', err.message);
    }
  }

  return { ...publicFile(bucket.name, record), replaced };
}

async function deleteFile(bucketName, fileId) {
  const state = await getState();
  const bucket = findBucket(state, bucketName);
  const index = bucket.files.findIndex((f) => f.id === fileId);
  if (index === -1) throw new AppError(404, 'File tidak ditemukan.');
  const [removed] = bucket.files.splice(index, 1);
  await writeState(state);
  if (removed.url) {
    try {
      await getClient().del([removed.url]);
    } catch (err) {
      console.error('[blob] gagal menghapus blob file:', err.message);
    }
  }
  return removed;
}

/** Ambil isi file dari Blob (untuk endpoint unduhan /api/files/:bucket/:id). */
async function getFileContent(bucketName, fileId) {
  const state = await getState();
  const bucket = state.buckets.find((b) => b.name === bucketName);
  if (!bucket) return null;
  const record = bucket.files.find((f) => f.id === fileId);
  if (!record) return null;
  const raw = await getClient().read(record.url);
  return { buffer: Buffer.from(raw), record, bucket: bucket.name };
}

// ---------------------------------------------------------------------------
// Pencarian
// ---------------------------------------------------------------------------

async function search(query, bucketName = '') {
  const keyword = String(query || '').trim().toLowerCase();
  if (!keyword) return [];
  const state = await getState();
  const results = [];
  for (const bucket of state.buckets) {
    if (bucketName && bucket.name !== bucketName) continue;
    for (const file of bucket.files) {
      if (file.name.toLowerCase().includes(keyword)) {
        results.push(publicFile(bucket.name, file));
      }
    }
  }
  results.sort((a, b) => a.name.localeCompare(b.name) || a.bucket.localeCompare(b.bucket));
  return results;
}

module.exports = {
  MAX_FILE_SIZE,
  METADATA_PATH,
  setClient,
  ensureSeeded,
  getOverview,
  listBuckets,
  getSummary,
  getBucket,
  createBucket,
  deleteBucket,
  addFolder,
  saveUpload,
  deleteFile,
  getFileContent,
  search,
};
