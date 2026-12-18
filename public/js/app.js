/* ==========================================================================
   Bucket Storage - Aplikasi Frontend (vanilla JS)
   ========================================================================== */
(function () {
  'use strict';

  const ALLOWED_EXT = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg'];

  // ------------------------------------------------------------------------
  // Ikon SVG
  // ------------------------------------------------------------------------
  const svg = (body) =>
    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`;

  const ICONS = {
    bucket: svg('<path d="M4 7h16l-1.5 12.5a2 2 0 0 1-2 1.5H7.5a2 2 0 0 1-2-1.5L4 7z"/><path d="M3 7h18"/><path d="M9.5 11.5h5"/>'),
    folder: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2.5h8a2 2 0 0 1 2 2V18a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7z"/>'),
    upload: svg('<path d="M12 16V4"/><path d="m6 10 6-6 6 6"/><path d="M4 20h16"/>'),
    search: svg('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
    download: svg('<path d="M12 4v12"/><path d="m6 10 6 6 6-6"/><path d="M4 20h16"/>'),
    eye: svg('<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>'),
    trash: svg('<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6M14 11v6"/>'),
    plus: svg('<path d="M12 5v14M5 12h14"/>'),
    close: svg('<path d="M6 6l12 12M18 6 6 18"/>'),
    check: svg('<path d="m5 12 5 5 9-10"/>'),
    alert: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v5"/><path d="M12 16.5h.01"/>'),
    info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 7.5h.01"/>'),
    arrowRight: svg('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
    files: svg('<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8l-5-5z"/><path d="M14 3v5h5"/>'),
    cloud: svg('<path d="M17.5 19H6.5a4.5 4.5 0 0 1-.42-8.98A6.5 6.5 0 0 1 18.9 8.5a5.25 5.25 0 0 1-1.4 10.5z"/>'),
    calendar: svg('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>'),
  };

  const HERO_SVG = `<svg viewBox="0 0 160 160" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="80" cy="80" r="72" fill="rgba(255,255,255,0.08)"/>
    <circle cx="126" cy="36" r="18" fill="rgba(255,255,255,0.10)"/>
    <circle cx="30" cy="122" r="12" fill="rgba(255,255,255,0.10)"/>
    <path d="M116 100H48a22 22 0 0 1-2.2-43.9A32 32 0 0 1 106.3 50 25 25 0 0 1 116 100z" fill="rgba(255,255,255,0.18)" stroke="#ffffff" stroke-width="3" stroke-linejoin="round"/>
    <path d="M80 122V82m0 0-14 14m14-14 14 14" stroke="#ffffff" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`;

  // ------------------------------------------------------------------------
  // State & elemen
  // ------------------------------------------------------------------------
  const state = {
    buckets: [],
    summary: { bucketCount: 0, folderCount: 0, fileCount: 0, totalSize: 0 },
    route: { name: 'dashboard' },
    bucket: null,
    folder: 'all',
    uploadTarget: '',
    search: { q: '', bucket: '', results: [], count: 0 },
    lastNonSearch: '#/dashboard',
    uploading: false,
    maxFileSize: 10 * 1024 * 1024,
    modal: null,
  };

  const els = {
    sidebar: document.getElementById('sidebar'),
    sidebarOverlay: document.getElementById('sidebarOverlay'),
    menuToggle: document.getElementById('menuToggle'),
    bucketList: document.getElementById('bucketList'),
    content: document.getElementById('content'),
    searchInput: document.getElementById('searchInput'),
    searchClear: document.getElementById('searchClear'),
    modalRoot: document.getElementById('modalRoot'),
    toastRoot: document.getElementById('toastRoot'),
    filePicker: document.getElementById('filePicker'),
    sumBucket: document.getElementById('sumBucket'),
    sumFolder: document.getElementById('sumFolder'),
    sumFile: document.getElementById('sumFile'),
    sumSize: document.getElementById('sumSize'),
  };

  // ------------------------------------------------------------------------
  // Utilitas
  // ------------------------------------------------------------------------
  function escapeHtml(value) {
    return String(value === null || value === undefined ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function escapeRegExp(value) {
    return String(value).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function highlight(text, keyword) {
    const safe = escapeHtml(text);
    const q = String(keyword || '').trim();
    if (!q) return safe;
    const re = new RegExp(escapeRegExp(escapeHtml(q)), 'gi');
    return safe.replace(re, (match) => `<mark>${match}</mark>`);
  }

  const dateFormatter = new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

  function formatDate(iso) {
    const date = new Date(iso);
    return Number.isNaN(date.getTime()) ? '-' : dateFormatter.format(date);
  }

  function formatSize(bytes) {
    const n = Number(bytes) || 0;
    if (n < 1024) return `${n} B`;
    if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
    return `${(n / (1024 * 1024)).toFixed(2)} MB`;
  }

  function maxSizeLabel() {
    const mb = state.maxFileSize / (1024 * 1024);
    return `${Number.isInteger(mb) ? mb : mb.toFixed(1)} MB`;
  }

  function extOf(name) {
    const index = String(name).lastIndexOf('.');
    return index === -1 ? '' : String(name).slice(index + 1).toLowerCase();
  }

  function fileBadge(name) {
    const ext = extOf(name);
    const map = { pdf: 'pdf', docx: 'docx', xlsx: 'xlsx', jpg: 'jpg', jpeg: 'jpg' };
    const kind = map[ext] || 'other';
    const label = ext === 'jpeg' ? 'JPG' : ext ? ext.toUpperCase() : 'FILE';
    return `<span class="file-badge badge-${kind}">${escapeHtml(label)}</span>`;
  }

  async function api(path, options = {}) {
    const res = await fetch(path, options);
    let data = null;
    try {
      data = await res.json();
    } catch (err) {
      data = null;
    }
    if (!res.ok && res.status !== 207) {
      throw new Error((data && data.error) || `Permintaan gagal (${res.status}).`);
    }
    return data;
  }

  function toast(message, type = 'info') {
    const icon = type === 'success' ? ICONS.check : type === 'error' ? ICONS.alert : ICONS.info;
    const el = document.createElement('div');
    el.className = `toast toast-${type}`;
    el.innerHTML = `<span class="toast-icon">${icon}</span><span class="toast-text">${escapeHtml(message)}</span>`;
    els.toastRoot.appendChild(el);
    setTimeout(() => {
      el.classList.add('toast-out');
      setTimeout(() => el.remove(), 240);
    }, 3800);
  }

  function toggleSearchClear() {
    els.searchClear.classList.toggle('hidden', els.searchInput.value.length === 0);
  }

  // ------------------------------------------------------------------------
  // Routing (hash)
  // ------------------------------------------------------------------------
  function parseHash() {
    const raw = (location.hash || '#/dashboard').replace(/^#/, '') || '/dashboard';
    const [pathPart, queryPart] = raw.split('?');
    const params = new URLSearchParams(queryPart || '');
    const segments = pathPart
      .split('/')
      .filter(Boolean)
      .map((s) => {
        try {
          return decodeURIComponent(s);
        } catch (err) {
          return s;
        }
      });

    if (segments[0] === 'bucket' && segments[1]) {
      return { name: 'bucket', bucket: segments[1], folder: segments[2] || 'all' };
    }
    if (segments[0] === 'search') {
      return { name: 'search', q: params.get('q') || '', bucket: params.get('bucket') || '' };
    }
    return { name: 'dashboard' };
  }

  function buildSearchHash(q, bucket) {
    return `#/search?q=${encodeURIComponent(q)}${bucket ? `&bucket=${encodeURIComponent(bucket)}` : ''}`;
  }

  function go(hash) {
    if (location.hash === hash) handleRoute();
    else location.hash = hash;
  }

  async function loadBuckets() {
    try {
      const data = await api('/api/buckets');
      state.buckets = data.buckets || [];
      state.summary = data.summary || state.summary;
      if (data.maxFileSize) state.maxFileSize = data.maxFileSize;
    } catch (err) {
      toast(err.message, 'error');
    }
  }

  async function loadSearch() {
    try {
      const params = new URLSearchParams({ q: state.search.q });
      if (state.search.bucket) params.set('bucket', state.search.bucket);
      const data = await api(`/api/search?${params.toString()}`);
      state.search.results = data.results || [];
      state.search.count = data.count || 0;
    } catch (err) {
      state.search.results = [];
      state.search.count = 0;
      toast(err.message, 'error');
    }
  }

  async function handleRoute() {
    const route = parseHash();
    const hash = location.hash || '#/dashboard';
    state.route = route;
    closeSidebar();

    if (route.name === 'search') {
      state.search.q = route.q;
      state.search.bucket = route.bucket;
      if (els.searchInput.value !== route.q) els.searchInput.value = route.q;
      toggleSearchClear();
      await Promise.all([loadSearch(), loadBuckets()]);
      render();
      return;
    }

    state.lastNonSearch = hash;
    if (els.searchInput.value !== '') els.searchInput.value = '';
    toggleSearchClear();

    if (route.name === 'bucket') {
      state.folder = route.folder || 'all';
      state.uploadTarget = '';
      try {
        const data = await api(`/api/buckets/${encodeURIComponent(route.bucket)}`);
        state.bucket = data.bucket;
        if (state.folder !== 'all' && !state.bucket.folders.some((f) => f.name === state.folder)) {
          state.folder = 'all';
        }
      } catch (err) {
        state.bucket = null;
        toast(err.message, 'error');
        go('#/dashboard');
        return;
      }
      await loadBuckets();
      render();
      return;
    }

    state.bucket = null;
    await loadBuckets();
    render();
  }

  async function refreshCurrentView() {
    await loadBuckets();
    if (state.route.name === 'bucket') {
      try {
        const data = await api(`/api/buckets/${encodeURIComponent(state.route.bucket)}`);
        state.bucket = data.bucket;
      } catch (err) {
        toast(err.message, 'error');
        go('#/dashboard');
        return;
      }
    } else if (state.route.name === 'search') {
      await loadSearch();
    }
    render();
  }

  // ------------------------------------------------------------------------
  // Render: Sidebar
  // ------------------------------------------------------------------------
  function renderSidebar() {
    if (state.buckets.length) {
      els.bucketList.innerHTML = state.buckets
        .map((b, i) => {
          const active = state.route.name === 'bucket' && state.route.bucket === b.name ? 'active' : '';
          return `<a class="bucket-item ${active}" href="#/bucket/${encodeURIComponent(b.name)}">
            <span class="bucket-icon sm tone-${i % 6}">${ICONS.bucket}</span>
            <span class="bucket-item-text">
              <strong>${escapeHtml(b.name)}</strong>
              <small>${b.fileCount} file · ${b.folderCount} folder</small>
            </span>
          </a>`;
        })
        .join('');
    } else {
      els.bucketList.innerHTML = '<div class="muted" style="padding:8px 10px;color:#94a3b8">Belum ada bucket.</div>';
    }
    els.sumBucket.textContent = state.summary.bucketCount;
    els.sumFolder.textContent = state.summary.folderCount;
    els.sumFile.textContent = state.summary.fileCount;
    els.sumSize.textContent = formatSize(state.summary.totalSize);
  }

  // ------------------------------------------------------------------------
  // Render: Dashboard
  // ------------------------------------------------------------------------
  function statCard(tone, icon, label, value) {
    return `<div class="stat-card">
      <div class="stat-icon ${tone}">${icon}</div>
      <div>
        <div class="stat-label">${label}</div>
        <div class="stat-value">${value}</div>
      </div>
    </div>`;
  }

  function renderDashboard() {
    const s = state.summary;
    const cards = state.buckets.length
      ? state.buckets
          .map((b, i) => {
            const folderNames = b.folders || [];
            const chips = folderNames
              .slice(0, 3)
              .map((f) => `<span class="folder-chip">${ICONS.folder}${escapeHtml(f)}</span>`)
              .join('');
            const more = folderNames.length > 3 ? `<span class="folder-chip more">+${folderNames.length - 3} lainnya</span>` : '';
            return `<a class="bucket-card" href="#/bucket/${encodeURIComponent(b.name)}">
              <div class="bucket-card-top">
                <span class="bucket-icon tone-${i % 6}">${ICONS.bucket}</span>
                <span class="badge-public">Publik</span>
              </div>
              <h3>${escapeHtml(b.name)}</h3>
              <p>${escapeHtml(b.description || 'Tanpa deskripsi')}</p>
              <div class="folder-chips">${chips || '<span class="folder-chip more">Belum ada folder</span>'}${more}</div>
              <div class="bucket-card-foot">
                <span><strong>${b.fileCount}</strong> file · <strong>${b.folderCount}</strong> folder · ${formatSize(b.totalSize)}</span>
                <span class="open-link">Buka ${ICONS.arrowRight}</span>
              </div>
            </a>`;
          })
          .join('')
      : `<div class="panel"><div class="empty-state">
          <div class="empty-icon">${ICONS.bucket}</div>
          <strong>Belum ada bucket</strong>
          <p>Klik tombol "Buat Bucket" untuk membuat bucket penyimpanan pertama Anda.</p>
        </div></div>`;

    return `
    <section class="hero">
      <div class="hero-text">
        <span class="hero-eyebrow">SIMULASI CLOUD STORAGE · AKSES PUBLIK</span>
        <h1>Penyimpanan Dokumen Akademik Terpusat</h1>
        <p>Kelola dokumen mahasiswa, dosen, materi perkuliahan, dan arsip administrasi dalam bucket cloud yang terorganisir, mudah dicari, dan dapat diakses secara publik.</p>
        <div class="hero-actions">
          <button class="btn btn-white" type="button" data-action="new-bucket">${ICONS.plus} Buat Bucket Baru</button>
          <button class="btn btn-ghost-light" type="button" data-action="focus-search">${ICONS.search} Cari Dokumen</button>
        </div>
      </div>
      <div class="hero-art">${HERO_SVG}</div>
    </section>

    <div class="stat-grid">
      ${statCard('blue', ICONS.bucket, 'Total Bucket', s.bucketCount)}
      ${statCard('violet', ICONS.folder, 'Total Folder', s.folderCount)}
      ${statCard('green', ICONS.files, 'Total File', s.fileCount)}
      ${statCard('amber', ICONS.cloud, 'Total Ukuran Data', formatSize(s.totalSize))}
    </div>

    <div class="section-head">
      <h2>Daftar Bucket</h2>
      <span class="muted">${s.bucketCount} bucket aktif</span>
    </div>
    <div class="bucket-grid">${cards}</div>`;
  }

  // ------------------------------------------------------------------------
  // Render: Halaman bucket
  // ------------------------------------------------------------------------
  function dropzoneIdleHtml() {
    return `<div class="drag-icon">${ICONS.upload}</div>
      <div class="drop-text"><strong>Tarik &amp; lepas file ke sini</strong> atau klik untuk memilih file</div>
      <span class="dropzone-hint">Format PDF, DOCX, XLSX, atau JPG · Maksimal ${escapeHtml(maxSizeLabel())} per file</span>`;
  }

  function renderBucketFilesTable(bucket, files) {
    if (!files.length) {
      const where = state.folder === 'all' ? '' : ` di folder <strong>${escapeHtml(state.folder)}</strong>`;
      return `<div class="empty-state">
        <div class="empty-icon">${ICONS.files}</div>
        <strong>Belum ada file${state.folder === 'all' ? '' : ' di folder ini'}</strong>
        <p>Gunakan area <strong>Unggah File</strong> di atas untuk menambahkan dokumen${where ? '' : ''} ke bucket ini.</p>
      </div>`;
    }

    const rows = files
      .map(
        (f) => `<tr>
        <td>
          <div class="file-name-cell">
            ${fileBadge(f.name)}
            <div class="file-name-text"><strong>${escapeHtml(f.name)}</strong></div>
          </div>
        </td>
        <td><a class="folder-tag" href="#/bucket/${encodeURIComponent(bucket.name)}/${encodeURIComponent(f.folder)}">${ICONS.folder}${escapeHtml(f.folder)}</a></td>
        <td class="num">${formatSize(f.size)}</td>
        <td class="num">${formatDate(f.uploadedAt)}</td>
        <td>
          <div class="row-actions">
            <a class="icon-btn" href="${f.url}" target="_blank" rel="noopener" title="Lihat file">${ICONS.eye}</a>
            <a class="icon-btn" href="${f.downloadUrl || `${f.url}?download=1`}" title="Unduh file">${ICONS.download}</a>
            <button class="icon-btn danger" type="button" data-action="delete-file" data-id="${escapeHtml(f.id)}" data-name="${escapeHtml(f.name)}" title="Hapus file">${ICONS.trash}</button>
          </div>
        </td>
      </tr>`
      )
      .join('');

    return `<div class="table-wrap">
      <table class="file-table">
        <thead>
          <tr><th>Nama File</th><th>Folder</th><th>Ukuran</th><th>Tanggal Unggah</th><th class="th-actions">Aksi</th></tr>
        </thead>
        <tbody>${rows}</tbody>
      </table>
    </div>`;
  }

  function renderBucketView(b) {
    const bucketIndex = Math.max(0, state.buckets.findIndex((x) => x.name === b.name));
    const tone = `tone-${bucketIndex % 6}`;
    const hasFolders = b.folders.length > 0;
    const folderNames = b.folders.map((f) => f.name);

    let uploadFolder = '';
    if (hasFolders) {
      if (state.uploadTarget && folderNames.includes(state.uploadTarget)) uploadFolder = state.uploadTarget;
      else if (state.folder !== 'all') uploadFolder = state.folder;
      else uploadFolder = folderNames[0];
    }

    const folderOptions = folderNames
      .map((name) => `<option value="${escapeHtml(name)}" ${name === uploadFolder ? 'selected' : ''}>${escapeHtml(name)}</option>`)
      .join('');

    const allFiles = b.files;
    const files = state.folder === 'all' ? allFiles : allFiles.filter((f) => f.folder === state.folder);
    const shownSize = files.reduce((sum, f) => sum + f.size, 0);
    const folderTitle = state.folder === 'all' ? 'Semua Folder' : `Folder: ${escapeHtml(state.folder)}`;

    const folderCards = [
      `<a class="folder-card ${state.folder === 'all' ? 'active' : ''}" href="#/bucket/${encodeURIComponent(b.name)}">
        <span class="folder-card-icon">${ICONS.folder}</span>
        <span class="folder-card-text"><strong>Semua Folder</strong><span>${allFiles.length} file · ${formatSize(b.totalSize)}</span></span>
      </a>`,
      ...b.folders.map(
        (f) => `<a class="folder-card ${state.folder === f.name ? 'active' : ''}" href="#/bucket/${encodeURIComponent(b.name)}/${encodeURIComponent(f.name)}">
          <span class="folder-card-icon">${ICONS.folder}</span>
          <span class="folder-card-text"><strong>${escapeHtml(f.name)}</strong><span>${f.fileCount} file · ${formatSize(f.totalSize)}</span></span>
        </a>`
      ),
    ].join('');

    const uploadPanel = hasFolders
      ? `<div class="panel">
          <div class="panel-head">
            <h2>${ICONS.upload} Unggah File</h2>
            <span class="muted">Format: PDF, DOCX, XLSX, JPG · Maks. ${escapeHtml(maxSizeLabel())} per file</span>
          </div>
          <div class="upload-row">
            <label class="field-inline" for="uploadFolder">Folder tujuan
              <select id="uploadFolder">${folderOptions}</select>
            </label>
            <button class="btn btn-primary" type="button" data-action="pick-files">${ICONS.upload} Unggah File</button>
          </div>
          <div class="dropzone" id="dropzone" data-action="pick-files" role="button" tabindex="0">
            ${dropzoneIdleHtml()}
          </div>
        </div>`
      : `<div class="panel">
          <div class="panel-head"><h2>${ICONS.upload} Unggah File</h2></div>
          <div class="empty-state" style="padding:16px 10px">
            <strong>Bucket ini belum memiliki folder</strong>
            <p>Klik tombol <strong>+ Folder</strong> di atas untuk membuat folder, lalu unggah file ke dalamnya.</p>
          </div>
        </div>`;

    return `
    <div class="page-head">
      <div class="page-head-left">
        <span class="bucket-icon lg ${tone}">${ICONS.bucket}</span>
        <div>
          <div class="breadcrumb">
            <a href="#/dashboard">Dashboard</a><span class="sep">/</span><span class="current">${escapeHtml(b.name)}</span>
          </div>
          <h1>${escapeHtml(b.name)}</h1>
          <p>${escapeHtml(b.description || 'Tanpa deskripsi')}</p>
        </div>
      </div>
      <div class="page-head-actions">
        <button class="btn btn-outline" type="button" data-action="new-folder">${ICONS.plus} Folder</button>
        <button class="btn btn-outline-danger" type="button" data-action="delete-bucket">${ICONS.trash} Hapus Bucket</button>
      </div>
    </div>

    <div class="meta-row">
      <span class="meta-pill">${ICONS.folder}<strong>${b.folderCount}</strong> folder</span>
      <span class="meta-pill">${ICONS.files}<strong>${b.fileCount}</strong> file</span>
      <span class="meta-pill">${ICONS.cloud}<strong>${formatSize(b.totalSize)}</strong></span>
      <span class="meta-pill">${ICONS.calendar}Dibuat ${formatDate(b.createdAt)}</span>
      <span class="meta-pill"><span style="width:7px;height:7px;border-radius:50%;background:#22c55e;display:inline-block"></span> Akses publik</span>
    </div>

    ${uploadPanel}

    <div class="panel">
      <div class="panel-head">
        <h2>${ICONS.folder} Struktur Folder</h2>
        <button class="link-btn" type="button" data-action="new-folder">+ Tambah Folder</button>
      </div>
      <div class="folder-grid">${folderCards}</div>
    </div>

    <div class="panel">
      <div class="panel-head">
        <div>
          <h2>${ICONS.files} Daftar File — ${folderTitle}</h2>
          <span class="muted">${files.length} file · ${formatSize(shownSize)}</span>
        </div>
      </div>
      ${renderBucketFilesTable(b, files)}
    </div>`;
  }

  // ------------------------------------------------------------------------
  // Render: Halaman pencarian
  // ------------------------------------------------------------------------
  function renderSearchView() {
    const { q, bucket, results, count } = state.search;

    const bucketOptions = state.buckets
      .map((b) => `<option value="${escapeHtml(b.name)}" ${b.name === bucket ? 'selected' : ''}>${escapeHtml(b.name)}</option>`)
      .join('');

    let body;
    if (!q.trim()) {
      body = `<div class="empty-state">
        <div class="empty-icon">${ICONS.search}</div>
        <strong>Ketik kata kunci pencarian</strong>
        <p>Masukkan nama file pada kolom pencarian di bagian atas untuk mencari dokumen di seluruh bucket.</p>
      </div>`;
    } else if (!results.length) {
      body = `<div class="empty-state">
        <div class="empty-icon">${ICONS.search}</div>
        <strong>Tidak ada file yang cocok</strong>
        <p>Tidak ditemukan file dengan nama yang mengandung kata kunci "${escapeHtml(q)}"${bucket ? ` di ${escapeHtml(bucket)}` : ''}. Coba kata kunci lain.</p>
      </div>`;
    } else {
      const rows = results
        .map(
          (f) => `<tr>
          <td>
            <div class="file-name-cell">
              ${fileBadge(f.name)}
              <div class="file-name-text">
                <strong>${highlight(f.name, q)}</strong>
                <small>Diunggah ${formatDate(f.uploadedAt)}</small>
              </div>
            </div>
          </td>
          <td><a class="bucket-tag" href="#/bucket/${encodeURIComponent(f.bucket)}">${ICONS.bucket}${escapeHtml(f.bucket)}</a></td>
          <td><a class="folder-tag" href="#/bucket/${encodeURIComponent(f.bucket)}/${encodeURIComponent(f.folder)}">${ICONS.folder}${escapeHtml(f.folder)}</a></td>
          <td class="num">${formatSize(f.size)}</td>
          <td>
            <div class="row-actions">
              <a class="icon-btn" href="${f.url}" target="_blank" rel="noopener" title="Lihat file">${ICONS.eye}</a>
              <a class="icon-btn" href="${f.downloadUrl || `${f.url}?download=1`}" title="Unduh file">${ICONS.download}</a>
            </div>
          </td>
        </tr>`
        )
        .join('');

      body = `<div class="table-wrap">
        <table class="file-table">
          <thead>
            <tr><th>Nama File</th><th>Bucket</th><th>Folder</th><th>Ukuran</th><th class="th-actions">Aksi</th></tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>`;
    }

    return `
    <div class="page-head">
      <div>
        <div class="breadcrumb"><a href="#/dashboard">Dashboard</a><span class="sep">/</span><span class="current">Pencarian</span></div>
        <h1>Hasil Pencarian</h1>
        <p>Cari file berdasarkan nama di seluruh bucket penyimpanan.</p>
      </div>
      <label class="field-inline" for="searchBucketFilter">Filter bucket
        <select id="searchBucketFilter">
          <option value="">Semua Bucket</option>
          ${bucketOptions}
        </select>
      </label>
    </div>

    <div class="search-summary">
      <span class="kw-chip">${ICONS.search}${escapeHtml(q || '-')}</span>
      <span class="search-count"><strong>${count}</strong> file ditemukan ${bucket ? `di <strong>${escapeHtml(bucket)}</strong>` : 'di semua bucket'}</span>
    </div>

    <div class="panel">${body}</div>`;
  }

  // ------------------------------------------------------------------------
  // Render utama
  // ------------------------------------------------------------------------
  function render() {
    renderSidebar();
    if (state.route.name === 'bucket') {
      els.content.innerHTML = state.bucket ? renderBucketView(state.bucket) : '';
    } else if (state.route.name === 'search') {
      els.content.innerHTML = renderSearchView();
    } else {
      els.content.innerHTML = renderDashboard();
    }
  }

  // ------------------------------------------------------------------------
  // Modal
  // ------------------------------------------------------------------------
  function openModal(config) {
    state.modal = config;
    els.modalRoot.innerHTML = `
      <div class="modal-backdrop" data-action="close-modal"></div>
      <div class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(config.title)}">
        <div class="modal-head">
          <div>
            <h3>${escapeHtml(config.title)}</h3>
            ${config.subtitle ? `<p class="modal-sub">${escapeHtml(config.subtitle)}</p>` : ''}
          </div>
          <button class="icon-btn" type="button" data-action="close-modal" aria-label="Tutup">${ICONS.close}</button>
        </div>
        <form id="modalForm" novalidate>
          <div class="modal-body">${config.bodyHtml || ''}<div class="form-error hidden" id="modalError"></div></div>
          <div class="modal-foot">
            <button class="btn btn-secondary" type="button" data-action="close-modal">Batal</button>
            <button class="btn ${config.confirmClass || 'btn-primary'}" type="submit">${escapeHtml(config.confirmText || 'Simpan')}</button>
          </div>
        </form>
      </div>`;
    els.modalRoot.classList.add('open');
    document.body.classList.add('modal-open');
    const firstInput = els.modalRoot.querySelector('input, select');
    if (firstInput) {
      setTimeout(() => {
        firstInput.focus();
        if (firstInput.select) firstInput.select();
      }, 40);
    }
  }

  function closeModal() {
    state.modal = null;
    els.modalRoot.classList.remove('open');
    els.modalRoot.innerHTML = '';
    document.body.classList.remove('modal-open');
  }

  async function handleModalConfirm(btn) {
    const modal = state.modal;
    if (!modal || !modal.onConfirm || modal.busy) return;
    const errorEl = document.getElementById('modalError');
    if (errorEl) errorEl.classList.add('hidden');
    const originalText = btn ? btn.textContent : '';
    if (btn) {
      btn.disabled = true;
      btn.textContent = 'Memproses…';
    }
    modal.busy = true;
    try {
      await modal.onConfirm();
    } catch (err) {
      if (errorEl) {
        errorEl.textContent = err.message || 'Terjadi kesalahan.';
        errorEl.classList.remove('hidden');
      }
    } finally {
      modal.busy = false;
      if (btn) {
        btn.disabled = false;
        btn.textContent = originalText;
      }
    }
  }

  function openCreateBucketModal() {
    openModal({
      title: 'Buat Bucket Baru',
      subtitle: 'Bucket adalah wadah utama untuk menyimpan file dan folder.',
      confirmText: 'Buat Bucket',
      bodyHtml: `
        <label class="form-label" for="bucketNameInput">Nama bucket</label>
        <div class="input-prefix"><span>bucket-</span><input id="bucketNameInput" type="text" placeholder="akademik" maxlength="56" autocomplete="off"></div>
        <p class="form-hint">Gunakan huruf kecil, angka, dan tanda hubung (-). Contoh: ketik <strong>keuangan</strong> menjadi <strong>bucket-keuangan</strong>.</p>
        <label class="form-label" for="bucketDescInput">Fungsi / deskripsi bucket</label>
        <input class="form-input" id="bucketDescInput" type="text" placeholder="Contoh: Penyimpanan dokumen keuangan" maxlength="120" autocomplete="off">`,
      onConfirm: async () => {
        const suffix = (document.getElementById('bucketNameInput').value || '').trim().toLowerCase();
        const description = (document.getElementById('bucketDescInput').value || '').trim();
        if (!/^[a-z0-9][a-z0-9-]{0,55}$/.test(suffix)) {
          throw new Error('Nama bucket hanya boleh berisi huruf kecil, angka, dan tanda hubung (-), tanpa spasi.');
        }
        const data = await api('/api/buckets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name: `bucket-${suffix}`, description }),
        });
        closeModal();
        toast(data.message, 'success');
        await loadBuckets();
        go(`#/bucket/${encodeURIComponent(data.bucket.name)}`);
      },
    });
  }

  function openCreateFolderModal() {
    const bucketName = state.route.bucket;
    if (!bucketName) return;
    openModal({
      title: 'Buat Folder Baru',
      subtitle: `Folder akan dibuat di dalam ${bucketName}.`,
      confirmText: 'Buat Folder',
      bodyHtml: `
        <label class="form-label" for="folderNameInput">Nama folder</label>
        <input class="form-input" id="folderNameInput" type="text" placeholder="Contoh: Data_Mahasiswa" maxlength="64" autocomplete="off">
        <p class="form-hint">Huruf, angka, garis bawah (_), spasi, atau tanda hubung (-).</p>`,
      onConfirm: async () => {
        const name = (document.getElementById('folderNameInput').value || '').trim().replace(/\s+/g, ' ');
        if (!/^[A-Za-z0-9][A-Za-z0-9 _-]{0,63}$/.test(name)) {
          throw new Error('Nama folder hanya boleh berisi huruf, angka, spasi, garis bawah (_), atau tanda hubung (-).');
        }
        const data = await api(`/api/buckets/${encodeURIComponent(bucketName)}/folders`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ name }),
        });
        closeModal();
        toast(data.message, 'success');
        await refreshCurrentView();
      },
    });
  }

  function openDeleteBucketModal() {
    const bucket = state.bucket;
    if (!bucket) return;
    openModal({
      title: 'Hapus Bucket',
      confirmText: 'Ya, Hapus Bucket',
      confirmClass: 'btn-danger',
      bodyHtml: `
        <div class="modal-danger-icon">${ICONS.trash}</div>
        <p>Bucket berikut beserta seluruh folder dan file di dalamnya akan dihapus permanen:</p>
        <div class="confirm-target">${escapeHtml(bucket.name)}</div>
        <p class="muted">Tindakan ini tidak dapat dibatalkan.</p>`,
      onConfirm: async () => {
        const data = await api(`/api/buckets/${encodeURIComponent(bucket.name)}`, { method: 'DELETE' });
        closeModal();
        toast(data.message, 'success');
        await loadBuckets();
        go('#/dashboard');
      },
    });
  }

  function openDeleteFileModal(fileId, fileName) {
    const bucketName = state.route.bucket;
    if (!bucketName) return;
    openModal({
      title: 'Hapus File',
      confirmText: 'Ya, Hapus File',
      confirmClass: 'btn-danger',
      bodyHtml: `
        <div class="modal-danger-icon">${ICONS.trash}</div>
        <p>File berikut akan dihapus permanen dari bucket <strong>${escapeHtml(bucketName)}</strong>:</p>
        <div class="confirm-target">${escapeHtml(fileName)}</div>
        <p class="muted">Tindakan ini tidak dapat dibatalkan.</p>`,
      onConfirm: async () => {
        const data = await api(`/api/buckets/${encodeURIComponent(bucketName)}/files/${encodeURIComponent(fileId)}`, {
          method: 'DELETE',
        });
        closeModal();
        toast(data.message, 'success');
        await refreshCurrentView();
      },
    });
  }

  // ------------------------------------------------------------------------
  // Unggah file
  // ------------------------------------------------------------------------
  function pickFiles() {
    if (state.uploading) return;
    if (!state.bucket) {
      toast('Buka salah satu bucket terlebih dahulu untuk mengunggah file.', 'info');
      return;
    }
    if (!state.bucket.folders.length) {
      toast('Buat folder terlebih dahulu sebelum mengunggah file.', 'error');
      return;
    }
    els.filePicker.value = '';
    els.filePicker.click();
  }

  function updateUploadState(message) {
    const dropzone = document.getElementById('dropzone');
    if (!dropzone) return;
    if (message) {
      dropzone.classList.add('uploading');
      dropzone.innerHTML = `<div class="spinner"></div>
        <div class="drop-text"><strong>${escapeHtml(message)}</strong></div>
        <span class="dropzone-hint">Mohon tunggu, proses unggah sedang berjalan.</span>`;
    } else {
      dropzone.classList.remove('uploading');
      dropzone.innerHTML = dropzoneIdleHtml();
    }
  }

  async function handleFiles(fileList) {
    const files = Array.from(fileList || []);
    if (!files.length || state.uploading) return;

    const bucketName = state.route.bucket;
    if (!bucketName || !state.bucket) return;
    if (!state.bucket.folders.length) {
      toast('Buat folder terlebih dahulu sebelum mengunggah file.', 'error');
      return;
    }

    const select = document.getElementById('uploadFolder');
    const folder = state.folder !== 'all' ? state.folder : select ? select.value : '';
    if (!folder) {
      toast('Pilih folder tujuan terlebih dahulu.', 'error');
      return;
    }

    const valid = [];
    for (const file of files) {
      const ext = extOf(file.name);
      if (!ALLOWED_EXT.includes(ext)) {
        toast(`Format "${file.name}" tidak didukung. Gunakan PDF, DOCX, XLSX, atau JPG.`, 'error');
        continue;
      }
      if (file.size === 0) {
        toast(`File "${file.name}" kosong.`, 'error');
        continue;
      }
      if (file.size > state.maxFileSize) {
        toast(`File "${file.name}" melebihi batas ${maxSizeLabel()}.`, 'error');
        continue;
      }
      valid.push(file);
    }
    if (!valid.length) return;

    state.uploading = true;
    let successCount = 0;
    let replacedCount = 0;
    const errors = [];
    try {
      // Unggah satu per satu dengan body biner mentah (kompatibel dengan server lokal dan Vercel)
      for (let i = 0; i < valid.length; i += 1) {
        const file = valid[i];
        updateUploadState(`Mengunggah file ${i + 1} dari ${valid.length}: ${file.name}`);
        try {
          const endpoint = `/api/buckets/${encodeURIComponent(bucketName)}/files?folder=${encodeURIComponent(folder)}&name=${encodeURIComponent(file.name)}`;
          const data = await api(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': file.type || 'application/octet-stream' },
            body: file,
          });
          successCount += 1;
          if (data && data.uploaded && data.uploaded[0] && data.uploaded[0].replaced) replacedCount += 1;
        } catch (err) {
          errors.push(err.message);
        }
      }

      if (successCount > 0) {
        toast(
          `${successCount} file berhasil diunggah ke folder "${folder}"${replacedCount ? ' (beberapa file diperbarui)' : ''}.`,
          'success'
        );
      }
      errors.forEach((message) => toast(message, 'error'));
      if (successCount > 0) await refreshCurrentView();
    } finally {
      state.uploading = false;
      updateUploadState(null);
    }
  }

  // ------------------------------------------------------------------------
  // Sidebar mobile
  // ------------------------------------------------------------------------
  function closeSidebar() {
    els.sidebar.classList.remove('open');
    els.sidebarOverlay.classList.remove('show');
  }

  els.menuToggle.addEventListener('click', () => {
    els.sidebar.classList.toggle('open');
    els.sidebarOverlay.classList.toggle('show');
  });
  els.sidebarOverlay.addEventListener('click', closeSidebar);

  // ------------------------------------------------------------------------
  // Event: klik (delegasi)
  // ------------------------------------------------------------------------
  document.addEventListener('click', (e) => {
    const link = e.target.closest('a[href^="#/"]');
    if (link) closeSidebar();

    const target = e.target.closest('[data-action]');
    if (!target) return;
    const action = target.dataset.action;

    switch (action) {
      case 'new-bucket':
        e.preventDefault();
        openCreateBucketModal();
        break;
      case 'new-folder':
        e.preventDefault();
        openCreateFolderModal();
        break;
      case 'delete-bucket':
        e.preventDefault();
        openDeleteBucketModal();
        break;
      case 'delete-file':
        e.preventDefault();
        openDeleteFileModal(target.dataset.id, target.dataset.name);
        break;
      case 'pick-files':
        e.preventDefault();
        pickFiles();
        break;
      case 'focus-search':
        e.preventDefault();
        els.searchInput.focus();
        break;
      case 'close-modal':
        e.preventDefault();
        closeModal();
        break;
      default:
        break;
    }
  });

  // ------------------------------------------------------------------------
  // Event: form modal
  // ------------------------------------------------------------------------
  els.modalRoot.addEventListener('submit', (e) => {
    e.preventDefault();
    const btn = els.modalRoot.querySelector('button[type="submit"]');
    handleModalConfirm(btn);
  });

  document.addEventListener('keydown', (e) => {
    if (!state.modal) return;
    if (e.key === 'Escape') {
      closeModal();
      return;
    }
    if (e.key === 'Enter' && e.target && e.target.tagName === 'INPUT') {
      e.preventDefault();
      const btn = els.modalRoot.querySelector('button[type="submit"]');
      handleModalConfirm(btn);
    }
  });

  // ------------------------------------------------------------------------
  // Event: pencarian
  // ------------------------------------------------------------------------
  let searchTimer = null;

  els.searchInput.addEventListener('input', () => {
    toggleSearchClear();
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      const q = els.searchInput.value.trim();
      if (!q) {
        if (state.route.name === 'search') go(state.lastNonSearch || '#/dashboard');
        return;
      }
      const bucket = state.route.name === 'search' ? state.search.bucket : '';
      const target = buildSearchHash(q, bucket);
      if (location.hash !== target) go(target);
    }, 280);
  });

  els.searchInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      clearTimeout(searchTimer);
      const q = els.searchInput.value.trim();
      if (q) {
        const bucket = state.route.name === 'search' ? state.search.bucket : '';
        go(buildSearchHash(q, bucket));
      }
    }
    if (e.key === 'Escape') {
      els.searchInput.value = '';
      toggleSearchClear();
      if (state.route.name === 'search') go(state.lastNonSearch || '#/dashboard');
    }
  });

  els.searchClear.addEventListener('click', () => {
    els.searchInput.value = '';
    toggleSearchClear();
    els.searchInput.focus();
    if (state.route.name === 'search') go(state.lastNonSearch || '#/dashboard');
  });

  // ------------------------------------------------------------------------
  // Event: perubahan select & input file
  // ------------------------------------------------------------------------
  document.addEventListener('change', (e) => {
    if (e.target.id === 'uploadFolder') {
      state.uploadTarget = e.target.value;
    }
    if (e.target.id === 'searchBucketFilter') {
      const q = state.search.q;
      const bucket = e.target.value;
      if (q) go(buildSearchHash(q, bucket));
    }
  });

  els.filePicker.addEventListener('change', () => {
    if (els.filePicker.files && els.filePicker.files.length) handleFiles(els.filePicker.files);
  });

  // ------------------------------------------------------------------------
  // Event: drag and drop
  // ------------------------------------------------------------------------
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => e.preventDefault());

  document.addEventListener('dragover', (e) => {
    if (!e.target.closest) return;
    const dropzone = e.target.closest('#dropzone');
    if (!dropzone) return;
    e.preventDefault();
    if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
    dropzone.classList.add('dragover');
  });

  document.addEventListener('dragleave', (e) => {
    if (!e.target.closest) return;
    const dropzone = e.target.closest('#dropzone');
    if (dropzone && !dropzone.contains(e.relatedTarget)) dropzone.classList.remove('dragover');
  });

  document.addEventListener('drop', (e) => {
    if (!e.target.closest) return;
    const dropzone = e.target.closest('#dropzone');
    if (!dropzone) return;
    e.preventDefault();
    dropzone.classList.remove('dragover');
    if (state.uploading) return;
    const files = e.dataTransfer && e.dataTransfer.files;
    if (files && files.length) handleFiles(files);
  });

  // ------------------------------------------------------------------------
  // Inisialisasi
  // ------------------------------------------------------------------------
  window.addEventListener('hashchange', handleRoute);

  if (!location.hash) history.replaceState(null, '', '#/dashboard');
  handleRoute();
})();
