/* global console, process */

/**
 * seed-realistic-community.mjs
 *
 * Idempotent seed script that populates realistic Turkish education community
 * accounts across all 6 roles (teacher, student, parent, education_institution,
 * education_platform, publisher), authentic curriculum-aligned posts,
 * follows, likes, and approved comments.
 */

import { existsSync, readFileSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";

const root = process.cwd();

function loadEnvFile(name) {
  const filePath = join(root, name);
  if (!existsSync(filePath)) return;
  for (const line of readFileSync(filePath, "utf8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const separator = trimmed.indexOf("=");
    if (separator === -1) continue;
    const key = trimmed.slice(0, separator).trim();
    const value = trimmed.slice(separator + 1).trim().replace(/^['"]|['"]$/g, "");
    if (!process.env[key]) process.env[key] = value;
  }
}

for (const file of [
  ".env.vercel.production",
  ".env.local",
  ".env.production.local",
  ".env",
]) {
  loadEnvFile(file);
}

const PASSWORD =
  process.env.ZIGO_SEED_USER_PASSWORD?.trim() ||
  `ZigoSeed!${randomBytes(12).toString("hex")}`;

function daysAgo(days, hour = 14) {
  const d = new Date(Date.now() - days * 24 * 60 * 60 * 1000);
  d.setHours(hour, Math.floor(Math.random() * 50), 0, 0);
  return d.toISOString();
}

const PROFILES = [
  // ── 8 Öğretmen (Teacher) ────────────────────────────────────────────────────
  {
    key: "teacher_mat_lgs",
    email: "elif.karahan.mat@community.zigo.app",
    fullName: "Elif Karahan",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Kadıköy",
    schoolName: "Kadıköy Anadolu Ortaokulu",
    gradeLevel: "LGS Hazırlık",
    bio: "LGS Matematik Öğretmeni | Yeni nesil soru modelleme ve günlük 15 dakikalık problem rutini üzerine çalışıyorum.",
    areaNames: ["LGS Matematik", "7. Sınıf Matematik", "LGS Soru Çözüm Stratejileri"],
    reputationScore: 940,
    level: 9,
  },
  {
    key: "teacher_mat_yks",
    email: "kerem.demirci.yks@community.zigo.app",
    fullName: "Kerem Demirci",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Çankaya",
    schoolName: "Çankaya Fen Lisesi",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "TYT-AYT Matematik & Geometri | Fonksiyonlar, Limit-Türev-İntegral ve hız kazandıran problem çözümleri.",
    areaNames: ["YKS Matematik", "TYT Matematik", "AYT Matematik"],
    reputationScore: 1120,
    level: 11,
  },
  {
    key: "teacher_turkce",
    email: "zeynep.aksoy.tr@community.zigo.app",
    fullName: "Zeynep Aksoy",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "İzmir",
    district: "Karşıyaka",
    schoolName: "Karşıyaka Atatürk Ortaokulu",
    gradeLevel: "LGS Hazırlık",
    bio: "Türkçe Öğretmeni | Paragrafın şifreleri, sözel mantık tablosu ve yazım kuralları pratikleri.",
    areaNames: ["LGS Türkçe", "TYT Türkçe", "Okuma Alışkanlığı Koçluğu"],
    reputationScore: 870,
    level: 8,
  },
  {
    key: "teacher_fen",
    email: "murat.yildirim.fen@community.zigo.app",
    fullName: "Murat Yıldırım",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Bursa",
    district: "Nilüfer",
    schoolName: "Nilüfer Bilim Ortaokulu",
    gradeLevel: "8. Sınıf",
    bio: "Fen Bilimleri Öğretmeni | Deney düzenekleri, bağımlı-bağımsız değişken analizi ve günlük hayat fiziği.",
    areaNames: ["LGS Fen Bilimleri", "Popüler Bilim"],
    reputationScore: 780,
    level: 8,
  },
  {
    key: "teacher_fizik",
    email: "caner.ozkan.fizik@community.zigo.app",
    fullName: "Caner Özkan",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Üsküdar",
    schoolName: "Üsküdar Fen ve Teknoloji Lisesi",
    gradeLevel: "12. Sınıf",
    bio: "Fizik Öğretmeni | TYT-AYT grafik okuma, mekanik ve modern fizik görselleştirmeleri.",
    areaNames: ["YKS Fizik", "AYT Fizik", "TYT Fen Bilimleri"],
    reputationScore: 890,
    level: 9,
  },
  {
    key: "teacher_biyoloji",
    email: "selin.tunc.bio@community.zigo.app",
    fullName: "Selin Tunç",
    role: "teacher",
    isVerified: true,
    isPremium: false,
    city: "Antalya",
    district: "Muratpaşa",
    schoolName: "Muratpaşa Anadolu Lisesi",
    gradeLevel: "11. Sınıf",
    bio: "Biyoloji Öğretmeni | Sistemler, genetik ve kavram haritalarıyla kalıcı öğrenme notları.",
    areaNames: ["YKS Biyoloji", "AYT Biyoloji"],
    reputationScore: 650,
    level: 7,
  },
  {
    key: "teacher_pdr",
    email: "deniz.aydin.pdr@community.zigo.app",
    fullName: "Deniz Aydın",
    role: "teacher",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Yenimahalle",
    schoolName: "Yenimahalle Rehberlik Merkezi",
    gradeLevel: "Hepsi (Tüm Sınıflar)",
    bio: "PDR Uzmanı & Sınav Koçu | Tur atma taktiği, deneme analizi defteri ve sınav kaygısı yönetimi.",
    areaNames: ["PDR & Psikolojik Danışmanlık", "LGS Koçluk", "YKS Koçluk"],
    reputationScore: 990,
    level: 10,
  },
  {
    key: "teacher_ingilizce",
    email: "melis.korkmaz.eng@community.zigo.app",
    fullName: "Melis Korkmaz",
    role: "teacher",
    isVerified: true,
    isPremium: false,
    city: "İzmir",
    district: "Bornova",
    schoolName: "Bornova Koleji",
    gradeLevel: "6. Sınıf",
    bio: "İngilizce Öğretmeni | Bağlam temelli kelime öğrenme, günlük 10 dakika okuma ve dinleme pratiği.",
    areaNames: ["5-8. Sınıf İngilizce", "İngilizce Temel Seviye", "Dil Öğrenme"],
    reputationScore: 610,
    level: 6,
  },

  // ── 3 Eğitim Kurumu (Education Institution) ─────────────────────────────────
  {
    key: "inst_cankaya",
    email: "iletisim@cankayaakademikurs.community.zigo.app",
    fullName: "Çankaya Akademi Kurs Merkezi",
    role: "education_institution",
    organizationType: "kurs",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Çankaya",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "Ankara Çankaya'da birebir etüt, haftalık deneme kulübü ve kişiselleştirilmiş YKS-LGS takip programı.",
    areaNames: ["YKS Deneme Koçluğu", "LGS Deneme Koçluğu", "YKS Matematik"],
    reputationScore: 1450,
    level: 12,
  },
  {
    key: "inst_kadikoy",
    email: "bilgi@kadikoyfenatolyesi.community.zigo.app",
    fullName: "Kadıköy Fen ve Matematik Atölyesi",
    role: "education_institution",
    organizationType: "egitim_kurumu",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Kadıköy",
    gradeLevel: "LGS Hazırlık",
    bio: "Küçük gruplarla yeni nesil matematik ve deney temelli fen bilimleri atölyeleri.",
    areaNames: ["LGS Matematik", "LGS Fen Bilimleri", "Robotik ve STEM"],
    reputationScore: 1280,
    level: 11,
  },
  {
    key: "inst_nilufer",
    email: "destek@niluferetut.community.zigo.app",
    fullName: "Nilüfer Başarı Etüt Merkezi",
    role: "education_institution",
    organizationType: "egitim_kurumu",
    isVerified: true,
    isPremium: true,
    city: "Bursa",
    district: "Nilüfer",
    gradeLevel: "8. Sınıf",
    bio: "Ödev takibi, konu tamamlama etütleri ve veli-öğretmen koordinasyonlu ortaokul destek merkezi.",
    areaNames: ["Ödev Koçluğu (Ortaokul)", "LGS Çalışma Programı Koçluğu"],
    reputationScore: 1050,
    level: 10,
  },

  // ── 3 Eğitim Platformu (Education Platform) ─────────────────────────────────
  {
    key: "plat_soruanaliz",
    email: "merhaba@soruanaliz.community.zigo.app",
    fullName: "SoruAnaliz Dijital Akademi",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Beşiktaş",
    gradeLevel: "Hepsi (Tüm Sınıflar)",
    bio: "MEB ve ÖSYM müfredatına uyumlu konu özetleri, kazanım haritaları ve akıllı deneme analizi rehberleri.",
    areaNames: ["YKS Genel Hazırlık", "Çalışma Teknikleri", "TYT Türkçe"],
    reputationScore: 1620,
    level: 13,
  },
  {
    key: "plat_kodlab",
    email: "ekip@kodlabegitim.community.zigo.app",
    fullName: "KodLab Genç Akademi",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Çankaya",
    gradeLevel: "10. Sınıf",
    bio: "Ortaokul ve lise öğrencileri için Python, algoritma mantığı ve yapay zeka okuryazarlığı içerikleri.",
    areaNames: ["Kodlama ve Algoritma", "Yapay Zeka", "Lise Kodlama"],
    reputationScore: 1190,
    level: 11,
  },
  {
    key: "plat_ilkokul",
    email: "iletisim@minikadimlar.community.zigo.app",
    fullName: "Minik Adımlar Öğrenme Platformu",
    role: "education_platform",
    organizationType: "egitim_platformu",
    isVerified: true,
    isPremium: true,
    city: "İzmir",
    district: "Konak",
    gradeLevel: "4. Sınıf",
    bio: "İlkokul 1-4. sınıf öğrencileri için okuma anlama, zihinden matematik ve evde güvenli etkinlik rehberleri.",
    areaNames: ["İlkokul Okuma-Yazma", "4. Sınıf Matematik", "1-4. Sınıf Türkçe"],
    reputationScore: 980,
    level: 9,
  },

  // ── 2 Yayınevi (Publisher) ──────────────────────────────────────────────────
  {
    key: "pub_anadolu",
    email: "yayin@anadoluyeninesil.community.zigo.app",
    fullName: "Anadolu Yeni Nesil Yayınları",
    role: "publisher",
    organizationType: "yayinevi",
    isVerified: true,
    isPremium: true,
    city: "Ankara",
    district: "Yenimahalle",
    gradeLevel: "LGS Hazırlık",
    bio: "Aşamalı öğrenme modeline göre hazırlanmış LGS & TYT soru bankaları ve beceri temelli fasiküller.",
    areaNames: ["LGS Matematik", "LGS Türkçe", "LGS Fen Bilimleri"],
    reputationScore: 1510,
    level: 12,
  },
  {
    key: "pub_prizma",
    email: "editor@prizmaakademi.community.zigo.app",
    fullName: "Prizma Akademi Yayıncılık",
    role: "publisher",
    organizationType: "yayinevi",
    isVerified: true,
    isPremium: true,
    city: "İstanbul",
    district: "Ümraniye",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "TYT-AYT branş denemeleri, video çözümlü problem fasikülleri ve ÖSYM tarzı özgün sorular.",
    areaNames: ["TYT Matematik", "AYT Matematik", "AYT Fizik"],
    reputationScore: 1380,
    level: 12,
  },

  // ── 4 Öğrenci (Student) ─────────────────────────────────────────────────────
  {
    key: "stu_arda",
    email: "arda.yilmaz.8b@community.zigo.app",
    fullName: "Arda Yılmaz",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "İstanbul",
    district: "Kadıköy",
    gradeLevel: "8. Sınıf",
    classroom: "8-B",
    schoolName: "Göztepe Ortaokulu",
    bio: "8. sınıf LGS adayı | Hedef Kadıköy Anadolu, her gün 20 paragraf + 20 yeni nesil matematik!",
    areaNames: ["LGS Matematik", "LGS Fen Bilimleri", "LGS Türkçe"],
    reputationScore: 340,
    level: 4,
  },
  {
    key: "stu_defne",
    email: "defne.kaya.12@community.zigo.app",
    fullName: "Defne Kaya",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "Ankara",
    district: "Çankaya",
    gradeLevel: "12. Sınıf",
    classroom: "12-MF-A",
    schoolName: "Bahçelievler Anadolu Lisesi",
    bio: "YKS Sayısal 2026 | Deneme hata defteri tutarak netlerimi yükseltmeye çalışıyorum.",
    areaNames: ["YKS Matematik", "YKS Fizik", "YKS Biyoloji"],
    reputationScore: 420,
    level: 5,
  },
  {
    key: "stu_emir",
    email: "emir.sahin.11@community.zigo.app",
    fullName: "Emir Şahin",
    role: "student",
    isVerified: false,
    isPremium: false,
    city: "İzmir",
    district: "Buca",
    gradeLevel: "11. Sınıf",
    classroom: "11-EA",
    schoolName: "Buca Fen ve Sosyal Bilimler Lisesi",
    bio: "11. sınıf Eşit Ağırlık | TYT Türkçe ve Tarih tekrarları + satranç.",
    areaNames: ["TYT Türkçe", "TYT Matematik", "Satranç"],
    reputationScore: 210,
    level: 3,
  },
  {
    key: "stu_ela",
    email: "ela.celik.6a@community.zigo.app",
    fullName: "Ela Çelik",
    role: "student",
    isVerified: false,
    isPremium: true,
    city: "Konya",
    district: "Selçuklu",
    gradeLevel: "6. Sınıf",
    classroom: "6-A",
    schoolName: "Selçuklu Cumhuriyet Ortaokulu",
    bio: "6. sınıf öğrencisi | Bilim, astronomi ve Scratch ile kodlama meraklısı.",
    areaNames: ["6. Sınıf Matematik", "Ortaokul Kodlama", "Astronomi"],
    reputationScore: 260,
    level: 3,
  },

  // ── 2 Veli (Parent) ─────────────────────────────────────────────────────────
  {
    key: "par_hatice",
    email: "hatice.yilmaz.veli@community.zigo.app",
    fullName: "Hatice Yılmaz",
    role: "parent",
    isVerified: false,
    isPremium: true,
    city: "İstanbul",
    district: "Kadıköy",
    gradeLevel: "LGS Hazırlık",
    bio: "8. sınıf velisi | Çocuğumun LGS sürecinde stres yönetimi ve düzenli uyku alışkanlığına destek oluyorum.",
    areaNames: ["Veli: LGS Hazırlık Rehberi", "Veli: Sınav Dönemi Desteği", "Ebeveyn Rehberliği"],
    reputationScore: 310,
    level: 4,
  },
  {
    key: "par_hasan",
    email: "hasan.demir.veli@community.zigo.app",
    fullName: "Hasan Demir",
    role: "parent",
    isVerified: false,
    isPremium: true,
    city: "Adana",
    district: "Çukurova",
    gradeLevel: "YKS / TYT / AYT Hazırlık",
    bio: "Lise son sınıf velisi | Evde sakin çalışma ortamı ve verimli rehberlik iş birliği.",
    areaNames: ["Veli: YKS Hazırlık Rehberi", "Veli: Rehber Öğretmen İşbirliği"],
    reputationScore: 270,
    level: 3,
  },
];

// ── Realistic Research-Backed Educational Posts ───────────────────────────────
const POSTS = [
  // Discoverable Creator Posts (Teacher, Institution, Platform, Publisher)
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    title: "Yeni Nesil Matematikte 5 Adımlı Modelleme Yöntemi",
    caption:
      "LGS Matematik sorularında uzun hikayeden korkmayın! 5 adımlı altın yöntem: 1) Önce soru kökünü oku, 2) Hikayeyi cebirsel ifadeye çevir (ör. '3 katının 2 eksiği' → 3x-2), 3) Grafik/şekildeki birimleri kontrol et, 4) Modellemeden işleme geçme, 5) Şıklarla mantık kontrolü yap. #LGSMatematik #YeniNesilSoru",
    mediaType: "image",
    isReel: false,
    postType: "micro",
    targetGrade: "LGS Hazırlık",
    daysAgo: 1,
    hour: 10,
  },
  {
    authorKey: "teacher_mat_lgs",
    areaName: "LGS Matematik",
    title: "Çarpanlar ve Katlar: EBOB-EKOK Ayrımı Nasıl Yapılır?",
    caption:
      "Bütünden parçaya gidiyorsak (büyük çuvalları eşit poşetlere bölme, tarlanın etrafına eşit aralıklarla ağaç dikme) EBOB; parçadan bütüne gidiyorsak (küçük fayanslardan kare zemin yapma, nöbet/zil buluşma saatleri) EKOK kullanırız. Bugün 10 örnek soruyla pekiştirelim!",
    mediaType: "video",
    isReel: true,
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 4,
    hour: 16,
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "TYT Matematik",
    title: "TYT Problemlerde Hız Kazanmanın 3 Kuralı",
    caption:
      "TYT'nin belirleyicisi problemlerdir. Günde rastgele 50 soru yerine, süre tutarak 15 özgün problem çözüp yapamadığınız sorunun denklemini sesli anlatarak kurmak 3 haftada hızınızı %40 artırır. Önce kesir, yaş ve yüzde problemlerinde tek bilinmeyenle kurgu kurmayı oturtun.",
    mediaType: "image",
    isReel: false,
    postType: "micro",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 1,
    hour: 13,
  },
  {
    authorKey: "teacher_mat_yks",
    areaName: "AYT Matematik",
    title: "AYT Limit-Türev-İntegral Üçlüsüne Başlamadan Önce",
    caption:
      "AYT Matematikte Limit ve Türev'in temeli sağlam bir Fonksiyonlar ve Polinomlar bilgisidir. Grafikte öteleme, simetri ve teğet eğimi kavramlarını görselleştirerek çalışın. Ezber formül değil, değişim hızı mantığı sizi hatasız çözüme götürür.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "12. Sınıf",
    externalUrl: "https://tr.khanacademy.org/math/calculus-1",
    daysAgo: 5,
    hour: 18,
  },
  {
    authorKey: "teacher_turkce",
    areaName: "LGS Türkçe",
    title: "Paragrafın Şifreleri: Önce Soru Kökü, Sonra Geçiş İfadeleri",
    caption:
      "Paragraf sorularında her cümlenin altını çizmek dikkati dağıtır! Önce soru kökünü okuyun ('ulaşılamaz', 'değinilmemiştir'), ardından metindeki 'ancak, oysa, özellikle, kısacası' gibi yön değiştiren kelimeleri işaretleyin. LGS için günde 15-20, YKS için 25-30 süreli paragraf şart!",
    mediaType: "image",
    isReel: false,
    postType: "micro",
    targetGrade: "LGS Hazırlık",
    daysAgo: 2,
    hour: 9,
  },
  {
    authorKey: "teacher_turkce",
    areaName: "TYT Türkçe",
    title: "Sözel Mantık Sorularında Tablo Kurma Tekniği",
    caption:
      "Sözel mantık soruları hafıza değil, kural takip oyunudur. Sıralama, eşleştirme veya yer değiştirme sorularında kesinlikle kafadan çözmeye çalışmayın; satır-sütun matrisi çizin ve kesin verilenlerden başlayarak olasılıkları eleyin.",
    mediaType: "video",
    isReel: true,
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 6,
    hour: 15,
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    title: "Fen Deney Sorularının Anahtarı: Değişkenleri Doğru Bulmak",
    caption:
      "Deney düzeneği sorularında ilk soracağınız soru: 'İki düzenek arasında değiştirilen tek şey ne?' İşte o Bağımsız Değişken! Buna bağlı olarak ölçülen sonuç Bağımlı Değişken, sabit tutulan her şey Kontrol Edilen Değişkendir. Bir de grafiklerde gram/kilogram birim tuzağına dikkat!",
    mediaType: "image",
    isReel: false,
    postType: "micro",
    targetGrade: "8. Sınıf",
    daysAgo: 2,
    hour: 14,
  },
  {
    authorKey: "teacher_fen",
    areaName: "LGS Fen Bilimleri",
    title: "Katı Basıncını Günlük Hayatla Kavrayalım",
    caption:
      "Karda yürürken kar ayakkabısının batmaması veya bıçağın bilenince daha iyi kesmesi tamamen P = F/S (Basınç = Kuvvet / Yüzey Alanı) ilişkisidir. Yüzey alanı büyüdükçe basınç azalır. Günlük örneklerle zihninizde canlandırın!",
    mediaType: "video",
    isReel: true,
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 7,
    hour: 11,
  },
  {
    authorKey: "teacher_fizik",
    areaName: "YKS Fizik",
    title: "Fizik Grafiklerinde Eğim ve Alan Neyi Verir?",
    caption:
      "Hareket ve enerji sorularında formül ezberlemek yerine grafik dilini okuyun: Konum-zaman grafiğinin eğimi hızı, hız-zaman grafiğinin eğimi ivmeyi, altında kalan alan ise yer değiştirmeyi verir. Tüm mekanik ünitelerinde bu iki araç size yeter!",
    mediaType: "image",
    isReel: false,
    postType: "micro",
    targetGrade: "12. Sınıf",
    externalUrl: "https://ogmmateryal.eba.gov.tr",
    daysAgo: 3,
    hour: 17,
  },
  {
    authorKey: "teacher_biyoloji",
    areaName: "YKS Biyoloji",
    title: "Biyoloji Sistemlerde Unutmamayı Sağlayan Kavram Haritası",
    caption:
      "Sinir, endokrin ve dolaşım sistemlerini tek tek ezberlemek yerine birbirine bağlayan bir şema çizin: Hipotalamus → Hipofiz → Hedef bez geri bildirim (feed-back) döngüsünü kendi cümlelerinizle 1 sayfada özetleyin.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "11. Sınıf",
    daysAgo: 3,
    hour: 12,
  },
  {
    authorKey: "teacher_pdr",
    areaName: "LGS Koçluk",
    title: "Sınavda Paniklemeyi Önleyen 'Tur Atma Taktiği'",
    caption:
      "Zor bir yeni nesil soruda 1,5 dakikadan fazla takılmayın! Sorunun yanına yıldız koyup diğer soruya geçin. İlk turda yapabildiğiniz tüm soruları toplamak hem puanı garantiler hem de özgüveninizi yükselterek ikinci turda zor soruları çözmenizi kolaylaştırır.",
    mediaType: "image",
    isReel: false,
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    daysAgo: 0,
    hour: 11,
  },
  {
    authorKey: "teacher_pdr",
    areaName: "YKS Koçluk",
    title: "Deneme Sınavı Bir Sıralama Değil, Eksik Haritasıdır",
    caption:
      "Deneme çözdükten sonra sadece netinize bakıp kitapçığı kapatmayın. Yanlış veya boş bıraktığınız her sorunun altına mutlaka sebebini yazın: 'Dikkat hatası mı, kavram eksikliği mi, süre baskısı mı?' Gerçek net artışı bu analiz defterinden gelir.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 4,
    hour: 19,
  },
  {
    authorKey: "teacher_ingilizce",
    areaName: "5-8. Sınıf İngilizce",
    title: "Kelime Ezberlemek Yerine Bağlam İçinde Kullanın",
    caption:
      "İngilizce kelimeleri liste halinde Türkçe karşılığıyla ezberlemek yerine, her gün öğrendiğiniz 5 yeni kelimeyi kendi hayatınızdan 1 kısa cümle içinde yazın. 8. sınıf LGS ünitelerindeki phrasal verb ve kalıplar böyle kalıcı olur!",
    mediaType: "image",
    isReel: false,
    postType: "micro",
    targetGrade: "6. Sınıf",
    daysAgo: 5,
    hour: 14,
  },
  {
    authorKey: "inst_cankaya",
    areaName: "YKS Deneme Koçluğu",
    title: "Hafta Sonu Türkiye Geneli TYT-AYT Analiz Oturumlarımız Başlıyor",
    caption:
      "Çankaya Akademi'de bu hafta sonu TYT genel denememizin ardından branş hocalarımızla birebir 'Yanlış Soru Çözüm Masası' kuruyoruz. Amaç çok soru görmek değil, kaçan her sorunun kök nedenini kapatmak!",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 1,
    hour: 15,
  },
  {
    authorKey: "inst_kadikoy",
    areaName: "LGS Matematik",
    title: "Kadıköy'de LGS Sayısal Kampı: Görsel ve Deney Temelli Öğrenme",
    caption:
      "Matematik ve Fen Bilimlerini bir arada ele aldığımız yeni nesil kampımızda öğrencilerimiz önce deney düzeneğini kuruyor, ardından veriyi grafiğe ve cebirsel ifadeye döküyor. Kontenjan ve ders programı detayları profilimizde!",
    mediaType: "video",
    isReel: true,
    postType: "normal",
    targetGrade: "LGS Hazırlık",
    daysAgo: 2,
    hour: 16,
  },
  {
    authorKey: "inst_nilufer",
    areaName: "Ödev Koçluğu (Ortaokul)",
    title: "Ortaokulda Haftalık Ödev ve Tekrar Dengesi Nasıl Kurulur?",
    caption:
      "Okul dönüşü 45 dakikalık dinlenmenin ardından 25+5 Pomodoro tekniğiyle günlük ödevleri bitirmek, akşamın geri kalanını kitap okumaya ve aile zamanına ayırmayı sağlar. Nilüfer'deki etüt gruplarımızda bu rutini uyguluyoruz.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "8. Sınıf",
    daysAgo: 6,
    hour: 11,
  },
  {
    authorKey: "plat_soruanaliz",
    areaName: "YKS Genel Hazırlık",
    title: "2026 YKS & LGS Güncel Konu Çerçevesi ve Çalışma Planı",
    caption:
      "TYT 9-10. sınıf temel yeterliliklerini, AYT ise 11-12. sınıf derinliğini ölçer. LGS ise tamamen 8. sınıf MEB müfredatı beceri temelli sorularından oluşur. Haftalık planınızda hem yeni konu hem de geriye dönük sarmal tekrarlara mutlaka yer açın.",
    mediaType: "image",
    isReel: false,
    postType: "micro",
    targetGrade: "Hepsi (Tüm Sınıflar)",
    externalUrl: "https://www.eba.gov.tr",
    daysAgo: 1,
    hour: 11,
  },
  {
    authorKey: "plat_kodlab",
    areaName: "Kodlama ve Algoritma",
    title: "Python ile Döngüler ve Problem Çözme Mantığı",
    caption:
      "Kodlama öğrenmek sadece yazılım yazmak değil, karmaşık bir problemi küçük adımlara bölmektir! Bu hafta lise ve ortaokul gruplarımız için 'for' ve 'while' döngüleriyle sayı tahmin oyunu algoritmasını paylaştık.",
    mediaType: "video",
    isReel: true,
    postType: "micro",
    targetGrade: "10. Sınıf",
    daysAgo: 3,
    hour: 15,
  },
  {
    authorKey: "plat_ilkokul",
    areaName: "İlkokul Okuma-Yazma",
    title: "İlkokulda Okuma Anlama Hızını Artıran 10 Dakikalık Aile Oyunu",
    caption:
      "Çocuğunuzla günde 10 dakika sesli okuma yaptıktan sonra 'Sence hikayenin kahramanı bundan sonra ne yapacak?' diye sorun. Tahmin yürütme soruları okuduğunu anlama ve yaratıcı düşünme becerisini hızla geliştirir.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "4. Sınıf",
    daysAgo: 4,
    hour: 10,
  },
  {
    authorKey: "pub_anadolu",
    areaName: "LGS Matematik",
    title: "Aşamalı Kaynak Kullanımı: Önce Temel, Sonra Yeni Nesil",
    caption:
      "Bir konuyu öğrenir öğrenmez doğrudan en zor yeni nesil soru bankasına geçmek motivasyonu kırar. Önce 'Konu Pekiştirme' testleriyle işlem akıcılığı kazanın, ardından 'Beceri Temelli' sorularla yorum gücünüzü test edin.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "LGS Hazırlık",
    daysAgo: 2,
    hour: 13,
  },
  {
    authorKey: "pub_prizma",
    areaName: "TYT Matematik",
    title: "25'li TYT Paragraf ve Problem Karma Deneme Yaklaşımı",
    caption:
      "Sınav süresini yönetmenin yolu gerçek sınav temposunu evde yaşamaktan geçer. 25 paragraf + 15 problem karma setlerini 45 dakikada çözerek zihinsel dayanıklılığınızı artırabilirsiniz.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    daysAgo: 5,
    hour: 12,
  },

  // Private / Followers-Only Student & Parent Posts (NEVER in Explore!)
  {
    authorKey: "stu_arda",
    areaName: "LGS Matematik",
    title: "Bugünkü LGS deneme analizim",
    caption:
      "Bugün matematikten 17 doğru 2 yanlış yaptım, ikisi de birim çevirme dikkat hatasıymış. Hata defterime not aldım, yarın 15 yeni nesil karekök sorusuyla devam!",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "8. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 1,
    hour: 19,
  },
  {
    authorKey: "stu_defne",
    areaName: "YKS Fizik",
    title: "AYT Elektrik ve Manyetizma tekrarları",
    caption:
      "Caner hocanın grafik özetinden sonra hız-zaman ve enerji sorularında sürem yarı yarıya düştü. Bugün 2 Pomodoro biyoloji + 1 TYT matematik denemesi hedefim var.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "12. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 2,
    hour: 20,
  },
  {
    authorKey: "stu_ela",
    areaName: "Ortaokul Kodlama",
    title: "İlk algoritma ödevimi tamamladım!",
    caption:
      "6. sınıf kodlama dersinde kendi çarpım tablosu alıştırma oyunumu yaptım. Sıradaki hedefim Zigo'daki matematik oyununda rekorumu kırmak!",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "6. Sınıf",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 3,
    hour: 17,
  },
  {
    authorKey: "par_hatice",
    areaName: "Veli: LGS Hazırlık Rehberi",
    title: "LGS sürecinde evdeki uyku ve ekran dengesi",
    caption:
      "Rehber öğretmenimizin önerisiyle hafta içi telefon ve ekran saatini 21:00'da bitirmeye başladık. Sabahları çok daha dinç uyanıyor, kıyaslama yapmadan sadece kendi gelişimini takip ediyoruz.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "LGS Hazırlık",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 2,
    hour: 21,
  },
  {
    authorKey: "par_hasan",
    areaName: "Veli: YKS Hazırlık Rehberi",
    title: "Evde sessiz çalışma ortamı",
    caption:
      "YKS senesinde veli olarak en büyük desteğimiz sakin kalmak ve çocuğumuza güvendiğimizi hissettirmekmiş. Öğretmenlerimizle düzenli iletişimde kalmak çok rahatlattı.",
    mediaType: "image",
    isReel: false,
    postType: "normal",
    targetGrade: "YKS / TYT / AYT Hazırlık",
    isDiscoverable: false,
    followersOnly: true,
    targetAudience: "followers",
    daysAgo: 4,
    hour: 20,
  },
];

// ── Realistic Comments ────────────────────────────────────────────────────────
const COMMENTS = [
  {
    postTitlePrefix: "Yeni Nesil Matematikte 5 Adımlı",
    authorKey: "stu_arda",
    content: "Hocam özellikle 4. adım benim çok işime yaradı, hemen işleme dalınca hep işaret hatası yapıyordum. Teşekkürler!",
  },
  {
    postTitlePrefix: "Yeni Nesil Matematikte 5 Adımlı",
    authorKey: "par_hatice",
    content: "Çok faydalı bir özet olmuş Elif hocam, oğlumla birlikte madde madde uyguluyoruz.",
  },
  {
    postTitlePrefix: "TYT Problemlerde Hız Kazanmanın",
    authorKey: "stu_defne",
    content: "Sesli kurgu kurma yöntemini deneyeceğim hocam, 15 süreli problem rutini çok mantıklı.",
  },
  {
    postTitlePrefix: "Paragrafın Şifreleri:",
    authorKey: "stu_emir",
    content: "Geçiş ifadelerinin altını çizmek gerçekten paragrafı çok hızlandırıyor, elinize sağlık hocam.",
  },
  {
    postTitlePrefix: "Sınavda Paniklemeyi Önleyen",
    authorKey: "stu_defne",
    content: "Tur atma taktiği geçen haftaki denemede 4 net birden kazandırdı, kesinlikle panik olmuyor insan.",
  },
  {
    postTitlePrefix: "Deneme Sınavı Bir Sıralama Değil",
    authorKey: "par_hasan",
    content: "Çok kıymetli bir bakış açısı Deniz hocam, net sayısından ziyade yanlış nedenine odaklanmak gerekiyor.",
  },
  {
    postTitlePrefix: "Aşamalı Kaynak Kullanımı:",
    authorKey: "teacher_mat_lgs",
    content: "Kesinlikle katılıyorum, temel işlem akıcılığı oturmadan doğrudan yeni nesle geçmek öğrencide gereksiz kaygı yaratıyor.",
  },
  {
    postTitlePrefix: "Fen Deney Sorularının Anahtarı:",
    authorKey: "stu_arda",
    content: "Birim tuzağına geçen denemede düşmüştüm, artık eksen birimlerini yuvarlak içine alıyorum!",
  },
];

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL ?? process.env.SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceRoleKey) {
    throw new Error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY.");
  }

  const sb = createClient(supabaseUrl, serviceRoleKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  console.log(`Connected to ${supabaseUrl}`);

  // 1. Load education areas
  const { data: areas, error: areasErr } = await sb
    .from("education_areas")
    .select("id, area_name");
  if (areasErr || !areas?.length) {
    throw new Error(`Could not load education_areas: ${areasErr?.message}`);
  }
  const areaByName = new Map(areas.map((a) => [a.area_name, a.id]));
  const fallbackAreaId = areas[0].id;

  // 2. Load existing auth users
  const { data: authListRes, error: authListErr } = await sb.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  if (authListErr) throw authListErr;
  const authByEmail = new Map(
    (authListRes.users ?? []).map((u) => [u.email?.toLowerCase(), u]),
  );

  // 3. Upsert realistic profiles
  const userIdsByKey = new Map();
  let usersCreated = 0;
  let usersUpdated = 0;

  for (const p of PROFILES) {
    const email = p.email.toLowerCase();
    const existingAuth = authByEmail.get(email);
    let userId = existingAuth?.id;

    if (!userId) {
      const { data: created, error: createErr } = await sb.auth.admin.createUser({
        email,
        password: PASSWORD,
        email_confirm: true,
        user_metadata: {
          full_name: p.fullName,
          role: p.role === "teacher" || p.role === "parent" || p.role === "student" ? p.role : "teacher",
          city: p.city,
          ...(p.organizationType ? { organization_type: p.organizationType } : {}),
        },
      });
      if (createErr || !created?.user) {
        console.error(`Failed creating auth user ${email}:`, createErr?.message);
        continue;
      }
      userId = created.user.id;
      usersCreated++;
    } else {
      usersUpdated++;
    }

    userIdsByKey.set(p.key, userId);

    // Map organization roles to live DB `user_role` enum ("platform") while preserving `organization_type`
    const dbRole =
      p.role === "education_institution" ||
      p.role === "education_platform" ||
      p.role === "publisher"
        ? "platform"
        : p.role;
    const boundedReputation = Math.min(99, Math.max(10, Math.round(p.reputationScore / 18)));

    // Update public.users with full realistic profile details
    const { error: userUpdateErr } = await sb.from("users").upsert(
      {
        id: userId,
        email,
        full_name: p.fullName,
        role: dbRole,
        organization_type: p.organizationType ?? null,
        city: p.city,
        district: p.district,
        school_name: p.schoolName ?? null,
        grade_level: p.gradeLevel ?? null,
        classroom: p.classroom ?? null,
        bio: p.bio,
        is_verified: p.isVerified,
        is_premium: p.isPremium,
        role_selection_completed: true,
        account_status: "active",
        reputation_score: boundedReputation,
        level: p.level,
        total_points: p.reputationScore * 2,
      },
      { onConflict: "id" },
    );

    if (userUpdateErr) {
      console.error(`Failed updating public.users for ${email}:`, userUpdateErr.message);
    }

    // Ensure Zigo Plus subscription record for Plus users so DB triggers recognize entitlement
    if (p.isPremium) {
      const { data: existingSub } = await sb
        .from("user_subscriptions")
        .select("id")
        .eq("user_id", userId)
        .maybeSingle();

      if (!existingSub) {
        await sb.from("user_subscriptions").insert({
          user_id: userId,
          tier: "zigo_plus",
          current_period_end: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString(),
        });
      }
    }

    // Sync user_interests
    const areaIds = (p.areaNames ?? [])
      .map((name) => areaByName.get(name))
      .filter(Boolean);
    if (areaIds.length > 0) {
      await sb.from("user_interests").delete().eq("user_id", userId);
      await sb.from("user_interests").insert(
        areaIds.map((areaId) => ({ user_id: userId, area_id: areaId })),
      );
    }
  }

  console.log(`Profiles ready: ${usersCreated} created, ${usersUpdated} existing (${userIdsByKey.size} total).`);

  // 4. Insert realistic posts (idempotent by author_id + title)
  const postIdsByTitlePrefix = new Map();
  let postsCreated = 0;

  for (const post of POSTS) {
    const authorId = userIdsByKey.get(post.authorKey);
    const authorProfile = PROFILES.find((p) => p.key === post.authorKey);
    if (!authorId || !authorProfile) continue;

    const { data: existingPost } = await sb
      .from("social_posts")
      .select("id")
      .eq("author_id", authorId)
      .eq("title", post.title)
      .maybeSingle();

    if (existingPost) {
      postIdsByTitlePrefix.set(post.title, existingPost.id);
      continue;
    }

    const areaId = areaByName.get(post.areaName) ?? fallbackAreaId;
    const isStudentOrParent =
      authorProfile.role === "student" || authorProfile.role === "parent";

    const { data: insertedPost, error: postErr } = await sb
      .from("social_posts")
      .insert({
        author_id: authorId,
        area_id: areaId,
        title: post.title,
        caption: post.caption,
        media_url: null,
        media_type: post.mediaType,
        is_reel: post.isReel,
        post_type: post.postType,
        target_grade: post.targetGrade,
        city: authorProfile.city,
        district: authorProfile.district,
        external_url: post.externalUrl ?? null,
        is_discoverable: isStudentOrParent ? false : (post.isDiscoverable ?? true),
        followers_only: isStudentOrParent ? true : (post.followersOnly ?? false),
        target_audience: isStudentOrParent ? "followers" : (post.targetAudience ?? "all"),
        created_at: daysAgo(post.daysAgo, post.hour),
      })
      .select("id")
      .single();

    if (postErr) {
      console.error(`Failed inserting post "${post.title}":`, postErr.message);
      continue;
    }

    postsCreated++;
    postIdsByTitlePrefix.set(post.title, insertedPost.id);
  }

  console.log(`Posts ready: ${postsCreated} created (${postIdsByTitlePrefix.size} tracked).`);

  // 5. Seed realistic follow graph (students/parents follow creators; mutual follows among peers)
  const creatorKeys = PROFILES.filter((p) =>
    ["teacher", "education_institution", "education_platform", "publisher"].includes(p.role),
  ).map((p) => p.key);
  const studentParentKeys = PROFILES.filter((p) =>
    ["student", "parent"].includes(p.role),
  ).map((p) => p.key);

  const followPairs = [];
  for (const spKey of studentParentKeys) {
    for (const cKey of creatorKeys.slice(0, 10)) {
      followPairs.push([spKey, cKey]);
    }
  }
  // Mutual follows among students & parents so their private posts appear in each other's home feed
  for (let i = 0; i < studentParentKeys.length; i++) {
    for (let j = 0; j < studentParentKeys.length; j++) {
      if (i !== j) followPairs.push([studentParentKeys[i], studentParentKeys[j]]);
    }
  }
  // Teachers also follow institutions/platforms/publishers
  for (const tKey of creatorKeys.slice(0, 8)) {
    for (const orgKey of creatorKeys.slice(8)) {
      followPairs.push([tKey, orgKey]);
    }
  }

  let followsAdded = 0;
  for (const [fKey, tKey] of followPairs) {
    const followerId = userIdsByKey.get(fKey);
    const followingId = userIdsByKey.get(tKey);
    if (!followerId || !followingId || followerId === followingId) continue;

    const { error: followErr } = await sb.from("follows").upsert(
      { follower_id: followerId, following_id: followingId },
      { onConflict: "follower_id,following_id", ignoreDuplicates: true },
    );
    if (!followErr) followsAdded++;
  }

  // Also have existing platform admins follow top creators so admin home feed is rich
  const { data: admins } = await sb.from("platform_admins").select("user_id");
  for (const admin of admins ?? []) {
    for (const cKey of creatorKeys.slice(0, 8)) {
      const targetId = userIdsByKey.get(cKey);
      if (targetId && admin.user_id !== targetId) {
        await sb.from("follows").upsert(
          { follower_id: admin.user_id, following_id: targetId },
          { onConflict: "follower_id,following_id", ignoreDuplicates: true },
        );
      }
    }
  }

  console.log(`Follows synced (${followsAdded} community edges processed).`);

  // 6. Seed realistic likes on discoverable posts
  const allCommunityIds = [...userIdsByKey.values()];
  let likesAdded = 0;
  for (const [title, postId] of postIdsByTitlePrefix.entries()) {
    const postDef = POSTS.find((p) => p.title === title);
    if (!postDef || postDef.isDiscoverable === false) continue;

    // Give each discoverable post 6–12 deterministic likes
    const likeCountTarget = 6 + (title.length % 7);
    for (let i = 0; i < Math.min(likeCountTarget, allCommunityIds.length); i++) {
      const likerId = allCommunityIds[(i * 3 + title.length) % allCommunityIds.length];
      const { error: likeErr } = await sb.from("post_likes").upsert(
        { post_id: postId, user_id: likerId },
        { onConflict: "post_id,user_id", ignoreDuplicates: true },
      );
      if (!likeErr) likesAdded++;
    }
  }
  console.log(`Likes synced (${likesAdded} processed).`);

  // 7. Seed realistic approved comments
  let commentsAdded = 0;
  for (const c of COMMENTS) {
    const commenterId = userIdsByKey.get(c.authorKey);
    if (!commenterId) continue;

    const matchedEntry = [...postIdsByTitlePrefix.entries()].find(([title]) =>
      title.startsWith(c.postTitlePrefix),
    );
    if (!matchedEntry) continue;
    const [, postId] = matchedEntry;

    const { data: existingComment } = await sb
      .from("post_comments")
      .select("id")
      .eq("post_id", postId)
      .eq("user_id", commenterId)
      .eq("content", c.content)
      .maybeSingle();

    if (existingComment) continue;

    const { error: commentErr } = await sb.from("post_comments").insert({
      post_id: postId,
      user_id: commenterId,
      content: c.content,
      moderation_status: "approved",
    });
    if (!commentErr) commentsAdded++;
  }
  console.log(`Comments added: ${commentsAdded}.`);
  console.log("DONE seeding realistic Zigo community.");
}

main().catch((err) => {
  console.error("Seed error:", err);
  process.exit(1);
});
