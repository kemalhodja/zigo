import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Yardım Merkezi ve SSS | Zigo",
  description:
    "Zigo kullanımı, canlı odak odaları, branş öğretmeni paylaşımları, Zigo Plus deneme süreleri ve hesap yönetimi hakkında sıkça sorulan sorular.",
  alternates: {
    canonical: "/help",
  },
};

const FAQ_ITEMS = [
  {
    q: "Canlı Odak Odaları nasıl çalışır?",
    a: "Odak odalarında tüm katılımcıların sayacı sunucu saatiyle eş zamanlı akar. Her saat :00 ve :30'da 25 dakikalık odak bloğu başlar, ardından 5 dakikalık mola verilir.",
  },
  {
    q: "Kimler içerik paylaşabilir?",
    a: "Branş öğretmenleri, eğitim kurumları, platformlar ve yayınevleri alanlarına uygun görseller, 30 saniyeye kadar kısa tanıtım videoları ve harici ders bağlantıları paylaşabilir. Öğrenci ve veli paylaşımları ise gizlilik gereği yalnızca takipçilerine açık tutulur, Keşfet'e düşmez.",
  },
  {
    q: "Ücretsiz deneme ve Zigo Plus avantajları nelerdir?",
    a: "Tüm kullanıcılar (öğretmen, öğrenci, veli, kurum, platform ve yayınevi) kayıttan sonraki ilk 30 gün (1 ay) boyunca tam özellikli ücretsiz deneme hakkına sahiptir. Deneme süresi içinde Zigo Plus'a geçen kullanıcılara %50 indirim uygulanır. Zigo'da reklam yer almaz.",
  },
  {
    q: "Hesabımı ve verilerimi nasıl silebilirim?",
    a: "Ayarlar menüsünden veya Hesap & Veri Silme Talebi sayfasından hesabınızı ve ilişkili tüm verilerinizi kalıcı olarak silebilirsiniz.",
    linkHref: "/legal/delete-account",
    linkLabel: "Hesap & Veri Silme Sayfasına Git →",
  },
];

export default function HelpPage() {
  return (
    <div className="min-h-screen bg-white px-4 py-12 text-slate-900 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-2xl space-y-8">
        <header className="space-y-2 text-center sm:text-left">
          <span className="inline-flex rounded-full bg-indigo-50 px-3 py-1 text-xs font-black uppercase tracking-wider text-indigo-700">
            Destek & Rehber
          </span>
          <h1 className="text-3xl font-black text-night">Yardım Merkezi</h1>
          <p className="text-sm text-slate-600">
            Zigo deneyimi, odak odaları ve abonelik hakları hakkında en sık sorulan sorular.
          </p>
        </header>

        <div className="space-y-4">
          {FAQ_ITEMS.map((item) => (
            <section
              key={item.q}
              className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-5 sm:p-6"
            >
              <h2 className="text-base font-black text-night">{item.q}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.a}</p>
              {item.linkHref ? (
                <Link
                  href={item.linkHref}
                  className="mt-3 inline-block text-xs font-black text-[#0047FF] hover:underline"
                >
                  {item.linkLabel}
                </Link>
              ) : null}
            </section>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5">
          <div>
            <p className="text-sm font-black text-night">Başka bir sorunuz mu var?</p>
            <p className="text-xs text-slate-500">Destek ekibimize doğrudan e-posta gönderebilirsiniz.</p>
          </div>
          <div className="flex items-center gap-3">
            <a
              href="mailto:iletisim@zigo.com.tr"
              className="tap-scale rounded-xl bg-[#0047FF] px-4 py-2.5 text-xs font-black text-white shadow-xs hover:bg-[#003be0] transition"
            >
              iletisim@zigo.com.tr
            </a>
            <Link
              href="/"
              className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs font-bold text-slate-600 hover:bg-slate-50 transition"
            >
              Ana Sayfa
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
