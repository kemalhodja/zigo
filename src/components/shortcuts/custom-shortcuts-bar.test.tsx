import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import {
  CustomShortcutsMobileStrip,
  CustomShortcutsSidebarSection,
  CustomShortcutsTopBarButton,
} from "@/components/shortcuts/custom-shortcuts-bar";
import { UserShortcutsProvider } from "@/components/shortcuts/user-shortcuts-provider";

vi.mock("next/navigation", () => ({
  usePathname: () => "/student",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

describe("Custom shortcuts shell UI", () => {
  it("renders nothing when rendered outside UserShortcutsProvider", () => {
    const html = renderToStaticMarkup(
      <>
        <CustomShortcutsSidebarSection />
        <CustomShortcutsTopBarButton />
        <CustomShortcutsMobileStrip />
      </>,
    );

    expect(html).toBe("");
  });

  it("renders empty-state add trigger cleanly when user has no pinned shortcuts yet", () => {
    const html = renderToStaticMarkup(
      <UserShortcutsProvider
        canCreateSocialPost={false}
        initialShortcuts={[]}
        isPlatformAdmin={false}
        userId="u1"
        viewerRole="student"
      >
        <CustomShortcutsSidebarSection />
        <CustomShortcutsMobileStrip />
      </UserShortcutsProvider>,
    );

    expect(html).toContain("Kendi kısayolunu ekle");
    expect(html).toContain("Kısayol Ekle");
  });

  it("renders custom user shortcuts across sidebar, top bar, and mobile strip", () => {
    const html = renderToStaticMarkup(
      <UserShortcutsProvider
        canCreateSocialPost={false}
        initialShortcuts={[
          {
            id: "focus",
            href: "/focus",
            label: "Sabah Odak",
            icon: "clock",
            color: "violet",
          },
          {
            id: "yks-calc",
            href: "/yks-puan-hesaplama",
            label: "YKS Netim",
            icon: "calculator",
            color: "crystal",
          },
        ]}
        isPlatformAdmin={false}
        userId="u1"
        viewerRole="student"
      >
        <CustomShortcutsSidebarSection />
        <CustomShortcutsTopBarButton />
        <CustomShortcutsMobileStrip />
      </UserShortcutsProvider>,
    );

    expect(html).toContain("Sabah Odak");
    expect(html).toContain('href="/focus"');
    expect(html).toContain("YKS Netim");
    expect(html).toContain('href="/yks-puan-hesaplama"');
    expect(html).toContain("A+1");
    expect(html).toContain("Kısayollar");
  });
});
