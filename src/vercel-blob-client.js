'use strict';

/**
 * Adapter tipis untuk Vercel Blob (@vercel/blob).
 * Semua file bucket, metadata, dan pembacaan file publik melewati modul ini.
 *
 * Token: BLOB_READ_WRITE_TOKEN (otomatis terisi saat Blob store dihubungkan
 * ke project di dashboard Vercel). Jika tidak diset, SDK mencoba autentikasi
 * OIDC bawaan Vercel.
 */

const { put, list, del } = require('@vercel/blob');

function tokenOptions() {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  return token ? { token } : {};
}

/** Simpan blob publik (overwrite diizinkan). */
async function putBlob(pathname, body, contentType, extra = {}) {
  return put(pathname, body, {
    access: 'public',
    addRandomSuffix: false,
    allowOverwrite: true,
    contentType,
    ...extra,
    ...tokenOptions(),
  });
}

/** Daftar blob berdasarkan prefix pathname. */
async function listBlobs(prefix) {
  const { blobs } = await list({ prefix, ...tokenOptions() });
  return blobs.map((b) => ({ url: b.url, pathname: b.pathname, size: b.size }));
}

/** Hapus satu blob atau beberapa blob sekaligus (berdasarkan URL). */
async function deleteBlobs(urlOrUrls) {
  await del(urlOrUrls, tokenOptions());
}

/**
 * Baca isi blob publik. Parameter cache-buster ditambahkan agar pembacaan
 * metadata selalu mendapat versi terbaru (tidak terkena cache CDN).
 */
async function readBlob(url) {
  const separator = url.includes('?') ? '&' : '?';
  const res = await fetch(`${url}${separator}ts=${Date.now()}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`Gagal membaca blob (HTTP ${res.status})`);
  return Buffer.from(await res.arrayBuffer());
}

module.exports = {
  put: putBlob,
  list: listBlobs,
  del: deleteBlobs,
  read: readBlob,
};
