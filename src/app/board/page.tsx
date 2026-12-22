import { BackButton } from "@/components/back-button";
import { SmartBoardClient } from "@/components/board/smart-board-client";

export const metadata = {
  title: "Akıllı Tahta | Zigo",
  description:
    "Ders anlatımı, soru çözümü ve görsel üzerine çizim için çok sayfalı, herkese açık Zigo Akıllı Tahta.",
  alternates: {
    canonical: "/board",
  },
};

export default function SmartBoardPage() {
  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white/85 px-4 py-3 backdrop-blur-md">
        <BackButton
          className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition-colors hover:bg-slate-100"
          fallbackHref="/"
        />
        <div className="text-center">
          <h1 className="text-lg font-bold text-night">Zigo Akıllı Tahta</h1>
          <p className="text-[11px] font-medium text-slate-500">
            Ders anlatımı, soru çözümü ve çok sayfalı çalışma alanı
          </p>
        </div>
        <div className="w-10" />
      </header>

      <main className="mx-auto max-w-6xl p-3 sm:p-4">
        <SmartBoardClient />
      </main>
    </div>
  );
}
