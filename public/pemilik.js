const state = {
  tab: 'pesanan',
  statusFilter: 'Semua',
  orders: [],
  menus: [],
};

const formatRp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');

function showToast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 2600);
}

function openModal(title, html) {
  document.getElementById('modalTitle').textContent = title;
  document.getElementById('modalBody').innerHTML = html;
  document.getElementById('modalBackdrop').classList.add('open');
}

function closeModal() {
  document.getElementById('modalBackdrop').classList.remove('open');
}

window.closeModal = closeModal;

function getDeliveryIcon(type) {
  if (type === 'Diantar') {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="1" y="3" width="15" height="13"></rect><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"></polygon><circle cx="5.5" cy="18.5" r="2.5"></circle><circle cx="18.5" cy="18.5" r="2.5"></circle></svg>`;
  }
  if (type === 'Diambil sendiri') {
    return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2L3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"></path><line x1="3" y1="6" x2="21" y2="6"></line><path d="M16 10a4 4 0 0 1-8 0"></path></svg>`;
  }
  return `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 2v7c0 1.1.9 2 2 2h4a2 2 0 0 0 2-2V2"></path><path d="M7 2v20"></path><path d="M21 15V2v0a5 5 0 0 0-5 5v6c0 1.1.9 2 2 2h3Zm0 0v7"></path></svg>`;
}

async function fetchOrders() {
  const res = await fetch('/api/orders');
  state.orders = await res.json();
  updateNewBadge();
  renderOrders();
}

function updateNewBadge() {
  const newCount = state.orders.filter((o) => o.status === 'Baru').length;
  const badge = document.getElementById('newOrdersBadge');
  badge.style.display = newCount > 0 ? 'inline-flex' : 'none';
  badge.textContent = newCount;
}

function renderOrders() {
  const list = document.getElementById('ownerOrdersList');
  const filtered =
    state.statusFilter === 'Semua'
      ? state.orders
      : state.orders.filter((o) => o.status === state.statusFilter);

  if (filtered.length === 0) {
    list.innerHTML = '<div class="empty-state">Belum ada pesanan pada kategori ini.</div>';
    return;
  }

  list.innerHTML = filtered
    .map((o) => {
      let actionHtml = '';
      if (o.status === 'Baru') {
        actionHtml = `<button class="btn-primary btn-sm" onclick="updateOrderStatus('${o.id}', 'Diproses')">Terima</button>`;
      } else if (o.status === 'Diproses') {
        actionHtml = `<button class="btn-outline btn-sm" onclick="updateOrderStatus('${o.id}', 'Selesai')">Ubah Status</button>`;
      }

      return `
        <article class="order-card ${o.status === 'Selesai' ? 'done' : ''}">
          <div class="order-top">
            <span class="order-customer">${o.namaPelanggan}</span>
            <span class="status-badge status-${o.status}">${o.status}</span>
          </div>
          <div class="order-items">
            ${o.items.map((i) => `<div>${i.nama} x${i.qty}</div>`).join('')}
          </div>
          <div class="order-bottom">
            <span class="delivery-label">
              ${getDeliveryIcon(o.jenisPenerimaan)}
              <span>${o.jenisPenerimaan}</span>
            </span>
            ${actionHtml}
          </div>
        </article>
      `;
    })
    .join('');
}

window.updateOrderStatus = async function updateOrderStatus(orderId, nextStatus) {
  const res = await fetch(`/api/orders/${encodeURIComponent(orderId)}/status`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: nextStatus }),
  });
  const data = await res.json();
  if (!res.ok) {
    showToast(data.error || 'Gagal memperbarui status');
    return;
  }
  showToast(`Pesanan ${orderId} diubah menjadi ${nextStatus}`);
  await fetchOrders();
};

async function fetchMenus() {
  const res = await fetch('/api/menus');
  state.menus = await res.json();
  renderMenus();
}

function renderMenus() {
  const list = document.getElementById('ownerMenusList');
  if (state.menus.length === 0) {
    list.innerHTML = '<div class="empty-state">Belum ada menu.</div>';
    return;
  }

  list.innerHTML = state.menus
    .map(
      (m) => `
      <article class="owner-menu-card">
        <img class="owner-menu-thumb" src="${m.gambar || '/images/placeholder-menu.svg'}" alt="${m.nama}"
          onerror="this.src='/images/placeholder-menu.svg'" />
        <div style="flex:1;min-width:0;">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:6px;">
            <strong style="font-size:14.5px;">${m.nama}</strong>
            <span class="status-badge ${m.habis ? 'status-Baru' : 'status-Selesai'}">${m.habis ? 'Habis' : 'Tersedia'}</span>
          </div>
          <div style="font-size:12px;color:var(--muted);margin:2px 0 6px;">${m.kategori} • ${formatRp(m.harga)}</div>
          <div style="display:flex;gap:8px;">
            <button class="btn-outline btn-sm" style="flex:1;padding:6px 8px;font-size:12px;" onclick="openEditPriceModal('${m.id}')">Ubah Harga</button>
            <button class="${m.habis ? 'btn-primary' : 'btn-outline'} btn-sm" style="flex:1;padding:6px 8px;font-size:12px;" onclick="toggleHabis('${m.id}', ${!m.habis})">
              ${m.habis ? 'Tandai Tersedia' : 'Tandai Habis'}
            </button>
          </div>
        </div>
      </article>
    `
    )
    .join('');
}

