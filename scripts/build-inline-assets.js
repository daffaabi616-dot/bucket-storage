'use strict';

/**
 * Membuat src/seed-assets-inline.js dari file di seed-assets/.
 * Aset inline (base64) dipakai sebagai cadangan saat server Vercel tidak
 * menemukan folder seed-assets (misalnya karena batas bundling function).
 */

const fs = require('fs');
const path = require('path');

const assetsDir = path.resolve(__dirname, '..', 'seed-assets');
const outFile = path.resolve(__dirname, '..', 'src', 'seed-assets-inline.js');
const files = ['scan-surat.jpg', 'scan-berita-acara.jpg'];

const entries = files.map((name) => {
  const data = fs.readFileSync(path.join(assetsDir, name));
  return `  '${name}': '${data.toString('base64')}',`;
});

const content = `'use strict';

// File ini dibuat otomatis oleh scripts/build-inline-assets.js (jangan diedit manual).
// Berisi gambar contoh JPG dalam bentuk base64 agar seeding Vercel Blob tetap
// berjalan walau folder seed-assets tidak ikut ter-bundle.

module.exports = {
${entries.join('\n')}
};
`;

fs.writeFileSync(outFile, content);
console.log(`[inline] ${files.length} aset ditulis ke ${path.relative(process.cwd(), outFile)}`);
