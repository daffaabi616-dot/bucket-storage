'use strict';

/**
 * Data awal (seeding) aplikasi Bucket Storage:
 * - 5 bucket sesuai ketentuan soal
 * - Struktur folder pada setiap bucket
 * - File contoh (minimal 3 file per bucket) dalam format PDF, DOCX, XLSX, dan JPG
 */

const fs = require('fs');
const path = require('path');
const config = require('./config');
const store = require('./store');
const INLINE_ASSETS = require('./seed-assets-inline');
const { createPdf, createDocx, createXlsx } = require('./sample-files');

const DEFAULT_BUCKETS = [
  {
    name: 'bucket-akademik',
    description: 'Penyimpanan data mahasiswa',
    folders: ['Data_Mahasiswa', 'Data_Nilai', 'Kartu_Rencana_Studi', 'Transkrip_Nilai'],
    files: [
      {
        folder: 'Data_Mahasiswa',
        name: 'Data_Mahasiswa_Angkatan_2023.xlsx',
        type: 'xlsx',
        sheetName: 'Data Mahasiswa',
        title: 'DATA MAHASISWA ANGKATAN 2023 - PROGRAM STUDI SISTEM INFORMASI',
        headers: ['No', 'NIM', 'Nama Mahasiswa', 'Program Studi', 'Angkatan', 'Status'],
        rows: [
          [1, '22101110001', 'Ahmad Fauzan', 'Sistem Informasi', '2023', 'Aktif'],
          [2, '22101110002', 'Bunga Lestari', 'Sistem Informasi', '2023', 'Aktif'],
          [3, '22101110003', 'Citra Maharani', 'Sistem Informasi', '2023', 'Aktif'],
          [4, '22101110004', 'Dimas Prasetyo', 'Sistem Informasi', '2023', 'Cuti'],
          [5, '22101110005', 'Eka Putri Wulandari', 'Sistem Informasi', '2023', 'Aktif'],
          [6, '22101110006', 'Fajar Nugroho', 'Sistem Informasi', '2023', 'Aktif'],
        ],
      },
      {
        folder: 'Data_Mahasiswa',
        name: 'Daftar_Mahasiswa_Baru_2026.pdf',
        type: 'pdf',
        title: 'DAFTAR MAHASISWA BARU TAHUN AKADEMIK 2026/2027',
        lines: [
          'Program Studi: Sistem Informasi - Fakultas Ilmu Komputer',
          '',
          'Daftar mahasiswa baru yang telah menyelesaikan registrasi administrasi akademik pada semester gasal tahun akademik 2026/2027.',
          '',
          '1. NIM 26101110001 - Anindya Rahma - Kelas A',
          '2. NIM 26101110002 - Bagas Aditya - Kelas A',
          '3. NIM 26101110003 - Clara Natalia - Kelas B',
          '4. NIM 26101110004 - Dwi Handayani - Kelas B',
          '5. NIM 26101110005 - Erlangga Saputra - Kelas C',
          '',
          'Catatan: data ini digunakan sebagai arsip akademik dan dapat diperbarui oleh bagian akademik.',
        ],
      },
      {
        folder: 'Data_Nilai',
        name: 'Rekap_Nilai_Semester_Gasal_2026.xlsx',
        type: 'xlsx',
        sheetName: 'Rekap Nilai',
        title: 'REKAP NILAI SEMESTER GASAL 2026/2027 - CLOUD COMPUTING',
        headers: ['No', 'NIM', 'Nama Mahasiswa', 'Tugas', 'UTS', 'UAS', 'Nilai Akhir', 'Grade'],
        rows: [
          [1, '22101110001', 'Ahmad Fauzan', 88, 85, 90, 87.7, 'A'],
          [2, '22101110002', 'Bunga Lestari', 80, 78, 84, 80.8, 'B+'],
          [3, '22101110003', 'Citra Maharani', 92, 90, 95, 92.4, 'A'],
          [4, '22101110004', 'Dimas Prasetyo', 75, 72, 70, 72.1, 'B'],
          [5, '22101110005', 'Eka Putri Wulandari', 85, 88, 86, 86.3, 'A'],
        ],
      },
      {
        folder: 'Data_Nilai',
        name: 'Daftar_Nilai_Cloud_Computing.pdf',
        type: 'pdf',
        title: 'DAFTAR NILAI MATA KULIAH CLOUD COMPUTING',
        lines: [
          'Dosen Pengampu: Subarkah Abdullah, S.Kom., M.Kom.',
          'Semester: Gasal 2026/2027 - Bobot: 3 SKS - Kelas: Reguler',
          '',
          '1. Ahmad Fauzan (22101110001) - Nilai Akhir 87.7 - Grade A',
          '2. Bunga Lestari (22101110002) - Nilai Akhir 80.8 - Grade B+',
          '3. Citra Maharani (22101110003) - Nilai Akhir 92.4 - Grade A',
          '4. Dimas Prasetyo (22101110004) - Nilai Akhir 72.1 - Grade B',
          '5. Eka Putri Wulandari (22101110005) - Nilai Akhir 86.3 - Grade A',
          '',
          'Nilai akhir merupakan gabungan tugas (30%), UTS (30%), dan UAS (40%).',
        ],
      },
      {
        folder: 'Kartu_Rencana_Studi',
        name: 'KRS_Ahmad_Fauzan_2026.pdf',
        type: 'pdf',
        title: 'KARTU RENCANA STUDI (KRS) SEMESTER GASAL 2026/2027',
        lines: [
          'Nama Mahasiswa: Ahmad Fauzan',
          'NIM: 22101110001 - Program Studi: Sistem Informasi - Semester: 5',
          '',
          'Daftar mata kuliah yang diambil:',
          '1. Cloud Computing - 3 SKS - Dosen: Subarkah Abdullah, S.Kom., M.Kom.',
          '2. Keamanan Informasi - 3 SKS',
          '3. Manajemen Proyek Sistem Informasi - 3 SKS',
          '4. Pemrograman Web Lanjut - 3 SKS',
          '5. Analisis dan Perancangan Sistem - 3 SKS',
          '',
          'Total SKS yang diambil: 15 SKS. Disetujui oleh Dosen Pembimbing Akademik.',
        ],
      },
      {
        folder: 'Transkrip_Nilai',
        name: 'Transkrip_Nilai_Ahmad_Fauzan.pdf',
        type: 'pdf',
        title: 'TRANSKRIP NILAI AKADEMIK SEMENTARA',
        lines: [
          'Nama Mahasiswa: Ahmad Fauzan',
          'NIM: 22101110001 - Program Studi: Sistem Informasi',
          '',
          'Semester 1: IPK 3.45 | Semester 2: IPK 3.52',
          'Semester 3: IPK 3.60 | Semester 4: IPK 3.58',
          '',
          'Total SKS yang telah ditempuh: 96 SKS',
          'Indeks Prestasi Kumulatif (IPK): 3.54',
          '',
          'Transkrip ini merupakan dokumen sementara dan bukan dokumen resmi kelulusan.',
        ],
      },
    ],
  },
  {
    name: 'bucket-dosen',
    description: 'Penyimpanan data dosen',
    folders: ['Data_Dosen', 'RPS', 'Materi_Pengajaran'],
    files: [
      {
        folder: 'Data_Dosen',
        name: 'Data_Dosen_Program_Studi.xlsx',
        type: 'xlsx',
        sheetName: 'Data Dosen',
        title: 'DATA DOSEN PROGRAM STUDI SISTEM INFORMASI',
        headers: ['No', 'NIDN', 'Nama Dosen', 'Bidang Keahlian', 'Mata Kuliah Diampu', 'Status'],
        rows: [
          [1, '0412058901', 'Subarkah Abdullah, S.Kom., M.Kom.', 'Cloud Computing', 'Cloud Computing', 'Tetap'],
          [2, '0515088802', 'Dr. Rina Kartika, M.Kom.', 'Rekayasa Perangkat Lunak', 'RPL', 'Tetap'],
          [3, '0618109003', 'Dedi Supriadi, S.T., M.T.', 'Jaringan Komputer', 'Jaringan Komputer', 'Tetap'],
          [4, '0720119204', 'Siti Nurhaliza, S.Kom., M.Kom.', 'Basis Data', 'Basis Data', 'Tetap'],
          [5, '0814129505', 'Hendra Wijaya, S.Kom., M.M.', 'Manajemen SI', 'Manajemen Proyek SI', 'Dosen Luar Biasa'],
        ],
      },
      {
        folder: 'RPS',
        name: 'RPS_Cloud_Computing.pdf',
        type: 'pdf',
        title: 'RENCANA PEMBELAJARAN SEMESTER (RPS) CLOUD COMPUTING',
        lines: [
          'Mata Kuliah: Cloud Computing | Kode: SI-CLOUD-01 | SKS: 3 | Semester: 5',
          'Dosen Pengampu: Subarkah Abdullah, S.Kom., M.Kom.',
          'Capaian Pembelajaran: Mahasiswa mampu memahami konsep virtualisasi, membangun infrastruktur cloud, serta mengevaluasi manfaat dan risiko teknologi cloud.',
          '',
          'Rencana Pertemuan:',
          'Pertemuan 1: Pengantar Cloud Computing dan Model Layanan (IaaS, PaaS, SaaS)',
          'Pertemuan 2: Virtualisasi dan Infrastruktur Data Center',
          'Pertemuan 3: Model Deployment Cloud (Public, Private, Hybrid)',
          'Pertemuan 4: Penyimpanan Objek dan Bucket Storage',
          'Pertemuan 5: Keamanan dan Tata Kelola Data di Cloud',
          'Pertemuan 6: Praktik Deployment Aplikasi ke Cloud Server',
          '',
          'Evaluasi: Tugas 30%, UTS 30%, UAS 40%.',
        ],
      },
      {
        folder: 'RPS',
        name: 'RPS_Basis_Data.pdf',
        type: 'pdf',
        title: 'RENCANA PEMBELAJARAN SEMESTER (RPS) BASIS DATA',
        lines: [
          'Mata Kuliah: Basis Data | SKS: 3 | Semester: 3',
          'Dosen Pengampu: Siti Nurhaliza, S.Kom., M.Kom.',
          '',
          'Capaian Pembelajaran: Mahasiswa mampu merancang, membangun, dan mengelola basis data relasional serta memahami konsep basis data modern.',
          '',
          'Pokok Bahasan:',
          '1. Konsep dasar basis data dan pemodelan data',
          '2. Entity Relationship Diagram (ERD)',
          '3. Normalisasi basis data',
          '4. Bahasa SQL (DDL, DML, DQL)',
          '5. Transaksi, indeks, dan tuning query',
          '6. Pengantar basis data terdistribusi dan cloud database',
        ],
      },
      {
        folder: 'Materi_Pengajaran',
        name: 'Modul_Ajar_Cloud_Computing.docx',
        type: 'docx',
        title: 'MODUL AJAR CLOUD COMPUTING',
        paragraphs: [
          'Modul ini disusun sebagai bahan pengajaran mata kuliah Cloud Computing untuk mahasiswa Program Studi Sistem Informasi semester 5.',
          'Bab 1: Pengantar Cloud Computing. Membahas definisi cloud computing, karakteristik utama, serta perbedaan model layanan IaaS, PaaS, dan SaaS.',
          'Bab 2: Virtualisasi. Membahas virtual machine, container, dan hypervisor sebagai fondasi infrastruktur cloud.',
          'Bab 3: Penyimpanan Cloud. Membahas object storage, bucket, konsep keamanan akses, serta penerapan bucket storage untuk pengelolaan dokumen.',
          'Bab 4: Deployment. Membahas langkah-langkah menempatkan aplikasi pada web server cloud sehingga dapat diakses secara publik.',
          'Setiap bab dilengkapi latihan praktikum yang dikerjakan secara berkelompok.',
        ],
      },
    ],
  },
  {
    name: 'bucket-materi',
    description: 'Penyimpanan materi perkuliahan',
    folders: ['Materi_Kuliah', 'Slide_Presentasi', 'Tugas_Praktikum'],
    files: [
      {
        folder: 'Materi_Kuliah',
        name: 'Materi_Virtualisasi_dan_Cloud.pdf',
        type: 'pdf',
        title: 'MATERI KULIAH: VIRTUALISASI DAN CLOUD COMPUTING',
        lines: [
          'A. Konsep Virtualisasi',
          'Virtualisasi memungkinkan beberapa sistem operasi berjalan pada satu perangkat keras fisik melalui hypervisor. Teknologi ini menjadi dasar dari layanan Infrastructure as a Service (IaaS).',
          '',
          'B. Karakteristik Cloud Computing',
          '1. On-demand self-service: pengguna dapat memprovisi sumber daya secara mandiri.',
          '2. Broad network access: layanan dapat diakses melalui jaringan internet.',
          '3. Resource pooling: sumber daya dikumpulkan untuk melayani banyak pengguna.',
          '4. Rapid elasticity: kapasitas dapat ditambah atau dikurangi secara cepat.',
          '5. Measured service: penggunaan sumber daya dapat diukur dan dipantau.',
          '',
          'C. Tipe Layanan Cloud',
          'IaaS menyediakan infrastruktur, PaaS menyediakan platform pengembangan, dan SaaS menyediakan aplikasi siap pakai.',
          '',
          'D. Konsep Bucket Storage',
          'Bucket storage merupakan penyimpanan objek yang menggunakan wadah bernama bucket. Setiap bucket dapat menyimpan file dalam struktur folder dan diakses melalui URL publik.',
        ],
      },
      {
        folder: 'Slide_Presentasi',
        name: 'Slide_Arsitektur_Cloud_Computing.pdf',
        type: 'pdf',
        title: 'SLIDE PRESENTASI: ARSITEKTUR CLOUD COMPUTING',
        lines: [
          'Slide 1: Model Arsitektur Cloud',
          'Frontend, backend, jaringan, dan lapisan penyimpanan bekerja bersama melayani permintaan pengguna.',
          '',
          'Slide 2: Lapisan Layanan',
          'Application Layer, Platform Layer, Infrastructure Layer, dan Data Storage Layer.',
          '',
          'Slide 3: Alur Permintaan Aplikasi Web',
          'Browser -> Web Server -> Application Server -> Penyimpanan Data -> Respons.',
          '',
          'Slide 4: Studi Kasus Bucket Storage',
          'Aplikasi web bucket storage memungkinkan administrator membuat bucket, membuat folder, mengunggah file, mencari file, dan menghapus bucket.',
          '',
          'Slide 5: Manfaat dan Risiko',
          'Manfaat: efisiensi biaya, akses fleksibel, kolaborasi mudah. Risiko: keamanan data, ketergantungan layanan, dan kebocoran akses publik.',
        ],
      },
      {
        folder: 'Tugas_Praktikum',
        name: 'Panduan_Praktikum_Bucket_Storage.docx',
        type: 'docx',
        title: 'PANDUAN PRAKTIKUM: MEMBANGUN APLIKASI BUCKET STORAGE',
        paragraphs: [
          'Tujuan praktikum: mahasiswa mampu membangun aplikasi web bucket storage dengan akses publik dan men-deploy-nya ke cloud server.',
          'Langkah 1: Membuat bucket. Buat minimal 5 bucket yaitu bucket-akademik, bucket-dosen, bucket-materi, bucket-administrasi, dan bucket-arsip.',
          'Langkah 2: Membuat struktur folder pada setiap bucket sesuai kebutuhan pengelolaan dokumen.',
          'Langkah 3: Mengunggah file ke dalam bucket dengan format PDF, DOCX, XLSX, atau JPG. Minimal 3 file pada setiap bucket.',
          'Langkah 4: Menggunakan fitur pencarian untuk menemukan file berdasarkan nama dan memastikan hasil pencarian sesuai kata kunci.',
          'Langkah 5: Men-deploy aplikasi ke cloud server sehingga dapat diakses melalui URL publik.',
          'Laporan: kumpulkan arsip kode sumber (.zip) dan laporan dokumentasi dalam format PDF.',
        ],
      },
      {
        folder: 'Tugas_Praktikum',
        name: 'Lembar_Kerja_Praktikum_2.xlsx',
        type: 'xlsx',
        sheetName: 'Penilaian',
        title: 'LEMBAR KERJA PRAKTIKUM 2 - PENILAIAN HASIL PRAKTIKUM CLOUD COMPUTING',
        headers: ['No', 'Komponen Praktikum', 'Bobot', 'Indikator Penilaian'],
        rows: [
          [1, 'Membuat Bucket Storage', '15%', 'Minimal 5 bucket dengan nama sesuai ketentuan'],
          [2, 'Membuat Struktur Folder', '20%', 'Folder sesuai kebutuhan di setiap bucket'],
          [3, 'Melakukan Upload File', '15%', 'Minimal 3 file per bucket, format PDF/DOCX/XLSX/JPG'],
          [4, 'Fitur Pencarian', '20%', 'Pencarian berdasarkan nama file dan hasil sesuai kata kunci'],
          [5, 'Deploy', '30%', 'Aplikasi berjalan di cloud server dan dapat diakses publik'],
        ],
      },
    ],
  },
  {
    name: 'bucket-administrasi',
    description: 'Dokumen administrasi',
    folders: ['Surat_Menyurat', 'Data_Keuangan', 'Laporan_Kegiatan'],
    files: [
      {
        folder: 'Surat_Menyurat',
        name: 'Surat_Undangan_Seminar_Cloud.pdf',
        type: 'pdf',
        title: 'SURAT UNDANGAN SEMINAR NASIONAL CLOUD COMPUTING 2026',
        lines: [
          'Nomor: 112/UND/SI/XI/2026',
          'Perihal: Undangan Peserta Seminar Nasional Cloud Computing',
          '',
          'Kepada Yth. Mahasiswa Program Studi Sistem Informasi',
          'di Tempat',
          '',
          'Dengan hormat,',
          'Dalam rangka meningkatkan pemahaman mahasiswa mengenai teknologi cloud computing, kami mengundang mahasiswa untuk menghadiri Seminar Nasional "Transformasi Digital dengan Infrastruktur Cloud" yang akan dilaksanakan pada:',
          '',
          'Hari/Tanggal: Sabtu, 28 November 2026',
          'Waktu: 08.00 - 12.00 WIB',
          'Tempat: Aula Kampus Universitas Pamulang',
          '',
          'Demikian undangan ini kami sampaikan. Atas perhatian dan kehadirannya kami ucapkan terima kasih.',
        ],
      },
      {
        folder: 'Surat_Menyurat',
        name: 'Scan_Surat_Tugas.jpg',
        type: 'jpg',
        asset: 'scan-surat.jpg',
      },
      {
        folder: 'Data_Keuangan',
        name: 'Laporan_Rekap_Keuangan.xlsx',
        type: 'xlsx',
        sheetName: 'Rekap Keuangan',
        title: 'LAPORAN REKAP KEUANGAN KEGIATAN AKADEMIK SEMESTER GASAL 2026/2027',
        headers: ['No', 'Tanggal', 'Uraian Kegiatan', 'Pemasukan', 'Pengeluaran', 'Saldo'],
        rows: [
          [1, '01-09-2026', 'Saldo awal kas program studi', 5000000, 0, 5000000],
          [2, '10-09-2026', 'Pembelian ATK administrasi', 0, 750000, 4250000],
          [3, '18-10-2026', 'Konsumsi kegiatan seminar', 0, 1250000, 3000000],
          [4, '05-11-2026', 'Cetak modul praktikum', 0, 900000, 2100000],
          [5, '20-11-2026', 'Pendapatan dana kegiatan', 2500000, 0, 4600000],
        ],
      },
      {
        folder: 'Laporan_Kegiatan',
        name: 'Laporan_Kegiatan_Akademik.docx',
        type: 'docx',
        title: 'LAPORAN KEGIATAN AKADEMIK SEMESTER GASAL 2026/2027',
        paragraphs: [
          'Pendahuluan: kegiatan akademik program studi Sistem Informasi semester gasal tahun akademik 2026/2027 berjalan sesuai rencana.',
          'Kegiatan yang dilaksanakan meliputi perkuliahan tatap muka, praktikum laboratorium, seminar nasional, serta bimbingan akademik.',
          'Hasil evaluasi menunjukkan tingkat kehadiran mahasiswa mencapai 92% dan seluruh jadwal praktikum terlaksana.',
          'Kendala utama adalah pengelolaan dokumen yang masih tersebar di komputer masing-masing bagian sehingga menyulitkan pencarian data.',
          'Rekomendasi: pengembangan aplikasi bucket storage terpusat untuk mendukung pengelolaan dokumen akademik.',
        ],
      },
    ],
  },
  {
    name: 'bucket-arsip',
    description: 'Penyimpanan arsip akademik',
    folders: ['Arsip_Ujian', 'Arsip_Akademik', 'Arsip_Kelulusan'],
    files: [
      {
        folder: 'Arsip_Ujian',
        name: 'Soal_UAS_Cloud_Computing.pdf',
        type: 'pdf',
        title: 'SOAL UJIAN AKHIR SEMESTER - CLOUD COMPUTING',
        lines: [
          'Program Studi: Sistem Informasi S-1 | Semester: 5 | SKS: 3',
          'Dosen Pengampu: Subarkah Abdullah, S.Kom., M.Kom.',
          'Sifat Ujian: Uraian proyek (100 menit)',
          '',
          'Petunjuk: Baca setiap soal dengan teliti.',
          'Penugasan: Anda diminta untuk membangun infrastruktur cloud computing (Bucket Storage).',
          '',
          'Soal:',
          'Sebuah institusi pendidikan membutuhkan sistem penyimpanan data berbasis cloud untuk mengelola dokumen akademik seperti data mahasiswa, dokumen dosen, materi perkuliahan, dan arsip administrasi.',
          '1. Membuat Bucket Storage (15%) - minimal 5 bucket sesuai ketentuan.',
          '2. Membuat Struktur Folder (20%) pada setiap bucket.',
          '3. Melakukan Upload File (15%) minimal 3 file per bucket.',
          '4. Membuat dan menggunakan Fitur Pencarian (20%).',
          '5. Deploy (30%) ke cloud server agar dapat diakses secara publik.',
        ],
      },
      {
        folder: 'Arsip_Ujian',
        name: 'Scan_Berita_Acara_Ujian.jpg',
        type: 'jpg',
        asset: 'scan-berita-acara.jpg',
      },
      {
        folder: 'Arsip_Kelulusan',
        name: 'Daftar_Yudisium_Mahasiswa.xlsx',
        type: 'xlsx',
        sheetName: 'Yudisium',
        title: 'DAFTAR MAHASISWA YUDISIUM PERIODE GASAL 2026/2027',
        headers: ['No', 'NIM', 'Nama Mahasiswa', 'Judul Skripsi', 'IPK', 'Predikat'],
        rows: [
          [1, '19101110011', 'Galih Permana', 'Sistem Informasi Pengelolaan Arsip Berbasis Cloud', 3.62, 'Sangat Memuaskan'],
          [2, '19101110012', 'Hana Safitri', 'Analisis Keamanan Penyimpanan Data pada Cloud Storage', 3.71, 'Sangat Memuaskan'],
          [3, '19101110013', 'Ivan Kurniawan', 'Pembangunan Aplikasi Bucket Storage untuk Institusi Pendidikan', 3.58, 'Sangat Memuaskan'],
          [4, '19101110014', 'Jihan Amelia', 'Evaluasi Kinerja Web Server Cloud untuk Aplikasi Akademik', 3.49, 'Memuaskan'],
        ],
      },
      {
        folder: 'Arsip_Akademik',
        name: 'Arsip_Laporan_Akademik.docx',
        type: 'docx',
        title: 'ARSIP LAPORAN AKADEMIK TAHUN 2026',
        paragraphs: [
          'Dokumen ini merupakan arsip ringkasan laporan akademik yang disimpan pada bucket-arsip.',
          'Tahun 2026: Program studi melaksanakan pembaruan kurikulum, peningkatan praktikum berbasis cloud, serta digitalisasi arsip akademik.',
          'Seluruh arsip dalam bucket ini bersifat arsip permanen dan hanya dapat dihapus oleh administrator.',
          'Arsip ini dijadikan bukti fisik dan digital kegiatan akademik pada semester gasal tahun akademik 2026/2027.',
        ],
      },
    ],
  },
];

