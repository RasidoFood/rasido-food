const ORDER_IDS_KEY = 'rasido_my_order_ids';
const CUSTOMER_NAME_KEY = 'rasido_customer_name';

const state = {
  tab: 'beranda',
  kategori: 'Semua',
  query: '',
  menus: [],
  cart: [], // [{ menuId, nama, harga, qty }]
  orders: [],
  notifications: [],
};

const formatRp = (n) => 'Rp ' + Number(n || 0).toLocaleString('id-ID');
const formatRating = (r) => Number(r || 0).toFixed(1).replace('.', ',');

function getMyOrderIds() {
  try {
    return JSON.parse(localStorage.getItem(ORDER_IDS_KEY) || '[]');
  } catch {
    return [];
  }
}

function addMyOrderId(id) {
  const ids = getMyOrderIds();
  if (!ids.includes(id)) {
    ids.unshift(id);
    localStorage.setItem(ORDER_IDS_KEY, JSON.stringify(ids));
  }
}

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

async function fetchMenus() {
  const params = new URLSearchParams();
  if (state.kategori !== 'Semua') params.set('kategori', state.kategori);
  if (state.query) params.set('q', state.query);
  const res = await fetch(`/api/menus?${params.toString()}`);
  state.menus = await res.json();
  renderMenus();
}

function renderMenus() {
  const grid = document.getElementById('menuGrid');
  if (state.menus.length === 0) {
    grid.innerHTML = '<div class="empty-state" style="grid-column:span 2;">Menu tidak ditemukan.</div>';
    return;
  }

  grid.innerHTML = state.menus
    .map((m) => {
      const imgSrc = m.gambar || '/images/placeholder-menu.svg';
      const btnHtml = m.habis
        ? '<button class="btn-disabled" disabled>Habis</button>'
        : `<button class="btn-primary" onclick="addToCart('${m.id}')">Pesan</button>`;
      return `
        <article class="menu-card">
          <div class="menu-img-wrap" onclick="openMenuDetail('${m.id}')">
            <img src="${imgSrc}" alt="${m.nama}" onerror="this.src='/images/placeholder-menu.svg'" />
          </div>
          <div class="menu-body">
            <div class="menu-name" onclick="openMenuDetail('${m.id}')">${m.nama}</div>
            <div class="menu-cat">${m.kategori}</div>
            <div class="menu-meta">
              <span class="menu-rating">★ ${formatRating(m.rating)}</span>
              <span class="menu-price">${formatRp(m.harga)}</span>
            </div>
            ${btnHtml}
          </div>
        </article>
      `;
    })
    .join('');
}

window.addToCart = function addToCart(menuId, qty = 1) {
  const menu = state.menus.find((m) => m.id === menuId);
  if (!menu || menu.habis) return;
  const existing = state.cart.find((c) => c.menuId === menuId);
  if (existing) {
    existing.qty += qty;
  } else {
    state.cart.push({ menuId: menu.id, nama: menu.nama, harga: menu.harga, qty });
  }
  updateCartBar();
  showToast(`${menu.nama} ditambahkan ke pesanan`);
};

function updateCartBar() {
  const bar = document.getElementById('cartBar');
  const totalQty = state.cart.reduce((s, i) => s + i.qty, 0);
  const totalHarga = state.cart.reduce((s, i) => s + i.harga * i.qty, 0);
  if (totalQty === 0 || state.tab !== 'beranda') {
    bar.style.display = 'none';
    return;
  }
  bar.style.display = 'flex';
  document.getElementById('cartBarCount').textContent = `${totalQty} item dipilih`;
  document.getElementById('cartBarTotal').textContent = formatRp(totalHarga);
}

