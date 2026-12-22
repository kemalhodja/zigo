import { BackButton } from "@/components/back-button";
import { SmartBoardWorkspace } from "@/components/board/smart-board-workspace";
import { getCurrentProfile, getEducationAreas, getUserInterestAreaIds } from "@/lib/domain/profiles";
import { createClient } from "@/lib/supabase/server";

export const metadata = {
  title: "Akıllı Tahta | Zigo",
  description:
    "Sınıf, ders ve konu etiketli soru sorma, 20 dakikalık hızlı öğretmen çözümü ve videolu/sesli anlatım stüdyosu.",
  alternates: {
    canonical: "/board",
  },
};

type SmartBoardPageProps = {
  searchParams: Promise<{ questionId?: string }>;
};

export default async function SmartBoardPage({ searchParams }: SmartBoardPageProps) {
  const { questionId } = await searchParams;
  let areas: Array<{ id: number; area_name: string }> = [];
  let viewer: {
    id: string;
    role: string;
    isVerified: boolean;
    fullName: string | null;
    interestAreaIds: number[];
  } | null = null;

  try {
    const supabase = await createClient();
    const [allAreas, profile] = await Promise.all([
      getEducationAreas(supabase).catch(() => []),
      getCurrentProfile(supabase).catch(() => null),
    ]);
    areas = allAreas.map((a) => ({ id: a.id, area_name: a.area_name }));

    if (profile) {
      const interestAreaIds = await getUserInterestAreaIds(supabase, profile.id).catch(() => []);
      viewer = {
        id: profile.id,
        role: profile.role,
        isVerified: Boolean(profile.is_verified),
        fullName: profile.full_name ?? null,
        interestAreaIds,
      };
    }
  } catch {
    // Keep /board unlocked even if Supabase env is unavailable
  }

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-100 bg-white/85 px-3 py-2 backdrop-blur-md">
        <BackButton
          className="flex h-10 w-10 items-center justify-center rounded-full bg-slate-50 text-slate-500 transition-colors hover:bg-slate-100"
          fallbackHref="/"
        />
        <div className="text-center">
          <h1 className="text-lg font-bold text-night">Zigo Akıllı Tahta (Beta)</h1>
          <p className="text-[11px] font-medium text-slate-500">
            Çizim tahtası · Etiketli soru sor · Videolu &amp; sesli öğretmen çözümü
          </p>
        </div>
        <div className="w-10" />
      </header>

      <main className="mx-auto max-w-[1600px] px-2 py-2 sm:px-3">
        <SmartBoardWorkspace
          areas={areas}
          viewer={viewer}
          initialQuestionId={questionId ?? null}
        />
      </main>
    </div>
  );
}
