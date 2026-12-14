import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = {
  title: "Hakkımızda | Zigo Eğitim Sosyal Ağı",
  description:
    "Zigo; öğretmenlik ve eğitim kurumu yöneticiliği saha tecrübesinden doğan, odak odaları ve branş eğitimcisi akışıyla öğrencileri, öğretmenleri ve velileri güvenle buluşturan eğitim teknolojisi platformudur.",
  alternates: {
    canonical: "/about",
  },
  openGraph: {
    title: "Hakkımızda | Zigo Eğitim Sosyal Ağı",
    description:
      "Eğitim sahasından, sınıf içinden ve kurum yöneticiliği tecrübesinden doğan reklamsız eğitim sosyal ağı.",
    url: "https://www.zigo.com.tr/about",
  },
};

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-white text-slate-900 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-3xl space-y-10">
        {/* Hero */}
        <header className="space-y-4 text-center sm:text-left">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 border border-indigo-100 px-3 py-1 text-xs font-black uppercase tracking-wider text-indigo-700">
            Eğitim Sahasından Doğan Teknoloji
          </span>
          <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-night">
            Sınıfın ve Kurum Yönetiminin İçinden Gelen Eğitim Platformu
          </h1>
          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Zigo; masa başında kurgulanmış genel bir sosyal medya uyarlaması değil, yıllara dayanan{" "}
            <strong className="font-bold text-night">aktif öğretmenlik</strong> ve{" "}
            <strong className="font-bold text-night">eğitim kurumu yöneticiliği</strong> saha tecrübesinin
            doğrudan ürünüdür. Öğrencilerin dikkat dağınıklığı, doğrulanmamış içerik kirliliği ve veli-öğretmen
            iletişimindeki kopukluk gibi gerçek saha problemlerini çözmek için tasarlandı.
          </p>
        </header>

        {/* Field & Leadership Background */}
        <section
          aria-labelledby="field-background-heading"
          className="rounded-3xl border border-slate-200/80 bg-slate-50/70 p-6 sm:p-8 space-y-6"
        >
          <div className="space-y-2">
            <p className="text-xs font-black uppercase tracking-wider text-[#0047FF]">
              Kurucu & Saha Perspektifi
            </p>
            <h2 id="field-background-heading" className="text-xl sm:text-2xl font-black text-night">
              Neden Sahayı Bizzat Tanıyan Bir Ekip?
            </h2>
            <p className="text-sm text-slate-600 leading-relaxed">
              Eğitim teknolojilerinde kalıcı etki, yalnızca yazılım yazmakla değil; sınıftaki öğrencinin
              psikolojisini, öğretmenin ders hazırlık yükünü ve kurum yöneticisinin operasyonel gerçeklerini
              birebir yaşamış olmakla mümkündür.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
              <p className="text-xs font-black uppercase tracking-wider text-indigo-600">
                Öğretmenlik Geçmişi
              </p>
              <h3 className="mt-1.5 text-sm font-black text-night">
                Sınıf İçi Gerçek İhtiyaçlar
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Öğrencinin ders başında odaklanamama sorununu ve doğru kaynağa ulaşma zorluğunu sınıf içinde
                deneyimleyen öğretmenlik pratiği, Zigo&apos;nun canlı odak odalarını ve branş öğretmeni
                akışını şekillendirdi.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
              <p className="text-xs font-black uppercase tracking-wider text-violet-600">
                Kurum Yöneticiliği
              </p>
              <h3 className="mt-1.5 text-sm font-black text-night">
                Ölçeklenebilir Eğitim Operasyonu
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Eğitim kurumlarında öğrenci takibi, veli şeffaflığı ve branş öğretmeni koordinasyonu yöneten
                yöneticilik deneyimi; öğrenci, öğretmen, veli, kurum, platform ve yayınevini tek çatı altında
                buluşturan rol mimarisine dönüştü.
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-2xs">
              <p className="text-xs font-black uppercase tracking-wider text-emerald-600">
                Sürdürülebilir Model
              </p>
              <h3 className="mt-1.5 text-sm font-black text-night">
                %100 Reklamsız Ekosistem
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-slate-600">
                Eğitim alanının dikkat ekonomisine teslim olmaması gerektiğine inanıyoruz. Zigo&apos;da reklam
                yer almaz; gelir modeli şeffaf Zigo Plus aboneliği ve nitelikli eğitim ekosistemi üzerine
                kuruludur.
              </p>
            </div>
          </div>
        </section>

        {/* Core Product Pillars */}
        <section className="space-y-4">
          <h2 className="text-lg font-black text-night">Zigo Ekosisteminin Temel Taşları</h2>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <span className="text-2xl">🎯</span>
              <h3 className="mt-2 text-sm font-bold text-night">Canlı Odak Odaları</h3>
              <p className="mt-1 text-xs text-slate-600">
                Eş zamanlı odak bloklarıyla çalışma disiplini kazandıran dikkat dostu çalışma alanı.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <span className="text-2xl">✨</span>
              <h3 className="mt-2 text-sm font-bold text-night">Branş Öğretmenleri</h3>
              <p className="mt-1 text-xs text-slate-600">
                Alanında uzman branş öğretmeni, eğitim kurumu ve yayınevlerinden müfredata uygun içerikler.
              </p>
            </div>
            <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
              <span className="text-2xl">🛡️</span>
              <h3 className="mt-2 text-sm font-bold text-night">Veli & Öğrenci Güvenliği</h3>
              <p className="mt-1 text-xs text-slate-600">
                Öğrenci paylaşımlarının herkese açık keşfe düşmediği, veli gözetimli güvenli eğitim ağı.
              </p>
            </div>
          </div>
        </section>

        {/* Investor & Institutional Contact Bridge */}
        <section
          aria-labelledby="investor-bridge-heading"
          className="rounded-3xl border border-indigo-200/80 bg-gradient-to-br from-slate-950 via-indigo-950 to-slate-900 p-6 sm:p-8 text-white shadow-lg"
        >
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="space-y-2 max-w-xl">
              <p className="text-xs font-black uppercase tracking-wider text-emerald-300">
                Yatırımcı & Kurumsal İş Birliği
              </p>
              <h2 id="investor-bridge-heading" className="text-xl font-black text-white">
                Melek Yatırımcılar ve Eğitim Kurumları İçin
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                Ürün demosu, canlı kullanım verileri ve kurumsal iş birliği görüşmeleri için kurucu ekiple
                doğrudan iletişime geçebilirsiniz.
              </p>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <a
                href="mailto:iletisim@zigo.com.tr?subject=Zigo%20Yat%C4%B1r%C4%B1mc%C4%B1%20%2F%20Demo%20Talebi"
                className="tap-scale inline-flex items-center justify-center rounded-xl bg-white px-5 py-3 text-xs font-black text-indigo-700 shadow-md transition hover:brightness-105"
              >
                İletişim & Demo Talebi →
              </a>
              <Link
                href="/pricing"
                className="tap-scale inline-flex items-center justify-center rounded-xl border border-white/25 bg-white/10 px-5 py-2.5 text-xs font-bold text-white transition hover:bg-white/15"
              >
                SaaS Gelir Modelini İncele
              </Link>
            </div>
          </div>
        </section>

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <Link
            href="/rooms?room=sessiz-odak"
            className="tap-scale inline-flex items-center gap-2 rounded-xl bg-[#0047FF] px-6 py-3 text-sm font-bold text-white shadow-md hover:bg-[#003be0] transition"
          >
            <span>Odak Odasına Katıl</span>
            <span>→</span>
          </Link>
          <Link
            href="/explore"
            className="tap-scale inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3 text-sm font-bold text-slate-700 hover:bg-slate-50 transition"
          >
            <span>Öğretmen Akışını Keşfet</span>
          </Link>
          <Link
            href="/"
            className="tap-scale inline-flex items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-slate-500 hover:text-night transition"
          >
            <span>Ana Sayfa</span>
          </Link>
        </div>
      </div>
    </div>
  );
}
