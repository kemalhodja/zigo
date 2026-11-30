export type Category = "Fen Bilimleri" | "Sosyal Bilgiler" | "Matematik" | "Türkçe" | "Genel Kültür";

export interface TabooCard {
  id: string;
  category: Category;
  word: string;
  forbidden: string[];
  aiDescriptions: string[];
}

export const TABOO_LIBRARY: TabooCard[] = [
  // Fen Bilimleri (8)
  { id: "f1", category: "Fen Bilimleri", word: "FOTOSENTEZ", forbidden: ["Bitki", "Güneş", "Oksijen", "Yeşil", "Su"], aiDescriptions: ["Canlıların kendi besinlerini üretmek için ışık kullandıkları süreçtir.", "Soluduğumuz havayı temizleyen üretim işlemidir."] },
  { id: "f2", category: "Fen Bilimleri", word: "YERÇEKİMİ", forbidden: ["Newton", "Elma", "Düşmek", "Dünya", "Kütle"], aiDescriptions: ["Gezegenlerin bizi merkezine doğru çektiği görünmez güçtür.", "Zıpladığımızda yere geri inmemizi sağlayan kuvvettir."] },
  { id: "f3", category: "Fen Bilimleri", word: "DNA", forbidden: ["Gen", "Sarmal", "Kalıtım", "Hücre", "Kromozom"], aiDescriptions: ["Tüm canlıların genetik şifresini taşıyan moleküldür.", "Anne ve babamızdan bize geçen özelliklerin yazılı olduğu biyolojik koddur."] },
  { id: "f4", category: "Fen Bilimleri", word: "ENERJİ", forbidden: ["Güç", "Elektrik", "Hareket", "Isı", "Işık"], aiDescriptions: ["İş yapabilme yeteneğidir, evrendeki hiçbir şey varken yok, yokken var olamaz.", "Makinelerin çalışmasını veya bizim koşmamızı sağlayan temel kaynaktır."] },
  { id: "f5", category: "Fen Bilimleri", word: "EVRİM", forbidden: ["Darwin", "Maymun", "Değişim", "Zaman", "Canlı"], aiDescriptions: ["Canlı türlerinin nesiller boyunca geçirdiği biyolojik değişim sürecidir.", "Doğal seçilim yoluyla hayatta kalma ve uyum sağlama mekanizmasıdır."] },
  { id: "f6", category: "Fen Bilimleri", word: "MİKROSKOP", forbidden: ["Küçük", "Hücre", "Mercek", "Büyütmek", "Laboratuvar"], aiDescriptions: ["Çıplak gözle görülemeyen yapıları katbekat büyüterek incelememizi sağlayan araçtır.", "Biyoloji deneylerinde bakterileri ve dokuları gözlemlemek için kullanılır."] },
  { id: "f7", category: "Fen Bilimleri", word: "ATOM", forbidden: ["Proton", "Nötron", "Elektron", "Çekirdek", "Madde"], aiDescriptions: ["Maddenin kimyasal özelliklerini taşıyan en küçük yapı taşıdır.", "Merkezindeki çekirdek etrafında dönen parçacıklardan oluşur."] },
  { id: "f8", category: "Fen Bilimleri", word: "ATMOSFER", forbidden: ["Hava", "Gaz", "Katman", "Oksijen", "Gökyüzü"], aiDescriptions: ["Yeryüzünü çepeçevre saran ve yaşamı koruyan gaz tabakasıdır.", "Güneşin zararlı ışınlarını süzen ve iklim olaylarının gerçekleştiği katmandır."] },
  // Sosyal Bilgiler (8)
  { id: "s1", category: "Sosyal Bilgiler", word: "CUMHURİYET", forbidden: ["Atatürk", "Halk", "Yönetim", "Egemenlik", "Seçim"], aiDescriptions: ["Vatandaşların kendi liderlerini belirleme hakkına sahip olduğu devlet biçimidir.", "Krallık veya padişahlığın zıttı olan, özgür iradeye dayalı yönetim şeklidir."] },
  { id: "s2", category: "Sosyal Bilgiler", word: "PİRİ REİS", forbidden: ["Harita", "Denizci", "Osmanlı", "Pusula", "Kaptan"], aiDescriptions: ["Kitab-ı Bahriye eserini yazan ve tüm dünyayı çizen ünlü Türk bilginidir.", "Amerika kıtasını oldukça isabetli şekilde kağıda döken tarihi şahsiyettir."] },
  { id: "s3", category: "Sosyal Bilgiler", word: "PİRAMİT", forbidden: ["Mısır", "Firavun", "Mezar", "Üçgen", "Çöl"], aiDescriptions: ["Antik çağda krallar için inşa edilmiş devasa taş anıtlardır.", "Dünyanın yedi harikasından biri olan, çöldeki devasa geometrik yapılardır."] },
  { id: "s4", category: "Sosyal Bilgiler", word: "DEMOKRASİ", forbidden: ["Oy", "Halk", "Meclis", "Seçim", "Parti"], aiDescriptions: ["Herkesin eşit haklara sahip olduğu ve kararlara katıldığı yönetim sistemidir.", "Çoğunluğun kararının geçerli olduğu, insan haklarına saygılı rejim türüdür."] },
  { id: "s5", category: "Sosyal Bilgiler", word: "PUSULA", forbidden: ["Yön", "Kuzey", "İğne", "Mıknatıs", "Deniz"], aiDescriptions: ["Coğrafi yönleri bulmaya yarayan manyetik göstergeli alettir.", "Keşifler çağında denizcilerin açık sularda rotasını korumasını sağlamıştır."] },
  { id: "s6", category: "Sosyal Bilgiler", word: "ANAYASA", forbidden: ["Devlet", "Kanun", "Hak", "Madde", "Özgürlük"], aiDescriptions: ["Bir ülkenin temel yönetim ilkelerini ve vatandaş haklarını belirleyen en üst hukuk metnidir.", "Diğer tüm yasaların uygun olmak zorunda olduğu temel sözleşmedir."] },
  { id: "s7", category: "Sosyal Bilgiler", word: "İPEK YOLU", forbidden: ["Ticaret", "Çin", "Kervan", "Avrupa", "İpek"], aiDescriptions: ["Asya ile Avrupa'yı birbirine bağlayan tarihin en ünlü ticaret güzergâhıdır.", "Yüzyıllar boyunca doğudan batıya değerli kumaşların ve kültürlerin taşınmasını sağlamıştır."] },
  { id: "s8", category: "Sosyal Bilgiler", word: "EKVATOR", forbidden: ["Dünya", "Çizgi", "Kutup", "Sıcak", "Paralel"], aiDescriptions: ["Yerküreyi kuzey ve güney yarımküre olarak iki eş parçaya bölen hayali çizgidir.", "Üzerinde güneş ışınlarının yıl boyunca dik veya dike yakın düştüğü en uzun paraleldir."] },
  // Matematik (8)
  { id: "m1", category: "Matematik", word: "ÜÇGEN", forbidden: ["Köşe", "Kenar", "Açı", "Geometri", "Pisagor"], aiDescriptions: ["İç açılarının toplamı her zaman 180 derece olan kapalı geometrik şekildir.", "Sadece üç noktanın birleştirilmesiyle oluşan en basit çokgendir."] },
  { id: "m2", category: "Matematik", word: "Pİ SAYISI", forbidden: ["Çember", "Daire", "Çevre", "Matematik", "3.14"], aiDescriptions: ["Sonsuza kadar tekrar etmeden uzayıp giden o meşhur irrasyonel sabittir.", "Yuvarlak bir şeklin çevresinin, çapına bölünmesiyle elde edilen değerdir."] },
  { id: "m3", category: "Matematik", word: "KAREKÖK", forbidden: ["Sayı", "Çarpma", "Karesi", "Matematik", "İşlem"], aiDescriptions: ["Hangi sayının kendisiyle çarpıldığında bu sonucu verdiğini bulma işlemidir.", "Dokuz için üç, on altı için dört sonucunu veren matematiksel araçtır."] },
  { id: "m4", category: "Matematik", word: "ALGORİTMA", forbidden: ["Kod", "Adım", "Bilgisayar", "Program", "Çözüm"], aiDescriptions: ["Bir problemi çözmek için izlenmesi gereken mantıksal adımlar dizisidir.", "Yazılımların temelini oluşturan, sırasıyla uygulanan komutlar bütünüdür."] },
  { id: "m5", category: "Matematik", word: "ASAL SAYI", forbidden: ["Bölen", "Bir", "Kendisi", "İki", "Çarpan"], aiDescriptions: ["Yalnızca bire ve kendisine kalansız bölünebilen birden büyük tam sayıdır.", "En küçüğü iki olan ve diğer tüm örnekleri tek olan özel sayı grubudur."] },
  { id: "m6", category: "Matematik", word: "ORTALAMA", forbidden: ["Toplam", "Bölme", "Not", "Veri", "Sayı"], aiDescriptions: ["Bir veri grubundaki tüm değerlerin toplanıp eleman sayısına bölünmesiyle bulunur.", "Karne veya sınav performansını özetlemek için sıkça hesaplanan istatistik değeridir."] },
  { id: "m7", category: "Matematik", word: "HİPOTENÜS", forbidden: ["Dik", "Üçgen", "Kenar", "Pisagor", "Uzun"], aiDescriptions: ["Doksan derecelik açının tam karşısında yer alan en uzun kenardır.", "Kareleri toplamı kuralında eşitliğin tek başına duran tarafıdır."] },
  { id: "m8", category: "Matematik", word: "SİMETRİ", forbidden: ["Ayna", "Eşit", "Katlamak", "Şekil", "Yansıma"], aiDescriptions: ["Bir şeklin ortadan bölündüğünde iki yanının birbirinin tıpatıp yansıması olma durumudur.", "Kelebek kanatlarında ve düzgün çokgenlerde görülen denge kuralıdır."] },
  // Türkçe (8)
  { id: "t1", category: "Türkçe", word: "SIFAT", forbidden: ["İsim", "Ön ad", "Nitelemek", "Kelime", "Renk"], aiDescriptions: ["Varlıkların nasıl olduğunu, durumlarını veya sayılarını belirten sözcük türüdür.", "Bir ismin önüne gelerek ona özellik katan dilbilgisi terimidir."] },
  { id: "t2", category: "Türkçe", word: "MASAL", forbidden: ["Keloğlan", "Peri", "Uyku", "Kitap", "Çocuk"], aiDescriptions: ["Bir varmış bir yokmuş diye başlayan, genellikle olağanüstü olayların anlatıldığı türdür.", "Kahramanları devler, cinler veya cadılar olan hayali edebiyat türüdür."] },
  { id: "t3", category: "Türkçe", word: "KAFİYE", forbidden: ["Şiir", "Uyak", "Mısra", "Ses", "Uyum"], aiDescriptions: ["Dizelerin sonlarındaki ses benzerliklerine verilen isimdir.", "Aruz veya hece ölçüsüyle yazılan eserlerdeki ritmik bitişlerdir."] },
  { id: "t4", category: "Türkçe", word: "DEYİM", forbidden: ["Atasözü", "Mecaz", "Anlam", "Söz", "Kalıplaşmış"], aiDescriptions: ["Gerçek anlamından uzaklaşarak yeni bir kavramı karşılayan kalıplaşmış söz gruplarıdır.", "Etekleri zil çalmak veya göze girmek gibi, kültürümüze özgü ifadelerdir."] },
  { id: "t5", category: "Türkçe", word: "ZAMİR", forbidden: ["Adıl", "İsim", "Ben", "Sen", "Yerine"], aiDescriptions: ["Cümlede isimlerin yerini tutan ben, sen, o, şu gibi sözcük türüdür.", "Adı tekrar etmeden varlıkları işaret etmemizi sağlar."] },
  { id: "t6", category: "Türkçe", word: "ATASÖZÜ", forbidden: ["Öğüt", "Deneyim", "Kısa", "Eski", "Deyim"], aiDescriptions: ["Uzun gözlem ve tecrübeler sonucu oluşmuş, genellikle öğüt veren kalıplaşmış cümlelerdir.", "Damlaya damlaya göl olur örneğinde olduğu gibi halka mal olmuş bilge sözlerdir."] },
  { id: "t7", category: "Türkçe", word: "ÖZNE", forbidden: ["Yüklem", "İşi", "Yapan", "Cümle", "Öge"], aiDescriptions: ["Cümlede bildirilen işi veya eylemi gerçekleştiren temel ögedir.", "Kim veya ne sorularına yanıt vererek eylemin sahibini gösterir."] },
  { id: "t8", category: "Türkçe", word: "MECAZ", forbidden: ["Gerçek", "Anlam", "Soyut", "Kelime", "Yan"], aiDescriptions: ["Bir sözcüğün temel karşılığından sıyrılarak ilgi yoluyla kazandığı yeni anlamdır.", "Kalbi kırılmak ifadesindeki gibi sözün düz anlamı dışında kullanılmasıdır."] },
  // Genel Kültür (8)
  { id: "g1", category: "Genel Kültür", word: "SATRANÇ", forbidden: ["Şah", "Piyon", "Siyah", "Beyaz", "Mat"], aiDescriptions: ["64 karelik bir tahta üzerinde iki kişinin strateji kurarak oynadığı zeka oyunudur.", "Kralların oyunu olarak bilinen, zihinsel bir spordur."] },
  { id: "g2", category: "Genel Kültür", word: "İNTERNET", forbidden: ["Bilgisayar", "Ağ", "Wifi", "Web", "Girmek"], aiDescriptions: ["Tüm dünyanın birbirine bağlanmasını sağlayan devasa dijital iletişim ağıdır.", "Şu an benimle konuşmanı sağlayan sanal evrendir."] },
  { id: "g3", category: "Genel Kültür", word: "OSCAR", forbidden: ["Sinema", "Ödül", "Film", "Tören", "Aktör"], aiDescriptions: ["Her yıl Amerika'da sinema sektörünün en iyilerine verilen prestijli heykelciktir.", "Kırmızı halıda yürüyen ünlülerin kazanmak için yarıştığı büyük altın ödüldür."] },
  { id: "g4", category: "Genel Kültür", word: "MARATON", forbidden: ["Koşu", "Yarış", "Spor", "Atlet", "Mesafe"], aiDescriptions: ["Kırk iki kilometreden uzun süren dayanıklılık odaklı spor müsabakasıdır.", "Olimpiyatların en yorucu ve en uzun pist etkinliğidir."] },
  { id: "g5", category: "Genel Kültür", word: "OLİMPİYAT", forbidden: ["Spor", "Madalya", "Halka", "Altın", "Oyunlar"], aiDescriptions: ["Dört yılda bir dünyanın dört bir yanından atletleri buluşturan en büyük spor şölenidir.", "Birbirine geçmiş beş renkli halka simgesiyle temsil edilir."] },
  { id: "g6", category: "Genel Kültür", word: "SENFONİ", forbidden: ["Orkestra", "Müzik", "Klasik", "Şef", "Çalgı"], aiDescriptions: ["Çok sayıda yaylı ve nefesli çalgının birlikte seslendirdiği büyük boyutlu müzik eseridir.", "Beethoven ve Mozart'ın ün kazandığı çok bölümlü orkestra formudur."] },
  { id: "g7", category: "Genel Kültür", word: "TELESKOP", forbidden: ["Yıldız", "Ay", "Uzay", "Bakmak", "Gözlem"], aiDescriptions: ["Çok uzaktaki gök cisimlerini yaklaştırarak incelememizi sağlayan optik araçtır.", "Astronomların gece gökyüzünü gözlemlemek için rasathanelerde kullandığı cihazdır."] },
  { id: "g8", category: "Genel Kültür", word: "ARKEOLOJİ", forbidden: ["Kazı", "Tarih", "Eski", "Antik", "Toprak"], aiDescriptions: ["Toprak ve su altındaki eski uygarlık kalıntılarını kazarak inceleyen bilim dalıdır.", "Müzelere taşınan antik eserlerin gün yüzüne çıkarılmasını sağlar."] },
];

