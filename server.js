const http = require('http');
const fs = require('fs');
const path = require('path');

const PORT = process.env.PORT || 3000;
const DB_PATH = path.join(__dirname, 'db.json');
const PUBLIC_DIR = path.join(__dirname, 'public');

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
};

const VALID_CATEGORIES = ['Makanan', 'Minuman', 'Camilan'];
const VALID_DELIVERY_TYPES = ['Makan di tempat', 'Diambil sendiri', 'Diantar'];
const VALID_PAYMENTS = ['Transfer', 'QRIS', 'E-Wallet', 'Tunai di tempat'];
const VALID_STATUSES = ['Baru', 'Diproses', 'Selesai'];

/** Read and parse the shared JSON database (BOM-safe). */
function readDb() {
  const raw = fs.readFileSync(DB_PATH, 'utf8').replace(/^\uFEFF/, '');
  try {
    return JSON.parse(raw);
  } catch (err) {
    throw new Error(`Database db.json rusak atau tidak valid: ${err.message}`);
  }
}

/** Persist the shared JSON database atomically. */
function writeDb(data) {
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, DB_PATH);
}

/** Send a JSON HTTP response. */
function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

/** Parse a JSON request body with a size guard. */
function parseBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', (chunk) => {
      body += chunk;
      if (body.length > 1e6) {
        reject(new Error('Payload terlalu besar'));
        req.destroy();
      }
    });
    req.on('end', () => {
      if (!body.trim()) return resolve({});
      try {
        resolve(JSON.parse(body));
      } catch {
        reject(new Error('Format JSON tidak valid'));
      }
    });
    req.on('error', reject);
  });
}

/** Serve a static file from public/ safely. */
function serveStatic(res, relPath) {
  const safePath = path.normalize(relPath).replace(/^(\.\.[/\\])+/, '');
  const fullPath = path.join(PUBLIC_DIR, safePath);
  if (!fullPath.startsWith(PUBLIC_DIR) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
    return false;
  }
  const ext = path.extname(fullPath).toLowerCase();
  const contentType = MIME_TYPES[ext] || 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': contentType });
  fs.createReadStream(fullPath).pipe(res);
  return true;
}