window.openMenuDetail = async function openMenuDetail(menuId) {
  const menu = state.menus.find((m) => m.id === menuId);
  if (!menu) return;

  const res = await fetch(`/api/reviews?menuId=${encodeURIComponent(menuId)}`);
  const reviews = await res.json();

  const reviewsHtml =
    reviews.length === 0
      ? '<p style="font-size:13px;color:var(--muted);">Belum ada ulasan untuk menu ini.</p>'
      : reviews
          .map(
            (r) => `
        <div style="background:#FFF;border:1px solid var(--border);border-radius:10px;padding:10px;margin-bottom:8px;">
          <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;">
            <span>${r.namaPelanggan}</span>
            <span style="color:#B45309;">★ ${r.rating}</span>
          </div>
          ${r.komentar ? `<div style="font-size:13px;margin-top:4px;color:var(--text);">${r.komentar}</div>` : ''}
        </div>`
          )
          .join('');

  const actionBtn = menu.habis
    ? '<button class="btn-disabled" disabled>Stok Habis</button>'
    : `<button class="btn-primary" onclick="addToCart('${menu.id}'); closeModal();">Tambah ke Pesanan</button>`;

  openModal(
    menu.nama,
    `
    <img src="${menu.gambar || '/images/placeholder-menu.svg'}" alt="${menu.nama}"
      style="width:100%;height:180px;object-fit:cover;border-radius:14px;margin-bottom:12px;" />
    <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">
      <span style="font-size:13px;color:var(--muted);">${menu.kategori}</span>
      <span style="font-weight:700;color:#B45309;">★ ${formatRating(menu.rating)}</span>
    </div>
    <div style="font-size:18px;font-weight:700;margin-bottom:14px;">${formatRp(menu.harga)}</div>
    ${actionBtn}
    <hr style="border:none;border-top:1px solid var(--border);margin:16px 0;" />
    <div style="font-size:14px;font-weight:700;margin-bottom:8px;">Ulasan Pelanggan (${reviews.length})</div>
    ${reviewsHtml}
  `
  );
};

window.closeModal = closeModal;

function openCartModal() {
  if (state.cart.length === 0) {
    showToast('Belum ada menu yang dipilih');
    return;
  }

  const savedName = localStorage.getItem(CUSTOMER_NAME_KEY) || '';
  const totalHarga = state.cart.reduce((s, i) => s + i.harga * i.qty, 0);

  const itemsHtml = state.cart
    .map(
      (item, idx) => `
      <div style="display:flex;justify-content:space-between;align-items:center;background:#FFF;border:1px solid var(--border);border-radius:12px;padding:10px;margin-bottom:8px;">
        <div>
          <div style="font-size:14px;font-weight:700;">${item.nama}</div>
          <div style="font-size:12.5px;color:var(--muted);">${formatRp(item.harga)}</div>
        </div>
        <div class="qty-row">
          <button class="qty-btn" onclick="changeCartQty(${idx}, -1)">-</button>
          <span style="font-weight:700;min-width:18px;text-align:center;">${item.qty}</span>
          <button class="qty-btn" onclick="changeCartQty(${idx}, 1)">+</button>
        </div>
      </div>`
    )
    .join('');

  openModal(
    'Buat Pesanan',
    `
    ${itemsHtml}
    <div class="form-group" style="margin-top:12px;">
      <label class="form-label" for="custNameInput">Nama Anda</label>
      <input id="custNameInput" class="form-input" type="text" placeholder="Contoh: Budi Santoso" value="${savedName}" />
    </div>
    <div class="form-group">
      <label class="form-label">Cara Penerimaan Pesanan</label>
      <div class="option-grid" id="deliveryOptions">
        <button type="button" class="option-card selected" data-val="Makan di tempat">🍽️ Makan di tempat</button>
        <button type="button" class="option-card" data-val="Diambil sendiri">🛍️ Diambil sendiri</button>
        <button type="button" class="option-card" data-val="Diantar">🛵 Diantar</button>
      </div>
    </div>
    <div style="display:flex;justify-content:space-between;font-weight:700;font-size:15px;margin:14px 0;">
      <span>Total</span>
      <span>${formatRp(totalHarga)}</span>
    </div>
    <button class="btn-primary" onclick="goToPayment()">Lanjut ke Pembayaran</button>
  `
  );

  document.querySelectorAll('#deliveryOptions .option-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#deliveryOptions .option-card').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
    });
  });
}

