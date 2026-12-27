const path = require('path');
const fs = require('fs');
const { DatabaseSync } = require('node:sqlite');
const bcrypt = require('bcryptjs');

// Veritabanı klasörünün var olduğundan emin ol
const dbDir = path.join(__dirname, 'database');
if (!fs.existsSync(dbDir)) {
  fs.mkdirSync(dbDir, { recursive: true });
}

// SQLite veritabanı dosyası: database/43cicek.db
const dbPath = path.join(dbDir, '43cicek.db');
const db = new DatabaseSync(dbPath);

// Yabancı anahtar desteğini aç
db.exec('PRAGMA foreign_keys = ON;');

// Tabloları oluştur
db.exec(`
  CREATE TABLE IF NOT EXISTS users (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    username TEXT NOT NULL UNIQUE,
    email TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name TEXT NOT NULL DEFAULT '',
    phone TEXT NOT NULL DEFAULT '',
    role TEXT NOT NULL DEFAULT 'customer',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS products (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name_tr TEXT NOT NULL,
    name_en TEXT NOT NULL,
    desc_tr TEXT NOT NULL,
    desc_en TEXT NOT NULL,
    category TEXT NOT NULL,
    price REAL NOT NULL,
    image_url TEXT NOT NULL,
    stock INTEGER NOT NULL DEFAULT 25,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );

  CREATE TABLE IF NOT EXISTS cart_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    owner_key TEXT NOT NULL,
    product_id INTEGER NOT NULL,
    quantity INTEGER NOT NULL DEFAULT 1,
    FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE,
    UNIQUE(owner_key, product_id)
  );

  CREATE TABLE IF NOT EXISTS orders (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    user_id INTEGER,
    first_name TEXT NOT NULL,
    last_name TEXT NOT NULL,
    phone TEXT NOT NULL,
    address TEXT NOT NULL,
    note TEXT NOT NULL DEFAULT '',
    total_amount REAL NOT NULL,
    payment_method TEXT NOT NULL,
    payment_status TEXT NOT NULL DEFAULT 'pending',
    payment_ref TEXT NOT NULL DEFAULT '',
    status TEXT NOT NULL DEFAULT 'pending',
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
  );

  CREATE TABLE IF NOT EXISTS order_items (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    order_id INTEGER NOT NULL,
    product_id INTEGER,
    product_name_tr TEXT NOT NULL,
    product_name_en TEXT NOT NULL,
    unit_price REAL NOT NULL,
    quantity INTEGER NOT NULL,
    image_url TEXT NOT NULL DEFAULT '',
    FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
  );

  CREATE TABLE IF NOT EXISTS sessions (
    sid TEXT PRIMARY KEY,
    sess TEXT NOT NULL,
    expires INTEGER NOT NULL
  );

  CREATE TABLE IF NOT EXISTS contact_messages (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL,
    email TEXT NOT NULL,
    message TEXT NOT NULL,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP
  );
`);

// Varsayılan yönetici hesabı (normal kayıt üzerinden oluşturulamaz)
function seedAdmin() {
  const existingAdmin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get();
  if (!existingAdmin) {
    const hash = bcrypt.hashSync('Admin43!', 10);
    db.prepare(`
      INSERT INTO users (username, email, password_hash, full_name, phone, role)
      VALUES (?, ?, ?, ?, ?, 'admin')
    `).run('admin', 'admin@43cicek.com', hash, '43Çiçek Yönetici', '0500 043 00 43');
  }
}

