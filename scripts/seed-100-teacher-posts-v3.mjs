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

async function renderTeacherCardWebp(item, authorName) {
  const pal = PALETTES[item.palette || "indigo"];
  const titleLines = wrapLines(item.title, 26, 2);
  const titleSvg = titleLines
    .map(
      (line, i) =>
        `<text x="90" y="${235 + i * 56}" font-family="Segoe UI, Arial, sans-serif" font-size="44" font-weight="800" fill="#ffffff">${escapeXml(line)}</text>`,
    )
    .join("");

  const cardsSvg = item.points
    .slice(0, 3)
    .map((pt, idx) => {
      const y = 390 + idx * 148;
      const wrapped = wrapLines(pt, 36, 2);
      const textSvg = wrapped
        .map(
          (wl, wi) =>
            `<text x="165" y="${y + 52 + wi * 34}" font-family="Segoe UI, Arial, sans-serif" font-size="27" font-weight="700" fill="#0f172a">${escapeXml(wl)}</text>`,
        )
        .join("");
      return `
        <rect x="90" y="${y}" width="900" height="122" rx="26" fill="#ffffff" fill-opacity="0.97"/>
        <circle cx="128" cy="${y + 61}" r="16" fill="${pal.bg2}"/>
        <text x="128" y="${y + 68}" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="18" font-weight="800" fill="#ffffff">${idx + 1}</text>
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
      <circle cx="950" cy="130" r="220" fill="${pal.accent}" fill-opacity="0.14"/>
      <circle cx="120" cy="950" r="240" fill="#ffffff" fill-opacity="0.06"/>

      <rect x="90" y="92" width="420" height="52" rx="26" fill="${pal.chip}" stroke="${pal.accent}" stroke-opacity="0.45"/>
      <text x="300" y="126" text-anchor="middle" font-family="Segoe UI, Arial, sans-serif" font-size="22" font-weight="800" fill="${pal.accent}">${escapeXml(item.badge)}</text>

      ${titleSvg}
      ${cardsSvg}

      <rect x="90" y="882" width="900" height="108" rx="26" fill="#0f172a" fill-opacity="0.45" stroke="#ffffff" stroke-opacity="0.16"/>
      <text x="130" y="930" font-family="Segoe UI, Arial, sans-serif" font-size="25" font-weight="800" fill="${pal.accent}">${escapeXml(authorName)} ✓</text>
      <text x="130" y="968" font-family="Segoe UI, Arial, sans-serif" font-size="21" font-weight="600" fill="#e2e8f0">${escapeXml(item.tip)}</text>
    </svg>
  `;

  return sharp(Buffer.from(svg)).webp({ quality: 88 }).toBuffer();
}

const POSTS_V3 = [
  // 1. elif.karahan.mat
  { email: "elif.karahan.mat@community.zigo.app", area: "TYT Matematik", grade: "9-12. Sınıf", title: "İkinci Dereceden Denklemlerde Diskriminant Yorumu", badge: "TYT Matematik • Cebir", palette: "indigo", tip: "Kök varlığı soruluyorsa ilk adım her zaman Δ = b² - 4ac!", points: ["Δ > 0 ise iki farklı gerçek kök vardır", "Δ = 0 ise çakışık tek gerçek kök oluşur", "Δ < 0 ise gerçek sayılarda çözüm kümesi boştur"] },
  { email: "elif.karahan.mat@community.zigo.app", area: "TYT Matematik", grade: "9-12. Sınıf", title: "Basit Eşitsizliklerde Taraf Tarafa Toplama Kuralı", badge: "TYT Matematik • Eşitsizlik", palette: "sky", tip: "Eşitsizlikler taraf tarafa toplanır, asla çıkarılmaz!", points: ["Yönleri aynı yap, sadece toplama uygula", "Negatif sayıyla çarpınca eşitsizlik yön değiştirir", "Tam sayı mı gerçek sayı mı soruya dikkat et"] },
  { email: "elif.karahan.mat@community.zigo.app", area: "AYT Matematik", grade: "11-12. Sınıf", title: "Polinomlarda Sabit Terim ve Katsayılar Toplamı", badge: "AYT Matematik • Polinom", palette: "violet", tip: "P(x+1) verildiyse yine P(...) içine 0 ve 1 değil, x yerine 0 ve 1 yaz!", points: ["Katsayılar toplamı için x = 1 yazılır", "Sabit terim için x = 0 yazılır", "Çift dereceli terimler toplamı: [P(1) + P(-1)] / 2"] },
  { email: "elif.karahan.mat@community.zigo.app", area: "TYT Matematik", grade: "8-12. Sınıf", title: "Mutlak Değer Denklemlerinde Kök Kontrolü", badge: "TYT Matematik • Mutlak Değer", palette: "emerald", tip: "|f(x)| = g(x) denkleminde g(x) >= 0 şartını mutlaka kontrol et!", points: ["Mutlak değer sonucu asla negatif olamaz", "Bulduğun kökleri sağ tarafta yerine koy", "Çözüm kümesinde sahte kökü elemeyi unutma"] },
  { email: "elif.karahan.mat@community.zigo.app", area: "AYT Matematik", grade: "12. Sınıf", title: "Logaritmada Taban Değiştirme Kuralı", badge: "AYT Matematik • Logaritma", palette: "amber", tip: "Farklı tabanlı çarpımlarda tüm ifadeyi 10 tabanına çevir!", points: ["log_a(b) = ln(b) / ln(a) eşitliğini kullan", "log_a(b) · log_b(c) = log_a(c) zincir kuralı", "Tanım kümesi: taban > 0, taban != 1, iç > 0"] },

  // 2. caner.ozkan.fizik
  { email: "caner.ozkan.fizik@community.zigo.app", area: "TYT Fizik", grade: "9-12. Sınıf", title: "Kaldırma Kuvveti: Yüzen ve Askıda Kalan Cisimler", badge: "TYT Fizik • Madde", palette: "sky", tip: "Yüzen ve askıda kalan tüm cisimlerde F_k = G eşittir!", points: ["Yüzen cisimde d_cisim < d_sıvı ve F_k = G", "Askıda kalan cisimde d_cisim = d_sıvı ve F_k = G", "Batan cisimde d_cisim > d_sıvı ve F_k < G"] },
  { email: "caner.ozkan.fizik@community.zigo.app", area: "AYT Fizik", grade: "11-12. Sınıf", title: "İtme ve Çizgisel Momentum Korunumu", badge: "AYT Fizik • Mekanik", palette: "indigo", tip: "Dış net kuvvet sıfırsa tüm çarpışmalarda momentum korunur!", points: ["İtme: I = F · Δt = ΔP (vektörel fark)", "Esnek çarpışmada hem momentum hem kinetik enerji korunur", "Esnek olmayan çarpışmada sadece momentum korunur"] },
  { email: "caner.ozkan.fizik@community.zigo.app", area: "TYT Fizik", grade: "10. Sınıf", title: "Dalgalarda Hız, Frekans ve Dalga Boyu İlişkisi", badge: "TYT Fizik • Dalgalar", palette: "emerald", tip: "Hız ortama, frekans ise yalnızca kaynağa bağlıdır!", points: ["v = λ · f temel bağıntısı her dalgada geçerlidir", "Ortam değişmedikçe dalganın hızı değişmez", "Kaynak değişmedikçe frekans ve periyot sabit kalır"] },
  { email: "caner.ozkan.fizik@community.zigo.app", area: "AYT Fizik", grade: "11. Sınıf", title: "Paralel Levhalar Arasında Elektriksel İş", badge: "AYT Fizik • Elektrik", palette: "violet", tip: "W = q · V bağıntısı levhalar arası uzaklıktan bağımsızdır!", points: ["Elektrik alan düzgündür: E = V / d", "Levhadan levhaya yapılan iş W = q · V", "Kinetik enerji değişimi ΔE_k = q · V olur"] },
  { email: "caner.ozkan.fizik@community.zigo.app", area: "TYT Fizik", grade: "10. Sınıf", title: "Aydınlanma Şiddeti ve Işık Akısı Farkı", badge: "TYT Fizik • Optik", palette: "amber", tip: "Işık akısı sadece I ışık şiddetine bağlıdır, yarıçapa bağlı değildir!", points: ["Toplam ışık akısı Φ = 4πI (küre yarıçapından bağımsız)", "Aydınlanma şiddeti E = (I / d²) · cosα", "Yüzeye dik düşen ışınlar maksimum aydınlanma sağlar"] },

  // 3. burak.ertas.kimya
  { email: "burak.ertas.kimya@community.zigo.app", area: "TYT Kimya", grade: "9-12. Sınıf", title: "Periyodik Tabloda Atom Yarıçapı ve İyonlaşma Enerjisi", badge: "TYT Kimya • Periyodik Sistem", palette: "emerald", tip: "Soldan sağa 3 aşağı 5 yukarı istisnasını unutma: 2A > 3A, 5A > 6A!", points: ["Kardan adam kuralı: soldan sağa çap küçülür, yukarıdan aşağı büyür", "Aynı periyotta iyonlaşma enerjisi genellikle artar", "8A grubu en yüksek iyonlaşma enerjisine sahiptir"] },
  { email: "burak.ertas.kimya@community.zigo.app", area: "AYT Kimya", grade: "11-12. Sınıf", title: "Gazlarda Kısmi Basınç ve Mol Kesri", badge: "AYT Kimya • Gazlar", palette: "sky", tip: "Sabit hacim ve sıcaklıkta gazın kısmi basıncı molüyle doğru orantılıdır!", points: ["P_A = P_toplam · (n_A / n_toplam)", "Gaz karışımında mol kesirlerinin toplamı 1'dir", "Su üstünde toplanan gazda P_toplam = P_gaz + P_su"] },
  { email: "burak.ertas.kimya@community.zigo.app", area: "TYT Kimya", grade: "10. Sınıf", title: "Karışımları Ayırma Yöntemleri Özeti", badge: "TYT Kimya • Karışımlar", palette: "amber", tip: "Homojen sıvı-sıvı karışımlar kaynama noktası farkıyla (ayrımsal damıtma) ayrılır!", points: ["Ayrımsal damıtma: alkol-su gibi sıvı-sıvı çözeltiler", "Ayırma hunisi: zeytinyağı-su gibi heterojen sıvılar", "Ayrımsal kristallendirme: çözünürlük farkıyla katı karışımlar"] },
  { email: "burak.ertas.kimya@community.zigo.app", area: "AYT Kimya", grade: "12. Sınıf", title: "Elektrokimyasal Pillerde Anot ve Katot Belirleme", badge: "AYT Kimya • Elektrokimya", palette: "indigo", tip: "KİM-YA: Katotta İndirgenme, Anotta Yükseltgenme gerçekleşir!", points: ["Elektronlar dış devrede anottan katoda akar", "Tuz köprüsünde anyonlar anoda, katyonlar katoda gider", "Zamanla anot elektrot aşınır, katot kütlesi genellikle artar"] },
  { email: "burak.ertas.kimya@community.zigo.app", area: "AYT Kimya", grade: "12. Sınıf", title: "Alkan, Alken ve Alkin Ayıraç Tepkimeleri", badge: "AYT Kimya • Organik Kimya", palette: "rose", tip: "Bromlu suyun rengini alken ve alkinler giderir, alkanlar gidermez!", points: ["Alkanlar yalnızca yer değiştirme (sübstitüsyon) tepkimesi verir", "Alken ve alkinler pi bağı nedeniyle katılma tepkimesi verir", "Uç alkinler Tollens ve Fehling ayıracıyla çökelek oluşturur"] },

  // 4. selin.tunc.bio
  { email: "selin.tunc.bio@community.zigo.app", area: "TYT Biyoloji", grade: "9-12. Sınıf", title: "Hücre Zarından Madde Geçişleri: Aktif vs Pasif", badge: "TYT Biyoloji • Hücre", palette: "emerald", tip: "Aktif taşıma, endositoz ve ekzositozda ATP harcanır; difüzyon ve ozmozda harcanmaz!", points: ["Pasif taşıma: çok yoğundan az yoğuna, ATP harcanmaz", "Aktif taşıma: az yoğundan çok yoğuna, enzim ve ATP gerekir", "Büyük moleküller endositoz (alma) ve ekzositoz (atma) ile geçer"] },
  { email: "selin.tunc.bio@community.zigo.app", area: "AYT Biyoloji", grade: "12. Sınıf", title: "Fotosentez: Işığa Bağımlı ve Işıktan Bağımsız Evre", badge: "AYT Biyoloji • Enerji", palette: "amber", tip: "Oksijen ışığa bağımlı evrede suyun fotoliziyle üretilir, CO2 tutulumu stromada olur!", points: ["Işığa bağımlı evre tilakoit zarda: ATP, NADPH ve O2 üretilir", "Calvin döngüsü stromada: CO2 tüketilip glikoz sentezlenir", "Sıcaklık artışı enzimleri etkilediği için belli noktadan sonra hızı düşürür"] },
  { email: "selin.tunc.bio@community.zigo.app", area: "TYT Biyoloji", grade: "10. Sınıf", title: "Kalıtım: Eş Baskınlık ve Çok Alellilik", badge: "TYT Biyoloji • Kalıtım", palette: "rose", tip: "İnsanlarda AB0 kan grubu sisteminde hem eş baskınlık (AB) hem çok alellilik (A, B, 0) vardır!", points: ["A ve B alelleri 0'a tam baskın, birbirine eş baskındır", "3 alel ile 6 farklı genotip ve 4 farklı fenotip oluşur", "Rh faktörü ayrı bir gen çiftiyle (R, r) kalıtılır"] },
  { email: "selin.tunc.bio@community.zigo.app", area: "AYT Biyoloji", grade: "11. Sınıf", title: "İnsanda Sindirim Sistemi Enzimleri Tablosu", badge: "AYT Biyoloji • Sistemler", palette: "sky", tip: "Safra sıvısı enzim içermez! Yağları sadece mekanik olarak küçük damlacıklara ayırır.", points: ["Ağız: amilaz ile karbonhidratların kimyasal sindirimi başlar", "Mide: pepsin ile protein sindirimi asidik ortamda başlar", "İnce bağırsak: tüm besinlerin sindirimi tamamlanır ve emilim gerçekleşir"] },
  { email: "selin.tunc.bio@community.zigo.app", area: "AYT Biyoloji", grade: "12. Sınıf", title: "Protein Sentezi: Transkripsiyon ve Translasyon", badge: "AYT Biyoloji • Genetik Şifre", palette: "violet", tip: "Ökaryotlarda transkripsiyon çekirdekte, translasyon ribozomda gerçekleşir!", points: ["DNA'dan mRNA sentezine transkripsiyon denir", "mRNA şifresinin ribozomda okunması translasyondur", "Başlangıç kodonu her zaman AUG (Metiyonin)'dir"] },

  // 5. zeynep.aksoy.tr
  { email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "8-12. Sınıf", title: "Cümlenin Öğeleri: Önce Yüklem Sonra Özne", badge: "TYT Türkçe • Dil Bilgisi", palette: "rose", tip: "Tamlamaları, deyimleri ve birleşik fiilleri öğelerine ayırırken asla bölme!", points: ["1. Adım: Yüklemi doğru tespit et", "2. Adım: Yükleme 'kim / ne' sorarak özneyi bul", "3. Adım: Nesne ve tümleçleri özneyle karıştırmadan belirle"] },
  { email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "8-12. Sınıf", title: "Noktalı Virgül Nerelerde Kullanılır?", badge: "TYT Türkçe • Noktalama", palette: "indigo", tip: "Cümle içinde hiç virgül yoksa noktalı virgül genellikle gerekmez!", points: ["Tür ve takımları birbirinden ayırmak için kullanılır", "İçinde virgül bulunan sıralı cümleleri ayırır", "Özneden sonra başka virgüller varsa özneyi vurgulamak için konur"] },
  { email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "9-12. Sınıf", title: "Fiilimsi (Eylemsi) Türlerini Ayırt Etme Kuralı", badge: "TYT Türkçe • Fiilimsi", palette: "emerald", tip: "Ekler aynı olsa da sözcük cümlede çekimli fiilse fiilimsi değildir!", points: ["İsim-fiil: -ma, -ış, -mak (kalıcı adlara dikkat!)", "Sıfat-fiil: -an, -ası, -mez, -ar, -dik, -ecek, -miş", "Zarf-fiil: -ken, -alı, -ince, -ip, -arak, -dıkça"] },
  { email: "zeynep.aksoy.tr@community.zigo.app", area: "LGS Türkçe", grade: "8-12. Sınıf", title: "Paragrafta Ana Düşünce ile Yardımcı Düşünce Farkı", badge: "Türkçe • Paragraf Stratejisi", palette: "amber", tip: "'Değinilmemiştir' sorularında şıklardaki anahtar kelimeleri metinde çizerek ele!", points: ["Ana düşünce metnin tamamını kapsayan temel yargıdır", "Yardımcı düşünceler ana fikri destekleyen alt bilgilerdir", "Genelleme ve kesinlik bildiren tuzak ifadelere dikkat et"] },
  { email: "zeynep.aksoy.tr@community.zigo.app", area: "TYT Türkçe", grade: "8-12. Sınıf", title: "Anlatım Bozuklukları: Bağlaşıklık vs Bağdaşıklık", badge: "TYT Türkçe • Anlatım", palette: "sky", tip: "Gereksiz sözcük ve çelişen ifadeler anlam (bağdaşıklık) bozukluğudur!", points: ["Anlama dayalı: gereksiz sözcük, yanlış anlamda kullanım", "Yapıya dayalı: özne-yüklem uyumsuzluğu, öğe eksikliği", "Cümlede yüklemi iki öğeye bağlarken her ikisine de okut"] },

  // 6. tolga.avci.geo
  { email: "tolga.avci.geo@community.zigo.app", area: "TYT Geometri", grade: "9-12. Sınıf", title: "Dik Üçgende Muhteşem Üçlü ve Öklid", badge: "Geometri • Üçgenler", palette: "indigo", tip: "90°'den kenarortay iniyorsa ayırdığı iki parçaya eşittir (Muhteşem Üçlü)!", points: ["Öklid 1: h² = p · k (dikten dik inerse)", "Öklid 2: b² = p · a ve c² = k · a", "Özel üçgenler: 3-4-5, 5-12-13, 8-15-17, 7-24-25"] },
  { email: "tolga.avci.geo@community.zigo.app", area: "TYT Geometri", grade: "10-12. Sınıf", title: "Çokgenlerde İç ve Dış Açı Formülleri", badge: "Geometri • Çokgenler", palette: "sky", tip: "Tüm dışbükey çokgenlerde dış açılar toplamı her zaman 360°'dir!", points: ["Dış açı sorularında 360° / n formülü çok daha hızlıdır", "İç açılar toplamı = (n - 2) · 180°", "Düzgün altıgende bir iç açı 120°, bir dış açı 60°'dir"] },
  { email: "tolga.avci.geo@community.zigo.app", area: "AYT Geometri", grade: "11-12. Sınıf", title: "Çemberde Kuvvet ve Teğet-Kiriş Açı", badge: "Geometri • Çember", palette: "violet", tip: "Merkezden teğete çizilen yarıçap her zaman teğete diktir (90°)!", points: ["Merkez açı gördüğü yaya eşit, çevre açı yarısına eşittir", "Çapı gören çevre açı daima 90°'dir", "Kirişin orta noktasına merkezden çizilen doğru diktir"] },
  { email: "tolga.avci.geo@community.zigo.app", area: "AYT Geometri", grade: "11-12. Sınıf", title: "Analitik Geometride Doğru Eğimi ve Diklik", badge: "Analitik Geometri • Doğru", palette: "emerald", tip: "İki doğru birbirine dikse eğimleri çarpımı m₁ · m₂ = -1 olur!", points: ["ax + by + c = 0 doğrusunun eğimi m = -a / b", "Paralel doğruların eğimleri eşittir (m₁ = m₂)", "Noktanın doğruya uzaklığı formülünde mutlak değeri unutma"] },
  { email: "tolga.avci.geo@community.zigo.app", area: "TYT Geometri", grade: "10-12. Sınıf", title: "Katı Cisimler: Prizma ve Piramit Hacim İlişkisi", badge: "Geometri • Katı Cisimler", palette: "amber", tip: "Tabanı ve yüksekliği aynı olan piramit, prizma hacminin tam 1/3'üdür!", points: ["Prizma ve silindir hacmi: Taban Alanı × Yükseklik", "Piramit ve koni hacmi: (Taban Alanı × Yükseklik) / 3", "Küre hacmi: (4/3)πr³, Yüzey alanı: 4πr²"] },

  // 7. ayse.kilic.edeb
  { email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "11-12. Sınıf", title: "İslamiyet Öncesi Türk Edebiyatı Nazım Biçimleri", badge: "AYT Edebiyat • Dönemler", palette: "rose", tip: "Koşuk → Divan'da Gazel, Sagu → Ağıt/Mersiye karşılığıdır!", points: ["Koşuk: aşk, doğa ve yiğitlik konulu dörtlükler", "Sagu: ölen kişinin ardından söylenen yas şiirleri", "Sav: günümüz atasözlerinin ilk örnekleri"] },
  { email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "11-12. Sınıf", title: "Tanzimat 1. Dönem ve 2. Dönem Farkları", badge: "AYT Edebiyat • Tanzimat", palette: "indigo", tip: "1. Dönem 'Toplum için sanat', 2. Dönem 'Sanat için sanat' anlayışındadır!", points: ["1. Dönem: Şinasi, Namık Kemal, Ziya Paşa (hak, hürriyet, vatan)", "2. Dönem: Recaizade Mahmut Ekrem, Abdülhak Hamit (bireysel temalar)", "İlk yerli roman Taaşşuk-ı Talat ve Fitnat, ilk edebi roman İntibah'tır"] },
  { email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "12. Sınıf", title: "Servetifünun ve Fecriati Toplulukları", badge: "AYT Edebiyat • Roman & Şiir", palette: "violet", tip: "Servetifünun'da dil ağır, bireysel ve karamsardır; Halit Ziya modern romanı kurar.", points: ["Tevfik Fikret ve Cenap Şahabettin dönemin baş şairleridir", "Halit Ziya Uşaklıgil: Mai ve Siyah, Aşk-ı Memnu", "Fecriati'nin en önemli bildirisi: 'Sanat şahsi ve muhteremdir'"] },
  { email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "12. Sınıf", title: "Milli Edebiyat Akımı ve Beş Hececiler", badge: "AYT Edebiyat • Milli Edebiyat", palette: "emerald", tip: "Genç Kalemler dergisindeki 'Yeni Lisan' makalesi sade Türkçenin miladıdır!", points: ["Ömer Seyfettin, Ziya Gökalp, Ali Canip Yöntem öncülerdir", "Aruz yerine hece ölçüsü ve Anadolu gerçeği işlenmiştir", "Beş Hececiler: Faruk Nafiz, Orhan Seyfi, Enis Behiç, Halit Fahri, Yusuf Ziya"] },
  { email: "ayse.kilic.edeb@community.zigo.app", area: "AYT Edebiyat", grade: "12. Sınıf", title: "Cumhuriyet Dönemi Şiir Eğilimleri (Garip vs İkinci Yeni)", badge: "AYT Edebiyat • Cumhuriyet", palette: "amber", tip: "Garip akımı (Orhan Veli) günlük sade dili, İkinci Yeni ise kapalı ve imgeci dili savunur!", points: ["Garip (1. Yeni): Orhan Veli, Melih Cevdet, Oktay Rifat (ölçü ve uyağa karşı)", "İkinci Yeni: Cemal Süreya, Turgut Uyar, Edip Cansever, Ece Ayhan", "Toplumcu Gerçekçi Şiir: Nazım Hikmet öncülüğünde serbest nazım"] },

  // 8. serkan.polat.tarih
  { email: "serkan.polat.tarih@community.zigo.app", area: "TYT Tarih", grade: "9-12. Sınıf", title: "İlk Türk Devletlerinde Yönetim ve Kut Anlayışı", badge: "TYT Tarih • İlk Türkler", palette: "amber", tip: "Kut anlayışı hanedanın tüm erkek üyelerine taht hakkı verdiği için taht kavgalarına yol açmıştır.", points: ["Devlet işlerinin görüşüldüğü meclise Kurultay (Toy) denir", "Ülke hanedanın ortak malıdır anlayışı merkezi otoriteyi zorlamıştır", "İkili teşkilat: Doğu asıl merkez (kağan), Batı yabgu yönetimindedir"] },
  { email: "serkan.polat.tarih@community.zigo.app", area: "TYT Tarih", grade: "10-12. Sınıf", title: "Osmanlı Devletinde Tımar Sistemi ve Faydaları", badge: "TYT Tarih • Osmanlı", palette: "emerald", tip: "Tımar sistemiyle hazineden para çıkmadan eyalet askeri (Tımarlı Sipahi) yetiştirilmiştir!", points: ["Toprakta üretim sürekliliği sağlanmıştır", "Taşrada güvenlik ve vergi toplama düzeni kurulmuştur", "Sistemin bozulması Celali isyanlarını ve askeri zayıflamayı tetiklemiştir"] },
  { email: "serkan.polat.tarih@community.zigo.app", area: "AYT Tarih", grade: "11-12. Sınıf", title: "Tanzimat ve Islahat Fermanları Karşılaştırması", badge: "AYT Tarih • 19. Yüzyıl", palette: "indigo", tip: "Tanzimat Fermanı tüm halkı kapsar, Islahat Fermanı ise özellikle gayrimüslimlere yönelik haklar içerir!", points: ["1839 Tanzimat: Kanun üstünlüğü ilkesi ilk kez kabul edildi", "1856 Islahat: Gayrimüslimlere memuriyet ve okul hakkı genişletildi", "1876 I. Meşrutiyet: Kanun-i Esasi ile anayasal düzene geçildi"] },
  { email: "serkan.polat.tarih@community.zigo.app", area: "LGS İnkılap Tarihi", grade: "8-12. Sınıf", title: "Erzurum ve Sivas Kongrelerinin Ortak Kararları", badge: "İnkılap Tarihi • Kongreler", palette: "rose", tip: "Erzurum toplanış bakımından bölgesel, aldığı kararlar bakımından ulusaldır!", points: ["'Manda ve himaye kabul edilemez' ilkesi ilk kez Erzurum'da reddedildi", "Sivas Kongresi hem toplanış hem kararlar açısından tamamen ulusaldır", "Sivas'ta tüm cemiyetler Anadolu ve Rumeli Müdafaa-i Hukuk adıyla birleştirildi"] },
  { email: "serkan.polat.tarih@community.zigo.app", area: "AYT Tarih", grade: "12. Sınıf", title: "Atatürk İlkeleri ve İnkılaplarla Eşleştirme", badge: "İnkılap Tarihi • İlkeler", palette: "sky", tip: "Eşitlik, sosyal adalet ve ayrıcalıkların kaldırılması doğrudan Halkçılık ilkesidir!", points: ["Cumhuriyetçilik: TBMM, saltanatın kaldırılması, seçme-seçilme", "Laiklik: Halifeliğin kaldırılması, Tevhid-i Tedrisat, Medeni Kanun", "Devletçilik: Kamu iktisadi teşebbüsleri, I. Beş Yıllık Sanayi Planı"] },

  // 9. gamze.ozturk.cog
  { email: "gamze.ozturk.cog@community.zigo.app", area: "TYT Coğrafya", grade: "9-12. Sınıf", title: "Dünya'nın Şekli ve Günlük Hareketin Sonuçları", badge: "TYT Coğrafya • Doğa", palette: "sky", tip: "Günlük hareket (eksen) gece-gündüz ardalanmasını, yıllık hareket ise mevsimleri oluşturur!", points: ["Eksen eğikliği (23°27') mevsimlerin ve matematik iklim kuşaklarının sebebidir", "Günlük hareket: yerel saat farkları ve sürekli rüzgarların sapması", "Ekvator'dan kutuplara doğru çizgisel hız azalır, yer çekimi artar"] },
  { email: "gamze.ozturk.cog@community.zigo.app", area: "TYT Coğrafya", grade: "9-12. Sınıf", title: "İzohips (Eş Yükselti) Haritalarını Okuma Kuralları", badge: "TYT Coğrafya • Harita", palette: "emerald", tip: "İzohipslerin sıklaştığı yerde eğim artar, seyrekleştiği yerde arazi düzleşir!", points: ["Deniz kıyısı 0 metre izohipsidir", "Akarsuyun iki yanındaki izohipslerin yükseltisi eşittir", "İçe dönük oklar kapalı çukur (krater, obruk) alanını gösterir"] },
  { email: "gamze.ozturk.cog@community.zigo.app", area: "TYT Coğrafya", grade: "10-12. Sınıf", title: "Türkiye'de Görülen Başlıca İklim Tipleri", badge: "TYT Coğrafya • Türkiye İklimi", palette: "amber", tip: "En fazla yağışı Karadeniz sonbaharda, Akdeniz kışın, İç Anadolu ilkbaharda, Erzurum-Kars yazın alır!", points: ["Karadeniz İklimi: her mevsim yağışlı, nemli ve ılıman", "Akdeniz İklimi: yazlar sıcak-kurak, kışlar ılık-yağışlı (maki)", "Karasal İklim: yıllık sıcaklık farkı yüksek, step bitki örtüsü"] },
  { email: "gamze.ozturk.cog@community.zigo.app", area: "AYT Coğrafya", grade: "11-12. Sınıf", title: "Türkiye'de Nüfus Piramitleri ve Göç Dinamikleri", badge: "AYT Coğrafya • Beşeri", palette: "indigo", tip: "Tabanı daralan piramit doğum oranlarının azaldığını ve nüfusun yaşlandığını gösterir!", points: ["Sanayi ve hizmet sektörü büyükşehirlere göçü artırır", "Mevsimlik göçler özellikle tarım ve turizm bölgelerinde görülür", "Eğitim ve sağlık göstergeleri yükseldikçe doğal artış hızı yavaşlar"] },
  { email: "gamze.ozturk.cog@community.zigo.app", area: "TYT Coğrafya", grade: "10-12. Sınıf", title: "Doğal Afetler ve Türkiye'deki Dağılışı", badge: "TYT Coğrafya • Afetler", palette: "rose", tip: "Heyelan Türkiye'de en sık Karadeniz'de (eğim + kil + yağış), erozyon ise İç ve Güneydoğu'da görülür!", points: ["Deprem: KAF, DAF ve BAF fay hatları boyunca yoğunlaşır", "Sel ve taşkın: ani sağanaklar ve dere yataklarının daraltılması", "Erozyonu önlemenin en etkili yolu bitki örtüsünü korumaktır"] },

  // 10. pelin.eren.felsefe
  { email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "10-12. Sınıf", title: "Bilgi Felsefesi: Rasyonalizm vs Empirizm", badge: "TYT Felsefe • Epistemoloji", palette: "violet", tip: "Rasyonalizm doğuştan gelen akıl bilgisini, Empirizm ise deney ve gözlemi savunur!", points: ["Rasyonalizm (Akılcılık): Sokrates, Platon, Descartes", "Empirizm (Deneycilik): John Locke ('Boş Levha'), David Hume", "Kritisizm (Eleştiricilik): Kant — akıl ve deneyi sentezler"] },
  { email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "10-12. Sınıf", title: "Varlık Felsefesi: İdealizm, Materyalizm ve Düalizm", badge: "TYT Felsefe • Ontoloji", palette: "indigo", tip: "Varlığın temelini düşünceye bağlayanlar İdealist, maddeye bağlayanlar Materyalisttir.", points: ["İdealizm: Platon, Hegel (varlık düşünceye dayanır)", "Materyalizm: Demokritos, Karl Marx (varlık maddedir)", "Düalizm: Descartes (hem ruh hem madde vardır)"] },
  { email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "11-12. Sınıf", title: "Ahlak Felsefesinde Ödev Ahlakı (Kant)", badge: "TYT Felsefe • Etik", palette: "amber", tip: "Kant'a göre bir eylemi ahlaki yapan sonucu değil, arkasındaki 'iyi niyet ve ödev' bilincidir!", points: ["Çıkar gözetmeden, yalnızca ödev olduğu için yapılan eylem değerlidir", "'Öyle davran ki eyleminin ilkesi evrensel yasa olabilsin'", "Özgür irade olmadan ahlaki sorumluluktan söz edilemez"] },
  { email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "11-12. Sınıf", title: "Bilim Felsefesi: Popper ve Yanlışlanabilirlik", badge: "TYT Felsefe • Bilim", palette: "sky", tip: "Karl Popper'a göre bilimsel bir önermeyi ayıran ölçüt doğrulanabilirlik değil, yanlışlanabilirliktir!", points: ["Klasik görüş (Mantıkçı Pozitivizm): tümevarım ve doğrulama", "Karl Popper: tek bir aykırı örnek teoriyi çürütmeye yeter", "Thomas Kuhn: bilim paradigmaların değişimiyle (devrimlerle) ilerler"] },
  { email: "pelin.eren.felsefe@community.zigo.app", area: "TYT Felsefe", grade: "10-12. Sınıf", title: "Felsefi Düşüncenin Temel Özellikleri", badge: "TYT Felsefe • Giriş", palette: "emerald", tip: "Felsefe yığılımlı (kümülatif) ilerler ama bilimde olduğu gibi kesin sonuca ulaşarak ilerlemez!", points: ["Sorgulayıcı, eleştirel ve refleksif (kendine dönük) düşüncedir", "Özneldir fakat akla ve tutarlı gerekçelendirmeye dayanır", "Sorular cevaplardan daha önemlidir"] },

  // 11. melis.korkmaz.eng
  { email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "LGS & YDT", title: "Present Perfect vs Simple Past Farkı", badge: "İngilizce • Zamanlar", palette: "sky", tip: "Cümlede 'yesterday, last year, in 2020' gibi net geçmiş zaman varsa daima Simple Past kullan!", points: ["Simple Past: geçmişte başlamış ve bitmiş, zamanı belli eylemler", "Present Perfect: etkisi süren veya zamanı belirtilmemiş deneyimler", "'Since' başlangıç noktası, 'For' ise süre bildirir"] },
  { email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "LGS & Lise", title: "If Clauses (Koşul Cümleleri) 0-1-2 Özeti", badge: "İngilizce • Conditionals", palette: "indigo", tip: "If kısmında asla 'will' veya 'would' kullanma!", points: ["Type 0 (Genel gerçek): If + Present, Present", "Type 1 (Muhtemel): If + Present, will + V1", "Type 2 (Hayali/Şimdi): If + Past (V2), would + V1"] },
  { email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "8-12. Sınıf", title: "Passive Voice (Edilgen Yapı) Kurma Formülü", badge: "İngilizce • Grammar", palette: "emerald", tip: "Passive = be (zamanına göre) + V3! Özneyi değil, eylemden etkileneni başa al.", points: ["Present Simple Passive: am / is / are + V3", "Past Simple Passive: was / were + V3", "Modal Passive: can / must / should + be + V3"] },
  { email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "8-12. Sınıf", title: "Bağlaçlarda Zıtlık: Although vs Despite", badge: "İngilizce • Linkers", palette: "amber", tip: "Although / Even though tam cümle alır; Despite / In spite of isim veya V-ing alır!", points: ["Although it rained, we went out. (S + V)", "Despite the rain, we went out. (Noun)", "However cümle başında noktalama ile zıtlık kurar"] },
  { email: "melis.korkmaz.eng@community.zigo.app", area: "5-8. Sınıf İngilizce", grade: "LGS & YDT", title: "İngilizce Paragraf Sorularında Anahtar Kelime Tekniği", badge: "İngilizce • Reading", palette: "rose", tip: "Doğru şık çoğu zaman metindeki kelimenin birebir aynısı değil, eş anlamlısıdır (paraphrase)!", points: ["Önce soru kökünü oku, ne aradığını bil", "'True/False' sorularında 'only, always, never' tuzaklarına dikkat", "Referans sorularında (it, they, which) bir önceki cümleye bak"] },

  // 12. hakan.uzun.de
  { email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", title: "Almanca Artikeller: Der, Die, Das İpuçları", badge: "Almanca • Artikel", palette: "amber", tip: "Her yeni ismi mutlaka artikeliyle birlikte ezberle, son ekler büyük kolaylık sağlar!", points: ["-ung, -heit, -keit, -schaft ile bitenler daima 'die'", "-chen, -lein ekli küçültme isimleri daima 'das'", "Gün, ay ve mevsim adları (der Montag, der Sommer) 'der'"] },
  { email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", title: "Almanca Cümle Kuruluşu: Fiil Her Zaman 2. Sırada!", badge: "Almanca • Satzbau", palette: "indigo", tip: "Düz cümlede zaman veya yer başa gelse bile çekimli fiil daima 2. pozisyonda kalır!", points: ["Özne başta: Ich lerne heute Deutsch.", "Zaman başta: Heute lerne ich Deutsch.", "Evet/Hayır sorularında fiil 1. sıraya geçer: Lernst du Deutsch?"] },
  { email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", title: "Modalverben: Können, Müssen, Wollen Kullanımı", badge: "Almanca • Modalverben", palette: "sky", tip: "Modal fiil 2. sırada çekimlenir, asıl fiil ise cümlenin en sonuna mastar (-en) gider!", points: ["können (yapabilmek): Ich kann gut schwimmen.", "müssen (zorunda olmak): Wir müssen heute lernen.", "wollen (istemek): Er will Arzt werden."] },
  { email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", title: "Perfekt (Geçmiş Zaman): Haben mı Sein mı?", badge: "Almanca • Perfekt", palette: "emerald", tip: "Hareket/yer değiştirme ve durum değişikliği bildiren fiiller 'sein', diğerleri 'haben' alır!", points: ["gehen, fahren, kommen, fliegen → sein + Partizip II", "machen, lernen, spielen, kaufen → haben + Partizip II", "Partizip II fiil her zaman cümlenin en sonunda yer alır"] },
  { email: "hakan.uzun.de@community.zigo.app", area: "5-8. Sınıf Almanca", grade: "9-12. Sınıf", title: "Akkusativ ve Dativ Farkını Kolayca Anlamak", badge: "Almanca • Kasus", palette: "rose", tip: "Akkusativ 'neyi/kimi' (belirtme), Dativ ise 'kime/nerede' (yönelme/bulunma) sorusuna yanıt verir!", points: ["Akkusativ'de sadece 'der' artikeli 'den' olur", "Dativ'de der/das → dem, die → der, çoğul die → den (+n)", "mit, nach, bei, seit, von, zu edatları her zaman Dativ ister"] },

  // 13. esra.demirbas.ilkokul
  { email: "esra.demirbas.ilkokul@community.zigo.app", area: "1. Sınıf Matematik", grade: "1-4. Sınıf", title: "Onluk ve Birlik Kavramını Somutlaştırma", badge: "İlkokul • Matematik", palette: "emerald", tip: "10 tane çubuğu lastikle bağlayıp '1 Onluk' yapmak basamak değerini kalıcı öğretir!", points: ["10 birlik = 1 onluk modelini pipet veya fasulye ile kur", "İki basamaklı sayıyı önce onluk sonra birlik diye oku", "Günlük 5 dakikalık zihinden onluk tamamlama oyunu oyna"] },
  { email: "esra.demirbas.ilkokul@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "1-4. Sınıf", title: "İlkokulda Okuma Hızı ve Anlama Dengesi", badge: "İlkokul • Türkçe", palette: "sky", tip: "Hızlı okumaktan önce noktalama işaretlerinde duraklayarak anlayarak okumayı hedefleyin!", points: ["Günde 15 dakika sesli ve vurgulu okuma yapın", "Okuma sonrası 'Kim, nerede, ne zaman?' 3 soru sorun", "Çocuğun ilgisini çeken resimli hikaye kitaplarını seçtirin"] },
  { email: "esra.demirbas.ilkokul@community.zigo.app", area: "2. Sınıf Matematik", grade: "2-4. Sınıf", title: "Çarpım Tablosunu Ezberlemeden Öğrenme", badge: "İlkokul • Çarpma", palette: "amber", tip: "Çarpmanın 'tekrarlı toplama' olduğunu ritmik saymayla birleştirince ezber yükü kalmaz!", points: ["Önce 2'şer, 5'er ve 10'ar ritmik saymayı pekiştir", "Değişme özelliğini (3×4 = 4×3) göstererek yükü yarıya indir", "Günlük hayattan örnekler kur (4 tabakta 3 elma)"] },
  { email: "esra.demirbas.ilkokul@community.zigo.app", area: "1-4. Sınıf Hayat Bilgisi", grade: "1-3. Sınıf", title: "Sorumluluk Bilinci ve Kendi Çantasını Hazırlama", badge: "İlkokul • Hayat Bilgisi", palette: "rose", tip: "Akşamdan ders programına bakıp çantayı birlikte kontrol etmek sabah stresini bitirir.", points: ["Çalışma masasında sadece o anki dersin aracı kalsın", "Görsel haftalık ders programı masaya asılsın", "Çabayı övün, sonucun kusursuz olmasını beklemeyin"] },
  { email: "esra.demirbas.ilkokul@community.zigo.app", area: "4. Sınıf Matematik", grade: "4. Sınıf", title: "Kesirleri Mutfakta Pizza ve Elma ile Anlatmak", badge: "İlkokul • Kesirler", palette: "indigo", tip: "Payda bütünün kaç eş parçaya bölündüğünü, pay ise kaç parçasının alındığını gösterir.", points: ["Elmayı 2, 4 ve 8 eş parçaya bölerek yarım-çeyrek kıyasla", "Birim kesirlerin (1/2 > 1/4 > 1/8) mantığını görerek kavrat", "Sayı doğrusu üzerinde 0 ile 1 arasını bölerek göster"] },

  // 14. murat.yildirim.fen
  { email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", title: "Mevsimlerin Oluşumu: Eksen Eğikliği ve Güneş Açısı", badge: "LGS Fen • 1. Ünite", palette: "amber", tip: "Dünya'nın Güneş'e uzaklığı mevsimleri belirlemez; temel sebep 23°27' eksen eğikliğidir!", points: ["21 Haziran: Yengeç Dönencesine dik, Kuzey'de yaz başlar", "21 Aralık: Oğlak Dönencesine dik, Kuzey'de kış başlar", "21 Mart ve 23 Eylül: Ekinoks, tüm dünyada gece-gündüz eşit"] },
  { email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", title: "Basınç: Katı, Sıvı ve Gaz Basıncı Özeti", badge: "LGS Fen • Basınç", palette: "sky", tip: "Katı basıncı ağırlık/yüzey alanı (G/S), sıvı basıncı ise derinlik × yoğunluk (h·d) ile bulunur!", points: ["Katılarda yüzey alanı azalırsa basınç artar (bıçak ağzı)", "Sıvı basıncı kabın şekline değil, sadece derinliğe ve yoğunluğa bağlıdır", "Açık hava basıncı deniz seviyesinden yükseğe çıkıldıkça azalır"] },
  { email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", title: "DNA ve Genetik Kod: Nükleotid Sıralaması", badge: "LGS Fen • DNA", palette: "emerald", tip: "Kromozom > DNA > Gen > Nükleotid (KeDiGeN kodlaması) büyüklük sırasını unutma!", points: ["Adenin karşısına Timin, Guanin karşısına Sitozin gelir", "Her nükleotid: Fosfat + Deoksiriboz Şekeri + Organik Baz", "Mutasyon gen yapısını, modifikasyon sadece gen işleyişini değiştirir"] },
  { email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "7-8. Sınıf", title: "Fiziksel ve Kimyasal Değişim Ayrımı", badge: "LGS Fen • Madde", palette: "violet", tip: "Hal değişimleri (erime, donma, buharlaşma) ve çözünme daima fiziksel değişimdir!", points: ["Fiziksel: maddenin iç yapısı değişmez (kağıdın yırtılması)", "Kimyasal: yeni madde oluşur (yanma, paslanma, mayalanma)", "Kimyasal değişimde gaz çıkışı, renk veya koku değişimi görülebilir"] },
  { email: "murat.yildirim.fen@community.zigo.app", area: "LGS Fen Bilimleri", grade: "8. Sınıf", title: "Basit Makineler: Kuvvetten Kazanç Kuralı", badge: "LGS Fen • Basit Makineler", palette: "indigo", tip: "Basit makinelerde hiçbir zaman İŞTEN veya ENERJİDEN kazanç sağlanmaz!", points: ["Kuvvetten kazanç varsa aynı oranda yoldan kayıp vardır", "Sabit makara kuvvetten kazanç sağlamaz, sadece yön değiştirir", "Kaldıraçlarda kuvvet kolu > yük kolu ise kuvvetten kazanç sağlanır"] },

  // 15. emre.yaman.kod
  { email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Ortaokul & Lise", title: "Algoritma Kurarken Akış Şeması Adımları", badge: "Kodlama • Algoritma", palette: "indigo", tip: "Koda geçmeden önce problemi kağıt üzerinde 4-5 net adıma bölmek hata süresini %70 azaltır!", points: ["Girdi (Input) ne, beklenen Çıktı (Output) ne?", "Karar noktalarını (Eğer / Değilse) elmas kutu ile çiz", "Tekrar eden işleri döngüye (Loop) al"] },
  { email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Ortaokul & Lise", title: "Python'da Liste (List) ve Sözlük (Dict) Farkı", badge: "Python • Veri Yapıları", palette: "sky", tip: "Sıralı koleksiyonlar için liste [], anahtar-değer eşleşmesi için sözlük {} kullan!", points: ["Liste: indeks numarasıyla (0, 1, 2...) erişilir", "Sözlük: öğrenci adı → not gibi anahtar ile anında erişilir", "Büyük aramalarda sözlük/küme (set) listeden çok daha hızlıdır"] },
  { email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Ortaokul & Lise", title: "Hata Ayıklama (Debugging) İçin 3 Altın Kural", badge: "Kodlama • Debugging", palette: "rose", tip: "Hata mesajını baştan sona değil, en alttaki satır ve dosya numarasından okumaya başla!", points: ["Değişkenin o satırdaki gerçek değerini yazdırıp kontrol et", "Büyük problemi küçük çalışan parçalara böl", "Her değişiklikten sonra tek bir şeyi test et"] },
  { email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Ortaokul & Lise", title: "İkili (Binary) Sayı Sistemini 1 Dakikada Anla", badge: "Bilgisayar Bilimi • Binary", palette: "emerald", tip: "Bilgisayarlar her veriyi 2'nin kuvvetleri (1, 2, 4, 8, 16...) açık/kapalı anahtarlarıyla tutar!", points: ["0 = Kapalı, 1 = Açık (1 Bit)", "8 Bit = 1 Byte (0'dan 255'e kadar 256 değer)", "Örnek: 1010 (ikili) = 8 + 0 + 2 + 0 = 10 (onluk)"] },
  { email: "emre.yaman.kod@community.zigo.app", area: "5-8. Sınıf Teknoloji Tasarım", grade: "Tüm Sınıflar", title: "Öğrenciler İçin Güvenli Parola ve Dijital Hijyen", badge: "Bilişim • Siber Güvenlik", palette: "violet", tip: "Her platformda aynı şifreyi kullanmak yerine uzun ve benzersiz şifre cümleleri oluşturun!", points: ["En az 12 karakter, büyük-küçük harf, rakam ve sembol", "İki faktörlü doğrulamayı (2FA) mutlaka aktif et", "Tanımadığın bağlantılara kişisel bilgini asla girme"] },

  // 16. deniz.aydin.pdr
  { email: "deniz.aydin.pdr@community.zigo.app", area: "LGS Türkçe", grade: "LGS & YKS", title: "Erteleme Alışkanlığını Kıran 5 Dakika Kuralı", badge: "PDR • Motivasyon", palette: "violet", tip: "Beyin büyük görevden kaçar; 'Sadece 5 dakika oturacağım' diyerek başla, devamı gelir!", points: ["Görevi gözünde büyütme, ilk küçük adımı seç", "5 dakika boyunca sadece önündeki 3 soruya bak", "Başladığın an başlangıç direnci kırılır"] },
  { email: "deniz.aydin.pdr@community.zigo.app", area: "TYT Türkçe", grade: "LGS & YKS", title: "Deneme Sınavı Sonrası Duygusal Toparlanma", badge: "PDR • Sınav Psikolojisi", palette: "indigo", tip: "Deneme sonucu senin zekanı değil, sadece o günkü konu ve süre stratejini ölçer!", points: ["İlk 1 saat sonucu kafana takma, biraz nefes al", "Sonra sadece yanlış yaptığın soruları konularına göre grupla", "Her deneme gerçek sınavda yapacağın bir hatayı önceden temizler"] },
  { email: "deniz.aydin.pdr@community.zigo.app", area: "TYT Matematik", grade: "Tüm Sınıflar", title: "Pomodoro Tekniğini Kendine Göre Uyarlama", badge: "PDR • Odak Yönetimi", palette: "emerald", tip: "25+5 odak bloğu sıkıcı gelen dersler için, 45+10 ise uzun deneme/problem çözümü için idealdir!", points: ["Odak sırasında bildirimleri tamamen kapat", "5 dakikalık molada sosyal medyaya değil, su içip esnemeye yönel", "4 bloktan sonra 20 dakikalık uzun mola ver"] },
  { email: "deniz.aydin.pdr@community.zigo.app", area: "LGS Türkçe", grade: "Veli & Öğrenci", title: "Veli-Öğrenci İletişiminde Yapıcı Geri Bildirim", badge: "PDR • Aile İletişimi", palette: "amber", tip: "'Neden düşük aldın?' yerine 'Bu konuda sana nasıl destek olabiliriz?' sorusu güven inşa eder.", points: ["Kıyaslama yapmak motivasyonu artırır sanılır ama kaygıyı büyütür", "Süreci ve emeği takdir etmek özgüveni besler", "Haftalık hedefler öğrenciyle birlikte belirlenmelidir"] },
  { email: "deniz.aydin.pdr@community.zigo.app", area: "TYT Türkçe", grade: "LGS & YKS", title: "Sınav Sabahı Rutini Nasıl Olmalı?", badge: "PDR • Sınav Günü", palette: "sky", tip: "Sınav sabahı yeni bir şey öğrenmeye çalışma; alışık olduğun kahvaltı ve sakin tempo yeterlidir!", points: ["Kimlik ve giriş belgelerini bir akşam önceden hazırla", "Sınavdan önceki akşam hafif bir yürüyüş ve erken uyku", "İlk 2 soruda heyecan normaldir, 3 derin nefesle odağı topla"] },

  // 17. kerem.demirci.yks
  { email: "kerem.demirci.yks@community.zigo.app", area: "TYT Matematik", grade: "YKS", title: "TYT Branş Denemeleri Ne Zaman ve Nasıl Çözülmeli?", badge: "YKS Strateji • TYT", palette: "indigo", tip: "Türkçe ve Matematik branş denemelerini mutlaka gerçek sınav saati olan 10:15 civarında çöz!", points: ["Konuların %60'ı bitince haftada 2 branş denemesine başla", "Her denemede mutlaka kronometre tut", "Bittiğinde yanlışları aynı gün içinde analiz et"] },
  { email: "kerem.demirci.yks@community.zigo.app", area: "AYT Matematik", grade: "YKS", title: "AYT'de Net Artırmanın En Hızlı Yolu: Konu Seçimi", badge: "YKS Strateji • AYT", palette: "violet", tip: "AYT bilgi sınavıdır: her yıl banko çıkan yüksek getirili konulara öncelik ver!", points: ["Matematikte: Fonksiyonlar, Polinom, Logaritma, Dizi, Türev-İntegral", "Fende: eksik üniteleri küçük parçalara bölerek kapat", "Süre sıkıntısı olmadığı için dikkat hatalarını sıfırla"] },
  { email: "kerem.demirci.yks@community.zigo.app", area: "TYT Türkçe", grade: "YKS", title: "Yanlış Soru Defteri Nasıl Tutulur?", badge: "YKS Strateji • Analiz", palette: "emerald", tip: "Deftere sadece soruyu değil, 'Neden yanlış yaptım?' (Bilgi / Dikkat / Süre) notunu da yaz!", points: ["Soruyu kesip yapıştır veya fotoğrafını kategorize et", "Pazar günleri sadece bu defterdeki soruları tekrar çöz", "Aynı konudan 3 kez hata çıkıyorsa o konuya mini kamp yap"] },
  { email: "kerem.demirci.yks@community.zigo.app", area: "TYT Matematik", grade: "YKS", title: "Sınavda Turlama Tekniği ile +10 Net", badge: "YKS Strateji • Zaman", palette: "amber", tip: "Tek bir zor soruya 4 dakika harcamak, arkadaki 3 kolay soruyu yakmak demektir!", points: ["1. Tur: Anında gördüğün ve bildiğin soruları çöz", "90 saniyede ilerlemeyen soruya işaret koyup geç", "2. Tur: Kalan sürede işaretli sorulara sakin kafayla dön"] },
  { email: "kerem.demirci.yks@community.zigo.app", area: "AYT Matematik", grade: "YKS", title: "Son 90 Günde Haftalık Çalışma Dengesi", badge: "YKS Strateji • Plan", palette: "sky", tip: "Haftanın 5 günü konu+soru, 1 günü genel deneme+analiz, 1 günü yarım gün dinlenme olmalı!", points: ["TYT hızını korumak için her gün 20 paragraf + 15 problem", "Günün ana bloğunu AYT alan derslerine ayır", "Tükenmişlik yaşamamak için haftada yarım gün mutlaka mola ver"] },

  // 18. sinan.acar.kpss
  { email: "sinan.acar.kpss@community.zigo.app", area: "TYT Tarih", grade: "KPSS", title: "KPSS Tarih'te Kronoloji ve Bağlam Kurma", badge: "KPSS • Tarih", palette: "amber", tip: "Olayları tek tek tarih ezberleyerek değil, neden-sonuç zinciri kurarak öğren!", points: ["Islahatların hangi padişah döneminde yapıldığını grupla", "Kurtuluş Savaşı cephelerini ve antlaşmalarını eşleştir", "Günde 30 çıkmış/benzer tarih sorusu ile pekiştir"] },
  { email: "sinan.acar.kpss@community.zigo.app", area: "TYT Coğrafya", grade: "KPSS", title: "KPSS Coğrafya: Harita Üzerinden Türkiye", badge: "KPSS • Coğrafya", palette: "emerald", tip: "Dilsiz Türkiye haritası üzerinde dağları, ovaları, barajları ve madenleri bizzat işaretle!", points: ["Kırık, kıvrım ve volkanik dağları bölgelere göre çiz", "Madenlerin çıkarıldığı ve işlendiği şehirleri ayır", "Tarım ürünlerinde iklim ve toprak eşleştirmesini unutma"] },
  { email: "sinan.acar.kpss@community.zigo.app", area: "TYT Türkçe", grade: "KPSS", title: "KPSS Türkçe'de Sözel Mantık Puanları Cepte", badge: "KPSS • Türkçe", palette: "indigo", tip: "Sözel mantıkta tablo kurmayı öğrenen aday her sınavda 4 neti garantiler!", points: ["Önce kesin verilen ifadeleri tabloya yerleştir", "Olasılıkları 2 ayrı satır/sütun olarak göster", "Soruların hepsini aynı tablo üzerinden hızlıca çöz"] },
  { email: "sinan.acar.kpss@community.zigo.app", area: "TYT Matematik", grade: "KPSS", title: "KPSS Vatandaşlık: Yasama, Yürütme, Yargı", badge: "KPSS • Vatandaşlık", palette: "sky", tip: "Anayasa değişiklikleri ve süreleri (toplantı yeter sayısı, veto vb.) karşılaştırmalı tabloda tut!", points: ["1982 Anayasası temel hak ve ödevler sınıflandırması", "TBMM görev ve yetkileri ile Cumhurbaşkanlığı kararnameleri", "İdare hukuku: merkezi yönetim ve yerel yönetimler ayrımı"] },
  { email: "sinan.acar.kpss@community.zigo.app", area: "TYT Matematik", grade: "KPSS", title: "Çalışan Adaylar İçin Akşam KPSS Programı", badge: "KPSS • Çalışma Planı", palette: "violet", tip: "Günde 2 saat odaklı akşam çalışması + hafta sonu 1 deneme uzun vadede kazandırır!", points: ["Hafta içi 20:30-22:30 arası 2 verimli ders bloğu", "Sabah işe giderken sesli not veya kısa tekrar", "Hafta sonu genel tekrar ve deneme analizi"] },

  // 19. nihal.kaya.ozel
  { email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "Özel Eğitim", palette: "emerald", title: "Dikkat Eksikliği Olan Öğrencide Masa Düzeni", badge: "Özel Eğitim • Odak", tip: "Görsel uyaranı azaltılmış sade bir çalışma alanı odak süresini 2 katına çıkarır!", points: ["Masada sadece o an kullanılacak tek defter ve kalem olsun", "Çalışmayı 10-15 dakikalık kısa ve başarılabilir parçalara böl", "Her küçük tamamlanan adım için anında olumlu geri bildirim ver"] },
  { email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "Özel Eğitim", palette: "sky", title: "Disleksi Dostu Okuma Çalışması İpuçları", badge: "Özel Eğitim • Okuma", tip: "Çoklu duyusal yöntem (görme + duyma + dokunma) harf ve hece kalıcılığını artırır!", points: ["Satır takibi için renkli okuma cetveli veya parmak kullanın", "Hecelemeyi ritmik alkış veya renkli hece kartlarıyla destekleyin", "Zaman baskısı kurmadan güvenli bir okuma ortamı sağlayın"] },
  { email: "nihal.kaya.ozel@community.zigo.app", area: "1. Sınıf Matematik", grade: "Özel Eğitim", palette: "amber", title: "Diskalkulide Somut Materyal ile Matematik", badge: "Özel Eğitim • Matematik", tip: "Sayıları soyut semboller yerine bloklar, boncuklar ve parmaklarla somutlaştırın!", points: ["Her işlemde önce gerçek nesnelerle modelleme yapın", "Büyük fontlu ve geniş boşluklu çalışma kağıtları kullanın", "Günlük yaşamda (alışveriş, saat, ölçme) sayıları pekiştirin"] },
  { email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Hayat Bilgisi", grade: "Özel Eğitim", palette: "rose", title: "Görsel Rutin Kartları ile Günlük Planlama", badge: "Özel Eğitim • Rutin", tip: "Öngörülebilir günlük akış çocuğun kaygısını azaltır ve bağımsızlık becerisini güçlendirir!", points: ["Sabah, okul sonrası ve akşam adımlarını resimlerle sıralayın", "Tamamlanan her adımı çocuğun kendisinin işaretlemesini sağlayın", "Geçişlerden 5 dakika önce sözel hatırlatma yapın"] },
  { email: "nihal.kaya.ozel@community.zigo.app", area: "1-4. Sınıf Türkçe", grade: "Özel Eğitim", palette: "indigo", title: "Güçlü Yönleri Keşfetmek: Bireysel İlerleme", badge: "Özel Eğitim • Rehberlik", tip: "Her çocuğun öğrenme hızı ve kanalı farklıdır; kıyaslama değil bireysel gelişim esastır.", points: ["Görsel, işitsel veya kinestetik baskın öğrenme stilini gözlemleyin", "Zorlandığı alanın yanına mutlaka iyi olduğu bir etkinliği ekleyin", "Okul, öğretmen ve aile iş birliğini düzenli tutun"] },

  // 20. dilara.san.muzik
  { email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Tüm Sınıflar", title: "Nota Değerleri ve Vuruş Sürelerini Kavrama", badge: "Müzik • Ritim & Nota", palette: "rose", tip: "Birlik (4 vuruş), İkilik (2 vuruş), Dörtlük (1 vuruş), Sekizlik (1/2 vuruş) el çırparak çalış!", points: ["Önce sabit tempoda metronomla 4/4'lük say", "Nota isimlerini değil önce ritim kalıplarını seslendir", "Ta-a (2 vuruş), Ta (1 vuruş), Ti-ti (yarımşar) kodlamasını kullan"] },
  { email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Tüm Sınıflar", title: "Sol Anahtarı Çizgiler ve Aralıklar Kodlaması", badge: "Müzik • Solfej", palette: "indigo", tip: "Sol anahtarında alttan yukarı çizgiler: Mi-Sol-Si-Re-Fa; aralıklar: Fa-La-Do-Mi!", points: ["Porte 5 çizgi ve 4 aralıktan oluşur", "Sol anahtarı 2. çizgiden başlar ve o çizgiye 'Sol' adını verir", "Her gün 5 dakika nota okuma alıştırması hız kazandırır"] },
  { email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Tüm Sınıflar", title: "Ders Çalışırken Odak Müziği Nasıl Seçilmeli?", badge: "Müzik • Odaklanma", palette: "sky", tip: "Okuma ve ezber yaparken sözlü şarkılar dikkati böler; sözsüz enstrümantal veya doğa sesleri seç!", points: ["60-80 BPM arası sakin piyano veya klasik müzik odağı destekler", "Sözlü müzikler beynin dil merkezini meşgul eder", "Ses seviyesini düşük arka plan düzeyinde tut"] },
  { email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Ortaokul & Lise", title: "Major ve Minor Gam Arasındaki Duygu Farkı", badge: "Müzik • Armoni", palette: "amber", tip: "Major diziler parlak ve neşeli, Minor diziler ise daha hüzünlü ve derin tınlar!", points: ["Do Major dizisi hiç arıza (diyez/bemol) almaz", "La Minor, Do Major'un ilgili minörüdür (aynı seslerden oluşur)", "3. derece sesi major ve minor karakteri belirleyen temel farktır"] },
  { email: "dilara.san.muzik@community.zigo.app", area: "1-4. Sınıf Müzik", grade: "Tüm Sınıflar", title: "Nefes ve Diyafram Kontrolü Egzersizi", badge: "Müzik • Şan & Nefes", palette: "emerald", tip: "4 saniye burundan derin nefes al, 4 saniye tut, 8 saniyede kontrollü 'sss' sesiyle ver!", points: ["Omuzları kaldırmadan karın (diyafram) bölgesini genişlet", "Düzenli nefes egzersizi hem şan hem sınav heyecanını yönetir", "Günde 3 dakika tekrar ses kalitesini ve odaklanmayı artırır"] },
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
      .select("id, email, full_name")
      .in("email", [...new Set(POSTS_V3.map((p) => p.email))]),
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

  for (let i = 0; i < POSTS_V3.length; i += 1) {
    const item = POSTS_V3[i];
    const user = userMap.get(item.email);
    if (!user) {
      console.warn("User not found:", item.email);
      continue;
    }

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

    const webpBuffer = await renderTeacherCardWebp(item, user.full_name || "Doğrulanmış Öğretmen");
    const storagePath = `community/teacher-pack-3/${String(i + 1).padStart(3, "0")}-${slugify(item.title)}.webp`;
    const { error: upErr } = await supabase.storage
      .from("social-media")
      .upload(storagePath, webpBuffer, {
        contentType: "image/webp",
        upsert: true,
      });

    if (upErr) throw upErr;

    const { data: pubData } = supabase.storage.from("social-media").getPublicUrl(storagePath);
    const h = hashString(`${user.id}-${item.title}`);
    const tier = h % 100;
    const likes = tier < 65 ? 16 + (h % 52) : tier < 90 ? 68 + (h % 82) : 150 + (h % 135);
    const saves = Math.max(4, Math.round(likes * (0.28 + ((h % 25) / 100))));
    const shares = Math.max(1, Math.round(likes * (0.09 + (((h >> 4) % 12) / 100))));
    const comments = tier < 18 ? 0 : 1 + (h % 4);
    const createdAt = new Date(now - (i + 1) * 7 * 60 * 1000).toISOString();

    const { error: insErr } = await supabase.from("social_posts").insert({
      author_id: user.id,
      area_id: resolveAreaId(item.area),
      title: item.title,
      caption: item.tip,
      media_url: pubData.publicUrl,
      media_type: "image",
      is_reel: false,
      is_discoverable: true,
      followers_only: false,
      target_audience: "all",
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
    if (created % 20 === 0) {
      console.log(`Progress: ${created}/100 teacher v3 posts created...`);
    }
  }

  console.log(JSON.stringify({ totalTarget: POSTS_V3.length, created, skipped }));
}

main().catch((err) => {
  console.error("Failed:", err);
  process.exit(1);
});