window.changeCartQty = function changeCartQty(idx, delta) {
  state.cart[idx].qty += delta;
  if (state.cart[idx].qty <= 0) {
    state.cart.splice(idx, 1);
  }
  updateCartBar();
  if (state.cart.length === 0) {
    closeModal();
  } else {
    openCartModal();
  }
};

window.goToPayment = function goToPayment() {
  const nama = document.getElementById('custNameInput').value.trim();
  if (!nama) {
    showToast('Masukkan nama Anda terlebih dahulu');
    return;
  }
  localStorage.setItem(CUSTOMER_NAME_KEY, nama);
  const selectedDeliv = document.querySelector('#deliveryOptions .option-card.selected')?.dataset.val || 'Makan di tempat';
  const totalHarga = state.cart.reduce((s, i) => s + i.harga * i.qty, 0);

  const paymentHints = {
    Transfer: 'Simulasi Transfer: BCA 1234567890 a.n. Rumah Makan Rasido Food.',
    QRIS: 'Simulasi QRIS: Pindai kode QR Rasido Food (simulasi tanpa pembayaran sungguhan).',
    'E-Wallet': 'Simulasi E-Wallet: Kirim ke 0812-3456-7890 (OVO / GoPay / DANA).',
    'Tunai di tempat': 'Siapkan uang pas saat makanan disajikan / diambil / diantar.',
  };

  openModal(
    'Pembayaran (Simulasi)',
    `
    <div style="font-size:13.5px;margin-bottom:10px;">
      <strong>${nama}</strong> • ${selectedDeliv} • Total: <strong>${formatRp(totalHarga)}</strong>
    </div>
    <div class="form-group">
      <label class="form-label">Pilih Metode Pembayaran</label>
      <div class="option-grid cols-2" id="paymentOptions">
        <button type="button" class="option-card selected" data-pay="QRIS">QRIS</button>
        <button type="button" class="option-card" data-pay="Transfer">Transfer</button>
        <button type="button" class="option-card" data-pay="E-Wallet">E-Wallet</button>
        <button type="button" class="option-card" data-pay="Tunai di tempat">Tunai di tempat</button>
      </div>
    </div>
    <div id="paymentHint" class="sim-box">${paymentHints.QRIS}</div>
    <button class="btn-primary" id="confirmPayBtn">Konfirmasi & Buat Pesanan</button>
  `
  );

  document.querySelectorAll('#paymentOptions .option-card').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#paymentOptions .option-card').forEach((b) => b.classList.remove('selected'));
      btn.classList.add('selected');
      document.getElementById('paymentHint').textContent = paymentHints[btn.dataset.pay];
    });
  });

  document.getElementById('confirmPayBtn').addEventListener('click', async () => {
    const metodePembayaran = document.querySelector('#paymentOptions .option-card.selected')?.dataset.pay || 'QRIS';
    const res = await fetch('/api/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        namaPelanggan: nama,
        items: state.cart.map((i) => ({ menuId: i.menuId, qty: i.qty })),
        jenisPenerimaan: selectedDeliv,
        metodePembayaran,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Gagal membuat pesanan');
      return;
    }
    addMyOrderId(data.id);
    state.cart = [];
    updateCartBar();
    closeModal();
    showToast(`Pesanan ${data.id} berhasil dibuat!`);
    switchTab('pesanan');
  });
};

async function fetchMyOrders() {
  const ids = getMyOrderIds();
  if (ids.length === 0) {
    state.orders = [];
    renderOrders();
    return;
  }
  const res = await fetch(`/api/orders?ids=${encodeURIComponent(ids.join(','))}`);
  state.orders = await res.json();
  renderOrders();
}

