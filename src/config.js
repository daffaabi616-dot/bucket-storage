'use strict';

const path = require('path');

const ROOT = path.resolve(__dirname, '..');

const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
const STORAGE_DIR = process.env.STORAGE_DIR ? path.resolve(process.env.STORAGE_DIR) : path.join(ROOT, 'storage');

module.exports = {
  ROOT,
  PUBLIC_DIR: path.join(ROOT, 'public'),
  SEED_ASSETS_DIR: path.join(ROOT, 'seed-assets'),
  DATA_DIR,
  STORAGE_DIR,
  METADATA_FILE: path.join(DATA_DIR, 'metadata.json'),

  PORT: Number(process.env.PORT) || 3000,
  HOST: process.env.HOST || '0.0.0.0',

  // Batas unggahan
  MAX_FILE_SIZE: 10 * 1024 * 1024, // 10 MB per file
  MAX_FILES_PER_UPLOAD: 10,
  MAX_BODY_SIZE: 60 * 1024 * 1024, // 60 MB per request

  // Format file yang diizinkan sesuai ketentuan soal
  ALLOWED_EXTENSIONS: ['.pdf', '.docx', '.xlsx', '.jpg', '.jpeg'],

  // Validasi nama bucket dan folder
  BUCKET_NAME_REGEX: /^[a-z0-9][a-z0-9-]{2,62}$/,
  FOLDER_NAME_REGEX: /^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/,
};
