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

const TEACHER_SCENARIOS = [
  {
    email: "kerem.demirci.yks@community.zigo.app",
    areaId: 39,
    targetGrade: "YKS / TYT / AYT Hazırlık",
    quizTitle: "TYT Matematik · Temel Kavramlar & Denklem Hızlı Tekrar",
    quizDescription:
      "TYT Matematikte en sık yapılan işaret ve işlem önceliği hatalarını yakalayan 4 soruluk mini quiz.",
    questions: [
      {
        text: "(-3)² - (-2)³ + 4⁰ işleminin sonucu kaçtır?",
        options: ["2", "16", "18", "20", "0"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "(-3)² = 9, (-2)³ = -8, 4⁰ = 1. Buna göre 9 - (-8) + 1 = 9 + 8 + 1 = 18.",
      },
      {
        text: "Ardışık 3 tek doğal sayının toplamı 99 olduğuna göre en büyük sayı kaçtır?",
        options: ["31", "33", "35", "37", "39"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Ortanca sayı = 99 / 3 = 33. Sayılar 31, 33, 35 olduğundan en büyüğü 35'tir.",
      },
      {
        text: "|x - 4| = 7 denklemini sağlayan x değerlerinin toplamı kaçtır?",
        options: ["4", "6", "8", "11", "14"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "x - 4 = 7 ⇒ x = 11; x - 4 = -7 ⇒ x = -3. Toplam = 11 + (-3) = 8.",
      },
      {
        text: "2x + 3y = 24 eşitliğini sağlayan kaç farklı (x, y) pozitif tam sayı ikilisi vardır?",
        options: ["2", "3", "4", "5", "6"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "y çift olmalıdır: y=2⇒x=9, y=4⇒x=6, y=6⇒x=3. Toplam 3 ikili vardır.",
      },
    ],
    postTitle: "TYT Matematik Yazılıya Hazırlık & 4 Soruluk Mini Quiz Yayında!",
    postCaption:
      "Arkadaşlar, 1. dönem yazılıları ve TYT tekrarları için en çok hata yapılan 4 klasik sorudan oluşan yeni mini quizimi Quiz Arena'da yayınladım. 40 dakikalık MEB açık uçlu yazılı provası için /quizzes/written sayfasına, takıldığınız sorular için Akıllı Tahta (Beta)'ya uğrayın!",
  },
  {
    email: "zeynep.aksoy.tr@community.zigo.app",
    areaId: 27,
    targetGrade: "8. Sınıf (LGS)",
    quizTitle: "LGS Türkçe · Fiilimsiler & Paragrafta Anlam Quizi",
    quizDescription:
      "LGS Türkçe sınavı ve 8. sınıf yazılıları için seçilmiş 4 kritik dil bilgisi ve anlam sorusu.",
    questions: [
      {
        text: "'Koşarak yanımıza gelen çocuk gülümsedi.' cümlesinde hangi fiilimsi türleri vardır?",
        options: [
          "İsim-fiil ve sıfat-fiil",
          "Zarf-fiil ve sıfat-fiil",
          "Sadece zarf-fiil",
          "Sadece isim-fiil",
        ],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "'Koşarak' (-arak) zarf-fiil, 'gelen' (-en) sıfat-fiildir.",
      },
      {
        text: "Aşağıdaki cümlelerin hangisinde 'amaç-sonuç' ilişkisi vardır?",
        options: [
          "Yağmur yağdığı için piknik iptal oldu.",
          "Sınavı kazanmak üzere her gün düzenli çalışıyor.",
          "Kitabı okudukça yeni kelimeler öğreniyorum.",
          "Hava soğuduğundan kalın mont giydi.",
        ],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "'Sınavı kazanmak üzere' ifadesi eylemin amacını bildirir.",
      },
      {
        text: "'Ağır sözleri herkesi derinden üzdü.' cümlesinde 'ağır' sözcüğü hangi anlamda kullanılmıştır?",
        options: ["Gerçek anlam", "Terim anlam", "Mecaz anlam", "Somut anlam"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "'Ağır' burada kırıcı/incitici anlamında mecaz olarak kullanılmıştır.",
      },
      {
        text: "Aşağıdaki fiillerden hangisi anlam özelliğine göre 'oluş' fiilidir?",
        options: ["Uyumak", "Okumak", "Paslanmak", "Yürümek"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "Paslanmak özne iradesi dışında zamanla kendiliğinden gerçekleşen bir oluş fiilidir.",
      },
    ],
    postTitle: "LGS & 7-8. Sınıf Türkçe Yazılı Provası Hazır",
    postCaption:
      "Fiilimsiler, amaç-sonuç ve fiillerin anlam özellikleri yazılılarda kesin sorulur! 4 soruluk hızlı Türkçe quizimi Quiz Arena'da çözüp açık uçlu örnek sorular için Yazılıya Hazırlık (/quizzes/written) bölümüne geçebilirsiniz.",
  },
  {
    email: "murat.yildirim.fen@community.zigo.app",
    areaId: 20,
    targetGrade: "8. Sınıf (LGS)",
    quizTitle: "8. Sınıf Fen Bilimleri · Mevsimler, DNA ve Basınç",
    quizDescription:
      "1. dönem 2. yazılı öncesinde en kritik 4 Fen Bilimleri kazanım sorusu.",
    questions: [
      {
        text: "21 Haziran tarihinde Kuzey Yarım Küre'de hangi mevsim başlar?",
        options: ["İlkbahar", "Yaz", "Sonbahar", "Kış"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "21 Haziran'da güneş ışınları Yengeç Dönencesi'ne dik gelir ve Kuzey Yarım Küre'de yaz başlar.",
      },
      {
        text: "Bir DNA molekülünün tek zincirinde 500 nükleotid varsa, çift zincirli DNA'da toplam kaç deoksiriboz şekeri vardır?",
        options: ["250", "500", "1000", "2000"],
        correctIndex: 1 + 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Çift zincirde 1000 nükleotid vardır ve her nükleotidde 1 deoksiriboz şekeri bulunur.",
      },
      {
        text: "Melez (Uu) iki uzun boylu bezelyenin çaprazlanmasında kısa boylu (uu) oluşma olasılığı yüzde kaçtır?",
        options: ["%0", "%25", "%50", "%75"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "Uu × Uu → UU, Uu, Uu, uu. Kısa boy (uu) olasılığı 1/4 = %25'tir.",
      },
      {
        text: "Katı bir cismin ağırlığı sabitken yere değen yüzey alanı küçülürse zemine uyguladığı basınç nasıl değişir?",
        options: ["Artar", "Azalır", "Değişmez", "Sıfır olur"],
        correctIndex: 0,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "P = G / S olduğundan yüzey alanı küçüldüğünde basınç artar.",
      },
    ],
    postTitle: "8. Sınıf Fen 1. Dönem 2. Yazılı Öncesi Son Tekrar",
    postCaption:
      "Mevsimler, DNA ve Basınç konularından 4 soruluk mini tekrar quizini Quiz Arena'da paylaştım. Ayrıca MEB açık uçlu yazılı senaryosunu ve puanlama baremini /quizzes/written ekranından çözebilirsiniz!",
  },
  {
    email: "gamze.ozturk.cog@community.zigo.app",
    areaId: 46,
    targetGrade: "YKS / TYT / AYT Hazırlık",
    quizTitle: "TYT Coğrafya · İklim, Harita ve Basınç Tekrarı",
    quizDescription: "TYT Coğrafyada banko çıkan 4 temel kavram sorusu.",
    questions: [
      {
        text: "Bir bölgede sıcaklık arttıkça genel olarak termik basınç nasıl değişir?",
        options: ["Artar", "Azalır", "Değişmez", "Önce artar sonra azalır", "Sıfırlanır"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Isınan hava genleşip yükseldiği için alçak basınç oluşur.",
      },
      {
        text: "Türkiye'de dört mevsimin belirgin olarak yaşanmasının temel nedeni aşağıdakilerden hangisidir?",
        options: [
          "Üç tarafının denizlerle çevrili olması",
          "Orta kuşakta yer alması",
          "Ortalama yükseltisinin fazla olması",
          "Doğusunda dağların yüksek olması",
          "Ekvator üzerinde olması",
        ],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Orta kuşakta yer alan ülkelerde dört mevsim belirgin yaşanır.",
      },
      {
        text: "İzohips haritalarında çizgilerin birbirine çok yaklaştığı yerler neyi gösterir?",
        options: ["Düz ovayı", "Eğimin fazla olduğunu", "Göl alanını", "Deniz seviyesini", "Vadi tabanını"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "İzohipslerin sıklaştığı yerlerde eğim fazladır.",
      },
      {
        text: "Karadeniz kıyı kuşağında her mevsim yağış görülmesi hangi iklimin özelliğidir?",
        options: ["Akdeniz", "Karasal", "Karadeniz", "Step", "Tundra"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Karadeniz iklimi düzenli yağış rejimiyle her mevsim yağışlıdır.",
      },
    ],
    postTitle: "TYT Coğrafya: 4 Soruda Banko Kavramlar & Yazılı Notu",
    postCaption:
      "Basınç, izohipsler ve iklim konularını 2 dakikada tekrar etmek isteyenler için yeni quizim yayında! Çözdüğünüz soruların sonuçlarını paylaşın, takıldığınız yeri Akıllı Tahta (Beta)'da birlikte çizelim.",
  },
  {
    email: "tolga.avci.geo@community.zigo.app",
    areaId: 39,
    targetGrade: "9. Sınıf",
    quizTitle: "9. Sınıf Matematik · Mantık ve Kümeler Yazılı Quizi",
    quizDescription: "9. sınıf 1. dönem yazılıları öncesi temel mantık ve küme soruları.",
    questions: [
      {
        text: "p ⇒ q ≡ 0 olduğuna göre p ve q önermelerinin doğruluk değerleri sırasıyla nedir?",
        options: ["0 ve 0", "0 ve 1", "1 ve 0", "1 ve 1", "Belirlenemez"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Koşullu önerme (100 kuralı) yalnızca p≡1 ve q≡0 iken 0'dır.",
      },
      {
        text: "s(A ∪ B) = 28, s(A \\ B) = 9 ve s(B \\ A) = 11 ise s(A ∩ B) kaçtır?",
        options: ["6", "7", "8", "9", "10"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "28 = 9 + 11 + s(A ∩ B) ⇒ s(A ∩ B) = 8.",
      },
      {
        text: "Eleman sayısı 4 olan bir kümenin alt küme sayısı kaçtır?",
        options: ["8", "12", "15", "16", "32"],
        correctIndex: 3,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "n elemanlı kümenin alt küme sayısı 2ⁿ = 2⁴ = 16'dır.",
      },
      {
        text: "Dört basamaklı 4a70 sayısı 3 ile tam bölünüyorsa a'nın alabileceği değerler toplamı kaçtır?",
        options: ["9", "12", "15", "18", "11"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: "4+a+7+0 = 11+a = 3k ⇒ a ∈ {1, 4, 7}. Toplam = 12.",
      },
    ],
    postTitle: "9. Sınıf Matematik Yazılı Hazırlık: Mantık & Kümeler",
    postCaption:
      "9. sınıflar için yazılı öncesi olmazsa olmaz 4 soruyu Quiz Arena'ya ekledim. Açık uçlu 100 puanlık yazılı provasını /quizzes/written sayfasından çözüp kendinizi rubrikle puanlayın!",
  },
  {
    email: "esra.demirbas.ilkokul@community.zigo.app",
    areaId: 16,
    targetGrade: "4. Sınıf",
    quizTitle: "4. Sınıf Matematik · Kesirler & Dört İşlem Eğlencesi",
    quizDescription: "İlkokul 4. sınıf öğrencileri için kolay ve anlaşılır 4 soru.",
    questions: [
      {
        text: "Bir sınıfta 24 öğrenci vardır. Öğrencilerin 1/3'ü kız ise kaç kız öğrenci vardır?",
        options: ["6", "8", "12", "16"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "24 ÷ 3 = 8 kız öğrenci vardır.",
      },
      {
        text: "345 + 278 işleminin sonucu kaçtır?",
        options: ["613", "623", "633", "603"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "345 + 278 = 623.",
      },
      {
        text: "Bir kenarı 9 cm olan karenin çevresi kaç cm'dir?",
        options: ["18", "27", "36", "45"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Karenin çevresi = 4 × 9 = 36 cm.",
      },
      {
        text: "Payı paydasından küçük olan kesirlere ne ad verilir?",
        options: ["Bileşik kesir", "Tam sayılı kesir", "Basit kesir", "Ondalık kesir"],
        correctIndex: 2,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Payı paydasından küçük kesirler basit kesirdir.",
      },
    ],
    postTitle: "4. Sınıf Mini Matematik Quizi Hazır!",
    postCaption:
      "Çocuklar için eğlenceli 4 soruluk kesirler ve dört işlem quizimizi Quiz Arena'da yayınladım. Velilerimizle birlikte çözüp akşam tekrarını kolayca yapabilirsiniz!",
  },
  {
    email: "deniz.aydin.pdr@community.zigo.app",
    areaId: 66,
    targetGrade: "YKS / TYT / AYT Hazırlık",
    quizTitle: "Sınav Stratejisi · Odak & Zaman Yönetimi Öz Değerlendirme",
    quizDescription: "LGS ve YKS öğrencileri için çalışma alışkanlıkları mini testi.",
    questions: [
      {
        text: "Klasik bir Pomodoro odak bloğu genellikle kaç dakika çalışma içerir?",
        options: ["10 dk", "25 dk", "60 dk", "90 dk"],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Klasik Pomodoro 25 dk odak + 5 dk mola düzenidir.",
      },
      {
        text: "Yanlış yaptığın soruları tekrar etmek için en etkili yöntem hangisidir?",
        options: [
          "Kitabı kapatıp unutmak",
          "Hata Defterim'de konuya göre gruplayıp tekrar çözmek",
          "Sadece cevaba bakıp geçmek",
          "Aynı soruyu hiç çözmemek",
        ],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Hata Defterim ile konu bazlı tekrar kalıcı öğrenme sağlar.",
      },
      {
        text: "Sınav haftasında uykuyu tamamen kesip sabaha kadar çalışmak doğru mudur?",
        options: ["Evet, hep işe yarar", "Hayır, hafıza ve odaklanma düşer"],
        correctIndex: 1,
        type: "true_false",
        difficulty: "easy",
        explanation: "Düzenli uyku bilgilerin kalıcı hafızaya aktarılması için şarttır.",
      },
      {
        text: "Açık uçlu MEB yazılılarında tam puan almak için en kritik alışkanlık hangisidir?",
        options: [
          "Sadece sonucu yazmak",
          "İşlem adımlarını düzenli ve gerekçeli yazmak",
          "Soruyu boş bırakmak",
          "Tahmin yürütmek",
        ],
        correctIndex: 1,
        type: "multiple_choice",
        difficulty: "easy",
        explanation: "Puanlama bareminde her işlem adımı ayrı puan kazandırır.",
      },
    ],
    postTitle: "Yazılı Haftası Taktikleri: Hata Defteri & Zaman Yönetimi",
    postCaption:
      "Sınav haftasında stresi azaltmak için 2 dakikalık mini strateji quizimizi çözün! Özellikle açık uçlu yazılılarda işlem adımlarını yazmanın puan kazandıracağını unutmayın.",
  },
];

async function run() {
  console.log("=== Zigo Öğretmen Senaryosu Başlatılıyor ===\n");
  const results = [];

  for (let i = 0; i < TEACHER_SCENARIOS.length; i++) {
    const sc = TEACHER_SCENARIOS[i];
    console.log(`[Adım ${i + 1}/${TEACHER_SCENARIOS.length}] ${sc.email}`);

    // 1. Öğretmen hesabını doğrula
    const { data: teacher, error: tErr } = await supabase
      .from("users")
      .select("id, full_name, role, is_verified")
      .eq("email", sc.email)
      .maybeSingle();

    if (tErr || !teacher) {
      console.log(`  ⚠️ Öğretmen bulunamadı, atlandı: ${tErr?.message ?? "not found"}`);
      continue;
    }

    // 2. Quiz oluştur (idempotent)
    let quizId = null;
    let quizAction = "exists";
    const { data: existingQuiz } = await supabase
      .from("user_quizzes")
      .select("id")
      .eq("creator_id", teacher.id)
      .eq("title", sc.quizTitle)
      .maybeSingle();

    if (existingQuiz?.id) {
      quizId = existingQuiz.id;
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
        console.log(`  ❌ Quiz oluşturulamadı: ${qErr?.message}`);
        continue;
      }
      quizId = insertedQuiz.id;
      quizAction = "created";
    }
    console.log(`  ✅ Quiz (${quizAction}): "${sc.quizTitle}" → /quizzes/${quizId}`);

    // 3. Paylaşım oluştur (idempotent)
    let postId = null;
    let postAction = "exists";
    const { data: existingPost } = await supabase
      .from("social_posts")
      .select("id")
      .eq("author_id", teacher.id)
      .eq("title", sc.postTitle)
      .maybeSingle();

    if (existingPost?.id) {
      postId = existingPost.id;
    } else {
      const { data: insertedPost, error: pErr } = await supabase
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
        })
        .select("id")
        .single();

      if (pErr || !insertedPost) {
        console.log(`  ❌ Paylaşım oluşturulamadı: ${pErr?.message}`);
        continue;
      }
      postId = insertedPost.id;
      postAction = "created";
    }
    console.log(`  ✅ Paylaşım (${postAction}): "${sc.postTitle}" → /post/${postId}`);

    results.push({
      teacher: teacher.full_name,
      email: sc.email,
      quizId,
      quizAction,
      postId,
      postAction,
    });
  }

  console.log("\n=== Senaryo Özeti ===");
  console.log(`Toplam işlenen öğretmen: ${results.length}`);
  const { count: totalQuizzes } = await supabase
    .from("user_quizzes")
    .select("*", { count: "exact", head: true })
    .eq("status", "approved");
  console.log(`Yayındaki toplam onaylı quiz: ${totalQuizzes}`);
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
