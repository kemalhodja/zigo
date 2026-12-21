# Zigo Core Business Logic & Engineering Rules

## 1. Business Model & Subscription (SaaS) Engine
- **No Ads Policy**: Uygulamada reklam (AdMob vb.) KESİNLİKLE YOKTUR.
- **Full Trial (Ücretsiz Deneme)**:
  - **Tüm Kullanıcılar (Öğretmen, Öğrenci, Veli, Eğitim Kurumu, Eğitim Platformu, Yayınevi)**: Kayıttan sonraki **ilk 30 gün (1 ay)** boyunca tam özellikli ücretsiz deneme (Trial) hakkına sahiptir.
- **Dynamic Pricing Engine**:
  - Deneme süresi içinde (tüm kullanıcılar için ilk 30 gün / 1 ay) abone olan kullanıcılara **%50 indirimli** dinamik fiyat uygulanır (Promo kodu: ZIGO50).
  - Deneme süresi dolduktan sonra indirim uygulanmaz (**%0 / Standart Tam Liste Fiyatı** uygulanır).
  - Fiyatlandırma motoru (`subscription-campaign.ts` / `subscription-plans.ts`) her zaman bu dinamik hesaba göre çalışmalıdır.
- **Oyun Salonu Kuralı (Game Gate)**:
  - Abonesiz (ve 30 günlük deneme süresi dolmuş) kullanıcılara oyun hakkı **YOKTUR** (`0 dk`). Oyun salonuna erişmek için Zigo Plus aboneliği veya aktif 30 günlük deneme zorunludur.
  - Öğrenci (aktif deneme veya Zigo Plus abonesi): Günde **maksimum 2 saat (120 dk)** ve yalnızca **08:00 ile 22:00 saatleri arasında** oynayabilir (22:00-08:00 gece yasağı deneme süresinde de her zaman aktiftir).
- **Öğretmen Özel Ders Talepleri Hook Modeli**:
  - **Veliler**: Özel ders ilanı açmak (haftada aynı dersten en fazla 1 ilan kuralıyla) deneme süresinden sonra da **her zaman ücretsizdir**.
  - **Öğretmenler**: Abonesiz (ve deneme süresi dolmuş) öğretmenler gelen özel ders taleplerini listede görebilir; ancak detayları, veli mesajını, teklif vermeyi ve iletişimi açmak için Zigo Plus abonesi (veya aktif 30 günlük deneme) olması gerekir.
- **Paylaşılan Dış Bağlantı Kuralı (Shared Link Gate)**:
  - Gönderilerde, videolarda veya profillerde paylaşılan harici bağlantılara (YouTube videoları, Instagram içerikleri, eğitim web siteleri vb.) yalnızca Zigo Plus abonesi olan kullanıcılar tıklayabilir.
  - Abonesiz kullanıcılar tıkladığında kilit modalı (SharedLinkPaywallModal) açılır ve Zigo Plus aboneliğine yönlendirilir.

## 2. Roles & Authorization (RBAC)
Sistemde 6 temel rol bulunur. Her ekran ve rota (Route Guards) kullanıcının rolüne göre doğrulanmalıdır:
- **STUDENT** (Öğrenci)
- **TEACHER** (Öğretmen)
- **PARENT** (Veli)
- **EDUCATION_INSTITUTION** (Eğitim Kurumu: Kurum yönetimi, toplu kullanıcı takibi ve kurumsal paylaşım)
- **EDUCATION_PLATFORM** (Eğitim Platformu: Dijital kurs ve müfredat içerikleri sunma)
- **PUBLISHER** (Yayınevi: Soru bankası, kaynak ve dijital yayın paylaşımları)

## 3. Data & Content Limits (Rate Limiting & Storage)
- **Daily Post Limit**:
  - **İçerik Üreticileri (Öğretmen, Kurum, Platform, Yayınevi)**:
    - Zigo Plus Abonesi ise: **SINIRSIZ (Unlimited)**.
    - Abonesiz ise: Günde **maksimum 1 gönderi** (`MAX_DAILY_POSTS = 1`).
  - **Öğrenci & Veli (Zigo Plus)**: Günde maksimum 2 gönderi (`MAX_DAILY_POSTS = 2`).
  - **Gizlilik Kuralı**: Öğrenci ve veli gönderileri Keşfet'e (`/explore`) ASLA düşmez; yalnızca karşılıklı takipleşen kullanıcıların ana sayfa akışında (`/`) görünür.
- **Video & Reels Policy (Kısa Tanıtım Videosu + Harici Uzun Video Kuralı)**:
  - Kullanıcılar doğrudan **fotoğraf/görsel** (`JPG, PNG, WEBP, GIF, AVIF, HEIC/HEIF` — AVIF/HEIC istemcide otomatik WebP/JPEG'e çevrilir) ve yalnızca **kısa tanıtım videosu** (`MP4, WEBM, MOV [iPhone], M4V`) paylaşabilir.
  - **Kısa Tanıtım Videosu Limitleri**: Maksimum süre **30 saniye**, maksimum dosya boyutu **25 MB** (12 MB üzeri istemci sıkıştırması, 3.5 MB üzeri doğrudan imzalı Storage yüklemesi, isteğe bağlı özel kapak/thumbnail desteği).
  - **Zigo'da uzun video KESİNLİKLE barındırılmaz.** 30 saniyeyi aşan uzun ders videoları için içerik üreticileri gönderilerine **YouTube, Vimeo, Dailymotion, Loom, EBA, Khan Academy** vb. harici platform bağlantıları ekler ve öğrenciler bu linkler üzerinden ilgili platforma yönlendirilir.
  - Tüm harici video/ders bağlantıları **Shared Link Gate** kapsamındadır (yalnızca Zigo Plus aboneleri açabilir; abonesiz kullanıcılar `SharedLinkPaywallModal` görür).

## 4. Coding & Output Standard
- Asla tüm projeyi veya gereksiz dosyaları yeniden yazma.
- Yalnızca değişmesi gereken ilgili dosya ve fonksiyonu tam, hatasız ve eksiksiz ver.
- Asla taslak/geçici yorum kodlar (`// ...`, `// TODO`) bırakma.

## 5. Senior Product & Polish Standard (Apple & NYT Games Seviyesi)
- **İlk Seferde Kusursuz Yap:** Sadece "çalışan MVP" kod yazıp bırakma; ilk seferde dünya standartlarında bir ürün kalitesiyle teslim et.
- **State Persistence (Kaybolmayan İlerleme):** Kullanıcının vakit harcadığı tüm formlar, bulmacalar, oyunlar ve kritik ekranlar `localStorage` veya veritabanı ile korunmalıdır (sayfa yenilenince veya sekme arka plana düşünce veri/oyun asla sıfırlanmamalıdır).
- **Undo / Resilience (Hata Toleransı):** Kullanıcının yanlış tıklama/hamle yapabileceği her ekranda `Geri Al (Undo)` ve `Temizle` gibi kullanıcı dostu güvenlik mekanizmaları standart olmalıdır.
- **Haptic & Mikro-Etkileşim:** Mobilde kritik tıklama, başarı veya hata anlarında `navigator.vibrate` ile haptic geri bildirim ve pürüzsüz animasyonlar ilk seferde dahil edilmelidir.
- **Gerçekçi Veri & Filtreleme:** Kullanıcıya sunulan veriler (kelimeler, test soruları, listeler) ham bırakılmamalı; eskimiş, alakasız veya kullanıcıyı soğutacak nadir/çöp veriler filtrelenmiş olmalıdır.