window.toggleHabis = async function toggleHabis(menuId, habis) {
  const res = await fetch(`/api/menus/${encodeURIComponent(menuId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ habis }),
  });
  if (!res.ok) {
    showToast('Gagal memperbarui ketersediaan');
    return;
  }
  showToast(habis ? 'Menu ditandai habis' : 'Menu tersedia kembali');
  await fetchMenus();
};

window.openEditPriceModal = function openEditPriceModal(menuId) {
  const menu = state.menus.find((m) => m.id === menuId);
  if (!menu) return;

  openModal(
    'Ubah Harga Menu',
    `
    <div style="font-weight:700;margin-bottom:10px;">${menu.nama}</div>
    <div class="form-group">
      <label class="form-label" for="editPriceInput">Harga Baru (Rp)</label>
      <input id="editPriceInput" class="form-input" type="number" min="500" step="500" value="${menu.harga}" />
    </div>
    <button id="savePriceBtn" class="btn-primary">Simpan Harga</button>
  `
  );

  document.getElementById('savePriceBtn').addEventListener('click', async () => {
    const harga = Number(document.getElementById('editPriceInput').value);
    if (!Number.isFinite(harga) || harga <= 0) {
      showToast('Masukkan harga yang valid');
      return;
    }
    const res = await fetch(`/api/menus/${encodeURIComponent(menuId)}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ harga }),
    });
    if (!res.ok) {
      showToast('Gagal mengubah harga');
      return;
    }
    closeModal();
    showToast('Harga menu diperbarui');
    await fetchMenus();
  });
};

function openAddMenuModal() {
  openModal(
    'Tambah Menu Baru',
    `
    <div class="form-group">
      <label class="form-label" for="newMenuName">Nama Menu</label>
      <input id="newMenuName" class="form-input" type="text" placeholder="Contoh: Bakso Sapi" />
    </div>
    <div class="form-group">
      <label class="form-label" for="newMenuCat">Kategori</label>
      <select id="newMenuCat" class="form-select">
        <option value="Makanan">Makanan</option>
        <option value="Minuman">Minuman</option>
        <option value="Camilan">Camilan</option>
      </select>
    </div>
    <div class="form-group">
      <label class="form-label" for="newMenuPrice">Harga (Rp)</label>
      <input id="newMenuPrice" class="form-input" type="number" min="500" step="500" placeholder="15000" />
    </div>
    <div class="form-group">
      <label class="form-label" for="newMenuImg">Path Gambar (Opsional, boleh kosong)</label>
      <input id="newMenuImg" class="form-input" type="text" placeholder="/images/placeholder-menu.svg" />
    </div>
    <button id="saveNewMenuBtn" class="btn-primary">Simpan Menu</button>
  `
  );

  document.getElementById('saveNewMenuBtn').addEventListener('click', async () => {
    const nama = document.getElementById('newMenuName').value.trim();
    const kategori = document.getElementById('newMenuCat').value;
    const harga = Number(document.getElementById('newMenuPrice').value);
    const gambar = document.getElementById('newMenuImg').value.trim();

    if (!nama || !Number.isFinite(harga) || harga <= 0) {
      showToast('Isi nama dan harga menu dengan benar');
      return;
    }

    const res = await fetch('/api/menus', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ nama, kategori, harga, gambar }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Gagal menambah menu');
      return;
    }
    closeModal();
    showToast(`Menu "${data.nama}" ditambahkan`);
    await fetchMenus();
  });
}

function switchTab(tab) {
  state.tab = tab;
  document.getElementById('tab-pesanan').style.display = tab === 'pesanan' ? 'block' : 'none';
  document.getElementById('tab-menu').style.display = tab === 'menu' ? 'block' : 'none';
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  if (tab === 'pesanan') fetchOrders();
  if (tab === 'menu') fetchMenus();
}

function init() {
  document.querySelectorAll('#statusChips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#statusChips .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.statusFilter = chip.dataset.status;
      renderOrders();
    });
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('ownerBellBtn').addEventListener('click', () => {
    switchTab('pesanan');
    state.statusFilter = 'Baru';
    document.querySelectorAll('#statusChips .chip').forEach((c) => {
      c.classList.toggle('active', c.dataset.status === 'Baru');
    });
    renderOrders();
  });

  document.getElementById('addMenuBtn').addEventListener('click', openAddMenuModal);
  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  });

  fetchOrders();
  fetchMenus();

  setInterval(() => {
    fetchOrders();
  }, 4000);
}

init();