function renderOrders() {
  const activeList = document.getElementById('activeOrdersList');
  const historyList = document.getElementById('historyOrdersList');

  const active = state.orders.filter((o) => o.status !== 'Selesai');
  const history = state.orders.filter((o) => o.status === 'Selesai');

  activeList.innerHTML =
    active.length === 0
      ? '<div class="empty-state">Belum ada pesanan aktif.</div>'
      : active
          .map(
            (o) => `
        <div class="order-card">
          <div class="order-top">
            <span class="order-customer">${o.id} • ${o.namaPelanggan}</span>
            <span class="status-badge status-${o.status}">${o.status}</span>
          </div>
          <div class="tracker">
            <div class="track-step ${['Baru', 'Diproses', 'Selesai'].includes(o.status) ? 'active' : ''}">Baru</div>
            <div class="track-step ${['Diproses', 'Selesai'].includes(o.status) ? 'active' : ''}">Diproses</div>
            <div class="track-step ${o.status === 'Selesai' ? 'active' : ''}">Selesai</div>
          </div>
          <div class="order-items">
            ${o.items.map((i) => `<div>${i.nama} x${i.qty}</div>`).join('')}
          </div>
          <div class="order-bottom">
            <span class="delivery-label">${o.jenisPenerimaan} • ${o.metodePembayaran}</span>
            <strong>${formatRp(o.totalHarga)}</strong>
          </div>
        </div>`
          )
          .join('');

  historyList.innerHTML =
    history.length === 0
      ? '<div class="empty-state">Belum ada riwayat pesanan selesai.</div>'
      : history
          .map(
            (o) => `
        <div class="order-card">
          <div class="order-top">
            <span class="order-customer">${o.id} • ${o.namaPelanggan}</span>
            <span class="status-badge status-Selesai">Selesai</span>
          </div>
          <div class="order-items">
            ${o.items.map((i) => `<div>${i.nama} x${i.qty}</div>`).join('')}
          </div>
          <div style="font-size:13px;color:var(--muted);margin-bottom:10px;">
            ${o.jenisPenerimaan} • ${o.metodePembayaran} • <strong>${formatRp(o.totalHarga)}</strong>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-outline" style="flex:1;" onclick="reorder('${o.id}')">Pesan Ulang</button>
            ${
              o.sudahDiulas
                ? '<button class="btn-disabled" style="flex:1;" disabled>Sudah Diulas ✓</button>'
                : `<button class="btn-primary" style="flex:1;" onclick="openReviewModal('${o.id}')">Beri Ulasan</button>`
            }
          </div>
        </div>`
          )
          .join('');
}

window.reorder = async function reorder(orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return;
  await fetchMenus();
  let added = 0;
  for (const item of order.items) {
    const menu = state.menus.find((m) => m.id === item.menuId);
    if (menu && !menu.habis) {
      addToCart(menu.id, item.qty);
      added++;
    }
  }
  if (added === 0) {
    showToast('Maaf, semua menu pada pesanan ini sedang habis');
    return;
  }
  openCartModal();
};