function buildSample(def) {
  switch (def.type) {
    case 'pdf':
      return createPdf({ title: def.title, lines: def.lines });
    case 'xlsx':
      return createXlsx({ title: def.title, headers: def.headers, rows: def.rows, sheetName: def.sheetName });
    case 'docx':
      return createDocx({ title: def.title, paragraphs: def.paragraphs });
    case 'jpg': {
      const assetPath = path.join(config.SEED_ASSETS_DIR, def.asset);
      if (fs.existsSync(assetPath)) return fs.readFileSync(assetPath);
      if (INLINE_ASSETS[def.asset]) return Buffer.from(INLINE_ASSETS[def.asset], 'base64');
      throw new Error(`Aset gambar tidak ditemukan: ${assetPath}`);
    }
    default:
      throw new Error(`Tipe file contoh tidak dikenal: ${def.type}`);
  }
}

function runSeed({ force = false } = {}) {
  store.load();
  if (store.listBuckets().length > 0 && !force) {
    return { skipped: true, buckets: store.listBuckets().length, files: store.getSummary().fileCount };
  }
  if (force) store.resetState();

  let totalFiles = 0;
  for (const def of DEFAULT_BUCKETS) {
    if (!store.listBuckets().some((b) => b.name === def.name)) {
      store.createBucket(def.name, def.description);
    }
    const detail = store.getBucket(def.name);
    for (const folder of def.folders) {
      if (!detail.folders.some((f) => f.name === folder)) store.addFolder(def.name, folder);
    }
    for (const fileDef of def.files) {
      const data = buildSample(fileDef);
      store.saveUpload(def.name, fileDef.folder, { originalName: fileDef.name, data });
      totalFiles += 1;
    }
  }
  return { skipped: false, buckets: DEFAULT_BUCKETS.length, files: totalFiles };
}

module.exports = { runSeed, buildSample, DEFAULT_BUCKETS };
