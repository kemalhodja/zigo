export interface WrittenRubricStep {
  id: string;
  step: string;
  points: number;
}

export interface WrittenPracticeQuestion {
  number: number;
  kazanim: string;
  text: string;
  points: number;
  solution: string;
  rubric: WrittenRubricStep[];
}

export interface WrittenPracticeExam {
  id: string;
  title: string;
  grade: string;
  subject: string;
  term: string;
  durationMinutes: number;
  questions: WrittenPracticeQuestion[];
}

export const WRITTEN_PRACTICE_EXAMS: WrittenPracticeExam[] = [
  {
    id: "meb-8-mat-1d2y",
    title: "8. Sınıf Matematik · 1. Dönem 2. Yazılı (MEB Ortak)",
    grade: "8. Sınıf",
    subject: "Matematik",
    term: "1. Dönem 2. Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "M.8.1.1.2 · EBOB ve EKOK problemlerini çözer.",
        text: "Kenar uzunlukları 48 m ve 60 m olan dikdörtgen şeklindeki bir bahçenin etrafına köşelere de gelecek şekilde eşit aralıklarla fidan dikilecektir. En az kaç fidan gerekir? İşlem adımlarını gösteriniz.",
        points: 20,
        solution:
          "1) İki fidan arası en büyük mesafe = EBOB(48, 60) = 12 m.\n2) Bahçe çevresi = 2 × (48 + 60) = 216 m.\n3) Fidan sayısı = 216 ÷ 12 = 18 fidan.",
        rubric: [
          { id: "q1-r1", step: "EBOB(48, 60) = 12 m değerini doğru bulma", points: 10 },
          { id: "q1-r2", step: "Çevreyi hesaplayıp 18 fidan sonucuna ulaşma", points: 10 },
        ],
      },
      {
        number: 2,
        kazanim: "M.8.1.2.1 · Tam sayıların tam sayı kuvvetlerini hesaplar.",
        text: "2⁻³ + 4⁻¹ işleminin sonucunu en sade rasyonel sayı biçiminde işlem adımlarıyla bulunuz.",
        points: 20,
        solution: "2⁻³ = 1/8 ve 4⁻¹ = 1/4 = 2/8.\nToplam = 1/8 + 2/8 = 3/8.",
        rubric: [
          { id: "q2-r1", step: "Negatif üsleri 1/8 ve 1/4 olarak yazma", points: 10 },
          { id: "q2-r2", step: "Payda eşitleyip 3/8 sonucunu bulma", points: 10 },
        ],
      },
      {
        number: 3,
        kazanim: "M.8.1.2.5 · Ondalık gösterimleri 10'un kuvvetleriyle çözümler.",
        text: "305,048 ondalık gösterimini 10'un tam sayı kuvvetlerini kullanarak çözümleyiniz.",
        points: 20,
        solution: "305,048 = 3·10² + 5·10⁰ + 4·10⁻² + 8·10⁻³.",
        rubric: [
          { id: "q3-r1", step: "Tam kısmı (3·10² + 5·10⁰) doğru çözümleme", points: 10 },
          { id: "q3-r2", step: "Ondalık kısmı (4·10⁻² + 8·10⁻³) doğru çözümleme", points: 10 },
        ],
      },
      {
        number: 4,
        kazanim: "M.8.1.3.2 · Kareköklü sayının hangi iki doğal sayı arasında olduğunu belirler.",
        text: "√115 sayısının hangi iki ardışık doğal sayı arasında olduğunu ve hangisine daha yakın olduğunu gerekçesiyle yazınız.",
        points: 20,
        solution:
          "√100 < √115 < √121 olduğundan 10 ile 11 arasındadır.\n121 - 115 = 6, 115 - 100 = 15 olduğundan 11'e daha yakındır.",
        rubric: [
          { id: "q4-r1", step: "10 ile 11 arasında olduğunu doğru belirleme", points: 10 },
          { id: "q4-r2", step: "Farkları kıyaslayarak 11'e yakın olduğunu açıklama", points: 10 },
        ],
      },
      {
        number: 5,
        kazanim: "M.8.1.3.4 · Kareköklü ifadelerde çarpma ve bölme işlemleri yapar.",
        text: "Kısa kenarı √12 cm ve uzun kenarı √75 cm olan dikdörtgenin alanını ve çevresini bulunuz.",
        points: 20,
        solution:
          "√12 = 2√3 cm, √75 = 5√3 cm.\nAlan = 2√3 · 5√3 = 30 cm².\nÇevre = 2 · (2√3 + 5√3) = 14√3 cm.",
        rubric: [
          { id: "q5-r1", step: "Kökleri 2√3 ve 5√3 şeklinde sadeleştirme", points: 8 },
          { id: "q5-r2", step: "Alanı 30 cm² olarak doğru bulma", points: 6 },
          { id: "q5-r3", step: "Çevreyi 14√3 cm olarak doğru bulma", points: 6 },
        ],
      },
    ],
  },
  {
    id: "meb-8-fen-1d2y",
    title: "8. Sınıf Fen Bilimleri · 1. Dönem 2. Yazılı",
    grade: "8. Sınıf",
    subject: "Fen Bilimleri",
    term: "1. Dönem 2. Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "F.8.1.1.1 · Mevsimlerin oluşumunu eksen eğikliği ile açıklar.",
        text: "21 Haziran tarihinde Kuzey ve Güney Yarım Küre'de hangi mevsimlerin başladığını, Dünya'nın eksen eğikliğinin bu duruma etkisini kısaca açıklayınız.",
        points: 20,
        solution:
          "21 Haziran'da Kuzey Yarım Küre'de yaz, Güney Yarım Küre'de kış başlar. 23°27' eksen eğikliği nedeniyle güneş ışınları Kuzey Yarım Küre'ye daha dik gelir.",
        rubric: [
          { id: "f1-r1", step: "İki yarım kürede başlayan mevsimleri doğru yazma", points: 10 },
          { id: "f1-r2", step: "Eksen eğikliği ve güneş ışınlarının geliş açısını açıklama", points: 10 },
        ],
      },
      {
        number: 2,
        kazanim: "F.8.2.1.2 · DNA'nın yapısını ve eşlenmesini açıklar.",
        text: "Bir DNA molekülünün tek zincirinde 200 Adenin, 150 Timin, 100 Guanin ve 50 Sitozin nükleotidi bulunmaktadır. Bu DNA molekülünün tamamında toplam kaç adet deoksiriboz şekeri bulunur?",
        points: 20,
        solution:
          "Tek zincirde 200+150+100+50 = 500 nükleotid vardır. Çift zincirde 1000 nükleotid bulunur. Her nükleotidde 1 şeker olduğundan 1000 deoksiriboz şekeri vardır.",
        rubric: [
          { id: "f2-r1", step: "Tek zincir ve çift zincir toplam nükleotid sayısını (1000) bulma", points: 12 },
          { id: "f2-r2", step: "Nükleotid = şeker eşitliğinden 1000 sonucuna ulaşma", points: 8 },
        ],
      },
      {
        number: 3,
        kazanim: "F.8.2.2.2 · Tek karakter çaprazlamalarını yapar.",
        text: "Melez (heterozigot) uzun boylu iki bezelyenin çaprazlanması sonucu kısa boylu bezelye oluşma olasılığı yüzde kaçtır? Çaprazlamayı gösteriniz.",
        points: 20,
        solution: "Uu × Uu → UU, Uu, Uu, uu. Kısa boy (uu) olasılığı 1/4 = %25'tir.",
        rubric: [
          { id: "f3-r1", step: "Uu × Uu genotiplerini doğru çaprazlama", points: 12 },
          { id: "f3-r2", step: "%25 sonucunu doğru belirtme", points: 8 },
        ],
      },
      {
        number: 4,
        kazanim: "F.8.3.1.1 · Katı basıncını etkileyen değişkenleri açıklar.",
        text: "Ağırlığı 120 N olan bir sandık, taban alanı 3 m² olan yüzeyi üzerine konulursa zemine uyguladığı basınç kaç Pa olur? Sandık 2 m²'lik yüzeyine çevrilirse basınç nasıl değişir?",
        points: 20,
        solution:
          "İlk basınç P₁ = 120 / 3 = 40 Pa.\nİkinci basınç P₂ = 120 / 2 = 60 Pa. Yüzey alanı küçüldüğü için basınç artar.",
        rubric: [
          { id: "f4-r1", step: "P₁ = 40 Pa değerini doğru hesaplama", points: 10 },
          { id: "f4-r2", step: "P₂ = 60 Pa bulup yüzey azalınca basıncın arttığını belirtme", points: 10 },
        ],
      },
      {
        number: 5,
        kazanim: "F.8.3.1.2 · Sıvı basıncının derinlik ve yoğunlukla ilişkisini açıklar.",
        text: "Aynı yükseklikte su ve zeytinyağı bulunan iki özdeş kabın tabanındaki sıvı basınçlarını karşılaştırınız ve nedenini yazınız. (d_su > d_yağ)",
        points: 20,
        solution:
          "Sıvı basıncı P = h·d·g formülüne bağlıdır. Derinlikler eşitken suyun yoğunluğu daha büyük olduğundan su bulunan kabın tabanındaki basınç daha büyüktür.",
        rubric: [
          { id: "f5-r1", step: "Su basıncının daha büyük olduğunu belirtme", points: 10 },
          { id: "f5-r2", step: "Yoğunluk farkı (d_su > d_yağ) ile gerekçelendirme", points: 10 },
        ],
      },
    ],
  },
  {
    id: "meb-9-mat-1d",
    title: "9. Sınıf Matematik · 1. Dönem Yazılı (Mantık & Kümeler)",
    grade: "9. Sınıf",
    subject: "Matematik",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "9.1.1.2 · Bileşik önermelerin doğruluk değerlerini bulur.",
        text: "(p ⇒ q) ≡ 0 olduğuna göre (p ∧ q') ∨ (p' ⇔ q) bileşik önermesinin doğruluk değerini işlem adımlarıyla bulunuz.",
        points: 25,
        solution:
          "p ⇒ q ≡ 0 ise p ≡ 1 ve q ≡ 0'dır.\np ∧ q' = 1 ∧ 1 = 1.\n1 ∨ (0 ⇔ 0) = 1 ∨ 1 = 1 bulunur.",
        rubric: [
          { id: "m9-1-r1", step: "p ≡ 1 ve q ≡ 0 değerlerini doğru çıkarma", points: 12 },
          { id: "m9-1-r2", step: "Bileşik önermenin sonucunu 1 bulma", points: 13 },
        ],
      },
      {
        number: 2,
        kazanim: "9.2.1.2 · Kümelerde kesişim, birleşim ve fark işlemlerini yapar.",
        text: "s(A ∪ B) = 28, s(A \\ B) = 9 ve s(B \\ A) = 11 olduğuna göre s(A ∩ B) kaçtır?",
        points: 25,
        solution: "s(A ∪ B) = s(A \\ B) + s(B \\ A) + s(A ∩ B) ⇒ 28 = 9 + 11 + s(A ∩ B) ⇒ s(A ∩ B) = 8.",
        rubric: [
          { id: "m9-2-r1", step: "Birleşim kümesi ayrık parça bağıntısını yazma", points: 13 },
          { id: "m9-2-r2", step: "s(A ∩ B) = 8 sonucunu doğru bulma", points: 12 },
        ],
      },
      {
        number: 3,
        kazanim: "9.3.2.1 · Mutlak değerli denklem ve eşitsizlikleri çözer.",
        text: "|2x - 5| = 9 denkleminin çözüm kümesini bulunuz.",
        points: 25,
        solution: "2x - 5 = 9 ⇒ x = 7; veya 2x - 5 = -9 ⇒ x = -2. Ç = {-2, 7}.",
        rubric: [
          { id: "m9-3-r1", step: "İki durumu (+9 ve -9) doğru kurma", points: 13 },
          { id: "m9-3-r2", step: "x = 7 ve x = -2 köklerini bulma", points: 12 },
        ],
      },
      {
        number: 4,
        kazanim: "9.3.1.2 · Bölünebilme kurallarını uygular.",
        text: "Dört basamaklı 4a7b sayısı 15 ile tam bölünebilen bir çift sayıdır. Buna göre a'nın alabileceği değerler toplamını bulunuz.",
        points: 25,
        solution:
          "15 = 3 × 5 ve çift sayı olduğu için b = 0 olmalıdır.\n3 ile bölünebilme: 4 + a + 7 + 0 = 11 + a = 3k ⇒ a ∈ {1, 4, 7}.\nToplam = 1 + 4 + 7 = 12.",
        rubric: [
          { id: "m9-4-r1", step: "b = 0 olduğunu tespit etme", points: 10 },
          { id: "m9-4-r2", step: "a ∈ {1, 4, 7} değerlerini bulup toplamı 12 hesaplama", points: 15 },
        ],
      },
    ],
  },
  {
    id: "meb-10-fiz-1d",
    title: "10. Sınıf Fizik · 1. Dönem Yazılı (Elektrik & Basınç)",
    grade: "10. Sınıf",
    subject: "Fizik",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "10.1.2.1 · Dirençlerin seri ve paralel bağlanmasını analiz eder.",
        text: "6 Ω ve 3 Ω'luk iki direnç birbirine paralel, bunlara seri olarak 4 Ω'luk bir direnç 24 V'luk üretece bağlanıyor. Devrenin eşdeğer direncini ve ana kol akımını bulunuz.",
        points: 25,
        solution:
          "Paralel kısım: (6 × 3) / (6 + 3) = 2 Ω.\nEşdeğer direnç R_eş = 2 + 4 = 6 Ω.\nAna kol akımı I = V / R_eş = 24 / 6 = 4 A.",
        rubric: [
          { id: "fz1-r1", step: "Paralel direnci 2 Ω ve R_eş = 6 Ω bulma", points: 15 },
          { id: "fz1-r2", step: "Ohm yasasından I = 4 A hesaplama", points: 10 },
        ],
      },
      {
        number: 2,
        kazanim: "10.1.3.1 · Elektriksel güç ve enerji kavramlarını açıklar.",
        text: "Direnci 10 Ω olan bir ısıtıcıdan 3 A akım geçmektedir. Bu ısıtıcı 5 dakika çalıştırıldığında kaç Joule elektrik enerjisi harcar?",
        points: 25,
        solution: "t = 5 dk = 300 s. E = I² · R · t = 3² · 10 · 300 = 9 · 3000 = 27.000 J.",
        rubric: [
          { id: "fz2-r1", step: "Süreyi 300 saniyeye çevirme", points: 10 },
          { id: "fz2-r2", step: "E = I²Rt formülüyle 27.000 J bulma", points: 15 },
        ],
      },
      {
        number: 3,
        kazanim: "10.2.1.2 · Sıvıların kaldırma kuvvetini açıklar.",
        text: "Hacmi 400 cm³ olan bir cisim, yoğunluğu 1,5 g/cm³ olan sıvı içinde tamamen batmadan hacminin yarısı batacak şekilde yüzmektedir. Cisme etki eden kaldırma kuvveti kaç Newton'dır? (g = 10 m/s²)",
        points: 25,
        solution:
          "V_batan = 200 cm³ = 2×10⁻⁴ m³, d_sıvı = 1500 kg/m³.\nF_k = V_batan · d_sıvı · g = 2×10⁻⁴ · 1500 · 10 = 3 N.",
        rubric: [
          { id: "fz3-r1", step: "Batan hacmi (200 cm³ = 2×10⁻⁴ m³) doğru belirleme", points: 12 },
          { id: "fz3-r2", step: "F_k = 3 N sonucunu hesaplama", points: 13 },
        ],
      },
      {
        number: 4,
        kazanim: "10.2.1.1 · Açık hava basıncını ve Torricelli deneyini açıklar.",
        text: "Torricelli deneyinde cıva yerine yoğunluğu cıvadan daha küçük olan su kullanılsaydı, cam borudaki sıvı yüksekliği nasıl değişirdi? Nedenini açıklayınız.",
        points: 25,
        solution:
          "P_0 = h · d · g olduğundan aynı açık hava basıncını dengelemek için yoğunluk küçüldüğünde yükseklik (h) artar (yaklaşık 10,3 m olurdu).",
        rubric: [
          { id: "fz4-r1", step: "Yüksekliğin artacağını belirtme", points: 12 },
          { id: "fz4-r2", step: "P₀ = h·d·g ters orantısıyla gerekçelendirme", points: 13 },
        ],
      },
    ],
  },
  {
    id: "meb-7-tur-1d",
    title: "7. Sınıf Türkçe · 1. Dönem Yazılı (Anlam & Fiiller)",
    grade: "7. Sınıf",
    subject: "Türkçe",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "T.7.3.5 · Sözcüğün bağlam içindeki anlamını ayırt eder.",
        text: "'Ağır' sözcüğünü iki farklı cümlede gerçek ve mecaz anlamıyla kullanarak hangisinin mecaz olduğunu belirtiniz.",
        points: 25,
        solution:
          "Gerçek: Ağır çantayı iki eliyle taşıdı.\nMecaz: Sınav öncesi bu ağır sözler onu çok üzdü.",
        rubric: [
          { id: "t1-r1", step: "Gerçek anlamlı doğru cümle kurma", points: 12 },
          { id: "t1-r2", step: "Mecaz anlamlı doğru cümle kurup belirtme", points: 13 },
        ],
      },
      {
        number: 2,
        kazanim: "T.7.4.18 · Fiillerin anlam özelliklerini (iş, oluş, durum) ayırt eder.",
        text: "'Okumak, paslanmak, uyumak' fiillerinin anlam özelliklerini (iş, oluş, durum) tek tek yazınız.",
        points: 25,
        solution: "Okumak: İş (kılış) fiili · Paslanmak: Oluş fiili · Uyumak: Durum fiili.",
        rubric: [
          { id: "t2-r1", step: "Okumak (iş) ve paslanmak (oluş) fiillerini doğru sınıflama", points: 15 },
          { id: "t2-r2", step: "Uyumak (durum) fiilini doğru sınıflama", points: 10 },
        ],
      },
      {
        number: 3,
        kazanim: "T.7.3.22 · Metnin ana fikrini belirler.",
        text: "Bir başarının arkasında mutlaka sabır ve düzenli çalışma vardır; yetenek tek başına kıvılcım yakar ama ateşi sürdüren emektir. Bu cümlenin ana düşüncesini tek cümleyle yazınız.",
        points: 25,
        solution: "Kalıcı başarıya ulaşmak için yetenekten çok sabır ve düzenli emek gerekir.",
        rubric: [
          { id: "t3-r1", step: "Yetenek-emek/sabır ilişkisini doğru özetleme", points: 15 },
          { id: "t3-r2", step: "Ana fikri açık ve anlaşılır tek cümleyle ifade etme", points: 10 },
        ],
      },
      {
        number: 4,
        kazanim: "T.7.4.19 · Kipleri ve kişi eklerini doğru kullanır.",
        text: "'Keşke yarınki geziye biz de katılsak.' cümlesindeki fiilin kipini ve kişisini yazınız.",
        points: 25,
        solution: "Katılsak → Dilek-şart kipi (-sa/-se), 1. çoğul kişi (biz).",
        rubric: [
          { id: "t4-r1", step: "Dilek-şart kipini doğru belirleme", points: 15 },
          { id: "t4-r2", step: "1. çoğul kişi (biz) olduğunu yazma", points: 10 },
        ],
      },
    ],
  },
  {
    id: "meb-11-kim-1d",
    title: "11. Sınıf Kimya · 1. Dönem Yazılı (Atom & Gazlar)",
    grade: "11. Sınıf",
    subject: "Kimya",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "11.1.2.1 · Elementlerin elektron dizilimlerini yazar.",
        text: "Atom numarası 24 olan Krom (₂₄Cr) atomunun temel hâl elektron dizilimini yazarak küresel simetri özelliğini açıklayınız.",
        points: 25,
        solution:
          "₂₄Cr: 1s² 2s² 2p⁶ 3s² 3p⁶ 4s¹ 3d⁵. 4s'ten bir elektron 3d'ye geçer; d⁵ yarı dolu olduğu için küresel simetri gösterir.",
        rubric: [
          { id: "k1-r1", step: "4s¹ 3d⁵ istisnai dizilimini doğru yazma", points: 15 },
          { id: "k1-r2", step: "Yarı dolu küresel simetri kararlılığını açıklama", points: 10 },
        ],
      },
      {
        number: 2,
        kazanim: "11.2.2.1 · İdeal gaz yasasını kullanarak hesaplamalar yapar.",
        text: "0 °C sıcaklıkta 11,2 L hacim kaplayan kapta 2 mol ideal gaz bulunmaktadır. Gazın basıncı kaç atm'dir? (R = 22,4 / 273)",
        points: 25,
        solution: "T = 273 K. P·V = n·R·T ⇒ P · 11,2 = 2 · (22,4/273) · 273 ⇒ P = 44,8 / 11,2 = 4 atm.",
        rubric: [
          { id: "k2-r1", step: "Sıcaklığı 273 K'e çevirme ve PV=nRT kurma", points: 12 },
          { id: "k2-r2", step: "P = 4 atm sonucunu doğru hesaplama", points: 13 },
        ],
      },
      {
        number: 3,
        kazanim: "11.2.4.1 · Graham difüzyon yasasını uygular.",
        text: "Aynı sıcaklıkta CH₄ (M=16 g/mol) gazının difüzyon hızının SO₂ (M=64 g/mol) gazının difüzyon hızına oranını (v_CH₄ / v_SO₂) bulunuz.",
        points: 25,
        solution: "v_CH₄ / v_SO₂ = √(M_SO₂ / M_CH₄) = √(64 / 16) = √4 = 2.",
        rubric: [
          { id: "k3-r1", step: "Molar kütlelerin kareköküyle ters orantıyı yazma", points: 13 },
          { id: "k3-r2", step: "Oranı 2 olarak doğru bulma", points: 12 },
        ],
      },
      {
        number: 4,
        kazanim: "11.1.4.2 · Yükseltgenme basamaklarını hesaplar.",
        text: "KMnO₄ ve Cr₂O₇²⁻ taneciklerindeki Mn ve Cr elementlerinin yükseltgenme basamaklarını bulunuz. (K:+1, O:-2)",
        points: 25,
        solution:
          "KMnO₄: (+1) + Mn + 4(-2) = 0 ⇒ Mn = +7.\nCr₂O₇²⁻: 2·Cr + 7(-2) = -2 ⇒ 2·Cr = +12 ⇒ Cr = +6.",
        rubric: [
          { id: "k4-r1", step: "Mn yükseltgenme basamağını +7 bulma", points: 12 },
          { id: "k4-r2", step: "Cr yükseltgenme basamağını +6 bulma", points: 13 },
        ],
      },
    ],
  },
  {
    id: "meb-6-mat-1d",
    title: "6. Sınıf Matematik · 1. Dönem Yazılı (Üslü & Kümeler)",
    grade: "6. Sınıf",
    subject: "Matematik",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "M.6.1.1.2 · İşlem önceliğini dikkate alarak doğal sayılarla işlem yapar.",
        text: "24 ÷ (2³ - 4) + 3 × 5 işleminin sonucunu işlem önceliği sırasına göre bulunuz.",
        points: 25,
        solution: "1) Parantez: 2³ - 4 = 8 - 4 = 4.\n2) Bölme ve çarpma: 24 ÷ 4 = 6, 3 × 5 = 15.\n3) Toplama: 6 + 15 = 21.",
        rubric: [
          { id: "m6-1-r1", step: "Üslü ifadeyi (8) ve parantezi (4) doğru hesaplama", points: 12 },
          { id: "m6-1-r2", step: "Bölme/çarpmayı önceleyip 21 sonucunu bulma", points: 13 },
        ],
      },
      {
        number: 2,
        kazanim: "M.6.1.2.2 · 2, 3, 4, 5, 6, 9, 10 ile bölünebilme kurallarını açıklar.",
        text: "43a8 dört basamaklı sayısı 3 ile kalansız bölünebildiğine göre 'a' yerine yazılabilecek rakamları bulunuz.",
        points: 25,
        solution: "4 + 3 + a + 8 = 15 + a = 3k olmalıdır. Buradan a ∈ {0, 3, 6, 9} olabilir.",
        rubric: [
          { id: "m6-2-r1", step: "Rakamlar toplamını 15 + a = 3k olarak kurma", points: 12 },
          { id: "m6-2-r2", step: "a ∈ {0, 3, 6, 9} değerlerinin tamamını yazma", points: 13 },
        ],
      },
      {
        number: 3,
        kazanim: "M.6.1.3.1 · Kümeler ile ilgili temel kavramları anlar.",
        text: "A = {'MATEMATİK' sözcüğünün harfleri} kümesini liste yöntemiyle yazıp eleman sayısını s(A) bulunuz.",
        points: 25,
        solution: "Tekrar eden harfler bir kez yazılır: A = {M, A, T, E, İ, K}. Eleman sayısı s(A) = 6.",
        rubric: [
          { id: "m6-3-r1", step: "Tekrarlı harfleri eleyerek kümeyi doğru yazma", points: 15 },
          { id: "m6-3-r2", step: "s(A) = 6 olarak doğru belirtme", points: 10 },
        ],
      },
      {
        number: 4,
        kazanim: "M.6.1.5.2 · Kesirlerle toplama ve çıkarma işlemleri yapar.",
        text: "Bir yolun önce 2/5'ini, sonra 1/4'ünü yürüyen bir öğrencinin geriye yolun kaçta kaçı kalmıştır?",
        points: 25,
        solution: "Yürünen = 2/5 + 1/4 = 8/20 + 5/20 = 13/20.\nKalan = 1 - 13/20 = 7/20.",
        rubric: [
          { id: "m6-4-r1", step: "Payda eşitleyip yürünen kısmı 13/20 bulma", points: 15 },
          { id: "m6-4-r2", step: "Bütünden çıkarıp 7/20 sonucuna ulaşma", points: 10 },
        ],
      },
    ],
  },
  {
    id: "meb-8-ing-1d",
    title: "8. Sınıf İngilizce · 1. Dönem Yazılı (Friendship & Teen Life)",
    grade: "8. Sınıf",
    subject: "İngilizce",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "E8.1.W1 · Davet ve kabul/ret cümleleri yazar.",
        text: "Your best friend invites you to a slumber party on Saturday night, but you have to study for an exam. Write a polite refusal sentence with an excuse.",
        points: 25,
        solution: "Örnek: 'I'd love to come, but I have to study for my Maths exam on Monday.'",
        rubric: [
          { id: "e8-1-r1", step: "Kibar ret ifadesi kullanma (I'd love to, but... / Sorry...)", points: 12 },
          { id: "e8-1-r2", step: "Sınav çalışma bahanesini dilbilgisiyle doğru yazma", points: 13 },
        ],
      },
      {
        number: 2,
        kazanim: "E8.1.R1 · İyi bir arkadaşta bulunması gereken özellikleri ifade eder.",
        text: "Write two personality traits of a true friend and explain why they are important in one sentence.",
        points: 25,
        solution: "Örnek: 'A true friend is honest and supportive because they always tell the truth and back you up.'",
        rubric: [
          { id: "e8-2-r1", step: "İki doğru kişilik sıfatı yazma (honest, reliable, supportive vb.)", points: 12 },
          { id: "e8-2-r2", step: "Anlamlı bir 'because' gerekçe cümlesi kurma", points: 13 },
        ],
      },
      {
        number: 3,
        kazanim: "E8.2.W1 · Günlük rutinleri ve tercihleri anlatır.",
        text: "Compare two activities you like or dislike using 'prefer ... to ...' in a full sentence.",
        points: 25,
        solution: "Örnek: 'I prefer reading sci-fi books to watching TV in the evenings.'",
        rubric: [
          { id: "e8-3-r1", step: "'prefer V-ing to V-ing' yapısını doğru kurma", points: 15 },
          { id: "e8-3-r2", step: "Cümleyi anlamlı tamamlama", points: 10 },
        ],
      },
      {
        number: 4,
        kazanim: "E8.3.W1 · Yemek tarifinde sıralama bağlaçlarını kullanır.",
        text: "Write 3 short steps to make a simple omelette using 'First, Next, Finally'.",
        points: 25,
        solution: "First, crack two eggs into a bowl and whisk them. Next, pour them into a hot pan. Finally, cook for 3 minutes and serve warm.",
        rubric: [
          { id: "e8-4-r1", step: "First, Next, Finally sıralama bağlaçlarını doğru kullanma", points: 12 },
          { id: "e8-4-r2", step: "Mutfak fiillerini (crack, whisk, pour, cook) doğru kullanma", points: 13 },
        ],
      },
    ],
  },
  {
    id: "meb-12-mat-1d",
    title: "12. Sınıf Matematik (AYT) · 1. Dönem Yazılı (Logaritma & Diziler)",
    grade: "12. Sınıf",
    subject: "Matematik",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "12.1.2.1 · Logaritma fonksiyonunun özelliklerini kullanarak işlem yapar.",
        text: "log₂(x - 3) + log₂(x + 1) = 5 denklemini sağlayan x değerini bulunuz.",
        points: 25,
        solution:
          "Tanım aralığı: x > 3.\nlog₂((x - 3)(x + 1)) = 5 ⇒ x² - 2x - 3 = 32 ⇒ x² - 2x - 35 = 0.\n(x - 7)(x + 5) = 0 ⇒ x = 7 (x = -5 tanım aralığı dışındadır).",
        rubric: [
          { id: "m12-1-r1", step: "Logaritma toplamını çarpıma çevirip 2⁵ = 32 kurma", points: 12 },
          { id: "m12-1-r2", step: "Tanım aralığını kontrol ederek sadece x = 7 kökünü alma", points: 13 },
        ],
      },
      {
        number: 2,
        kazanim: "12.2.1.2 · Aritmetik dizinin genel terimini ve toplamını bulur.",
        text: "Bir (aₙ) aritmetik dizisinde a₃ = 11 ve a₇ = 27 olduğuna göre bu dizinin ilk 10 teriminin toplamı (S₁₀) kaçtır?",
        points: 25,
        solution:
          "4d = a₇ - a₃ = 16 ⇒ d = 4. a₁ = a₃ - 2d = 11 - 8 = 3.\na₁₀ = 3 + 9·4 = 39.\nS₁₀ = (10 / 2) · (3 + 39) = 5 · 42 = 210.",
        rubric: [
          { id: "m12-2-r1", step: "Ortak farkı d = 4 ve ilk terimi a₁ = 3 bulma", points: 12 },
          { id: "m12-2-r2", step: "S₁₀ = 210 sonucunu doğru hesaplama", points: 13 },
        ],
      },
      {
        number: 3,
        kazanim: "12.3.1.1 · Toplam-fark formüllerini uygular.",
        text: "sin(75°) değerini toplam formülü kullanarak köklü biçimde bulunuz.",
        points: 25,
        solution:
          "sin(45° + 30°) = sin45°·cos30° + cos45°·sin30° = (√2/2)(√3/2) + (√2/2)(1/2) = (√6 + √2) / 4.",
        rubric: [
          { id: "m12-3-r1", step: "sin(45° + 30°) açılımını doğru yazma", points: 12 },
          { id: "m12-3-r2", step: "(√6 + √2) / 4 sonucuna ulaşma", points: 13 },
        ],
      },
      {
        number: 4,
        kazanim: "12.2.1.3 · Geometrik dizinin özelliklerini kullanır.",
        text: "Pozitif terimli bir (bₙ) geometrik dizisinde b₂ = 6 ve b₅ = 48 olduğuna göre b₇ terimi kaçtır?",
        points: 25,
        solution: "r³ = b₅ / b₂ = 48 / 6 = 8 ⇒ r = 2.\nb₇ = b₅ · r² = 48 · 4 = 192.",
        rubric: [
          { id: "m12-4-r1", step: "Ortak çarpanı r = 2 olarak bulma", points: 12 },
          { id: "m12-4-r2", step: "b₇ = 192 değerini hesaplama", points: 13 },
        ],
      },
    ],
  },
  {
    id: "meb-5-mat-1d",
    title: "5. Sınıf Matematik · 1. Dönem Yazılı (Doğal Sayılar & Kesirler)",
    grade: "5. Sınıf",
    subject: "Matematik",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "M.5.1.1.1 · Çok basamaklı doğal sayıları okur ve yazar.",
        text: "Okunuşu 'yüz dört milyon altmış bin yirmi beş' olan doğal sayıyı rakamlarla yazınız ve milyonlar bölüğündeki rakamların toplamını bulunuz.",
        points: 25,
        solution: "Sayı: 104.060.025. Milyonlar bölüğü = 104 → Rakamlar toplamı = 1 + 0 + 4 = 5.",
        rubric: [
          { id: "m5-1-r1", step: "104.060.025 sayısını doğru yazma", points: 15 },
          { id: "m5-1-r2", step: "Milyonlar bölüğü toplamını 5 bulma", points: 10 },
        ],
      },
      {
        number: 2,
        kazanim: "M.5.1.2.4 · Doğal sayılarla dört işlem problemlerini çözer.",
        text: "Bir okul kütüphanesinde 48 raf ve her rafta 35 kitap vardır. Kitapların 280 tanesi ödünç verildiğine göre kütüphanede kaç kitap kalmıştır?",
        points: 25,
        solution: "Toplam kitap = 48 × 35 = 1680. Kalan = 1680 - 280 = 1400 kitap.",
        rubric: [
          { id: "m5-2-r1", step: "Toplam kitap sayısını 1680 bulma", points: 15 },
          { id: "m5-2-r2", step: "1400 kalan kitap sonucuna ulaşma", points: 10 },
        ],
      },
      {
        number: 3,
        kazanim: "M.5.1.3.2 · Bir doğal sayının karesini ve küpünü hesaplar.",
        text: "6² + 4³ işleminin sonucunu işlem adımlarıyla bulunuz.",
        points: 25,
        solution: "6² = 6 × 6 = 36, 4³ = 4 × 4 × 4 = 64. Toplam = 36 + 64 = 100.",
        rubric: [
          { id: "m5-3-r1", step: "6² = 36 ve 4³ = 64 değerlerini doğru bulma", points: 15 },
          { id: "m5-3-r2", step: "Toplamı 100 olarak hesaplama", points: 10 },
        ],
      },
      {
        number: 4,
        kazanim: "M.5.1.4.2 · Birim kesirleri ve tam sayılı kesirleri karşılaştırır.",
        text: "2 tam 3/4 kesrini bileşik kesre çeviriniz ve sayı doğrusunda hangi iki ardışık doğal sayı arasında olduğunu yazınız.",
        points: 25,
        solution: "2 3/4 = (2×4 + 3)/4 = 11/4. Kesir 2 ile 3 doğal sayıları arasındadır.",
        rubric: [
          { id: "m5-4-r1", step: "Bileşik kesri 11/4 olarak doğru yazma", points: 15 },
          { id: "m5-4-r2", step: "2 ile 3 arasında olduğunu belirtme", points: 10 },
        ],
      },
    ],
  },
  {
    id: "meb-10-tar-1d",
    title: "10. Sınıf Tarih · 1. Dönem Yazılı (Beylikten Devlete Osmanlı)",
    grade: "10. Sınıf",
    subject: "Tarih",
    term: "1. Dönem Yazılı",
    durationMinutes: 40,
    questions: [
      {
        number: 1,
        kazanim: "10.2.1 · Osmanlı Beyliği'nin kısa sürede büyüme nedenlerini açıklar.",
        text: "Osmanlı Beyliği'nin kuruluş döneminde kısa sürede güçlenmesinde etkili olan coğrafi ve siyasi nedenlerden iki tanesini kısaca açıklayınız.",
        points: 25,
        solution:
          "1) Bizans sınırında (uç beyliği) kurulup gaza/cihat politikası izlemesi.\n2) Bizans'taki taht kavgalarından ve Anadolu'daki siyasi boşluktan yararlanması, adaletli (istimalet) politika uygulaması.",
        rubric: [
          { id: "tr10-1-r1", step: "Coğrafi/stratejik konum etkisini açıklama", points: 12 },
          { id: "tr10-1-r2", step: "Siyasi/yönetim politikasını (istimalet, Bizans'ın durumu) yazma", points: 13 },
        ],
      },
      {
        number: 2,
        kazanim: "10.2.2 · İskân politikasının amaçlarını değerlendirir.",
        text: "Osmanlı Devleti'nin Rumeli'de uyguladığı İskân (yerleştirme) politikasının temel amaçlarından ikisini yazınız.",
        points: 25,
        solution:
          "1) Fethedilen toprakları Türkleştirip kalıcı hale getirmek.\n2) Konargöçer Türkmenleri yerleşik hayata geçirerek üretimi ve güvenliği artırmak.",
        rubric: [
          { id: "tr10-2-r1", step: "Bölgeyi Türkleştirme/kalıcılık amacını belirtme", points: 13 },
          { id: "tr10-2-r2", step: "Yerleşik hayat/üretim veya iç düzen amacını yazma", points: 12 },
        ],
      },
      {
        number: 3,
        kazanim: "10.3.1 · Tımar sisteminin devlete sağladığı faydaları açıklar.",
        text: "Osmanlı'da uygulanan Tımar sisteminin orduya ve tarımsal üretime sağladığı katkıları açıklayınız.",
        points: 25,
        solution:
          "Devlet hazinesinden para çıkmadan 'Tımarlı Sipahi' adlı büyük bir atlı ordu yetiştirilmiş, boş kalan topraklar sürekli ekilerek üretim ve taşra güvenliği sağlanmıştır.",
        rubric: [
          { id: "tr10-3-r1", step: "Hazinesiz ordu (Tımarlı Sipahi) katkısını yazma", points: 13 },
          { id: "tr10-3-r2", step: "Tarımsal süreklilik ve güvenlik katkısını belirtme", points: 12 },
        ],
      },
      {
        number: 4,
        kazanim: "10.4.1 · Ankara Savaşı'nın sonuçlarını analiz eder.",
        text: "1402 Ankara Savaşı'nın Osmanlı Devleti üzerindeki siyasi sonuçlarından ikisini yazınız.",
        points: 25,
        solution:
          "1) Fetret Devri (11 yıllık taht kavgası dönemi) başlamıştır.\n2) Anadolu Türk siyasi birliği bozulmuş, İstanbul'un fethi gecikmiştir.",
        rubric: [
          { id: "tr10-4-r1", step: "Fetret Devri'nin başlamasını belirtme", points: 13 },
          { id: "tr10-4-r2", step: "Anadolu siyasi birliğinin bozulmasını veya fethin gecikmesini yazma", points: 12 },
        ],
      },
    ],
  },
];

export function calculateWrittenExamScore(
  questions: WrittenPracticeQuestion[],
  checkedRubricIds: Set<string>,
) {
  let earnedPoints = 0;
  let totalPoints = 0;

  for (const q of questions) {
    totalPoints += q.points;
    let qEarned = 0;
    for (const step of q.rubric) {
      if (checkedRubricIds.has(step.id)) {
        qEarned += step.points;
      }
    }
    earnedPoints += Math.min(q.points, qEarned);
  }

  const percentage = totalPoints > 0 ? Math.round((earnedPoints / totalPoints) * 100) : 0;
  const gradeLabel =
    percentage >= 85
      ? "Pekiyi (Çok Başarılı)"
      : percentage >= 70
        ? "İyi (Güzel İlerleme)"
        : percentage >= 50
          ? "Orta (Tekrar Önerilir)"
          : "Geliştirilmeli (Konu Tekrarı Yap)";

  return { earnedPoints, totalPoints, percentage, gradeLabel };
}