window.openReviewModal = function openReviewModal(orderId) {
  const order = state.orders.find((o) => o.id === orderId);
  if (!order) return;

  const entriesHtml = order.items
    .map(
      (item) => `
      <div class="review-entry" data-menuid="${item.menuId}" style="background:#FFF;border:1px solid var(--border);border-radius:12px;padding:12px;margin-bottom:10px;">
        <div style="font-weight:700;font-size:14px;">${item.nama}</div>
        <div class="star-picker">
          ${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="star-btn active" data-star="${n}">★</button>`).join('')}
        </div>
        <textarea class="form-textarea" rows="2" placeholder="Tulis ulasan singkat (opsional)..."></textarea>
      </div>`
    )
    .join('');

  openModal(
    'Ulasan & Penilaian',
    `
    ${entriesHtml}
    <button id="submitReviewBtn" class="btn-primary">Kirim Ulasan</button>
  `
  );

  document.querySelectorAll('.review-entry').forEach((box) => {
    box.dataset.rating = '5';
    const stars = box.querySelectorAll('.star-btn');
    stars.forEach((btn) => {
      btn.addEventListener('click', () => {
        const val = Number(btn.dataset.star);
        box.dataset.rating = String(val);
        stars.forEach((s) => s.classList.toggle('active', Number(s.dataset.star) <= val));
      });
    });
  });

  document.getElementById('submitReviewBtn').addEventListener('click', async () => {
    const entries = [...document.querySelectorAll('.review-entry')].map((box) => ({
      menuId: box.dataset.menuid,
      rating: Number(box.dataset.rating || 5),
      komentar: box.querySelector('textarea').value.trim(),
    }));

    const res = await fetch('/api/reviews', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId, entries }),
    });
    const data = await res.json();
    if (!res.ok) {
      showToast(data.error || 'Gagal mengirim ulasan');
      return;
    }
    closeModal();
    showToast('Terima kasih atas ulasan Anda!');
    await Promise.all([fetchMyOrders(), fetchMenus()]);
  });
};

async function fetchNotifications() {
  const ids = getMyOrderIds();
  if (ids.length === 0) {
    state.notifications = [];
    updateNotifBadge();
    return;
  }
  const prevUnread = state.notifications.filter((n) => !n.dibaca).length;
  const res = await fetch(`/api/notifications?orderIds=${encodeURIComponent(ids.join(','))}`);
  state.notifications = await res.json();
  const nextUnread = state.notifications.filter((n) => !n.dibaca).length;
  if (nextUnread > prevUnread && state.notifications[0]) {
    showToast(state.notifications[0].pesan);
  }
  updateNotifBadge();
}

function updateNotifBadge() {
  const unread = state.notifications.filter((n) => !n.dibaca).length;
  const badge = document.getElementById('notifBadge');
  badge.style.display = unread > 0 ? 'inline-flex' : 'none';
  badge.textContent = unread;
}

async function openNotifModal() {
  const listHtml =
    state.notifications.length === 0
      ? '<div class="empty-state">Belum ada notifikasi pesanan.</div>'
      : state.notifications
          .map(
            (n) => `
        <div style="background:#FFF;border:1px solid var(--border);border-radius:12px;padding:10px 12px;margin-bottom:8px;">
          <div style="font-size:13.5px;font-weight:${n.dibaca ? '500' : '700'};">${n.pesan}</div>
          <div style="font-size:11.5px;color:var(--muted);margin-top:3px;">${new Date(n.dibuatPada).toLocaleTimeString('id-ID')}</div>
        </div>`
          )
          .join('');

  openModal('Notifikasi Pesanan', listHtml);

  const ids = getMyOrderIds();
  if (ids.length > 0 && state.notifications.some((n) => !n.dibaca)) {
    await fetch('/api/notifications/read', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderIds: ids }),
    });
    state.notifications.forEach((n) => (n.dibaca = true));
    updateNotifBadge();
  }
}

function switchTab(tab) {
  state.tab = tab;
  document.getElementById('tab-beranda').style.display = tab === 'beranda' ? 'block' : 'none';
  document.getElementById('tab-pesanan').style.display = tab === 'pesanan' ? 'block' : 'none';
  document.getElementById('tab-riwayat').style.display = tab === 'riwayat' ? 'block' : 'none';
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  updateCartBar();
  if (tab === 'pesanan' || tab === 'riwayat') fetchMyOrders();
}

function init() {
  document.getElementById('searchBtn').addEventListener('click', () => {
    state.query = document.getElementById('searchInput').value.trim();
    fetchMenus();
  });
  document.getElementById('searchInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      state.query = e.target.value.trim();
      fetchMenus();
    }
  });

  document.querySelectorAll('#categoryChips .chip').forEach((chip) => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('#categoryChips .chip').forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      state.kategori = chip.dataset.cat;
      fetchMenus();
    });
  });

  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => switchTab(btn.dataset.tab));
  });

  document.getElementById('cartBar').addEventListener('click', openCartModal);
  document.getElementById('notifBtn').addEventListener('click', openNotifModal);
  document.getElementById('modalClose').addEventListener('click', closeModal);
  document.getElementById('modalBackdrop').addEventListener('click', (e) => {
    if (e.target.id === 'modalBackdrop') closeModal();
  });

  fetchMenus();
  fetchMyOrders();
  fetchNotifications();

  setInterval(() => {
    fetchMyOrders();
    fetchNotifications();
  }, 4000);
}

init();
