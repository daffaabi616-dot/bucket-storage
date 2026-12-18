'use strict';

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const config = require('./config');

const EXTENSION_MIME = {
  '.pdf': 'application/pdf',
  '.docx': 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
};

class AppError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

let state = null;

function ensureBaseDirs() {
  fs.mkdirSync(config.DATA_DIR, { recursive: true });
  fs.mkdirSync(config.STORAGE_DIR, { recursive: true });
}

function load() {
  if (state) return state;
  ensureBaseDirs();
  if (fs.existsSync(config.METADATA_FILE)) {
    try {
      const raw = JSON.parse(fs.readFileSync(config.METADATA_FILE, 'utf8'));
      state = { buckets: Array.isArray(raw.buckets) ? raw.buckets : [] };
    } catch (err) {
      state = { buckets: [] };
    }
  } else {
    state = { buckets: [] };
  }
  return state;
}

function save() {
  ensureBaseDirs();
  const tmp = `${config.METADATA_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(state, null, 2));
  fs.renameSync(tmp, config.METADATA_FILE);
}

/** Hapus seluruh metadata dan folder storage (dipakai oleh seed --force). */
function resetState() {
  state = null;
  fs.rmSync(config.STORAGE_DIR, { recursive: true, force: true });
  fs.rmSync(config.DATA_DIR, { recursive: true, force: true });
  ensureBaseDirs();
  state = { buckets: [] };
}

// ---------------------------------------------------------------------------
// Validasi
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

function findBucket(name) {
  const bucket = load().buckets.find((b) => b.name === name);
  if (!bucket) throw new AppError(404, `Bucket "${name}" tidak ditemukan.`);
  return bucket;
}

// ---------------------------------------------------------------------------
// Bentuk data untuk API
// ---------------------------------------------------------------------------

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
  const url = `/files/${encodeURIComponent(bucketName)}/${encodeURIComponent(file.folder)}/${encodeURIComponent(file.storedName)}`;
  return {
    id: file.id,
    name: file.name,
    size: file.size,
    mime: file.mime,
    uploadedAt: file.uploadedAt,
    bucket: bucketName,
    folder: file.folder,
    url,
    downloadUrl: `${url}?download=1`,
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

// ---------------------------------------------------------------------------
// Operasi bucket
// ---------------------------------------------------------------------------

function listBuckets() {
  return load().buckets.map(bucketSummary);
}

function getBucket(name) {
  return bucketDetail(findBucket(name));
}

function createBucket(name, description = '') {
  load();
  const cleanName = String(name || '').trim().toLowerCase();
  validateBucketName(cleanName);
  if (state.buckets.some((b) => b.name === cleanName)) {
    throw new AppError(409, `Bucket "${cleanName}" sudah ada. Gunakan nama lain.`);
  }
  const bucket = {
    name: cleanName,
    description: String(description || '').trim().slice(0, 200),
    createdAt: new Date().toISOString(),
    folders: [],
    files: [],
  };
  fs.mkdirSync(path.join(config.STORAGE_DIR, cleanName), { recursive: true });
  state.buckets.push(bucket);
  save();
  return bucketSummary(bucket);
}

function deleteBucket(name) {
  load();
  const index = state.buckets.findIndex((b) => b.name === name);
  if (index === -1) throw new AppError(404, `Bucket "${name}" tidak ditemukan.`);
  const [removed] = state.buckets.splice(index, 1);
  fs.rmSync(path.join(config.STORAGE_DIR, removed.name), { recursive: true, force: true });
  save();
  return bucketSummary(removed);
}

// ---------------------------------------------------------------------------
// Operasi folder
// ---------------------------------------------------------------------------

function addFolder(bucketName, folderName) {
  const bucket = findBucket(bucketName);
  const clean = String(folderName || '').trim().replace(/\s+/g, ' ');
  validateFolderName(clean);
  if (bucket.folders.some((f) => f.toLowerCase() === clean.toLowerCase())) {
    throw new AppError(409, `Folder "${clean}" sudah ada di bucket ini.`);
  }
  fs.mkdirSync(path.join(config.STORAGE_DIR, bucket.name, clean), { recursive: true });
  bucket.folders.push(clean);
  save();
  return { name: clean, fileCount: 0, totalSize: 0 };
}

// ---------------------------------------------------------------------------
// Operasi file
// ---------------------------------------------------------------------------

function saveUpload(bucketName, folderName, { originalName, mime, data }) {
  const bucket = findBucket(bucketName);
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
  if (data.length > config.MAX_FILE_SIZE) {
    throw new AppError(413, `Ukuran file "${base}" melebihi batas ${config.MAX_FILE_SIZE / (1024 * 1024)} MB.`);
  }

  const folderPath = path.join(config.STORAGE_DIR, bucket.name, folder);
  fs.mkdirSync(folderPath, { recursive: true });

  // Jika file dengan nama sama sudah ada di folder yang sama, ganti file lama.
  let replaced = false;
  const existingIndex = bucket.files.findIndex(
    (f) => f.folder === folder && f.name.toLowerCase() === base.toLowerCase()
  );
  if (existingIndex !== -1) {
    const old = bucket.files[existingIndex];
    fs.rmSync(path.join(folderPath, old.storedName), { force: true });
    bucket.files.splice(existingIndex, 1);
    replaced = true;
  }

  // Nama file di disk: bersihkan karakter yang tidak aman untuk sistem berkas.
  let storedName = base.replace(/[<>:"/\\|?*\x00-\x1f]/g, '_');
  if (fs.existsSync(path.join(folderPath, storedName))) {
    storedName = `${path.basename(base, ext)}-${Date.now().toString(36)}${ext}`;
  }
  fs.writeFileSync(path.join(folderPath, storedName), data);

  const record = {
    id: crypto.randomUUID(),
    name: base,
    folder,
    storedName,
    size: data.length,
    mime: EXTENSION_MIME[ext] || mime || 'application/octet-stream',
    uploadedAt: new Date().toISOString(),
  };
  bucket.files.push(record);
  save();

  return { ...publicFile(bucket.name, record), replaced };
}

function deleteFile(bucketName, fileId) {
  const bucket = findBucket(bucketName);
  const index = bucket.files.findIndex((f) => f.id === fileId);
  if (index === -1) throw new AppError(404, 'File tidak ditemukan.');
  const [removed] = bucket.files.splice(index, 1);
  fs.rmSync(path.join(config.STORAGE_DIR, bucket.name, removed.folder, removed.storedName), { force: true });
  save();
  return removed;
}

function getStoredFile(bucketName, folderName, storedName) {
  const bucket = load().buckets.find((b) => b.name === bucketName);
  if (!bucket) return null;
  const record = bucket.files.find((f) => f.folder === folderName && f.storedName === storedName);
  if (!record) return null;
  const absPath = path.join(config.STORAGE_DIR, bucket.name, record.folder, record.storedName);
  return { record, bucket: bucket.name, absPath };
}

// ---------------------------------------------------------------------------
// Pencarian & ringkasan
// ---------------------------------------------------------------------------

function search(query, bucketName = '') {
  const keyword = String(query || '').trim().toLowerCase();
  if (!keyword) return [];
  const results = [];
  for (const bucket of load().buckets) {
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

function getSummary() {
  const buckets = load().buckets;
  return {
    bucketCount: buckets.length,
    folderCount: buckets.reduce((sum, b) => sum + b.folders.length, 0),
    fileCount: buckets.reduce((sum, b) => sum + b.files.length, 0),
    totalSize: buckets.reduce((sum, b) => sum + b.files.reduce((s, f) => s + f.size, 0), 0),
  };
}

module.exports = {
  AppError,
  EXTENSION_MIME,
  load,
  save,
  resetState,
  listBuckets,
  getBucket,
  createBucket,
  deleteBucket,
  addFolder,
  saveUpload,
  deleteFile,
  getStoredFile,
  search,
  getSummary,
};
