const express = require('express');
const session = require('express-session');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const multer = require('multer');

const { db, dbPath } = require('./database');
const { SQLiteSessionStore, requireAuth, requireAdmin } = require('./middleware');

const app = express();
const PORT = process.env.PORT || 4343;

// Yüklenen ürün fotoğrafları için klasör
const uploadDir = path.join(__dirname, 'public', 'images', 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

// Multer dosya yükleme ayarları (sadece görsel dosyaları, max 5MB)
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, uploadDir),
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeName = 'urun-' + Date.now() + '-' + Math.round(Math.random() * 1e6) + ext;
    cb(null, safeName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['.jpg', '.jpeg', '.png', '.webp', '.gif'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext) && file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('invalid_file_type'));
    }
  }
});

// Ara yazılımlar
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(
  session({
    store: new SQLiteSessionStore(),
    secret: process.env.SESSION_SECRET || '43cicek-guvenli-oturum-anahtari-2026',
    resave: false,
    saveUninitialized: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      maxAge: 7 * 24 * 60 * 60 * 1000 // 7 gün
    }
  })
);

// Statik dosyalar (HTML, CSS, JS, fotoğraflar)
app.use(express.static(path.join(__dirname, 'public')));

// Sepet sahibini belirle (giriş yapmışsa user:<id>, misafirse guest:<sessionID>)
function getCartOwnerKey(req) {
  if (req.session && req.session.userId) {
    return `user:${req.session.userId}`;
  }
  return `guest:${req.sessionID}`;
}

// Misafir sepetini giriş yapan kullanıcıya aktar
function mergeGuestCart(sessionId, userId) {
  const guestKey = `guest:${sessionId}`;
  const userKey = `user:${userId}`;
  const guestItems = db.prepare('SELECT product_id, quantity FROM cart_items WHERE owner_key = ?').all(guestKey);

  for (const item of guestItems) {
    const existing = db
      .prepare('SELECT id, quantity FROM cart_items WHERE owner_key = ? AND product_id = ?')
      .get(userKey, item.product_id);
    if (existing) {
      db.prepare('UPDATE cart_items SET quantity = quantity + ? WHERE id = ?').run(item.quantity, existing.id);
    } else {
      db.prepare('INSERT INTO cart_items (owner_key, product_id, quantity) VALUES (?, ?, ?)').run(
        userKey,
        item.product_id,
        item.quantity
      );
    }
  }
  db.prepare('DELETE FROM cart_items WHERE owner_key = ?').run(guestKey);
}

// ==================== ÜYELİK VE GİRİŞ ROTALARI ====================

