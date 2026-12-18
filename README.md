# Bucket Storage — Simulasi Cloud Storage Dokumen Akademik

Aplikasi web **Bucket Storage** untuk memenuhi tugas UAS mata kuliah Cloud Computing (Program Studi Sistem Informasi S-1, Universitas Pamulang).

Aplikasi ini mensimulasikan layanan penyimpanan objek berbasis cloud untuk institusi pendidikan. Administrator dapat mengelola beberapa bucket sebagai wadah penyimpanan dokumen akademik, membuat folder, mengunggah file (PDF, DOCX, XLSX, JPG), mencari file berdasarkan nama, dan menghapus bucket/file. Seluruh aplikasi dapat diakses secara **publik** tanpa login.

## Fitur (sesuai ketentuan soal)

| No | Ketentuan | Implementasi |
|----|-----------|--------------|
| 1 | Membuat Bucket Storage (15%) | 5 bucket awal: `bucket-akademik`, `bucket-dosen`, `bucket-materi`, `bucket-administrasi`, `bucket-arsip`. Bisa tambah bucket baru dan hapus bucket. |
| 2 | Membuat Struktur Folder (20%) | Setiap bucket memiliki struktur folder sesuai kebutuhan (lihat tabel di bawah). Bisa menambah folder baru. |
| 3 | Melakukan Upload File (15%) | Minimal 3 file contoh per bucket (total 22 file) dalam format PDF, DOCX, XLSX, JPG. Mendukung tombol **Unggah File** dan **drag and drop**, dengan pilihan folder tujuan. |
| 4 | Fitur Pencarian (20%) | Pencarian nama file (tidak peka huruf besar/kecil) di semua bucket atau per bucket, dengan penyorotan kata kunci. |
| 5 | Deploy (30%) | Versi **Vercel** (frontend statis + Vercel Function `api/index.mjs` + penyimpanan **Vercel Blob**). Konfigurasi `vercel.json` sudah ada; panduan daftar & deploy ada di bawah. Tersedia juga `Dockerfile`, `render.yaml`, `fly.toml` untuk cloud lain. |

## Data awal (hasil seeding)

| Bucket | Fungsi | Folder | Jumlah file contoh |
|--------|--------|--------|--------------------|
| `bucket-akademik` | Penyimpanan data mahasiswa | `Data_Mahasiswa`, `Data_Nilai`, `Kartu_Rencana_Studi`, `Transkrip_Nilai` | 6 |
| `bucket-dosen` | Penyimpanan data dosen | `Data_Dosen`, `RPS`, `Materi_Pengajaran` | 4 |
| `bucket-materi` | Penyimpanan materi perkuliahan | `Materi_Kuliah`, `Slide_Presentasi`, `Tugas_Praktikum` | 4 |
| `bucket-administrasi` | Dokumen administrasi | `Surat_Menyurat`, `Data_Keuangan`, `Laporan_Kegiatan` | 4 |
| `bucket-arsip` | Penyimpanan arsip akademik | `Arsip_Ujian`, `Arsip_Akademik`, `Arsip_Kelulusan` | 4 |

Data awal dibuat otomatis saat server pertama kali dijalankan (jika `data/metadata.json` belum ada). Untuk membuat ulang data contoh:

```bash
npm run reseed
```

## Teknologi

- **Backend (server lokal):** Node.js murni (modul bawaan `http`, `fs`, `path`, `crypto`) — mode lokal tidak butuh dependensi.
- **Backend (Vercel):** satu Vercel Function `api/index.mjs` (handler Web Standard `fetch`) + `@vercel/blob` untuk penyimpanan file & metadata.
- **Frontend:** HTML5, CSS3, JavaScript (vanilla), desain responsif. Satu kode frontend dipakai di kedua mode.
- **Penyimpanan lokal:** folder `storage/<bucket>/<folder>/` untuk file dan `data/metadata.json` untuk metadata.
- **Penyimpanan Vercel:** Vercel Blob publik: file di `<bucket>/<folder>/<nama-file>` dan metadata di `metadata.json`.
- **Format file yang diterima:** PDF, DOCX, XLSX, JPG/JPEG. Ukuran maksimal **10 MB** per file (server lokal) atau **4 MB** per file (Vercel, mengikuti batas body request Vercel Functions). Batas ini dikirim server ke frontend secara otomatis.

## Struktur Proyek