// Helper: Normalize strings for tolerant matching
function normalizeString(str: string): string {
  return str
    .toLocaleLowerCase("tr-TR")
    .trim()
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ı/g, "i")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]/g, ""); // Remove everything except alphanumeric
}

// Levenshtein distance for typo tolerance
function levenshteinDistance(a: string, b: string): number {
  if (a.length === 0) return b.length;
  if (b.length === 0) return a.length;
  
  const matrix = [];
  for (let i = 0; i <= b.length; i++) {
    matrix[i] = [i];
  }
  for (let j = 0; j <= a.length; j++) {
    matrix[0][j] = j;
  }
  
  for (let i = 1; i <= b.length; i++) {
    for (let j = 1; j <= a.length; j++) {
      if (b.charAt(i - 1) == a.charAt(j - 1)) {
        matrix[i][j] = matrix[i - 1][j - 1];
      } else {
        matrix[i][j] = Math.min(
          matrix[i - 1][j - 1] + 1, // substitution
          Math.min(matrix[i][j - 1] + 1, // insertion
                   matrix[i - 1][j] + 1) // deletion
        );
      }
    }
  }
  return matrix[b.length][a.length];
}

/** Check if the guess matches the word, allowing minor character differences (up to 2 typos). */
export function checkTabooGuess(guess: string, word: string): boolean {
  const normalizedGuess = normalizeString(guess);
  const normalizedWord = normalizeString(word);
  
  if (normalizedGuess === normalizedWord) return true;
  
  // Allow 1 typo for short words (< 6 chars), 2 typos for longer words
  const maxTypos = normalizedWord.length < 6 ? 1 : 2;
  const distance = levenshteinDistance(normalizedGuess, normalizedWord);
  
  return distance <= maxTypos;
}

