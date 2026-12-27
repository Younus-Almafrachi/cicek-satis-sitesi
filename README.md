# Online Çiçek Satış Sitesi

Çiçek buketleri ve hediye ürünlerinin çevrimiçi olarak listelenmesini, sepete eklenmesini, sipariş verilmesini ve yönetici panelinden kontrol edilmesini sağlayan full-stack e-ticaret web uygulaması.

## Ne İşe Yarar?

Kullanıcıların kategorilere göre çiçek ve hediye ürünlerini inceleyip sepete eklemesine, teslimat bilgilerini girerek ödeme simülasyonu ile sipariş oluşturmasına olanak tanır. Yönetici paneli üzerinden yeni ürün eklenebilir, fotoğraf yüklenebilir ve siparişler yönetilebilir.

## Öne Çıkan Özellikler

- **Ürün Kataloğu & Filtreleme:** Kategorilere ayrılmış ürün vitrini, Türkçe/İngilizce ürün başlıkları ve stok takibi.
- **Dinamik Sepet & Sipariş Akışı:** Adet güncelleme, toplam tutar hesaplama, teslimat adresi formu ve test amaçlı ödeme sayfası (`sandbox-pay.html`).
- **Üyelik & Güvenli Oturum:** `bcryptjs` ile şifrelenmiş kullanıcı hesapları ve SQLite üzerinde saklanan oturum yönetimi.
- **Yönetici Paneli (`admin.html`):** Ürün ekleme, güncelleme, silme, `multer` ile ürün görseli yükleme ve gelen siparişleri görüntüleme.

## Kullanılan Teknolojiler

- **Backend:** Node.js (`>= 22.5.0`, yerleşik `node:sqlite`), Express.js, `express-session`, `bcryptjs`, `multer`
- **Veritabanı:** SQLite (ilk çalıştırmada `database/43cicek.db` otomatik oluşturulur)
- **Frontend:** HTML5, CSS3, Vanilla JavaScript

## Kurulum ve Çalıştırma

```bash
npm install
npm start
```

Uygulama varsayılan olarak **`http://localhost:4343`** adresinde çalışır. *(Windows'ta `baslat.bat` dosyasını da kullanabilirsiniz.)*

## Örnek Yönetici Girişi

- **E-posta:** `admin@43cicek.com`
- **Şifre:** `Admin43!`
