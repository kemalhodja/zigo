# Google Play Console Abonelik Fiyat Eşitleme Rehberi

Uygulamadaki (`src/lib/domain/subscription-plans.ts` ve `/pricing`) resmi Zigo Plus TL fiyatları ile Google Play Console (`com.zigo.education`) abonelik temel planlarının/tekliflerinin birebir aynı olması gerekir.

> **Neden fark oluştu?**
> 26 Kasım 2026 tarihli fiyat güncellemesiyle uygulama içindeki liste fiyatları `49/450 TL` (öğrenci) ve `99/749 TL` (öğretmen) düzeyinden güncel liste fiyatlarına çıkarıldı. Google Play Console fiyatları yalnızca Play Console panelinden veya `GOOGLE_PLAY_SERVICE_ACCOUNT` API üzerinden güncellendiği için Play Console'daki eski fiyatlar güncellenene kadar mağaza ödeme penceresinde eski fiyat görünür.

---

## Play Console'da Olması Gereken Güncel Fiyatlar (Türkiye / TRY)

**Play Console Yolu:** `Para Kazanma (Monetize) → Ürünler → Abonelikler`

### 1. Bireysel & Eğitimci Paketleri

| Rol / Plan | `basePlanId` (veya tekil `productId`) | Dönem | Standart Liste Fiyatı (Baz Plan) | İlk Deneme `%50` İndirimli Teklif (`offerId: zigo_50_offer`) | Deneme Penceresi |
| --- | --- | --- | --- | --- | --- |
| Öğrenci & Veli (Aylık) | `zigo-plus-student-monthly` | P1M (Aylık) | **79,00 ₺** *(79 ₺)* | **40,00 ₺** *(40 ₺)* | İlk 7 gün |
| Öğrenci & Veli (Yıllık) | `zigo-plus-student-yearly` | P1Y (Yıllık) | **690,00 ₺** *(690 ₺)* | **345,00 ₺** *(345 ₺)* | İlk 7 gün |
| Öğretmen (Aylık) | `zigo-plus-teachers-monthly` | P1M (Aylık) | **149,00 ₺** *(149 ₺)* | **75,00 ₺** *(75 ₺)* | İlk 30 gün |
| Öğretmen (Yıllık) | `zigo-plus-teachers-yearly` | P1Y (Yıllık) | **1.190,00 ₺** *(1.190 ₺)* | **595,00 ₺** *(595 ₺)* | İlk 30 gün |

### 2. Kurumsal Profil Paketleri (Kullanılıyorsa)

| Rol / Plan | `basePlanId` | Dönem | Standart Liste Fiyatı | %50 İndirimli Teklif (`zigo_50_offer`) |
| --- | --- | --- | --- | --- |
| Eğitim Kurumu (Aylık) | `zigo-plus-educational-institutions-monthly` | P1M | **1.490,00 ₺** | **745,00 ₺** |
| Eğitim Kurumu (Yıllık) | `zigo-plus-educational-institutions-yearly` | P1Y | **14.900,00 ₺** | **7.450,00 ₺** |
| Eğitim Platformu (Aylık) | `zigo-plus-platform-monthly` | P1M | **990,00 ₺** | **495,00 ₺** |
| Eğitim Platformu (Yıllık) | `zigo-plus-platform-yearly` | P1Y | **9.900,00 ₺** | **4.950,00 ₺** |
| Yayınevi (Aylık) | `zigo-plus-publisher-monthly` | P1M | **990,00 ₺** | **495,00 ₺** |
| Yayınevi (Yıllık) | `zigo-plus-publisher-yearly` | P1Y | **9.900,00 ₺** | **4.950,00 ₺** |

---

## Play Console'da Fiyat Güncelleme Adımları

1. **Google Play Console → Zigo (`com.zigo.education`) → Para Kazanma → Ürünler → Abonelikler** menüsüne girin.
2. İlgili aboneliği (`zigo_plus` veya plan ID'leri) açıp yukarıdaki her **Baz Plan (`Base Plan`)** için **Fiyatı düzenle → Türkiye (TRY)** seçerek baz liste fiyatını güncelleyin (örn. Öğrenci Aylık `79,00 ₺`, Öğretmen Aylık `149,00 ₺`).
3. İlk 7/30 günlük `%50` indirim kullanılacaksa, baz planın altında `zigo_50_offer` teklif ID'li geliştirici tarafından belirlenen teklif (*Developer-determined offer*) oluşturup Türkiye fiyatını %50 indirimli tutar (`40 ₺` / `345 ₺` / `75 ₺` / `595 ₺`) olarak kaydedip **Etkinleştirin**.
4. Fiyat değişikliği eski aboneler için değil yeni satın almalar için anında geçerlidir; Play Console değişikliği kaydettikten sonra Android uygulama ekranındaki tutarlarla birebir eşleşir.