// Kullanıcının gönderdiği 15 fotoğrafla başlangıç ürünlerini ekle
function seedProducts() {
  const row = db.prepare('SELECT COUNT(*) AS count FROM products').get();
  if (row.count > 0) return;

  const initialProducts = [
    {
      name_tr: 'Pembe Lüks Buket',
      name_en: 'Pink Luxury Bouquet',
      desc_tr: 'Pembe güller, lilyumlar, lila krizantemler ve okaliptüs yapraklarıyla hazırlanmış altın şeritli özel buket.',
      desc_en: 'A signature gold-trimmed bouquet crafted with pink roses, lilies, lilac chrysanthemums, and eucalyptus leaves.',
      category: 'gul',
      price: 1450,
      image_url: '/images/pembe-luks-buket.webp',
      stock: 20
    },
    {
      name_tr: 'Beyaz Çift Dallı Orkide',
      name_en: 'White Double-Stem Orchid',
      desc_tr: 'Şık beyaz kurdele ve özel ambalajıyla sunulan zarif çift dallı Phalaenopsis beyaz orkide.',
      desc_en: 'Elegant double-stem white Phalaenopsis orchid presented with a satin white ribbon and gift wrap.',
      category: 'orkide',
      price: 1650,
      image_url: '/images/beyaz-orkide.webp',
      stock: 15
    },
    {
      name_tr: 'Dev Beyaz Papatya Buketi',
      name_en: 'Grand White Daisy Bouquet',
      desc_tr: 'Taze beyaz papatyalar ve sarı kurdele detayıyla bahar enerjisi taşıyan dolgun buket.',
      desc_en: 'Full bouquet of fresh white daisies finished with a cheerful yellow ribbon.',
      category: 'papatya',
      price: 890,
      image_url: '/images/beyaz-papatya-buketi.webp',
      stock: 30
    },
    {
      name_tr: '101 Kırmızı Gül Buketi',
      name_en: '101 Red Roses Bouquet',
      desc_tr: 'Aşkın ve tutkunun simgesi, taze 101 adet kırmızı gülden oluşan gösterişli özel tasarım buket.',
      desc_en: 'A grand romantic arrangement of 101 fresh red roses symbolizing deep love and passion.',
      category: 'gul',
      price: 2950,
      image_url: '/images/kirmizi-guller-buketi.webp',
      stock: 12
    },
    {
      name_tr: 'Saksıda Pembe Ortanca',
      name_en: 'Potted Pink Hydrangea',
      desc_tr: 'Ev ve ofis ortamlarına tazelik katan canlı pembe çiçekli saksı ortanca bitkisi.',
      desc_en: 'Lush potted pink hydrangea plant that brings natural freshness to homes and offices.',
      category: 'diger',
      price: 980,
      image_url: '/images/saksi-pembe-ortanca.webp',
      stock: 18
    },
    {
      name_tr: 'Mor Gül ve Mavi Ortanca Buketi',
      name_en: 'Purple Rose & Blue Hydrangea Bouquet',
      desc_tr: 'Modern siyah tül ambalaj içerisinde lila güller, mavi ortanca ve turkuaz krizantem uyumu.',
      desc_en: 'Modern black-mesh wrapped bouquet blending lilac roses, blue hydrangea, and turquoise chrysanthemum.',
      category: 'gul',
      price: 1550,
      image_url: '/images/mor-gul-mavi-ortanca-buketi.webp',
      stock: 16
    },
    {
      name_tr: 'Pembe ve Lila Gül Buketi',
      name_en: 'Pink & Lilac Roses Bouquet',
      desc_tr: 'Pastel pembe ve lila tonlarındaki güllerin zarif lila kağıt ile buluştuğu romantik buket.',
      desc_en: 'Romantic bouquet of pastel pink and lilac roses wrapped in soft lavender paper.',
      category: 'gul',
      price: 1350,
      image_url: '/images/pembe-lila-gul-buketi.webp',
      stock: 22
    },
    {
      name_tr: 'Ayıcıklı Gül Buketi',
      name_en: 'Teddy Bear & Rose Bouquet',
      desc_tr: 'Sevimli peluş ayıcıklar ve renkli güllerle hazırlanmış unutulmaz sürpriz buket.',
      desc_en: 'Unforgettable surprise bouquet arranged with cute plush teddy bears and vibrant roses.',
      category: 'diger',
      price: 1750,
      image_url: '/images/ayicikli-gul-buketi.webp',
      stock: 14
    },
    {
      name_tr: 'Kalp Kutuda Gül ve Çikolata',
      name_en: 'Heart Box Roses & Chocolates',
      desc_tr: 'Çekmeceli kırmızı kalp kutu içinde taze kırmızı güller ve özel çikolatalar.',
      desc_en: 'Fresh red roses paired with fine chocolates inside a luxury red heart-shaped drawer box.',
      category: 'gul',
      price: 1890,
      image_url: '/images/kalp-kutu-gul-cikolata.webp',
      stock: 15
    },
    {
      name_tr: 'Bordo Krizantem ve Antoryum Buketi',
      name_en: 'Burgundy Chrysanthemum & Anthurium',
      desc_tr: 'Mürdüm krizantemler, kırmızı antoryum ve kırmızı meyve dallarıyla hazırlanmış asil buket.',
      desc_en: 'Rich bouquet featuring plum chrysanthemums, red anthurium, and decorative red berries.',
      category: 'diger',
      price: 1490,
      image_url: '/images/bordo-krizantem-antoryum-buketi.webp',
      stock: 15
    },
    {
      name_tr: 'Dörtlü Renkli Orkide Seti',
      name_en: '4-Color Orchid Collection',
      desc_tr: 'Mor, pembe, benekli ve beyaz olmak üzere 4 farklı renkten oluşan özel orkide koleksiyonu.',
      desc_en: 'Special collection of 4 orchids in purple, pink, speckled white, and classic white.',
      category: 'orkide',
      price: 2450,
      image_url: '/images/dortlu-orkide-seti.webp',
      stock: 10
    },
    {
      name_tr: 'Ayçiçeği ve Papatya Buketi',
      name_en: 'Sunflower & Daisy Bouquet',
      desc_tr: 'Sarı ayçiçekleri, mavi ortancalar ve zarif kır papatyalarının neşeli uyumu.',
      desc_en: 'Cheerful combination of bright sunflowers, blue hydrangeas, and delicate field daisies.',
      category: 'papatya',
      price: 1180,
      image_url: '/images/aycicegi-ortanca-papatya-buketi.webp',
      stock: 20
    },
    {
      name_tr: 'Kalp Çikolata Hediye Kutusu',
      name_en: 'Heart Chocolate Gift Box',
      desc_tr: 'Çiçek siparişlerinin yanına veya tek başına hediye edilebilecek kalp kutuda özel çikolatalar.',
      desc_en: 'Assorted gift chocolates in a red heart-shaped box, perfect alone or alongside a bouquet.',
      category: 'diger',
      price: 650,
      image_url: '/images/kalp-cikolata-kutusu.webp',
      stock: 35
    },
    {
      name_tr: 'Pembe Gerbera ve Gül Buketi',
      name_en: 'Pink Gerbera & Garden Rose Bouquet',
      desc_tr: 'Pembe gerberalar, şakayık görünümlü güller ve karanfillerle hazırlanmış göz alıcı buket.',
      desc_en: 'Eye-catching bouquet crafted with pink gerbera daisies, garden roses, and carnations.',
      category: 'papatya',
      price: 1290,
      image_url: '/images/pembe-gerbera-gul-buketi.webp',
      stock: 20
    },
    {
      name_tr: 'Mavi Ortanca Buketi',
      name_en: 'Blue Hydrangea Bouquet',
      desc_tr: 'Krem rengi sade ambalaj içinde bulut gibi dolgun mavi ortanca çiçekleri.',
      desc_en: 'Cloud-like, lush blue hydrangeas delicately wrapped in minimalist cream paper.',
      category: 'diger',
      price: 1120,
      image_url: '/images/mavi-ortanca-buketi.webp',
      stock: 18
    },
    {
      name_tr: 'Beyaz Lale Buketi',
      name_en: 'White Tulip Bouquet',
      desc_tr: 'Krem kağıt ve beyaz saten kurdele ile zarifçe hazırlanmış taze beyaz lale ve frezya buketi.',
      desc_en: 'Fresh white tulips and freesias delicately wrapped in cream paper with a white satin ribbon.',
      category: 'lale',
      price: 1390,
      image_url: '/images/beyaz-lale-buketi.webp',
      stock: 20
    }
  ];

  const insert = db.prepare(`
    INSERT INTO products (name_tr, name_en, desc_tr, desc_en, category, price, image_url, stock)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  for (const p of initialProducts) {
    insert.run(p.name_tr, p.name_en, p.desc_tr, p.desc_en, p.category, p.price, p.image_url, p.stock);
  }
}

seedAdmin();
seedProducts();

module.exports = { db, dbPath };