/** Handle all /api/* endpoints. */
async function handleApi(req, res, urlObj) {
  const pathname = urlObj.pathname;
  const method = req.method;

  if (method === 'GET' && pathname === '/api/health') {
    return sendJson(res, 200, { status: 'ok', app: 'Rasido Food' });
  }

  // --- MENUS ---
  if (method === 'GET' && pathname === '/api/menus') {
    const db = readDb();
    const kategori = urlObj.searchParams.get('kategori');
    const q = (urlObj.searchParams.get('q') || '').trim().toLowerCase();

    let menus = db.menus;
    if (kategori && kategori !== 'Semua') {
      menus = menus.filter((m) => m.kategori === kategori);
    }
    if (q) {
      menus = menus.filter(
        (m) => m.nama.toLowerCase().includes(q) || m.kategori.toLowerCase().includes(q)
      );
    }
    return sendJson(res, 200, menus);
  }

  if (method === 'POST' && pathname === '/api/menus') {
    const body = await parseBody(req);
    const nama = String(body.nama || '').trim();
    const kategori = String(body.kategori || '').trim();
    const harga = Number(body.harga);
    const gambar = String(body.gambar || '').trim() || '/images/placeholder-menu.svg';

    if (!nama) return sendJson(res, 400, { error: 'Nama menu wajib diisi' });
    if (!VALID_CATEGORIES.includes(kategori)) {
      return sendJson(res, 400, { error: 'Kategori harus Makanan, Minuman, atau Camilan' });
    }
    if (!Number.isFinite(harga) || harga <= 0) {
      return sendJson(res, 400, { error: 'Harga harus lebih dari 0' });
    }

    const db = readDb();
    const newMenu = {
      id: `menu-${Date.now()}`,
      nama,
      kategori,
      harga: Math.round(harga),
      gambar,
      rating: 5.0,
      habis: false,
    };
    db.menus.push(newMenu);
    writeDb(db);
    return sendJson(res, 201, newMenu);
  }

  const menuPatchMatch = pathname.match(/^\/api\/menus\/([^/]+)$/);
  if (method === 'PATCH' && menuPatchMatch) {
    const menuId = decodeURIComponent(menuPatchMatch[1]);
    const body = await parseBody(req);
    const db = readDb();
    const menu = db.menus.find((m) => m.id === menuId);
    if (!menu) return sendJson(res, 404, { error: 'Menu tidak ditemukan' });

    if (body.harga !== undefined) {
      const harga = Number(body.harga);
      if (!Number.isFinite(harga) || harga <= 0) {
        return sendJson(res, 400, { error: 'Harga tidak valid' });
      }
      menu.harga = Math.round(harga);
    }
    if (body.habis !== undefined) {
      menu.habis = Boolean(body.habis);
    }

    writeDb(db);
    return sendJson(res, 200, menu);
  }

  // --- ORDERS ---
  if (method === 'GET' && pathname === '/api/orders') {
    const db = readDb();
    const statusFilter = urlObj.searchParams.get('status');
    const idsParam = urlObj.searchParams.get('ids');

    let orders = [...db.orders].sort((a, b) => b.dibuatPada - a.dibuatPada);
    if (idsParam !== null) {
      const allowedIds = new Set(idsParam.split(',').map((s) => s.trim()).filter(Boolean));
      orders = orders.filter((o) => allowedIds.has(o.id));
    }
    if (statusFilter && statusFilter !== 'Semua') {
      orders = orders.filter((o) => o.status === statusFilter);
    }
    return sendJson(res, 200, orders);
  }

  if (method === 'POST' && pathname === '/api/orders') {
    const body = await parseBody(req);
    const namaPelanggan = String(body.namaPelanggan || '').trim();
    const jenisPenerimaan = String(body.jenisPenerimaan || '').trim();
    const metodePembayaran = String(body.metodePembayaran || '').trim();
    const rawItems = Array.isArray(body.items) ? body.items : [];

    if (!namaPelanggan) return sendJson(res, 400, { error: 'Nama pelanggan wajib diisi' });
    if (!VALID_DELIVERY_TYPES.includes(jenisPenerimaan)) {
      return sendJson(res, 400, { error: 'Jenis penerimaan tidak valid' });
    }
    if (!VALID_PAYMENTS.includes(metodePembayaran)) {
      return sendJson(res, 400, { error: 'Metode pembayaran tidak valid' });
    }
    if (rawItems.length === 0) return sendJson(res, 400, { error: 'Pesanan minimal berisi 1 menu' });

    const db = readDb();
    const items = [];
    let totalHarga = 0;

    for (const item of rawItems) {
      const menu = db.menus.find((m) => m.id === item.menuId);
      const qty = Number(item.qty);
      if (!menu) return sendJson(res, 400, { error: `Menu ${item.menuId} tidak ditemukan` });
      if (menu.habis) return sendJson(res, 400, { error: `Menu "${menu.nama}" sedang habis` });
      if (!Number.isInteger(qty) || qty <= 0) {
        return sendJson(res, 400, { error: 'Jumlah item tidak valid' });
      }
      items.push({ menuId: menu.id, nama: menu.nama, harga: menu.harga, qty });
      totalHarga += menu.harga * qty;
    }

    const now = Date.now();
    const newOrder = {
      id: `ORD-${now.toString().slice(-6)}`,
      namaPelanggan,
      items,
      jenisPenerimaan,
      metodePembayaran,
      totalHarga,
      status: 'Baru',
      sudahDiulas: false,
      dibuatPada: now,
      diperbaruiPada: now,
    };

    db.orders.push(newOrder);
    writeDb(db);
    return sendJson(res, 201, newOrder);
  }

  const orderStatusMatch = pathname.match(/^\/api\/orders\/([^/]+)\/status$/);
  if (method === 'PATCH' && orderStatusMatch) {
    const orderId = decodeURIComponent(orderStatusMatch[1]);
    const body = await parseBody(req);
    const nextStatus = String(body.status || '').trim();
    if (!VALID_STATUSES.includes(nextStatus)) {
      return sendJson(res, 400, { error: 'Status harus Baru, Diproses, atau Selesai' });
    }

    const db = readDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) return sendJson(res, 404, { error: 'Pesanan tidak ditemukan' });

    order.status = nextStatus;
    order.diperbaruiPada = Date.now();

    const pesan =
      nextStatus === 'Diproses'
        ? `Pesanan ${order.id} telah diterima dan sedang diproses.`
        : nextStatus === 'Selesai'
          ? `Pesanan ${order.id} telah selesai.`
          : `Status pesanan ${order.id} diperbarui menjadi ${nextStatus}.`;

    db.notifications.push({
      id: `notif-${Date.now()}`,
      orderId: order.id,
      pesan,
      dibaca: false,
      dibuatPada: Date.now(),
    });

    writeDb(db);
    return sendJson(res, 200, order);
  }

  // --- REVIEWS ---
  if (method === 'GET' && pathname === '/api/reviews') {
    const db = readDb();
    const menuId = urlObj.searchParams.get('menuId');
    let reviews = [...db.reviews].sort((a, b) => b.dibuatPada - a.dibuatPada);
    if (menuId) {
      reviews = reviews.filter((r) => r.menuId === menuId);
    }
    return sendJson(res, 200, reviews);
  }

  if (method === 'POST' && pathname === '/api/reviews') {
    const body = await parseBody(req);
    const orderId = String(body.orderId || '').trim();
    const entries = Array.isArray(body.entries) ? body.entries : [];

    const db = readDb();
    const order = db.orders.find((o) => o.id === orderId);
    if (!order) return sendJson(res, 404, { error: 'Pesanan tidak ditemukan' });
    if (order.status !== 'Selesai') {
      return sendJson(res, 400, { error: 'Ulasan hanya dapat diberikan untuk pesanan yang sudah selesai' });
    }
    if (order.sudahDiulas) {
      return sendJson(res, 400, { error: 'Pesanan ini sudah pernah diulas' });
    }
    if (entries.length === 0) {
      return sendJson(res, 400, { error: 'Minimal satu ulasan menu harus diisi' });
    }

    const now = Date.now();
    for (const entry of entries) {
      const rating = Number(entry.rating);
      const komentar = String(entry.komentar || '').trim();
      const menu = db.menus.find((m) => m.id === entry.menuId);
      if (!menu || !Number.isInteger(rating) || rating < 1 || rating > 5) {
        return sendJson(res, 400, { error: 'Data ulasan tidak valid' });
      }
      db.reviews.push({
        id: `rev-${now}-${Math.random().toString(36).slice(2, 6)}`,
        orderId: order.id,
        menuId: menu.id,
        namaPelanggan: order.namaPelanggan,
        rating,
        komentar,
        dibuatPada: now,
      });

      const menuReviews = db.reviews.filter((r) => r.menuId === menu.id);
      const avg = menuReviews.reduce((sum, r) => sum + r.rating, 0) / menuReviews.length;
      menu.rating = Number(avg.toFixed(1));
    }

    order.sudahDiulas = true;
    writeDb(db);
    return sendJson(res, 201, { ok: true });
  }

  // --- NOTIFICATIONS ---
  if (method === 'GET' && pathname === '/api/notifications') {
    const db = readDb();
    const orderIdsParam = urlObj.searchParams.get('orderIds');
    let notifications = [...db.notifications].sort((a, b) => b.dibuatPada - a.dibuatPada);
    if (orderIdsParam !== null) {
      const allowed = new Set(orderIdsParam.split(',').map((s) => s.trim()).filter(Boolean));
      notifications = notifications.filter((n) => allowed.has(n.orderId));
    }
    return sendJson(res, 200, notifications);
  }

  if (method === 'PATCH' && pathname === '/api/notifications/read') {
    const body = await parseBody(req);
    const orderIds = Array.isArray(body.orderIds) ? new Set(body.orderIds) : null;
    const db = readDb();
    for (const notif of db.notifications) {
      if (!orderIds || orderIds.has(notif.orderId)) {
        notif.dibaca = true;
      }
    }
    writeDb(db);
    return sendJson(res, 200, { ok: true });
  }

  return sendJson(res, 404, { error: 'Endpoint API tidak ditemukan' });
}

const server = http.createServer(async (req, res) => {
  const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = urlObj.pathname;

  try {
    if (pathname.startsWith('/api/')) {
      return await handleApi(req, res, urlObj);
    }

    if (pathname === '/') {
      if (serveStatic(res, 'role.html')) return;
    }

    if (pathname === '/pelanggan') {
      if (serveStatic(res, 'index.html')) return;
    }

    if (pathname === '/pemilik') {
      if (serveStatic(res, 'pemilik.html')) return;
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      return res.end('<h1>Rasido Food Pemilik - Server Lokal Aktif (Tahap 1)</h1><p>Antarmuka Pemilik akan dibangun di Tahap 3.</p>');
    }

    if (serveStatic(res, pathname.slice(1))) return;

    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Halaman tidak ditemukan');
  } catch (err) {
    sendJson(res, 500, { error: err.message || 'Terjadi kesalahan pada server' });
  }
});

server.listen(PORT, () => {
  console.log(`Server Rasido Food berjalan di http://localhost:${PORT}`);
});
