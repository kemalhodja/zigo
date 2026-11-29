import { StoryViewer, type StoryViewerItem } from "@/components/story-viewer";
import { hasSupabaseEnv, withSupabaseFallback } from "@/lib/config";
import { allowDemoContent } from "@/lib/domain/demo-env";
import { checkIsUserSubscribedToCreator } from "@/lib/domain/creator-subscription";
import { getCurrentProfile } from "@/lib/domain/profiles";
import { type ActiveStory, getActiveStories } from "@/lib/domain/social";
import { getServerMessages } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";

const demoStories = [
  {
    id: "demo-story-1",
    creatorId: "demo-aylin",
    creator: "aylinmath",
    caption: "Today: fractions in 3 steps",
    color: "from-crystal via-fuchsia-500 to-rose-400",
    mediaUrl: null,
    scene: "math",
    verified: true,
    isVideo: false,
  },
  {
    id: "demo-story-2",
    creatorId: "demo-mert",
    creator: "sciencewithmert",
    caption: "Window experiment: plant light",
    color: "from-emerald-500 via-teal-500 to-cyan-500",
    mediaUrl: null,
    scene: "science",
    verified: true,
    isVideo: false,
  },
] satisfies StoryViewerItem[];

type StoriesPageProps = {
  searchParams: Promise<{ creatorId?: string }>;
};

export default async function StoriesPage({ searchParams }: StoriesPageProps) {
  const params = await searchParams;
  const stories = await getStories(params.creatorId);

  return <StoryViewer stories={stories} />;
}

async function getStories(creatorId?: string): Promise<StoryViewerItem[]> {
  const emptyStories: StoryViewerItem[] = [];
  if (!hasSupabaseEnv()) return allowDemoContent() ? demoStories : emptyStories;

  const m = await getServerMessages();
  return withSupabaseFallback(async () => {
    const supabase = await createClient();
    const [viewer, stories] = await Promise.all([
      getCurrentProfile(supabase).catch(() => null),
      getActiveStories(supabase),
    ]);

    if (stories.length === 0) return emptyStories;
    const filteredStories = creatorId
      ? stories.filter((story) => story.author?.id === creatorId)
      : stories;
    const storyList = filteredStories.length > 0 ? filteredStories : stories;

    const subCheckMap = new Map<string, boolean>();
    if (viewer) {
      const creatorIds = Array.from(new Set(storyList.map((s) => s.author?.id).filter(Boolean))) as string[];
      await Promise.all(
        creatorIds.map(async (cid) => {
          const isSub = await checkIsUserSubscribedToCreator(supabase, cid, viewer.id);
          subCheckMap.set(cid, isSub);
        }),
      );
    }

    return storyList.map((story) => {
      const isAuthor = viewer?.id === story.author?.id;
      const isSubscribed = story.author?.id ? (subCheckMap.get(story.author.id) ?? false) : false;
      return toStoryItem(story, m.sparkViewer.newStory, isSubscribed, isAuthor);
    });
  }, allowDemoContent() ? demoStories : emptyStories);
}

function toStoryItem(
  story: ActiveStory,
  newStoryLabel: string,
  isSubscribed = false,
  isAuthor = false,
): StoryViewerItem {
  const creator = story.author?.full_name.toLowerCase().replaceAll(" ", "") ?? "zigocreator";
  const isSubscribersOnly = Boolean((story as unknown as { subscribers_only?: boolean }).subscribers_only);
  const isLocked = isSubscribersOnly && !isSubscribed && !isAuthor;

  return {
    id: story.id,
    creatorId: story.author?.id ?? null,
    creator,
    caption: isLocked ? "🔒 Bu Spark yalnızca abonelere özeldir." : (story.caption ?? newStoryLabel),
    color: "from-crystal via-fuchsia-500 to-rose-400",
    mediaUrl: isLocked ? null : story.media_url,
    scene: "profile",
    verified: Boolean(story.author?.is_verified),
    isVideo: isVideoUrl(story.media_url),
    isSubscribersOnly,
    isLocked,
  };
}

function isVideoUrl(url: string | null) {
  return Boolean(url && /\.(mp4|webm|mov)(\?.*)?$/i.test(url));
}
