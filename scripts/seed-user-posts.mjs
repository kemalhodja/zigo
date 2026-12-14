import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";
import { createClient } from "@supabase/supabase-js";

function loadEnv() {
  for (const file of [".env.local", ".env.vercel.production"]) {
    const fullPath = path.join(process.cwd(), file);
    if (!fs.existsSync(fullPath)) continue;
    for (const line of fs.readFileSync(fullPath, "utf8").split(/\r?\n/)) {
      const m = line.match(/^([^=#\s]+)=(.*)$/);
      if (m && !process.env[m[1]]) {
        process.env[m[1]] = m[2].trim().replace(/^['"]|['"]$/g, "");
      }
    }
  }
}

function escapeXml(str) {
  return String(str)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&apos;");
}

function wrapLines(text, maxChars = 34, maxLines = 4) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (const w of words) {
    if ((cur + " " + w).trim().length <= maxChars) {
      cur = (cur + " " + w).trim();
    } else {
      if (cur) lines.push(cur);
      cur = w;
      if (lines.length >= maxLines) break;
    }
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  return lines;
}

function slugify(str) {
  return String(str)
    .toLowerCase()
    .replaceAll("ğ", "g")
    .replaceAll("ü", "u")
    .replaceAll("ş", "s")
    .replaceAll("ı", "i")
    .replaceAll("ö", "o")
    .replaceAll("ç", "c")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 56);
}

function hashString(input) {
  let h = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const PALETTES = {
  indigo: { bg1: "#1e1b4b", bg2: "#4338ca", accent: "#a5b4fc", chip: "#312e81" },
  emerald: { bg1: "#064e3b", bg2: "#047857", accent: "#6ee7b7", chip: "#065f46" },
  amber: { bg1: "#451a03", bg2: "#b45309", accent: "#fcd34d", chip: "#78350f" },
  rose: { bg1: "#4c0519", bg2: "#be123c", accent: "#fda4af", chip: "#881337" },
  sky: { bg1: "#0c4a6e", bg2: "#0369a1", accent: "#7dd3fc", chip: "#075985" },
  violet: { bg1: "#2e1065", bg2: "#6d28d9", accent: "#c4b5fd", chip: "#4c1d95" },
};

async function renderUserCardWebp(item) {
  const pal = PALETTES[item.palette || "indigo"];
  const titleLines = wrapLines(item.title, 26, 2);
  const items = item.bullets || [];

  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="90" y="${250 + i * 58}" font-family="Segoe UI, Arial, sans-serif" font-size="46" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`,
    )
    .join("");

  const cardsSvg = items
    .slice(0, 3)
    .map((line, idx) => {
      const y = 410 + idx * 145;
      const wrapped = wrapLines(line, 36, 2);
      const textSvg = wrapped
        .map(
          (wl, wi) =>
            `<text x="165" y="${y + 52 + wi * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="700" fill="#0f172a">${escapeXml(wl)}</text>`,
        )
        .join("");
      return `
        <rect x="90" y="${y}" width="900" height="118" rx="26" fill="#ffffff" fill-opacity="0.96"/>
        <circle cx="128" cy="${y + 59}" r="16" fill="${pal.bg2}"/>
        <text x="128" y="${y + 66}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#ffffff">${idx + 1}</text>
        ${textSvg}
      `;
    })
    .join("");

  const svg = `
    <svg width="1080" height="1080" viewBox="0 0 1080 1080" xmlns="http://www.w3.org/2000/svg">
      <defs>
        <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="${pal.bg1}"/>
          <stop offset="100%" stop-color="${pal.bg2}"/>
        </linearGradient>
      </defs>
      <rect width="1080" height="1080" fill="url(#bg)"/>
      <circle cx="960" cy="140" r="220" fill="${pal.accent}" fill-opacity="0.14"/>
      <circle cx="110" cy="960" r="240" fill="#ffffff" fill-opacity="0.06"/>

      <rect x="90" y="96" width="380" height="54" rx="27" fill="${pal.chip}" stroke="${pal.accent}" stroke-opacity="0.45"/>
      <text x="280" y="131" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="${pal.accent}">${escapeXml(item.badge)}</text>

      ${titleSvg}
      ${cardsSvg}

      <rect x="90" y="885" width="900" height="105" rx="26" fill="#0f172a" fill-opacity="0.42" stroke="#ffffff" stroke-opacity="0.15"/>
      <text x="130" y="932" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800" fill="${pal.accent}">${escapeXml(item.authorName)}</text>
      <text x="130" y="968" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="600" fill="#e2e8f0">${escapeXml(item.footerNote)}</text>
    </svg>
  `;

  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

const USER_POSTS = [
  // Students (9 accounts x 4 posts = 36)
  { email: "arda.yilmaz.8b@community.zigo.app", areaHint: "LGS Türkçe", grade: "8. Sınıf", title: "Bugün 3 Odak Bloğu + 60 Paragraf Sorusu Tamam", caption: "Sessiz odak odasında telefonumu uzaklaştırıp 3 blok üst üste çalıştım. Paragraf hızım artmaya başladı.", badge: "8. Sınıf · Odak Günlüğü", palette: "indigo", bullets: ["3 x 25 dk kesintisiz Pomodoro bloğu", "60 LGS paragraf sorusu (%88 doğru)", "Yanlış yaptığım 7 soruyu deftere yazdım"] },
  { email: "arda.yilmaz.8b@community.zigo.app", areaHint: "5. Sınıf Matematik", grade: "8. Sınıf", title: "Üslü İfadeler Tekrar Kartlarım Hazır", caption: "Öğretmenimizin paylaştığı özet karttan sonra kendi kısa formül kartımı çıkardım. Karıştırdığım taban-üs kuralı oturdu.", badge: "8. Sınıf · Matematik Notu", palette: "sky", bullets: ["Negatif üs işaret kurallarını özetledim", "20 yeni nesil üslü sayı sorusu çözüldü", "Yarınki denemeye hazır hissediyorum"] },
  { email: "arda.yilmaz.8b@community.zigo.app", areaHint: "LGS İnkılap Tarihi", grade: "8. Sınıf", title: "Milli Mücadele Kronolojisini Tek Sayfada Topladım", caption: "Kongreler ve genelgeler sırasını hep karıştırıyordum, tarih şeridi çizince 15 dakikada oturdu.", badge: "8. Sınıf · İnkılap Tarihi", palette: "amber", bullets: ["Havza'dan Sivas'a adım adım özet", "30 kavram sorusu ile pekiştirme", "Hafta sonu genel tekrar eklendi"] },
  { email: "arda.yilmaz.8b@community.zigo.app", areaHint: "5-8. Sınıf İngilizce", grade: "8. Sınıf", title: "LGS İngilizce 1-3. Ünite Kelime Tekrarı", caption: "Arkadaşlarımla kelime testi çözdükten sonra bilmediğim 18 kelimeyi sesli tekrar ettim.", badge: "8. Sınıf · Kelime Hedefi", palette: "emerald", bullets: ["18 yeni ünite kelimesi kartlara yazıldı", "2 deneme bölümü sıfır yanlışla bitti", "Akşam 15 dk kısa tekrar planlandı"] },

  { email: "zeynep.sari.7d@community.zigo.app", areaHint: "7. Sınıf Matematik", grade: "7. Sınıf", title: "Tam Sayılarla İşlemler Hata Defterim", caption: "Artı eksi işaret hatalarını yakalamak için çözdüğüm her yanlış sorunun altına nedenini yazmaya başladım.", badge: "7. Sınıf · Çalışma Rutini", palette: "violet", bullets: ["45 tam sayı sorusu çözüldü", "İşaret hatası sayısı 8'den 2'ye düştü", "2 odak bloğu tamamlandı"] },
  { email: "zeynep.sari.7d@community.zigo.app", areaHint: "LGS Türkçe", grade: "7. Sınıf", title: "Fiillerde Anlam Kayması Kısa Özetim", caption: "Türkçe dersinde öğrendiğimiz zaman kaymalarını günlük cümle örnekleriyle defterime geçirdim.", badge: "7. Sınıf · Türkçe Özeti", palette: "rose", bullets: ["5 farklı kip kayması örneği yazdım", "25 test sorusuyla konuyu kapattım", "Akşam kitap okuma 30 sayfa"] },
  { email: "zeynep.sari.7d@community.zigo.app", areaHint: "5-8. Sınıf Sosyal Bilgiler", grade: "7. Sınıf", title: "İletişim ve İnsan İlişkileri Zihin Haritası", caption: "Ben dili vs sen dili örneklerini tablo yapınca yazılı hazırlığı yarı yarıya kısaldı.", badge: "7. Sınıf · Sosyal Bilgiler", palette: "sky", bullets: ["Ben dili örnek cümleleri çıkarıldı", "Yazılı çalışma kağıdı tamamlandı", "1 odak bloğu akşam tekrarı"] },
  { email: "zeynep.sari.7d@community.zigo.app", areaHint: "7. Sınıf Matematik", grade: "7. Sınıf", title: "Haftalık 250 Soru Hedefimi Geçtim", caption: "Pazartesiden bu yana düzenli ilerleyince hafta sonuna yük kalmadı. Her gün 40-50 soru yetiyor.", badge: "7. Sınıf · Haftalık Hedef", palette: "emerald", bullets: ["Matematik: 120 soru tamam", "Fen & Türkçe: 145 soru tamam", "Pazar günü dinlenme ve kitap günü"] },

  { email: "berat.keskin.12@community.zigo.app", areaHint: "TYT Matematik", grade: "12. Sınıf", title: "TYT Deneme Analizi: Süre Yönetimi Kazandırdı", caption: "Turlama taktiğini ilk kez tam uyguladım. Zor 3 soruyu sona bırakınca Türkçede 6 dakika arttı.", badge: "12. Sınıf · TYT Analizi", palette: "indigo", bullets: ["90 sn kuralıyla turlama uygulandı", "Matematikte 4 ekstra net geldi", "Geometri eksik konuları listelendi"] },
  { email: "berat.keskin.12@community.zigo.app", areaHint: "AYT Fizik", grade: "12. Sınıf", title: "Çembersel Hareket ve Açısal Momentum Tekrarı", caption: "Formülleri ezberlemek yerine yön ve kuvvet diyagramı çizerek 40 AYT sorusu çözdüm.", badge: "12. Sınıf · AYT Fizik", palette: "sky", bullets: ["Sağ el kuralı örneklerle pekiştirildi", "40 AYT sorusunda %85 başarı", "Akşam odak odasında 2 blok daha var"] },
  { email: "berat.keskin.12@community.zigo.app", areaHint: "TYT Türkçe", grade: "12. Sınıf", title: "Dil Bilgisi Ses Olayları Mini Kampım", caption: "Ünsüz yumuşaması ve ünlü düşmesindeki istisnaları tek sayfada özetledim. Denemelerde kaçırmıyorum artık.", badge: "12. Sınıf · TYT Türkçe", palette: "amber", bullets: ["15 istisna kelime not edildi", "3 branş denemesi art arda çözüldü", "Yanlışlar tekrar defterine eklendi"] },
  { email: "berat.keskin.12@community.zigo.app", areaHint: "AYT Matematik", grade: "12. Sınıf", title: "Türevde Artan Azalan Aralıklar Soru Çözümü", caption: "İşaret tablosunda çift katlı kök tuzağına dikkat edince sorular çok hızlı akıyor.", badge: "12. Sınıf · AYT Matematik", palette: "violet", bullets: ["35 türev yorum sorusu çözüldü", "Ekstremum noktaları tekrar edildi", "Gece 22:00 öncesi çalışmayı kapattım"] },

  { email: "eylul.koc.8a@community.zigo.app", areaHint: "LGS Türkçe", grade: "8. Sınıf", title: "Sözel Mantık Sorularında Tablo Kurma Alışkanlığı", caption: "Kafadan tutmaya çalışınca hep karışıyordu. Önce boş tablo çizince son 15 soruda hiç yanlışım çıkmadı.", badge: "8. Sınıf · Sözel Mantık", palette: "rose", bullets: ["Verilenleri satır-sütun olarak yerleştirdim", "15 sözel mantık sorusu sıfır hata", "Süre soru başı 75 saniyeye düştü"] },
  { email: "eylul.koc.8a@community.zigo.app", areaHint: "5. Sınıf Matematik", grade: "8. Sınıf", title: "Kareköklü Sayılarda Tahmin Egzersizleri", caption: "Tam kare sayıları 25'e kadar ezberleyince hangi iki tam sayı arasında olduğunu saniyede buluyorum.", badge: "8. Sınıf · Karekök", palette: "emerald", bullets: ["1'den 25'e tam kareler pekiştirildi", "30 yeni nesil karekök sorusu bitti", "Odak odasında 50 dk kesintisiz çalışma"] },
  { email: "eylul.koc.8a@community.zigo.app", areaHint: "5-8. Sınıf Din Kültürü", grade: "8. Sınıf", title: "Kader ve Kaza Kavramları Karşılaştırması", caption: "Örnek olaylar üzerinden kavramları eşleştirince deneme soruları çok kolaylaştı.", badge: "8. Sınıf · Kavram Özeti", palette: "amber", bullets: ["Evrensel yasalar 3 başlıkta özetlendi", "20 test sorusu tamamlandı", "Okul yazılı notları düzenlendi"] },
  { email: "eylul.koc.8a@community.zigo.app", areaHint: "LGS İnkılap Tarihi", grade: "8. Sınıf", title: "Akşam 2 Pomodoro ile Haftalık Tekrar Bitti", caption: "Masamı toplayıp sadece bir defter ve kalem bırakınca odaklanmak gerçekten çok kolaylaşıyor.", badge: "8. Sınıf · Akşam Rutini", palette: "indigo", bullets: ["2 x 25 dk odak bloğu", "Haftanın tüm yanlış soruları tarandı", "Yarınki okul denemesine hazırım"] },

  { email: "ela.celik.6a@community.zigo.app", areaHint: "6. Sınıf Matematik", grade: "6. Sınıf", title: "Kesirlerle Bölme İşlemi Çok Eğlenceliymiş", caption: "İkinci kesri ters çevirip çarpma mantığını şekille görünce 25 soruyu tek seferde çözdüm!", badge: "6. Sınıf · Matematik", palette: "sky", bullets: ["Modelleme ile kesir bölmesi anlaşıldı", "25 alıştırma sorusu tamam", "Babamla birlikte kontrol ettik"] },
  { email: "ela.celik.6a@community.zigo.app", areaHint: "5-8. Sınıf Sosyal Bilgiler", grade: "6. Sınıf", title: "Orta Asya Türk Devletleri Poster Ödevim", caption: "Tarihteki önemli yerleşimleri harita üzerinde işaretleyince hepsi aklımda kaldı.", badge: "6. Sınıf · Sosyal Bilgiler", palette: "amber", bullets: ["Kavimler Göçü neden-sonuç tablosu", "Harita çalışması tamamlandı", "Sunum notları hazırlandı"] },
  { email: "ela.celik.6a@community.zigo.app", areaHint: "5-8. Sınıf İngilizce", grade: "6. Sınıf", title: "Günlük Rutinler İngilizce Diyalog Çalışması", caption: "Sabah yaptığım 5 işi İngilizce cümlelerle defterime yazdım, telaffuzunu dinledim.", badge: "6. Sınıf · İngilizce", palette: "emerald", bullets: ["10 günlük rutin cümlesi yazıldı", "Saat ifadeleri tekrar edildi", "1 odak bloğu tamamlandı"] },
  { email: "ela.celik.6a@community.zigo.app", areaHint: "6. Sınıf Matematik", grade: "6. Sınıf", title: "Kitap Okuma ve Kısa Tekrar Günlüğüm", caption: "Ödevlerimi erken bitirince akşam 40 sayfa hikaye kitabımı okuyup günü kapattım.", badge: "6. Sınıf · Okuma Rutini", palette: "rose", bullets: ["Ödevler saat 19:00'da bitti", "40 sayfa kitap okundu", "Yarınki çanta akşamdan hazır"] },

  { email: "yigit.aydin.10b@community.zigo.app", areaHint: "TYT Matematik", grade: "10. Sınıf", title: "Permütasyon Kombinasyon Ayrımını Nihayet Çözdüm", caption: "Sıralama önemli mi değil mi sorusunu başa yazınca soruların %80'i kendiliğinden açılıyor.", badge: "10. Sınıf · Sayma", palette: "indigo", bullets: ["Sıra önemli → Permütasyon", "Seçim önemli → Kombinasyon", "35 karışık soru çözüldü"] },
  { email: "yigit.aydin.10b@community.zigo.app", areaHint: "TYT Kimya", grade: "10. Sınıf", title: "Mol Hesaplamaları Avogadro Tablosu", caption: "Mol - kütle - hacim geçiş üçgenini defterin ilk sayfasına çizdim, artık formül aramıyorum.", badge: "10. Sınıf · Kimya", palette: "emerald", bullets: ["NŞA'da 22,4 L dönüşüm pratiği", "20 mol problemi çözüldü", "Yazılı öncesi tekrar tamam"] },
  { email: "yigit.aydin.10b@community.zigo.app", areaHint: "TYT Biyoloji", grade: "10. Sınıf", title: "Mitoz ve Mayoz Evreleri Karşılaştırması", caption: "Krossing over ve homolog kromozom ayrılmasını yan yana çizince aradaki fark netleşti.", badge: "10. Sınıf · Biyoloji", palette: "violet", bullets: ["Mayoz I vs Mayoz II tablosu", "Kromozom sayısı grafiği çizildi", "25 soru ile pekiştirme"] },
  { email: "yigit.aydin.10b@community.zigo.app", areaHint: "TYT Matematik", grade: "10. Sınıf", title: "Hafta İçi Akşam Odak Bloğu Disiplini", caption: "Her akşam 20:00-21:30 arası 3 odak bloğu yapınca yazılı haftası hiç stres kalmıyor.", badge: "10. Sınıf · Çalışma Planı", palette: "sky", bullets: ["3 x 25 dk odak bloğu tamam", "Günlük hedef %100 gerçekleşti", "Yarın fonksiyonlar tekrarı var"] },

  { email: "defne.kaya.12@community.zigo.app", areaHint: "AYT Edebiyat", grade: "12. Sınıf", title: "Divan Edebiyatı Nazım Biçimleri Tekrarım", caption: "Beyitlerle ve bentlerle kurulan nazım biçimlerini şair örnekleriyle eşleştirerek ezberledim.", badge: "12. Sınıf · AYT Edebiyat", palette: "rose", bullets: ["Gazel, Kaside, Mesnevi özellikleri", "ÖSYM çıkmış sanatçı eşleştirmeleri", "40 edebiyat sorusu çözüldü"] },
  { email: "defne.kaya.12@community.zigo.app", areaHint: "TYT Matematik", grade: "12. Sınıf", title: "Yaş ve Hareket Problemlerinde Denklem Kurma", caption: "Soruyu tek seferde dikkatli okuyup bilinmeyeni doğru seçmek çözüm süresini yarıya indiriyor.", badge: "12. Sınıf · Problemler", palette: "indigo", bullets: ["30 problem sorusu süre tutarak çözüldü", "Ortalama soru süresi 68 saniye", "Yanlış yapılan 4 soru tekrar edildi"] },
  { email: "defne.kaya.12@community.zigo.app", areaHint: "AYT Coğrafya", grade: "12. Sınıf", title: "Türkiye'de İklim ve Bitki Örtüsü Harita Çalışması", caption: "Dilsiz harita üzerinde endemik türleri ve yağış rejimlerini işaretleyince görsel hafızada kaldı.", badge: "12. Sınıf · Coğrafya", palette: "emerald", bullets: ["Karadeniz, Akdeniz, Karasal karşılaştırması", "Harita üzerinden 25 soru çözüldü", "AYT Sosyal-1 denemesi 10/11"] },
  { email: "defne.kaya.12@community.zigo.app", areaHint: "TYT Türkçe", grade: "12. Sınıf", title: "14 Günlük Kesintisiz Odak Serisi!", caption: "Her gün az da olsa masaya oturmak bir haftada maraton yapmaktan kat kat verimliymiş.", badge: "12. Sınıf · Çalışma İstikrarı", palette: "amber", bullets: ["14 gün üst üste odak bloğu", "TYT netim +7,5 artış gösterdi", "Hedef: Sınav gününe kadar istikrar"] },

  { email: "emir.sahin.11@community.zigo.app", areaHint: "AYT Matematik", grade: "11. Sınıf", title: "Trigonometri Birim Çember ve İşaret Bölgesi", caption: "Açı hangi bölgede ise sin ve cos işaretini önce kenara yazmak tüm hataları bitirdi.", badge: "11. Sınıf · Trigonometri", palette: "sky", bullets: ["İndirgeme formülleri mantığıyla oturdu", "40 trigonometri sorusu çözüldü", "Öğretmenimizin notu çok yardımcı oldu"] },
  { email: "emir.sahin.11@community.zigo.app", areaHint: "AYT Kimya", grade: "11. Sınıf", title: "Kimyasal Denge ve Le Chatelier İlkesi", caption: "Sıcaklık, basınç ve derişim etkilerini ok yönleriyle çizerek 30 soru çözdüm.", badge: "11. Sınıf · Kimya", palette: "emerald", bullets: ["Kc sadece sıcaklıkla değişir kuralı", "30 denge yorum sorusu bitti", "Hafta sonu hız tekrar eklendi"] },
  { email: "emir.sahin.11@community.zigo.app", areaHint: "AYT Fizik", grade: "11. Sınıf", title: "Bağıl Hareket Vektör Çizimi Pratiği", caption: "V_bağıl = V_gözlenen - V_gözlemci formülünde uç uca eklemeyi çizerek yapınca netleşti.", badge: "11. Sınıf · Fizik", palette: "indigo", bullets: ["Nehir problemleri akıntı bileşeni", "20 vektörel soru çözüldü", "2 odak bloğu tamamlandı"] },
  { email: "emir.sahin.11@community.zigo.app", areaHint: "AYT Biyoloji", grade: "11. Sınıf", title: "Sinir Sistemi ve İmpuls İletimi Notları", caption: "Polarizasyon, depolarizasyon ve repolarizasyon grafiklerini renkli kalemle özetledim.", badge: "11. Sınıf · Biyoloji", palette: "violet", bullets: ["İyon kanalları çalışma sırası", "Miyelin kılıf iletim hızı kıyaslaması", "25 test sorusu çözüldü"] },

  { email: "mert.arslan.9c@community.zigo.app", areaHint: "TYT Matematik", grade: "9. Sınıf", title: "Mantık ve Kümeler Konusunu Toparladım", caption: "p => q koşullu önermesinin denkini ve De Morgan kurallarını 20 örnekle pekiştirdim.", badge: "9. Sınıf · Matematik", palette: "indigo", bullets: ["Doğruluk tablosu kısa yolları", "Venn şeması küme problemleri", "İlk lise yazılısına hazırım"] },
  { email: "mert.arslan.9c@community.zigo.app", areaHint: "TYT Fizik", grade: "9. Sınıf", title: "Fizik Bilimine Giriş: Temel ve Türetilmiş Büyüklükler", caption: "KISAMUZ kodlamasıyla temel büyüklükleri ayırıp vektörel-skaler tablosunu çıkardım.", badge: "9. Sınıf · Fizik", palette: "sky", bullets: ["SI birim sistemi eşleştirmeleri", "Skaler vs vektörel 15 örnek", "20 test sorusu çözüldü"] },
  { email: "mert.arslan.9c@community.zigo.app", areaHint: "TYT Biyoloji", grade: "9. Sınıf", title: "Canlıların Ortak Özellikleri ve Enzimler", caption: "Sıcaklık ve pH değişiminin enzim aktivitesine etkisini grafiklerle tekrar ettim.", badge: "9. Sınıf · Biyoloji", palette: "emerald", bullets: ["Organik vs inorganik bileşikler", "Enzim grafik soruları çözüldü", "1 odak bloğu akşam çalışması"] },
  { email: "mert.arslan.9c@community.zigo.app", areaHint: "TYT Türkçe", grade: "9. Sınıf", title: "Sözcük Türleri İsim-Sıfat-Zarf Ayrımı", caption: "Cümledeki görevine bakarak sıfat ve zarfı ayırmak için 30 örnek cümle inceledim.", badge: "9. Sınıf · Edebiyat/Türkçe", palette: "amber", bullets: ["Niteleme sıfatı vs durum zarfı", "30 cümle çözümlemesi", "Okuma defteri güncellendi"] },

  // Parents (4 accounts x 4 posts = 16)
  { email: "hatice.yilmaz.veli@community.zigo.app", areaHint: "LGS Türkçe", grade: "Veli Notu", title: "Evde Ekran Süresi Yerine Odak Bloğu Düzeni Kurduk", caption: "Arda ile akşam 20:00'de 2 odak bloğu yapıp ardından serbest zaman bırakmak tartışmaları bitirdi.", badge: "Veli Paylaşımı · Ev Düzeni", palette: "emerald", bullets: ["Ders saati önceden netleştirildi", "Odak sırasında telefon salonda kalıyor", "Akşam saatleri ailece daha huzurlu"] },
  { email: "hatice.yilmaz.veli@community.zigo.app", areaHint: "5. Sınıf Matematik", grade: "Veli Notu", title: "Haftalık Deneme Sonuçlarını Kıyaslamak Yerine Sürece Odaklanıyoruz", caption: "Net sayısından çok hangi konuda eksiği olduğunu konuşunca çocuğun motivasyonu yükseldi.", badge: "Veli Paylaşımı · Sınav Desteği", palette: "indigo", bullets: ["Yanlış soruların nedenine bakıyoruz", "Eksik konular hafta içine bölünüyor", "Öğretmen geri bildirimlerini takip ediyoruz"] },
  { email: "hatice.yilmaz.veli@community.zigo.app", areaHint: "LGS İnkılap Tarihi", grade: "Veli Notu", title: "Doğrulanmış Öğretmen İçerikleri Çok Güven Verici", caption: "Kayıt dışı karmaşık kaynaklar yerine müfredata uygun özet kartları takip etmek işimizi kolaylaştırdı.", badge: "Veli Paylaşımı · Güvenli Kaynak", palette: "sky", bullets: ["MEB müfredatına uyumlu kısa özetler", "Reklamsız ve dikkat dağıtmayan ortam", "Veli panelinden haftalık ilerleme takibi"] },
  { email: "hatice.yilmaz.veli@community.zigo.app", areaHint: "5-8. Sınıf İngilizce", grade: "Veli Notu", title: "Pazar Akşamı Birlikte Haftalık Plan Yapıyoruz", caption: "10 dakikalık pazar planlaması pazartesi sendromunu tamamen ortadan kaldırıyor.", badge: "Veli Paylaşımı · Planlama", palette: "amber", bullets: ["Haftanın 3 öncelikli konusu seçiliyor", "Uyku ve dinlenme saatleri korunuyor", "Küçük başarılar mutlaka takdir ediliyor"] },

  { email: "hasan.demir.veli@community.zigo.app", areaHint: "TYT Matematik", grade: "Veli Notu", title: "Lise Öğrencisiyle İletişimde Baskı Yerine Rehberlik", caption: "Ders çalış diye uyarmak yerine 'Bugün kaç odak bloğu planladın?' diye sormak çok daha yapıcı oldu.", badge: "Veli Paylaşımı · İletişim", palette: "violet", bullets: ["Kendi çalışma planını kendisi kuruyor", "Haftalık hedeflerle sorumluluk artıyor", "Gerektiğinde branş öğretmenine danışıyoruz"] },
  { email: "hasan.demir.veli@community.zigo.app", areaHint: "TYT Fizik", grade: "Veli Notu", title: "Sessiz Çalışma Ortamı Sağlamak En Büyük Destekmiş", caption: "Evde akşam 2 saat televizyonu kapatıp herkesin kitap/işine odaklanması harika sonuç verdi.", badge: "Veli Paylaşımı · Ev Ortamı", palette: "emerald", bullets: ["Akşam 20:00-22:00 sessiz saat", "Evde ortak okuma ve çalışma alışkanlığı", "Çocuk da kendini yalnız hissetmiyor"] },
  { email: "hasan.demir.veli@community.zigo.app", areaHint: "TYT Türkçe", grade: "Veli Notu", title: "Uyku Düzeni Olmadan Çalışma Verimi Olmuyor", caption: "Gece geç saatlere kadar soru çözmek yerine 22:30'da bırakıp sabah dinç uyanmak çok fark ettirdi.", badge: "Veli Paylaşımı · Sağlık & Uyku", palette: "sky", bullets: ["22:30 sonrası ekran ve ders yok", "Sabah okulda odaklanma arttı", "Deneme hataları azaldı"] },
  { email: "hasan.demir.veli@community.zigo.app", areaHint: "AYT Matematik", grade: "Veli Notu", title: "Branş Öğretmenlerinden Gelen Kısa Notlar Çok Değerli", caption: "Öğretmenlerin paylaştığı çözümlü örnekleri akşam birlikte inceleyip nerede takıldığını görebiliyoruz.", badge: "Veli Paylaşımı · İş Birliği", palette: "indigo", bullets: ["Öğretmen-veli-öğrenci aynı çizgide", "Doğru kaynağa hızlı erişim", "Gereksiz ders yükü yerine nokta atışı tekrar"] },

  { email: "mehmet.celik.veli@community.zigo.app", areaHint: "6. Sınıf Matematik", grade: "Veli Notu", title: "6. Sınıfta Düzenli Çalışma Alışkanlığı Kazandırmak", caption: "Ela ile günde 2 kısa blok çalışıp ardından oyun ve dinlenme zamanı ayırıyoruz.", badge: "Veli Paylaşımı · Ortaokul", palette: "amber", bullets: ["Kısa ama düzenli günlük çalışma", "Hafta sonu etkinliklere bol vakit", "Sevgiyle ve sabırla takip"] },
  { email: "mehmet.celik.veli@community.zigo.app", areaHint: "5-8. Sınıf Sosyal Bilgiler", grade: "Veli Notu", title: "Reklamsız Eğitim Ortamı İçin Teşekkürler", caption: "Çocuğum ders çalışırken alakasız reklam veya video önerilerine kapılmadan sadece ödevine bakabiliyor.", badge: "Veli Paylaşımı · Dijital Güvenlik", palette: "emerald", bullets: ["%100 reklamsız güvenli alan", "Öğrenci paylaşımları dışarıya kapalı", "Ebeveyn olarak içimiz rahat"] },
  { email: "mehmet.celik.veli@community.zigo.app", areaHint: "5-8. Sınıf İngilizce", grade: "Veli Notu", title: "Hafta Sonu Birlikte Kelime Oyunu Oynadık", caption: "Ezber yerine oyunlaştırılmış tekrar yapınca hem eğlendi hem kelimeleri unutmadı.", badge: "Veli Paylaşımı · Eğlenerek Öğrenme", palette: "rose", bullets: ["15 dakika günlük kelime pratiği", "Hatalara gülerek doğruyu bulma", "Özgüveni gözle görülür arttı"] },
  { email: "mehmet.celik.veli@community.zigo.app", areaHint: "6. Sınıf Matematik", grade: "Veli Notu", title: "Çanta ve Çalışma Masası Akşamdan Hazır", caption: "Sabah telaşını azaltmak için akşam 21:00'de ertesi günün kitaplarını birlikte yerleştiriyoruz.", badge: "Veli Paylaşımı · Sorumluluk", palette: "sky", bullets: ["Sabah stressiz okul çıkışı", "Eksik ödev unutma sorunu bitti", "Düzenli olma alışkanlığı pekişiyor"] },

  { email: "sevgi.koc.veli@community.zigo.app", areaHint: "LGS Türkçe", grade: "Veli Notu", title: "8. Sınıf Sürecinde Veli Sakinliği Çok Önemli", caption: "Biz panik yapmadıkça kızım da denemelere daha soğukkanlı giriyor.", badge: "Veli Paylaşımı · LGS Süreci", palette: "rose", bullets: ["Her deneme bir öğrenme fırsatı", "Başka öğrencilerle kıyaslama yok", "Kendi gelişim grafiğine bakıyoruz"] },
  { email: "sevgi.koc.veli@community.zigo.app", areaHint: "5. Sınıf Matematik", grade: "Veli Notu", title: "Öğretmen Talebi ve Birebir Destek Çok Pratik", caption: "Zorlandığı ünite için branş öğretmeniyle hızlıca iletişime geçip eksiklerini kapattık.", badge: "Veli Paylaşımı · Özel Ders", palette: "indigo", bullets: ["Doğrulanmış öğretmen profilleri", "İhtiyaç duyulan konuya odaklı destek", "Şeffaf süreç takibi"] },
  { email: "sevgi.koc.veli@community.zigo.app", areaHint: "5-8. Sınıf Din Kültürü", grade: "Veli Notu", title: "Günlük 20 Dakika Kitap Okumanın Paragraf Etkisi", caption: "3 aydır aksatmadan kitap okuyunca Türkçe netlerindeki artış bizi bile şaşırttı.", badge: "Veli Paylaşımı · Okuma Alışkanlığı", palette: "emerald", bullets: ["Her akşam 20 dk serbest okuma", "Okuma hızı ve anlama kalitesi arttı", "Tüm derslere olumlu yansıdı"] },
  { email: "sevgi.koc.veli@community.zigo.app", areaHint: "LGS İnkılap Tarihi", grade: "Veli Notu", title: "Hafta Sonu Açık Hava Yürüyüşü Şart", caption: "Sadece masa başında oturmak zihni yoruyor; cumartesi öğleden sonra mutlaka yürüyüş yapıyoruz.", badge: "Veli Paylaşımı · Denge", palette: "amber", bullets: ["Fiziksel aktivite ile zihin tazeleniyor", "Pazar tekrarı daha verimli geçiyor", "Sürdürülebilir sınav hazırlığı"] },
];

async function main() {
  loadEnv();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [{ data: users, error: uErr }, { data: areas, error: aErr }] = await Promise.all([
    supabase
      .from("users")
      .select("id, email, full_name, role")
      .in("email", [...new Set(USER_POSTS.map((p) => p.email))]),
    supabase.from("education_areas").select("id, area_name"),
  ]);

  if (uErr) throw uErr;
  if (aErr) throw aErr;

  const userMap = new Map((users ?? []).map((u) => [u.email, u]));
  const areaList = areas ?? [];
  const defaultAreaId = areaList[0]?.id ?? 27;

  const resolveAreaId = (hint) => {
    const exact = areaList.find((a) => a.area_name.toLowerCase() === hint.toLowerCase());
    if (exact) return exact.id;
    const partial = areaList.find((a) =>
      a.area_name.toLowerCase().includes(hint.toLowerCase().split(" ").slice(-1)[0]),
    );
    return partial?.id ?? defaultAreaId;
  };

  let created = 0;
  let skipped = 0;
  const now = Date.now();
  const perUserIndex = new Map();

  for (let i = 0; i < USER_POSTS.length; i += 1) {
    const item = USER_POSTS[i];
    const user = userMap.get(item.email);
    if (!user) {
      console.warn("User not found:", item.email);
      continue;
    }

    const userIdx = perUserIndex.get(user.id) ?? 0;
    perUserIndex.set(user.id, userIdx + 1);

    const { data: existing } = await supabase
      .from("social_posts")
      .select("id")
      .eq("author_id", user.id)
      .eq("title", item.title)
      .maybeSingle();

    if (existing) {
      skipped += 1;
      continue;
    }

    const webpBuffer = await renderUserCardWebp({
      ...item,
      authorName: user.full_name || "Zigo Kullanıcısı",
      footerNote:
        user.role === "parent"
          ? "Zigo Veli Topluluğu · Güvenli Paylaşım"
          : `${item.grade} · Zigo Çalışma Günlüğü`,
    });

    const storagePath = `community/user-pack-1/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
    const { error: upErr } = await supabase.storage
      .from("social-media")
      .upload(storagePath, webpBuffer, {
        contentType: "image/webp",
        upsert: true,
      });

    if (upErr) throw upErr;

    const { data: pubData } = supabase.storage.from("social-media").getPublicUrl(storagePath);
    const h = hashString(`${user.id}-${item.title}`);
    const likes = 11 + (h % 48);
    const saves = Math.max(2, Math.round(likes * (0.22 + ((h % 18) / 100))));
    const shares = Math.max(1, Math.round(likes * 0.1));
    const comments = h % 5 === 0 ? 0 : 1 + (h % 3);
    // Space each user's posts across distinct days (+1 day offset to avoid colliding with today's 2/day limit)
    const dayOffsetMs = (userIdx + 1) * 24 * 60 * 60 * 1000;
    const createdAt = new Date(now - dayOffsetMs - (i + 1) * 11 * 60 * 1000).toISOString();

    const { error: insErr } = await supabase.from("social_posts").insert({
      author_id: user.id,
      area_id: resolveAreaId(item.areaHint),
      title: item.title,
      caption: item.caption,
      media_url: pubData.publicUrl,
      media_type: "image",
      is_reel: false,
      is_discoverable: false, // Gizlilik Kuralı: Öğrenci ve veli gönderileri Keşfet'e düşmez
      followers_only: true,
      target_audience: "followers",
      target_grade: item.grade,
      likes_count: likes,
      saves_count: saves,
      shares_count: shares,
      comments_count: comments,
      created_at: createdAt,
    });

    if (insErr) {
      console.error(`Insert failed for "${item.title}":`, insErr.message);
      continue;
    }

    created += 1;
    if (created % 15 === 0) {
      console.log(`Progress: ${created} user posts created...`);
    }
  }

  console.log(JSON.stringify({ totalTarget: USER_POSTS.length, created, skipped }));
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
