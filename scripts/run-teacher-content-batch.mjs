import { createClient } from "@supabase/supabase-js";

const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const SERVICE_ROLE_KEY = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!SUPABASE_URL || !SERVICE_ROLE_KEY) {
  console.error("Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY");
  process.exit(1);
}

const supabase = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { autoRefreshToken: false, persistSession: false },
});

const BATCH_SCENARIOS = [
  {
    email: "caner.ozkan.fizik@community.zigo.app",
    areaId: 40,
    targetGrade: "10. Sınıf",
    quizTitle: "10. Sınıf Fizik · Elektrik Devreleri & Basınç Yazılı Quizi",
    quizDescription: "10. sınıf Fizik 1. dönem yazılıları için Ohm yasası, güç ve kaldırma kuvveti soruları.",
    questions: [
      {
        text: "6 Ω ve 3 Ω'luk iki direnç birbirine paralel bağlanırsa eşdeğer direnç kaç Ω olur?",
        options: ["1 Ω", "2 Ω", "4,5 Ω", "9 Ω", "18 Ω"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Paralel eşdeğer direnç: (6 × 3) / (6 + 3) = 18 / 9 = 2 Ω.",
      },
      {
        text: "24 V'luk bir üretece bağlı 6 Ω'luk devreden geçen ana kol akımı kaç amperdir?",
        options: ["2 A", "3 A", "4 A", "6 A", "12 A"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Ohm yasasından I = V / R = 24 / 6 = 4 A.",
      },
      {
        text: "Torricelli deneyinde cıva yerine yoğunluğu daha küçük bir sıvı kullanılsaydı borudaki sıvı yüksekliği nasıl değişirdi?",
        options: ["Azalırdı", "Artardı", "Değişmezdi", "Sıfır olurdu", "Önce azalır sonra artardı"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "P₀ = h · d · g olduğundan yoğunluk küçülünce dengelemek için yükseklik (h) artar.",
      },
    ],
    postTitle: "10. Sınıf Fizik Yazılı Provası: Elektrik & Kaldırma Kuvveti",
    postCaption: "Yazılıda en çok puan getiren elektrik devreleri ve basınç sorularını 3 soruluk mini quizde topladım. Adım adım açık uçlu çözüm için /quizzes/written sayfasını da deneyin!",
  },
  {
    email: "burak.ertas.kimya@community.zigo.app",
    areaId: 42,
    targetGrade: "11. Sınıf",
    quizTitle: "11. Sınıf Kimya · Atom, Gazlar & Yükseltgenme Quizi",
    quizDescription: "Modern atom teorisi, ideal gaz yasası ve yükseltgenme basamakları hızlı tekrar testi.",
    questions: [
      {
        text: "Atom numarası 24 olan Krom (₂₄Cr) atomunun elektron dizilimi aşağıdakilerden hangisiyle biter?",
        options: ["4s² 3d⁴", "4s¹ 3d⁵", "4s² 3d⁶", "4s¹ 3d⁴", "3d⁶"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "Küresel simetri kararlılığı nedeniyle Cr dizilimi 4s¹ 3d⁵ ile biter.",
      },
      {
        text: "Aynı sıcaklıkta CH₄ (M=16) gazının difüzyon hızının SO₂ (M=64) gazına oranı kaçtır?",
        options: ["1/2", "1", "2", "4", "16"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "v_CH₄ / v_SO₂ = √(64/16) = √4 = 2.",
      },
      {
        text: "KMnO₄ bileşiğindeki Mn elementinin yükseltgenme basamağı kaçtır? (K:+1, O:-2)",
        options: ["+2", "+4", "+5", "+6", "+7"],
        correctIndex: 4,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "(+1) + Mn + 4(-2) = 0 ⇒ Mn = +7.",
      },
    ],
    postTitle: "11. Sınıf Kimya 1. Dönem Yazılı: Atom & Gazlar Özeti",
    postCaption: "₂₄Cr istisnası, Graham difüzyon yasası ve yükseltgenme basamakları yazılılarda banko çıkar. 3 soruluk Kimya quizim Quiz Arena'da yayında!",
  },
  {
    email: "selin.tunc.bio@community.zigo.app",
    areaId: 43,
    targetGrade: "YKS / TYT / AYT Hazırlık",
    quizTitle: "TYT Biyoloji · Hücre, Organeller & Enzimler Quizi",
    quizDescription: "Hücre organelleri ve enzimlerin çalışma prensiplerini ölçen 3 soruluk hızlı quiz.",
    questions: [
      {
        text: "Aşağıdaki organellerden hangisi protein sentezinden sorumludur?",
        options: ["Lizozom", "Ribozom", "Golgi aygıtı", "Koful", "Sentrozom"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Ribozom tüm canlı hücrelerde bulunan ve protein sentezleyen zarsız organeldir.",
      },
      {
        text: "Mitokondri organelinin temel görevi aşağıdakilerden hangisidir?",
        options: ["Fotosentez yapmak", "ATP (enerji) üretmek", "Su depolamak", "Yağ sentezi yapmak", "Salgı paketlemek"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Mitokondri oksijenli solunumla hücrenin ATP ihtiyacını karşılar.",
      },
      {
        text: "Enzimlerin yapısı büyük ölçüde hangi organik molekülden oluşur?",
        options: ["Vitamin", "Protein", "Nişasta", "Glikoz", "Kolesterol"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Enzimler protein yapılı biyolojik katalizörlerdir.",
      },
    ],
    postTitle: "TYT Biyoloji: Hücre Organellerini 1 Dakikada Kontrol Et",
    postCaption: "Yazılılarda ve TYT'de kaçırmamanız gereken 3 temel hücre sorusunu Quiz Arena'da yayınladım. Yanlış yaptığınız kavramı yorumlarda yazın, özet kartı paylaşayım!",
  },
  {
    email: "elif.karahan.mat@community.zigo.app",
    areaId: 24,
    targetGrade: "8. Sınıf (LGS)",
    quizTitle: "8. Sınıf LGS Matematik · EBOB-EKOK & Kareköklü İfadeler",
    quizDescription: "8. sınıf 1. dönem yazılıları için en çok çıkan EBOB-EKOK ve karekök soruları.",
    questions: [
      {
        text: "EBOB(48, 60) değeri aşağıdakilerden hangisidir?",
        options: ["6", "8", "12", "24"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "48 = 2⁴·3, 60 = 2²·3·5 ⇒ EBOB = 2²·3 = 12.",
      },
      {
        text: "√115 sayısı hangi iki ardışık doğal sayı arasındadır?",
        options: ["9 ile 10", "10 ile 11", "11 ile 12", "12 ile 13"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "√100 = 10 ve √121 = 11 olduğundan √115 sayısı 10 ile 11 arasındadır.",
      },
      {
        text: "2⁻³ + 4⁻¹ işleminin sonucu kaçtır?",
        options: ["1/8", "1/4", "3/8", "1/2"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "1/8 + 1/4 = 1/8 + 2/8 = 3/8.",
      },
    ],
    postTitle: "LGS Matematik: EBOB-EKOK ve Karekök Mini Yazılı Quizi",
    postCaption: "8. sınıf 1. dönem 2. yazılı öncesi mutlaka çözülmesi gereken 3 temel soruyu Quiz Arena'da açtım. Uzun açık uçlu yazılı provası için /quizzes/written ekranına geçebilirsiniz!",
  },
  {
    email: "elif.karahan.mat@community.zigo.app",
    areaId: 25,
    targetGrade: "6. Sınıf",
    quizTitle: "6. Sınıf Matematik · İşlem Önceliği, Bölünebilme & Kümeler",
    quizDescription: "6. sınıf yazılı hazırlığı için temel dört işlem, 3 ile bölünebilme ve küme soruları.",
    questions: [
      {
        text: "24 ÷ (2³ - 4) + 3 × 5 işleminin sonucu kaçtır?",
        options: ["17", "19", "21", "25"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Parantez: 8-4=4; 24÷4=6; 3×5=15; 6+15=21.",
      },
      {
        text: "A = {'MATEMATİK' sözcüğünün harfleri} kümesinin eleman sayısı s(A) kaçtır?",
        options: ["5", "6", "7", "9"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "A = {M, A, T, E, İ, K} olduğundan 6 elemanlıdır.",
      },
      {
        text: "Bir yolun önce 2/5'ini sonra 1/4'ünü yürüyen öğrencinin geriye yolun kaçta kaçı kalır?",
        options: ["7/20", "13/20", "3/9", "1/2"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "8/20 + 5/20 = 13/20 gidildi. Geriye 1 - 13/20 = 7/20 kalır.",
      },
    ],
    postTitle: "6. Sınıf Matematik 1. Dönem Yazılı Çalışma Quizi",
    postCaption: "İşlem önceliği, kümeler ve kesirler konularından 3 soruluk yazılı tekrar quizi yayında! Açık uçlu çözüm pratiği için /quizzes/written sayfasına göz atın.",
  },
  {
    email: "ayse.kilic.edeb@community.zigo.app",
    areaId: 44,
    targetGrade: "YKS / TYT / AYT Hazırlık",
    quizTitle: "AYT Edebiyat · Şiir Bilgisi & Divan Edebiyatı Quizi",
    quizDescription: "Edebi sanatlar, nazım biçimleri ve Divan şairleri hakkında 3 kritik soru.",
    questions: [
      {
        text: "Aşağıdakilerden hangisi Divan edebiyatında en çok kullanılan nazım biçimlerinden biridir?",
        options: ["Koşma", "Türkü", "Gazel", "Mani", "Varsağı"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Gazel, Divan edebiyatının en yaygın beyit nazım biçimidir.",
      },
      {
        text: "'Leylâ vü Mecnûn' mesnevisinin ünlü Divan şairi kimdir?",
        options: ["Fuzûlî", "Bâkî", "Nedîm", "Şeyh Gâlib", "Nef'î"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Leylâ vü Mecnûn mesnevisi Fuzûlî'ye aittir.",
      },
      {
        text: "Bir dizede insan dışındaki varlıklara insana özgü nitelikler verme sanatına ne denir?",
        options: ["Teşbih", "Teşhis", "Tenasüp", "Tevriye", "Telmih"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Kişileştirme sanatı 'teşhis' olarak adlandırılır.",
      },
    ],
    postTitle: "AYT Edebiyat: Şiir & Divan Edebiyatı Hızlı Tekrar",
    postCaption: "Fuzûlî, gazel ve teşhis gibi temel AYT Edebiyat başlıklarını pekiştiren 3 soruluk yeni quizim Quiz Arena'da!",
  },
  {
    email: "serkan.polat.tarih@community.zigo.app",
    areaId: 45,
    targetGrade: "10. Sınıf",
    quizTitle: "10. Sınıf Tarih · Beylikten Devlete Osmanlı Quizi",
    quizDescription: "Osmanlı kuruluş dönemi, İskân politikası, Tımar sistemi ve Ankara Savaşı soruları.",
    questions: [
      {
        text: "1402 Ankara Savaşı'nın ardından Osmanlı'da başlayan 11 yıllık taht kavgası dönemine ne ad verilir?",
        options: ["Lale Devri", "Fetret Devri", "Tanzimat Dönemi", "Duraklama Dönemi", "Islahat Dönemi"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Ankara Savaşı sonrası 1402–1413 yılları arası Fetret Devri'dir.",
      },
      {
        text: "Osmanlı'da devlet hazinesinden para çıkmadan atlı asker yetiştirilmesini sağlayan sistem hangisidir?",
        options: ["Devşirme sistemi", "Tımar sistemi", "İltizam sistemi", "Millet sistemi", "Sancak sistemi"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Tımar sistemiyle Tımarlı Sipahi ordusu ve tarımsal süreklilik sağlanmıştır.",
      },
      {
        text: "Osmanlı'nın Rumeli'de fethettiği yerleri Türkleştirmek için uyguladığı yerleştirme politikasının adı nedir?",
        options: ["İstimalet", "İskân", "Gaza", "Cihat", "Mütesellimlik"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "İskân politikası, fethedilen topraklarda kalıcılığı sağlamayı amaçlar.",
      },
    ],
    postTitle: "10. Sınıf Tarih Yazılı Notları & 3 Soruluk Mini Quiz",
    postCaption: "Fetret Devri, Tımar ve İskân politikası yazılılarda en çok sorulan başlıklardır. Quiz Arena'da hemen deneyin, açık uçlu prova için /quizzes/written sayfasına geçin!",
  },
  {
    email: "melis.korkmaz.eng@community.zigo.app",
    areaId: 30,
    targetGrade: "8. Sınıf (LGS)",
    quizTitle: "8. Sınıf İngilizce · Friendship & Teen Life Yazılı Quizi",
    quizDescription: "LGS İngilizce ilk 3 ünite kelime ve kalıp tekrarı.",
    questions: [
      {
        text: "A true friend never tells lies. He/She is always ____.",
        options: ["honest", "rude", "selfish", "lazy"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "'never tells lies' (asla yalan söylemez) → honest (dürüst).",
      },
      {
        text: "I prefer ____ sci-fi books to watching TV.",
        options: ["read", "reads", "reading", "to reading"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "'prefer V-ing to V-ing' kalıbı kullanılır.",
      },
      {
        text: "Which word is a sequencing word used in cooking recipes?",
        options: ["Because", "Finally", "Always", "Never"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "First, Next, Then, Finally yemek tariflerinde sıralama bağlaçlarıdır.",
      },
    ],
    postTitle: "8. Sınıf İngilizce 1. Dönem Yazılı: Friendship & Teen Life",
    postCaption: "Kısa ama etkili 3 soruluk İngilizce quizim Quiz Arena'da! Açık uçlu İngilizce yazılı provasını /quizzes/written sayfasında çözebilirsiniz.",
  },
  {
    email: "pelin.eren.felsefe@community.zigo.app",
    areaId: 47,
    targetGrade: "YKS / TYT / AYT Hazırlık",
    quizTitle: "YKS Felsefe · Bilgi Felsefesi & Varlık Akımları",
    quizDescription: "Rasyonalizm, empirizm ve temel felsefe kavramlarını ölçen mini quiz.",
    questions: [
      {
        text: "Bilginin temel kaynağının yalnızca 'akıl' olduğunu savunan felsefi akım hangisidir?",
        options: ["Empirizm", "Rasyonalizm", "Pragmatizm", "Kritisizm", "Pozitivizm"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Rasyonalizm (akılcılık) doğru bilginin akıl yoluyla elde edildiğini savunur.",
      },
      {
        text: "İnsan zihnini doğuştan 'boş bir levha (tabula rasa)' olarak niteleyen düşünür kimdir?",
        options: ["Descartes", "Platon", "John Locke", "Aristoteles", "Kant"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "John Locke empirizmin temsilcisidir ve tabula rasa kavramıyla bilinir.",
      },
      {
        text: "Doğruluğun ölçütünü 'fayda ve işe yararlık' olarak gören akım hangisidir?",
        options: ["Pragmatizm", "Nihilizm", "Sofizm", "Septisizm", "İdealizm"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Pragmatizm (faydacılık) işe yarayan bilginin doğru olduğunu savunur.",
      },
    ],
    postTitle: "TYT Felsefe: 3 Temel Akımı Karıştırmadan Çöz!",
    postCaption: "Rasyonalizm, empirizm ve pragmatizm arasındaki farkı tek seferde oturtmak için yeni quizimi Quiz Arena'da çözebilirsiniz.",
  },
  {
    email: "emre.yaman.kod@community.zigo.app",
    areaId: 37,
    targetGrade: "5-8. Sınıf",
    quizTitle: "Algoritma & Kodlama · Temel Mantık Mini Quizi",
    quizDescription: "Döngüler, koşullar ve algoritma adımlarını test eden eğlenceli 3 soru.",
    questions: [
      {
        text: "Belirli bir problemi çözmek için izlenen sıralı ve sonlu adımlar bütününe ne denir?",
        options: ["Değişken", "Algoritma", "Döngü", "Piksel"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Algoritma, bir problemin çözüm basamaklarının sıralı tanımıdır.",
      },
      {
        text: "Bir komut bloğunun belirli bir sayıda tekrarlanmasını sağlayan yapı hangisidir?",
        options: ["Döngü (Loop)", "Yorum satırı", "Hata ayıklama", "Sabit"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Döngüler (for, while) tekrarlı işlemleri kısaltır.",
      },
      {
        text: "Karar vermemizi sağlayan 'EĞER ... DEĞİLSE' yapısı programlamada ne olarak adlandırılır?",
        options: ["Koşul (If-Else)", "Veri tabanı", "Dizi", "Arayüz"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Koşul ifadeleri programın farklı yollar izlemesini sağlar.",
      },
    ],
    postTitle: "Kodlamaya Giriş: 3 Soruluk Algoritma Quizi",
    postCaption: "Ortaokul ve lise kodlama kulüpleri için hızlı bir algoritma ısınma testi hazırladım. Quiz Arena'da hemen deneyin!",
  },
  {
    email: "hakan.uzun.de@community.zigo.app",
    areaId: 50,
    targetGrade: "9-12. Sınıf",
    quizTitle: "Temel Almanca · Günlük İfadeler & Artikeller Quizi",
    quizDescription: "Almancaya giriş yapan öğrenciler için selamlaşma ve artikel testi.",
    questions: [
      {
        text: "Almancada 'Günaydın' anlamına gelen ifade hangisidir?",
        options: ["Gute Nacht", "Guten Morgen", "Auf Wiedersehen", "Danke schön"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Guten Morgen = Günaydın.",
      },
      {
        text: "'Buch' (kitap) kelimesinin Almanca belirteç artikeli nedir?",
        options: ["der", "die", "das", "den"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Doğru kullanım: das Buch.",
      },
      {
        text: "'Wie heißt du?' sorusunun Türkçe karşılığı nedir?",
        options: ["Nasılsın?", "Nerelisin?", "Adın ne?", "Kaç yaşındasın?"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Wie heißt du? = Adın ne?",
      },
    ],
    postTitle: "Almanca Yazılı Hazırlık: 3 Temel Soru Yayında",
    postCaption: "Selamlaşma kalıpları ve temel artikellerle Almanca 1. dönem tekrarına hızlı bir başlangıç yapalım!",
  },
  {
    email: "dilara.san.muzik@community.zigo.app",
    areaId: 35,
    targetGrade: "5-8. Sınıf",
    quizTitle: "Temel Müzik Bilgisi · Notalar ve Ritim Quizi",
    quizDescription: "Temel nota değerleri, porte ve tempo bilgisi mini quizi.",
    questions: [
      {
        text: "Notaların üzerine yazıldığı 5 yatay çizgi ve 4 aralıktan oluşan düzene ne ad verilir?",
        options: ["Porte (Dizek)", "Oktav", "Akor", "Tempo"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Porte (dizek), 5 çizgi ve 4 aralıktan oluşur.",
      },
      {
        text: "Birlik nota toplam kaç vuruş sürer?",
        options: ["1", "2", "3", "4"],
        correctIndex: 3,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Birlik nota 4 vuruş değerindedir.",
      },
      {
        text: "Sol anahtarı hangi notanın yerini göstermekle başlar?",
        options: ["Do", "Re", "Sol", "La"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Sol anahtarı dizeğin ikinci çizgisinde Sol notasını gösterir.",
      },
    ],
    postTitle: "Müzik Dersi: Porte & Nota Değerleri Mini Quizi",
    postCaption: "Müzik teorisi temellerini 1 dakikada hatırlamak isteyenler için 3 soruluk yeni quizim Quiz Arena'da!",
  },
  {
    email: "sinan.acar.kpss@community.zigo.app",
    areaId: 65,
    targetGrade: "YKS / TYT / AYT Hazırlık",
    quizTitle: "Sayısal & Sözel Mantık · Hızlı Problem Çözme Quizi",
    quizDescription: "Hızlı okuma, örüntü ve oran-orantı becerilerini ölçen 3 soru.",
    questions: [
      {
        text: "2, 6, 18, 54, ... örüntüsünün bir sonraki sayısı kaçtır?",
        options: ["108", "144", "162", "216"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Her terim 3 ile çarpılmaktadır: 54 × 3 = 162.",
      },
      {
        text: "4 işçi bir işi 12 günde bitiriyorsa, aynı hızda 6 işçi bu işi kaç günde bitirir?",
        options: ["6", "8", "9", "18"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Ters orantı: 4 × 12 = 6 × x ⇒ x = 8 gün.",
      },
      {
        text: "Bir sayının %20'si 30 ise bu sayının tamamı kaçtır?",
        options: ["100", "120", "150", "180"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "0,2 × x = 30 ⇒ x = 150.",
      },
    ],
    postTitle: "Problem & Mantık Hız Testi Yayında!",
    postCaption: "Sınavda zaman kazanmak için örüntü, ters orantı ve yüzde sorularından 3 hızlı alıştırmayı Quiz Arena'da çözün!",
  },
  {
    email: "kerem.demirci.yks@community.zigo.app",
    areaId: 41,
    targetGrade: "12. Sınıf (YKS)",
    quizTitle: "12. Sınıf AYT Matematik · Logaritma & Diziler Yazılı Quizi",
    quizDescription: "12. sınıf 1. dönem yazılıları için logaritma denklemleri ve aritmetik/geometrik diziler.",
    questions: [
      {
        text: "log₂(x - 3) + log₂(x + 1) = 5 denklemini sağlayan pozitif x değeri kaçtır?",
        options: ["5", "6", "7", "8", "9"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "(x-3)(x+1) = 32 ⇒ x²-2x-35=0 ⇒ x=7 (x>3 şartını sağlar).",
      },
      {
        text: "Bir aritmetik dizide a₃ = 11 ve a₇ = 27 ise ortak fark (d) kaçtır?",
        options: ["2", "3", "4", "5", "6"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "4d = 27 - 11 = 16 ⇒ d = 4.",
      },
      {
        text: "Pozitif terimli bir geometrik dizide b₂ = 6 ve b₅ = 48 ise ortak çarpan (r) kaçtır?",
        options: ["2", "3", "4", "6", "8"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "r³ = 48 / 6 = 8 ⇒ r = 2.",
      },
    ],
    postTitle: "12. Sınıf AYT Matematik: Logaritma & Diziler Yazılı Provası",
    postCaption: "12. sınıflar için yazılıda banko çıkan logaritma ve dizi sorularını Quiz Arena'da paylaştım. Tam 100 puanlık açık uçlu prova için /quizzes/written sayfasına uğrayın!",
  },
];

async function run() {
  console.log(`=== Zigo Toplu Öğretmen Senaryosu (${BATCH_SCENARIOS.length} içerik seti) ===\n`);
  let quizCreated = 0;
  let quizExisting = 0;
  let postCreated = 0;
  let postExisting = 0;
  let errors = 0;

  for (let i = 0; i < BATCH_SCENARIOS.length; i++) {
    const sc = BATCH_SCENARIOS[i];
    const { data: teacher, error: tErr } = await supabase
      .from("users")
      .select("id, full_name")
      .eq("email", sc.email)
      .maybeSingle();

    if (tErr || !teacher) {
      console.log(`  ⚠️ [${i + 1}] Öğretmen bulunamadı: ${sc.email}`);
      errors++;
      continue;
    }

    let quizId = null;
    const { data: existingQuiz } = await supabase
      .from("user_quizzes")
      .select("id")
      .eq("creator_id", teacher.id)
      .eq("title", sc.quizTitle)
      .maybeSingle();

    if (existingQuiz?.id) {
      quizId = existingQuiz.id;
      quizExisting++;
    } else {
      const { data: insertedQuiz, error: qErr } = await supabase
        .from("user_quizzes")
        .insert({
          creator_id: teacher.id,
          title: sc.quizTitle,
          description: sc.quizDescription,
          area_id: sc.areaId,
          questions: sc.questions,
          status: "approved",
        })
        .select("id")
        .single();

      if (qErr || !insertedQuiz) {
        console.log(`  ❌ [${i + 1}] Quiz hatası (${sc.email}): ${qErr?.message}`);
        errors++;
        continue;
      }
      quizId = insertedQuiz.id;
      quizCreated++;
    }

    const { data: existingPost } = await supabase
      .from("social_posts")
      .select("id")
      .eq("author_id", teacher.id)
      .eq("title", sc.postTitle)
      .maybeSingle();

    if (existingPost?.id) {
      postExisting++;
    } else {
      const { error: pErr } = await supabase
        .from("social_posts")
        .insert({
          author_id: teacher.id,
          area_id: sc.areaId,
          title: sc.postTitle,
          caption: sc.postCaption,
          post_type: "normal",
          target_audience: "all",
          target_grade: sc.targetGrade,
          followers_only: false,
          is_discoverable: true,
          external_url: `https://www.zigo.com.tr/quizzes/${quizId}`,
        });

      if (pErr) {
        console.log(`  ❌ [${i + 1}] Post hatası (${sc.email}): ${pErr.message}`);
        errors++;
        continue;
      }
      postCreated++;
    }

    console.log(`  ✅ [${i + 1}/${BATCH_SCENARIOS.length}] ${teacher.full_name} → "${sc.quizTitle}"`);
  }

  const { count: totalApproved } = await supabase
    .from("user_quizzes")
    .select("*", { count: "exact", head: true })
    .eq("status", "approved");

  console.log("\n=== Toplu Senaryo Özeti ===");
  console.log({ quizCreated, quizExisting, postCreated, postExisting, errors, totalApproved });
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