```
.
├── server.js              # Web server + router API + penyajian file publik
├── package.json           # Skrip npm (start, dev, seed, reseed)
├── src/
│   ├── config.js          # Konfigurasi port, path, batas unggahan, validasi
│   ├── store.js           # Logika bucket, folder, file, pencarian (metadata + filesystem)
│   ├── multipart.js       # Parser multipart/form-data (unggah file)
│   ├── zip.js             # Penulis ZIP minimal untuk file DOCX/XLSX contoh
│   ├── sample-files.js    # Generator file contoh PDF, DOCX, XLSX
│   └── seed.js            # Definisi 5 bucket, folder, dan file contoh
│   ├── blob-store.js      # Penyimpanan bucket mode Vercel (Vercel Blob)
│   ├── vercel-blob-client.js # Adapter @vercel/blob (put, list, del, read)
│   ├── vercel-handler.js  # Handler REST API Web Standard (fetch) untuk Vercel
│   ├── seed-assets-inline.js # Gambar contoh base64 (cadangan untuk Vercel)
│   └── ...
├── public/                # Kode frontend (statis, juga disajikan Vercel)
│   ├── index.html
│   ├── favicon.svg
│   ├── css/style.css
│   └── js/app.js
├── api/
│   └── index.mjs          # Satu-satunya Vercel Function (semua /api/*)
├── scripts/
│   ├── seed.js            # CLI seeding (mode lokal)
│   ├── test-vercel-local.js # Uji offline handler Vercel + Blob tiruan
│   ├── build-inline-assets.js # Buat aset JPG inline (base64)
│   ├── convert-assets.ps1 # Konversi gambar contoh ke JPEG
│   └── compress-assets.ps1 # Perkecil gambar contoh
├── seed-assets/           # Gambar contoh (JPG)
├── storage/               # File tersimpan mode lokal (dibuat saat seeding/unggah)
├── data/metadata.json     # Metadata mode lokal (dibuat saat seeding)
├── vercel.json            # Konfigurasi Vercel (rewrites /api/*, function, output)
├── .vercelignore          # File yang tidak diunggah ke Vercel
├── bun.lock               # Kunci versi dependensi (@vercel/blob)
├── Dockerfile             # Image container untuk deploy ke cloud lain
├── render.yaml            # Konfigurasi Render (Docker Web Service)
├── fly.toml               # Konfigurasi Fly.io
└── laporan/               # Laporan dokumentasi PDF + screenshot pengujian
```

## Menjalankan di Komputer Lokal

Prasyarat: Node.js 18+ (atau Bun 1.x).

```bash
npm start          # menjalankan server di http://localhost:3000
# atau
npm run dev        # dengan auto-reload
```

Buka browser ke `http://localhost:3000`.

Variabel lingkungan (opsional):

| Variabel | Default | Keterangan |
|----------|---------|------------|
| `PORT` | `3000` | Port web server |
| `HOST` | `0.0.0.0` | Alamat bind server |
| `DATA_DIR` | `./data` | Lokasi metadata |
| `STORAGE_DIR` | `./storage` | Lokasi file bucket |

## API

| Metode | Endpoint | Fungsi |
|--------|----------|--------|
| GET | `/api/health` | Cek status server |
| GET | `/api/summary` | Ringkasan jumlah bucket/folder/file |
| GET | `/api/buckets` | Daftar bucket + ringkasan |
| POST | `/api/buckets` | Buat bucket (`{ "name": "bucket-x", "description": "..." }`) |
| GET | `/api/buckets/:name` | Detail bucket (folder & file) |
| DELETE | `/api/buckets/:name` | Hapus bucket beserta isinya |
| POST | `/api/buckets/:name/folders` | Buat folder (`{ "name": "Nama_Folder" }`) |
| POST | `/api/buckets/:name/files` | Unggah file (`multipart/form-data`: `folder`, `files`) |
| DELETE | `/api/buckets/:name/files/:id` | Hapus file |
| GET | `/api/search?q=kata&bucket=` | Cari file berdasarkan nama |
| GET | `/files/:bucket/:folder/:filename` | Akses publik file (`?download=1` untuk unduh) |

## Deploy ke Vercel (Vercel Blob) — disarankan