app.post('/api/auth/register', (req, res) => {
  try {
    const username = String(req.body.username || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const fullName = String(req.body.full_name || '').trim();
    const phone = String(req.body.phone || '').trim();

    if (!username || !email || password.length < 6) {
      return res.status(400).json({ error: 'invalid_register_fields' });
    }

    const exists = db
      .prepare('SELECT id FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)')
      .get(username, email);
    if (exists) {
      return res.status(409).json({ error: 'user_already_exists' });
    }

    // Güvenlik: normal kayıtta rol her zaman 'customer' olarak atanır
    const passwordHash = bcrypt.hashSync(password, 10);
    const result = db
      .prepare(
        `INSERT INTO users (username, email, password_hash, full_name, phone, role)
         VALUES (?, ?, ?, ?, ?, 'customer')`
      )
      .run(username, email, passwordHash, fullName, phone);

    const newUserId = Number(result.lastInsertRowid);
    const prevSid = req.sessionID;
    req.session.userId = newUserId;
    mergeGuestCart(prevSid, newUserId);

    const user = db
      .prepare('SELECT id, username, email, full_name, phone, role, created_at FROM users WHERE id = ?')
      .get(newUserId);

    res.status(201).json({ user });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

app.post('/api/auth/login', (req, res) => {
  try {
    const identifier = String(req.body.identifier || '').trim();
    const password = String(req.body.password || '');

    if (!identifier || !password) {
      return res.status(400).json({ error: 'missing_credentials' });
    }

    const user = db
      .prepare('SELECT * FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)')
      .get(identifier, identifier);

    if (!user || !bcrypt.compareSync(password, user.password_hash)) {
      return res.status(401).json({ error: 'invalid_credentials' });
    }

    const prevSid = req.sessionID;
    req.session.userId = user.id;
    mergeGuestCart(prevSid, user.id);

    res.json({
      user: {
        id: user.id,
        username: user.username,
        email: user.email,
        full_name: user.full_name,
        phone: user.phone,
        role: user.role,
        created_at: user.created_at
      }
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

app.post('/api/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('connect.sid');
    res.json({ ok: true });
  });
});

app.get('/api/auth/me', (req, res) => {
  if (!req.session || !req.session.userId) {
    return res.json({ user: null });
  }
  const user = db
    .prepare('SELECT id, username, email, full_name, phone, role, created_at FROM users WHERE id = ?')
    .get(req.session.userId);
  res.json({ user: user || null });
});

app.put('/api/auth/profile', requireAuth, (req, res) => {
  const fullName = String(req.body.full_name || '').trim();
  const phone = String(req.body.phone || '').trim();
  db.prepare('UPDATE users SET full_name = ?, phone = ? WHERE id = ?').run(fullName, phone, req.user.id);
  const updated = db
    .prepare('SELECT id, username, email, full_name, phone, role, created_at FROM users WHERE id = ?')
    .get(req.user.id);
  res.json({ user: updated });
});

// ==================== ÜRÜN ROTALARI ====================

app.get('/api/products', (req, res) => {
  const category = String(req.query.category || 'all').trim();
  const search = String(req.query.search || '').trim().toLowerCase();

  let products = db.prepare('SELECT * FROM products ORDER BY id ASC').all();

  if (category && category !== 'all') {
    products = products.filter((p) => p.category === category);
  }
  if (search) {
    products = products.filter(
      (p) =>
        p.name_tr.toLowerCase().includes(search) ||
        p.name_en.toLowerCase().includes(search) ||
        p.desc_tr.toLowerCase().includes(search) ||
        p.desc_en.toLowerCase().includes(search)
    );
  }

  res.json({ products });
});

// ==================== SEPET ROTALARI ====================

function getCartData(ownerKey) {
  const items = db
    .prepare(
      `SELECT c.product_id, c.quantity, p.name_tr, p.name_en, p.price, p.image_url, p.category, p.stock
       FROM cart_items c
       JOIN products p ON p.id = c.product_id
       WHERE c.owner_key = ?
       ORDER BY c.id ASC`
    )
    .all(ownerKey);

  let totalAmount = 0;
  let itemCount = 0;
  for (const item of items) {
    totalAmount += Number(item.price) * Number(item.quantity);
    itemCount += Number(item.quantity);
  }
  return { items, total_amount: totalAmount, item_count: itemCount };
}

app.get('/api/cart', (req, res) => {
  res.json(getCartData(getCartOwnerKey(req)));
});

app.post('/api/cart', (req, res) => {
  const productId = Number(req.body.product_id);
  const quantity = Math.max(1, Number(req.body.quantity) || 1);

  const product = db.prepare('SELECT id FROM products WHERE id = ?').get(productId);
  if (!product) {
    return res.status(404).json({ error: 'product_not_found' });
  }

  const ownerKey = getCartOwnerKey(req);
  const existing = db
    .prepare('SELECT id, quantity FROM cart_items WHERE owner_key = ? AND product_id = ?')
    .get(ownerKey, productId);

  if (existing) {
    db.prepare('UPDATE cart_items SET quantity = quantity + ? WHERE id = ?').run(quantity, existing.id);
  } else {
    db.prepare('INSERT INTO cart_items (owner_key, product_id, quantity) VALUES (?, ?, ?)').run(
      ownerKey,
      productId,
      quantity
    );
  }

  res.json(getCartData(ownerKey));
});

app.put('/api/cart/:productId', (req, res) => {
  const productId = Number(req.params.productId);
  const quantity = Number(req.body.quantity);
  const ownerKey = getCartOwnerKey(req);

  if (!Number.isFinite(quantity) || quantity <= 0) {
    db.prepare('DELETE FROM cart_items WHERE owner_key = ? AND product_id = ?').run(ownerKey, productId);
  } else {
    db.prepare('UPDATE cart_items SET quantity = ? WHERE owner_key = ? AND product_id = ?').run(
      Math.floor(quantity),
      ownerKey,
      productId
    );
  }

  res.json(getCartData(ownerKey));
});

app.delete('/api/cart/:productId', (req, res) => {
  const productId = Number(req.params.productId);
  const ownerKey = getCartOwnerKey(req);
  db.prepare('DELETE FROM cart_items WHERE owner_key = ? AND product_id = ?').run(ownerKey, productId);
  res.json(getCartData(ownerKey));
});

app.delete('/api/cart', (req, res) => {
  const ownerKey = getCartOwnerKey(req);
  db.prepare('DELETE FROM cart_items WHERE owner_key = ?').run(ownerKey);
  res.json(getCartData(ownerKey));
});

// ==================== SİPARİŞ VE ÖDEME ROTALARI ====================

app.post('/api/orders', (req, res) => {
  try {
    const firstName = String(req.body.first_name || '').trim();
    const lastName = String(req.body.last_name || '').trim();
    const phone = String(req.body.phone || '').trim();
    const address = String(req.body.address || '').trim();
    const note = String(req.body.note || '').trim();
    const paymentMethod = req.body.payment_method === 'sandbox_card' ? 'sandbox_card' : 'cash_on_delivery';

    if (!firstName || !lastName || !phone || !address) {
      return res.status(400).json({ error: 'missing_delivery_fields' });
    }

    const ownerKey = getCartOwnerKey(req);
    const cart = getCartData(ownerKey);
    if (!cart.items.length) {
      return res.status(400).json({ error: 'cart_empty' });
    }

    // Not: Gerçek kart numarası ve CVV hiçbir zaman veritabanına kaydedilmez.
    const isSandbox = paymentMethod === 'sandbox_card';
    const paymentToken = isSandbox ? crypto.randomBytes(16).toString('hex') : '';
    const paymentStatus = isSandbox ? 'awaiting_payment' : 'cash_on_delivery';
    const userId = req.session && req.session.userId ? req.session.userId : null;

    const orderResult = db
      .prepare(
        `INSERT INTO orders (user_id, first_name, last_name, phone, address, note, total_amount, payment_method, payment_status, payment_ref, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending')`
      )
      .run(
        userId,
        firstName,
        lastName,
        phone,
        address,
        note,
        cart.total_amount,
        paymentMethod,
        paymentStatus,
        paymentToken
      );

    const orderId = Number(orderResult.lastInsertRowid);

    const insertItem = db.prepare(
      `INSERT INTO order_items (order_id, product_id, product_name_tr, product_name_en, unit_price, quantity, image_url)
       VALUES (?, ?, ?, ?, ?, ?, ?)`
    );

    for (const item of cart.items) {
      insertItem.run(
        orderId,
        item.product_id,
        item.name_tr,
        item.name_en,
        item.price,
        item.quantity,
        item.image_url
      );
    }

    // Kapıda ödeme ise sepeti hemen temizle; sandbox ödemede ödeme onaylanınca temizlenir
    if (!isSandbox) {
      db.prepare('DELETE FROM cart_items WHERE owner_key = ?').run(ownerKey);
    }

    // Misafir oturumuna son siparişi ekle (takip edebilmesi için)
    if (!req.session.recentOrderIds) req.session.recentOrderIds = [];
    req.session.recentOrderIds.push(orderId);

    const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);

    res.status(201).json({
      order,
      redirect_url: isSandbox ? `/sandbox-pay.html?orderId=${orderId}&token=${paymentToken}` : null
    });
  } catch (err) {
    console.error('Order creation error:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

// Sandbox güvenli ödeme sayfası oturum bilgisini getirir
app.get('/api/payment/sandbox-session', (req, res) => {
  const orderId = Number(req.query.orderId);
  const token = String(req.query.token || '');

  const order = db
    .prepare(
      'SELECT id, first_name, last_name, total_amount, payment_status, payment_ref, status, created_at FROM orders WHERE id = ?'
    )
    .get(orderId);

  if (!order || !token || order.payment_ref !== token) {
    return res.status(404).json({ error: 'payment_session_not_found' });
  }

  const items = db
    .prepare('SELECT product_name_tr, product_name_en, unit_price, quantity FROM order_items WHERE order_id = ?')
    .all(orderId);

  res.json({
    order: {
      id: order.id,
      customer_name: `${order.first_name} ${order.last_name}`,
      total_amount: order.total_amount,
      payment_status: order.payment_status,
      status: order.status
    },
    items
  });
});

// Sandbox ödeme sağlayıcısı sonucu (kart numarası / CVV asla gönderilmez ve saklanmaz)
app.post('/api/payment/sandbox-complete', (req, res) => {
  const orderId = Number(req.body.orderId);
  const token = String(req.body.token || '');
  const action = req.body.action; // 'approve' | 'cancel'

  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order || !token || order.payment_ref !== token) {
    return res.status(404).json({ error: 'payment_session_not_found' });
  }

  if (order.payment_status !== 'awaiting_payment') {
    return res.status(400).json({ error: 'payment_already_processed' });
  }

  if (action === 'approve') {
    const safeRef = `SBX-${orderId}-${Date.now().toString().slice(-6)}`;
    db.prepare("UPDATE orders SET payment_status = 'paid_sandbox', payment_ref = ? WHERE id = ?").run(
      safeRef,
      orderId
    );
    // Sepeti temizle
    const ownerKey = getCartOwnerKey(req);
    db.prepare('DELETE FROM cart_items WHERE owner_key = ?').run(ownerKey);
    if (order.user_id) {
      db.prepare('DELETE FROM cart_items WHERE owner_key = ?').run(`user:${order.user_id}`);
    }
    return res.json({ ok: true, payment_status: 'paid_sandbox', payment_ref: safeRef });
  }

  db.prepare("UPDATE orders SET payment_status = 'cancelled', status = 'cancelled' WHERE id = ?").run(orderId);
  return res.json({ ok: true, payment_status: 'cancelled' });
});

// Kullanıcının geçmiş siparişleri
app.get('/api/orders/my', requireAuth, (req, res) => {
  const orders = db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY id DESC')
    .all(req.user.id);

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const enriched = orders.map((o) => ({
    ...o,
    payment_ref: o.payment_status === 'awaiting_payment' ? '' : o.payment_ref,
    items: getItems.all(o.id)
  }));

  res.json({ orders: enriched });
});

// Sipariş numarası ile durum sorgulama (giriş yapan sahibi veya aynı oturumdaki misafir)
app.get('/api/orders/track/:id', (req, res) => {
  const orderId = Number(req.params.id);
  const order = db.prepare('SELECT * FROM orders WHERE id = ?').get(orderId);
  if (!order) {
    return res.status(404).json({ error: 'order_not_found' });
  }

  const isOwner = req.session.userId && order.user_id === req.session.userId;
  const isRecentGuest =
    Array.isArray(req.session.recentOrderIds) && req.session.recentOrderIds.includes(orderId);

  if (!isOwner && !isRecentGuest) {
    return res.status(403).json({ error: 'forbidden' });
  }

  const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(orderId);
  res.json({ order: { ...order, items } });
});

// ==================== İLETİŞİM ROTASI ====================

app.post('/api/contact', (req, res) => {
  const name = String(req.body.name || '').trim();
  const email = String(req.body.email || '').trim();
  const message = String(req.body.message || '').trim();

  if (!name || !email || !message) {
    return res.status(400).json({ error: 'missing_contact_fields' });
  }

  db.prepare('INSERT INTO contact_messages (name, email, message) VALUES (?, ?, ?)').run(
    name,
    email,
    message
  );
  res.status(201).json({ ok: true });
});

// ==================== YÖNETİCİ PANELİ ROTALARI ====================

app.post('/api/admin/login', (req, res) => {
  const identifier = String(req.body.identifier || '').trim();
  const password = String(req.body.password || '');

  if (!identifier || !password) {
    return res.status(400).json({ error: 'missing_credentials' });
  }

  const user = db
    .prepare('SELECT * FROM users WHERE lower(username) = lower(?) OR lower(email) = lower(?)')
    .get(identifier, identifier);

  if (!user || !bcrypt.compareSync(password, user.password_hash)) {
    return res.status(401).json({ error: 'invalid_credentials' });
  }

  if (user.role !== 'admin') {
    return res.status(403).json({ error: 'admin_forbidden' });
  }

  req.session.userId = user.id;
  res.json({
    admin: {
      id: user.id,
      username: user.username,
      email: user.email,
      full_name: user.full_name,
      role: user.role
    }
  });
});

app.get('/api/admin/me', requireAdmin, (req, res) => {
  res.json({ admin: req.user });
});

app.post('/api/admin/products', requireAdmin, upload.single('image'), (req, res) => {
  try {
    const nameTr = String(req.body.name_tr || '').trim();
    const nameEn = String(req.body.name_en || '').trim() || nameTr;
    const descTr = String(req.body.desc_tr || '').trim();
    const descEn = String(req.body.desc_en || '').trim() || descTr;
    const category = String(req.body.category || 'diger').trim();
    const price = Number(req.body.price);
    const stock = Number(req.body.stock) || 20;

    let imageUrl = String(req.body.image_url || '').trim();
    if (req.file) {
      imageUrl = `/images/uploads/${req.file.filename}`;
    }

    if (!nameTr || !descTr || !Number.isFinite(price) || price <= 0 || !imageUrl) {
      return res.status(400).json({ error: 'invalid_product_fields' });
    }

    const result = db
      .prepare(
        `INSERT INTO products (name_tr, name_en, desc_tr, desc_en, category, price, image_url, stock)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(nameTr, nameEn, descTr, descEn, category, price, imageUrl, stock);

    const product = db.prepare('SELECT * FROM products WHERE id = ?').get(Number(result.lastInsertRowid));
    res.status(201).json({ product });
  } catch (err) {
    console.error('Admin create product error:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

app.put('/api/admin/products/:id', requireAdmin, upload.single('image'), (req, res) => {
  try {
    const id = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    if (!existing) {
      return res.status(404).json({ error: 'product_not_found' });
    }

    const nameTr = String(req.body.name_tr || existing.name_tr).trim();
    const nameEn = String(req.body.name_en || existing.name_en).trim();
    const descTr = String(req.body.desc_tr || existing.desc_tr).trim();
    const descEn = String(req.body.desc_en || existing.desc_en).trim();
    const category = String(req.body.category || existing.category).trim();
    const price = req.body.price !== undefined ? Number(req.body.price) : existing.price;
    const stock = req.body.stock !== undefined ? Number(req.body.stock) : existing.stock;

    let imageUrl = existing.image_url;
    if (req.file) {
      imageUrl = `/images/uploads/${req.file.filename}`;
    } else if (req.body.image_url && String(req.body.image_url).trim()) {
      imageUrl = String(req.body.image_url).trim();
    }

    if (!Number.isFinite(price) || price <= 0) {
      return res.status(400).json({ error: 'invalid_product_fields' });
    }

    db.prepare(
      `UPDATE products
       SET name_tr = ?, name_en = ?, desc_tr = ?, desc_en = ?, category = ?, price = ?, image_url = ?, stock = ?
       WHERE id = ?`
    ).run(nameTr, nameEn, descTr, descEn, category, price, imageUrl, stock, id);

    const updated = db.prepare('SELECT * FROM products WHERE id = ?').get(id);
    res.json({ product: updated });
  } catch (err) {
    console.error('Admin update product error:', err);
    res.status(500).json({ error: 'server_error' });
  }
});

app.delete('/api/admin/products/:id', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const existing = db.prepare('SELECT id FROM products WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'product_not_found' });
  }
  db.prepare('DELETE FROM products WHERE id = ?').run(id);
  res.json({ ok: true });
});

app.get('/api/admin/orders', requireAdmin, (req, res) => {
  const orders = db
    .prepare(
      `SELECT o.*, u.username, u.email AS user_email
       FROM orders o
       LEFT JOIN users u ON u.id = o.user_id
       ORDER BY o.id DESC`
    )
    .all();

  const getItems = db.prepare('SELECT * FROM order_items WHERE order_id = ?');
  const enriched = orders.map((o) => ({
    ...o,
    items: getItems.all(o.id)
  }));

  res.json({ orders: enriched });
});

app.put('/api/admin/orders/:id/status', requireAdmin, (req, res) => {
  const id = Number(req.params.id);
  const status = String(req.body.status || '').trim();
  const validStatuses = ['pending', 'preparing', 'shipped', 'delivered', 'cancelled'];
  if (!validStatuses.includes(status)) {
    return res.status(400).json({ error: 'invalid_status' });
  }

  const existing = db.prepare('SELECT id FROM orders WHERE id = ?').get(id);
  if (!existing) {
    return res.status(404).json({ error: 'order_not_found' });
  }

  db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  const updated = db.prepare('SELECT * FROM orders WHERE id = ?').get(id);
  res.json({ order: updated });
});

app.get('/api/admin/users', requireAdmin, (req, res) => {
  const users = db
    .prepare('SELECT id, username, email, full_name, phone, role, created_at FROM users ORDER BY id DESC')
    .all();
  res.json({ users });
});

app.get('/api/admin/messages', requireAdmin, (req, res) => {
  const messages = db.prepare('SELECT * FROM contact_messages ORDER BY id DESC').all();
  res.json({ messages });
});

// Hata yakalayıcı (multer vb.)
app.use((err, req, res, next) => {
  if (err && err.message === 'invalid_file_type') {
    return res.status(400).json({ error: 'invalid_file_type' });
  }
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(400).json({ error: 'file_too_large' });
  }
  console.error(err);
  res.status(500).json({ error: 'server_error' });
});

if (require.main === module) {
  app.listen(PORT, () => {
    console.log(`43Çiçek sunucusu çalışıyor: http://localhost:${PORT}`);
    console.log(`SQLite veritabanı konumu: ${dbPath}`);
  });
}

module.exports = app;
