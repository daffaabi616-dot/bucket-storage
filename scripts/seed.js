'use strict';

/**
 * CLI seeding: membuat ulang data contoh (bucket, folder, file).
 *   node scripts/seed.js          -> isi data bila storage masih kosong
 *   node scripts/seed.js --force  -> hapus semua data lalu seed ulang
 */

const { runSeed } = require('../src/seed');
const store = require('../src/store');

const force = process.argv.includes('--force');
const result = runSeed({ force });

if (result.skipped) {
  console.log('[seed] Data sudah ada. Gunakan "npm run reseed" untuk membuat ulang data contoh.');
} else {
  console.log(`[seed] Selesai${force ? ' (reset + seed ulang)' : ''}.`);
}
console.log(`[seed] Total bucket: ${store.getSummary().bucketCount}, folder: ${store.getSummary().folderCount}, file: ${store.getSummary().fileCount}`);