Versi Vercel sudah disiapkan di proyek ini:
- Frontend statis (`public/`) disajikan CDN Vercel.
- Seluruh REST API berjalan di **satu Vercel Function**: `api/index.mjs`. Semua path `/api/*` diarahkan ke fungsi ini lewat `rewrites` di `vercel.json` (path asli tetap terbaca di fungsi).
- File upload, file contoh, dan metadata bucket (`metadata.json`) disimpan di **Vercel Blob** (object storage publik).
- Saat pertama kali dibuka, aplikasi otomatis melakukan seeding ke Blob: **5 bucket, 16 folder, 22 file contoh**.
- Batas ukuran file di Vercel: **4 MB per file** (batas body request Vercel Functions 4,5 MB). Frontend menampilkan batas ini otomatis.
- Tombol **Unduh** memakai `/api/files/<bucket>/<id>?download=1` (proxy dari Blob dengan header `Content-Disposition: attachment`). Tombol **Lihat** membuka URL publik Blob.

### Langkah daftar dan deploy (tanpa CLI)

1. **Siapkan repositori GitHub**
   - Buat akun GitHub di https://github.com/signup (bila belum punya), lalu buat repositori baru, misalnya `bucket-storage`.
   - Unggah isi folder proyek ini ke repositori. File/folder yang tidak perlu (`node_modules`, `storage`, `data`, `laporan`, `dist`) sudah tercantum di `.vercelignore` sehingga tidak ikut ter-deploy. Pastikan yang ikut terunggah: `package.json`, `bun.lock`, `vercel.json`, `api/`, `src/`, `public/`, `scripts/`, `seed-assets/`, `README.md`.
   - Cara termudah: di halaman repositori GitHub → **Add file → Upload files** → seret file/folder tersebut → **Commit changes**. Atau lewat Git:
     ```bash
     git init
     git add .
     git commit -m "Bucket Storage siap deploy ke Vercel"
     git branch -M main
     git remote add origin https://github.com/USERNAME/bucket-storage.git
     git push -u origin main
     ```
2. **Daftar/masuk ke Vercel**: buka https://vercel.com/signup → pilih **Continue with GitHub** (bisa juga Google/Email), lalu selesaikan pendaftaran (paket **Hobby gratis**).
3. **Import project**: dashboard Vercel → **Add New… → Project** → pilih repositori `bucket-storage` → **Import**. Pengaturan terdeteksi otomatis dari `vercel.json`: Framework Preset **Other**, Output Directory `public`, Function `api/index.mjs`. Klik **Deploy** dan tunggu selesai. (Upload belum berfungsi sebelum langkah 4.)
4. **Buat Blob store dan hubungkan**: buka project di dashboard Vercel → tab **Storage** → **Create Database / Create Store** → pilih **Blob** → beri nama, misalnya `bucket-storage-blob` → pilih akses **Public** → **Connect to Project** → pilih project `bucket-storage`. Vercel otomatis menambahkan environment variable `BLOB_READ_WRITE_TOKEN`.
5. **Redeploy**: tab **Deployments** → tombol titik tiga pada deployment teratas → **Redeploy** (agar env `BLOB_READ_WRITE_TOKEN` terbaca). Setelah status **Ready**, buka URL `https://<nama-project>.vercel.app`.
6. **Uji aplikasi**: dashboard menampilkan 5 bucket, 16 folder, dan 22 file contoh. Coba buka bucket, unggah file (PDF/DOCX/XLSX/JPG maks. 4 MB), cari file (mis. `krs` atau `cloud`), unduh, dan hapus.
7. Setiap `git push` berikutnya otomatis di-deploy ulang oleh Vercel.

### Langkah deploy dengan CLI Vercel (opsional)

```bash
npm install -g vercel      # atau: bun add -g vercel
vercel login
vercel                     # deploy preview
vercel --prod              # deploy produksi (URL publik)
```
Buat Blob store seperti langkah 4, lalu jalankan `vercel --prod` lagi.

### Variabel lingkungan

| Variabel | Wajib | Keterangan |
|----------|-------|------------|
| `BLOB_READ_WRITE_TOKEN` | Ya di Vercel | Token Vercel Blob. Terisi otomatis setelah Blob store dihubungkan ke project. Untuk pengujian lokal dengan Blob sungguhan, isi lewat `.env.local` (tidak ikut ter-commit). |

### Menguji logika mode Vercel tanpa akun Vercel

