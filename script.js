const API_URL = 'https://script.google.com/macros/s/AKfycby3gmoulbcO5jxbDtWEkf8SmfLC0ul8gfH39wVQgTGQFOmkzQEvnUbTf-gxjI41JZR_/exec';

function escapeHtml(text) {
  return String(text || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function initPublicCatalog() {
  const listEl = document.getElementById('catalogGrid');
  const searchEl = document.getElementById('searchInput');
  const titleEl = document.getElementById('siteTitle');
  const descEl = document.getElementById('siteDesc');
  if (!listEl) return;

  listEl.innerHTML = '<p class="status-msg">Memuat katalog...</p>';

  try {
    const res = await fetch(`${API_URL}?action=public`);
    const data = await res.json();
    if (!data.success) throw new Error(data.message || 'Gagal memuat data');

    const settings = data.settings || {};
    if (settings.judul && titleEl) titleEl.textContent = settings.judul;
    if (settings.deskripsi && descEl) descEl.textContent = settings.deskripsi;
    if (settings.bg_color) document.body.style.background = settings.bg_color;

    const items = data.items || [];
    const render = (keyword = '') => {
      const q = keyword.trim().toLowerCase();
      const filtered = items.filter((item) =>
        [item.kode, item.nama, item.kategori, item.harga]
          .some((v) => String(v || '').toLowerCase().includes(q))
      );

      if (!filtered.length) {
        listEl.innerHTML = '<p class="status-msg">Undangan tidak ditemukan.</p>';
        return;
      }

      listEl.innerHTML = filtered.map((item) => `
        <a class="card" href="${escapeHtml(item.link || '#')}" target="_blank" rel="noopener noreferrer">
          <img src="${escapeHtml(item.gambar || '')}" alt="${escapeHtml(item.nama)}" loading="lazy">
          <div class="card-body">
            <span class="kode">${escapeHtml(item.kode)}</span>
            <div class="nama">${escapeHtml(item.nama)}</div>
            <span class="kategori">${escapeHtml(item.kategori)}</span>
            <div class="harga">${escapeHtml(item.harga)}</div>
          </div>
        </a>
      `).join('');
    };

    render();
    searchEl?.addEventListener('input', (e) => render(e.target.value));
  } catch (err) {
    listEl.innerHTML = `<p class="status-msg">Gagal memuat katalog: ${escapeHtml(err.message)}</p>`;
  }
}

async function postAdmin(payload) {
  const res = await fetch(API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

function initAdminPage() {
  const loginBox = document.getElementById('loginBox');
  const dashboard = document.getElementById('adminDashboard');
  if (!loginBox || !dashboard) return;

  let currentPin = sessionStorage.getItem('admin_pin') || '';
  let cachedItems = [];

  const loadAdminData = async () => {
    const res = await fetch(`${API_URL}?action=admin&pin=${encodeURIComponent(currentPin)}`);
    const data = await res.json();
    if (!data.success) {
      alert(data.message || 'PIN salah');
      return;
    }

    loginBox.style.display = 'none';
    dashboard.style.display = 'block';

    const s = data.settings || {};
    document.getElementById('setJudul').value = s.judul || '';
    document.getElementById('setDeskripsi').value = s.deskripsi || '';
    document.getElementById('setBgColor').value = s.bg_color || '#FAF6F0';

    cachedItems = data.items || [];
    renderAdminList();
  };

  const renderAdminList = () => {
    const wrap = document.getElementById('adminList');
    if (!cachedItems.length) {
      wrap.innerHTML = '<p class="status-msg">Belum ada undangan.</p>';
      return;
    }
    wrap.innerHTML = cachedItems.map((item) => `
      <div class="admin-item">
        <img src="${escapeHtml(item.gambar || '')}" alt="">
        <div class="admin-item-info">
          <div class="kode">${escapeHtml(item.kode)} • ${item.tampil ? 'Tampil' : 'Disembunyikan'}</div>
          <div class="nama">${escapeHtml(item.nama)}</div>
          <div class="kategori">${escapeHtml(item.kategori)}</div>
          <div class="harga">${escapeHtml(item.harga)}</div>
        </div>
        <div class="admin-actions">
          <button class="btn btn-secondary" onclick="editItem('${item.id}')">Edit</button>
          <button class="btn btn-secondary" onclick="toggleItem('${item.id}', ${!item.tampil})">${item.tampil ? 'Sembunyikan' : 'Tampilkan'}</button>
          <button class="btn btn-danger" onclick="deleteItem('${item.id}')">Hapus</button>
        </div>
      </div>
    `).join('');
  };

  document.getElementById('loginBtn').addEventListener('click', async () => {
    const pin = document.getElementById('pinInput').value.trim();
    if (!pin) return alert('Masukkan PIN dulu.');
    const check = await postAdmin({ action: 'login', pin });
    if (!check.success) return alert(check.message || 'PIN salah.');
    currentPin = pin;
    sessionStorage.setItem('admin_pin', pin);
    loadAdminData();
  });

  document.getElementById('saveSettingsBtn').addEventListener('click', async () => {
    const out = await postAdmin({
      action: 'save_settings',
      pin: currentPin,
      judul: document.getElementById('setJudul').value,
      deskripsi: document.getElementById('setDeskripsi').value,
      bg_color: document.getElementById('setBgColor').value
    });
    alert(out.message);
    loadAdminData();
  });

  document.getElementById('itemForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('editId').value;
    const fileInput = document.getElementById('itemImage');
    let imageBase64 = '';
    if (fileInput.files && fileInput.files[0]) {
      imageBase64 = await fileToBase64(fileInput.files[0]);
    }

    const payload = {
      action: id ? 'edit' : 'add',
      pin: currentPin,
      id,
      kode: document.getElementById('itemKode').value.trim(),
      nama: document.getElementById('itemNama').value.trim(),
      kategori: document.getElementById('itemKategori').value.trim(),
      harga: document.getElementById('itemHarga').value.trim(),
      link: document.getElementById('itemLink').value.trim(),
      gambar: document.getElementById('itemGambarUrl').value.trim(),
      tampil: document.getElementById('itemTampil').checked,
      imageBase64
    };

    const out = await postAdmin(payload);
    alert(out.message);
    document.getElementById('itemForm').reset();
    document.getElementById('editId').value = '';
    document.getElementById('itemTampil').checked = true;
    loadAdminData();
  });

  window.editItem = (id) => {
    const item = cachedItems.find((x) => x.id === id);
    if (!item) return;
    document.getElementById('editId').value = item.id;
    document.getElementById('itemKode').value = item.kode;
    document.getElementById('itemNama').value = item.nama;
    document.getElementById('itemKategori').value = item.kategori;
    document.getElementById('itemHarga').value = item.harga;
    document.getElementById('itemLink').value = item.link;
    document.getElementById('itemGambarUrl').value = item.gambar;
    document.getElementById('itemTampil').checked = item.tampil;
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  window.toggleItem = async (id, tampil) => {
    const out = await postAdmin({ action: 'toggle', pin: currentPin, id, tampil });
    alert(out.message);
    loadAdminData();
  };

  window.deleteItem = async (id) => {
    if (!confirm('Hapus undangan ini?')) return;
    const out = await postAdmin({ action: 'delete', pin: currentPin, id });
    alert(out.message);
    loadAdminData();
  };

  if (currentPin) loadAdminData();
}

initPublicCatalog();
initAdminPage();
