import type { ReactNode } from "react";

/**
 * AppShell manages the responsive three-column layout for the feed.
 * Mobile: single column with bottom tab bar (handled by root AppShell)
 * Tablet (md): left nav + feed (2 columns)
 * Desktop (lg): left nav + feed + right panel (3 columns, centered, max-w-7xl)
 */
export function AppShell({
  children,
  rightPanel,
}: {
  leftNav?: ReactNode;
  children: ReactNode;
  rightPanel?: ReactNode;
}) {
  return (
    <div className="w-full flex flex-col lg:flex-row lg:items-start lg:justify-center lg:gap-6 xl:gap-8">
      {/* Main Feed: single-column on mobile/tablet, centered column on desktop */}
      <div className="w-full max-w-lg mx-auto lg:mx-0 lg:max-w-[640px] min-w-0">
        {children}
      </div>

      {/* Right Panel: sticky widgets on desktop only */}
      {rightPanel ? (
        <aside className="hidden lg:block sticky top-6 w-[300px] xl:w-[320px] shrink-0 self-start">
          {rightPanel}
        </aside>
      ) : null}
    </div>
  );
}