```bash
npm run test:vercel     # atau: bun scripts/test-vercel-local.js
```
Skrip `scripts/test-vercel-local.js` menjalankan handler `src/vercel-handler.js` + `src/blob-store.js` dengan klien Blob tiruan di memori: seeding otomatis (termasuk aset JPG inline), 39 pemeriksaan upload/validasi/pencarian/unduh/hapus/bucket/folder.

### Catatan Vercel Blob

- Gunakan Blob store dengan akses **Public**.
- Metadata bucket disimpan pada blob `metadata.json`; setiap perubahan bucket/folder/file menulis ulang blob ini. Cocok untuk simulasi dengan satu administrator.
- Seeding hanya berjalan bila blob `metadata.json` belum ada.

## Deploy ke Cloud Server Lain (opsional)

Aplikasi juga bisa berjalan di web server Node.js biasa (port dari variabel `PORT`), sehingga cocok dengan container/Node di cloud. Cara berikut opsional.

### Opsi A — Render (gratis)

1. Unggah proyek ke repositori GitHub/GitLab.
2. Buka https://dashboard.render.com → **New +** → **Web Service** → hubungkan repositori.
3. Render membaca `render.yaml` / `Dockerfile` secara otomatis. Pilih **Runtime: Docker**, **Plan: Free**, Health Check Path: `/api/health`.
4. Klik **Create Web Service**. Setelah selesai, aplikasi dapat diakses di URL publik `https://<nama-service>.onrender.com`.
5. Data contoh (5 bucket, 16 folder, 22 file) dibuat otomatis saat container pertama kali berjalan.

Catatan: paket gratis Render menggunakan penyimpanan sementara. File yang diunggah akan hilang saat service di-restart/redeploy, lalu data contoh dibuat ulang. Untuk penyimpanan permanen, tambahkan Persistent Disk (paket berbayar) dan mount ke `/data` (Dockerfile sudah memakai `DATA_DIR=/data/db` dan `STORAGE_DIR=/data/storage`).

### Opsi B — Fly.io (dengan volume permanen)

```bash
fly launch --no-deploy           # gunakan konfigurasi fly.toml yang ada
fly volumes create bucket_storage_data --size 1 --region sin
fly deploy
fly open
```

File bucket disimpan permanen pada volume `/data`.

### Opsi C — VPS Linux (Nginx + systemd/PM2)

1. Salin proyek ke direktori web server, misalnya `/var/www/bucket-storage`.
2. Pastikan Node.js 18+ terpasang, lalu jalankan sebagai service (`pm2 start server.js --name bucket-storage` atau unit systemd).
3. Konfigurasi reverse proxy Nginx:

```nginx
server {
    listen 80;
    server_name domain-anda.com;

    client_max_body_size 60M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

4. Aktifkan HTTPS (`certbot --nginx`) lalu akses `http://domain-anda.com`.

### Opsi D — Docker di mana saja

```bash
docker build -t bucket-storage .
docker run -d -p 3000:3000 -v bucket_storage_data:/data --name bucket-storage bucket-storage
```

## Pengujian yang Sudah Dilakukan

- Seeding: 5 bucket, 16 folder, 22 file contoh (semua format dikenali: PDF, DOCX, XLSX, JPEG).
- Upload file PDF ke `bucket-materi/Tugas_Praktikum` melalui tombol **Unggah File** → berhasil dan tampil di tabel file.
- Upload format tidak diizinkan (TXT) → ditolak dengan pesan yang jelas.
- Upload ke folder yang tidak ada → ditolak.
- Pencarian `krs` → 1 hasil (`KRS_Ahmad_Fauzan_2026.pdf`); pencarian `cloud` → 7 hasil lintas bucket.
- Hapus file uji → file hilang dari daftar dan pencarian.
- Buat folder baru, buat bucket baru, hapus bucket → berhasil.
- Akses publik file: `/files/bucket-akademik/Data_Mahasiswa/Daftar_Mahasiswa_Baru_2026.pdf` → HTTP 200 `application/pdf`.
- Upload biner mentah (dipakai frontend, sama dengan mode Vercel) dan multipart sama-sama berfungsi di server lokal.
- Mode Vercel diuji offline (`scripts/test-vercel-local.js`): 39 pemeriksaan lulus (seeding otomatis 5 bucket/16 folder/22 file, upload, validasi format & folder & ukuran, penggantian nama sama, pencarian, filter bucket, unduh via proxy, hapus file, buat/hapus bucket dan folder).
- Tidak ada error di console browser.
