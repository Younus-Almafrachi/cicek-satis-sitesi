# 43Çiçek – Online Çiçek Satış Web Uygulaması

Node.js, Express ve SQLite kullanılarak geliştirilmiş; sepet yönetimi, sipariş akışı, ödeme simülasyonu ve yönetici paneli içeren online çiçek e-ticaret web uygulaması.

## Özellikler

- **Ürün Kataloğu & Kategoriler:** Türkçe ve İngilizce ürün adları/açıklamaları, kategori filtreleme ve stok yönetimi.
- **Sepet & Sipariş Süreci:** Dinamik sepet güncelleme, teslimat bilgileri girişi ve sandbox ödeme ekranı (`sandbox-pay.html`).
- **Kullanıcı & Oturum Yönetimi:** `bcryptjs` ile güvenli parola şifreleme ve SQLite tabanlı oturum saklama.
- **Admin Paneli:** Ürün ekleme/düzenleme, `multer` ile ürün fotoğrafı yükleme ve sipariş yönetimi.

## Teknolojiler

- **Backend:** Node.js (`>= 22.5.0`, `node:sqlite`), Express.js, `express-session`, `bcryptjs`, `multer`
- **Veritabanı:** SQLite (`database/43cicek.db` ilk çalıştırmada otomatik oluşturulur)
- **Frontend:** HTML5, CSS3, JavaScript

## Kurulum ve Çalıştırma

```bash
npm install
npm start
```

Uygulama varsayılan olarak **`http://localhost:4343`** adresinde çalışır. (Windows'ta `baslat.bat` ile de başlatabilirsiniz.)

## Demo Yönetici Hesabı

- **E-posta:** `admin@43cicek.com`
- **Şifre:** `Admin43!`