export function getAvailableCategories(): string[] {
  const categories = new Set(TABOO_LIBRARY.map(c => c.category));
  return Array.from(categories);
}

export function getRandomTabooCard(excludeIds: string[] = [], category?: string): TabooCard {
  let available = TABOO_LIBRARY.filter(c => !excludeIds.includes(c.id));
  
  if (category && category !== "Tümü") {
    available = available.filter(c => c.category === category);
  }
  
  // Eğer seçili kategoride tüm kartlar oynandıysa desteyi o kategori için sıfırla
  if (available.length === 0) {
    available = category && category !== "Tümü" 
      ? TABOO_LIBRARY.filter(c => c.category === category)
      : TABOO_LIBRARY;
  }
  
  // Hala boşsa (mesela geçersiz kategori) tümünü döndür
  if (available.length === 0) {
    available = TABOO_LIBRARY;
  }
  
  const randomIndex = Math.floor(Math.random() * available.length);
  return available[randomIndex];
}

export function getRandomDescription(card: TabooCard): string {
  const randomIndex = Math.floor(Math.random() * card.aiDescriptions.length);
  return card.aiDescriptions[randomIndex];
}

export function pointsForTaboo(combo: number): number {
  return Math.round(50 * Math.pow(1.2, Math.min(combo, 10)));
}
