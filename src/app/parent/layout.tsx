import React from "react";

export default function ParentLayout({ children }: { children: React.ReactNode }) {
  // Parent role access and signed-out / role-preview handling are enforced in src/proxy.ts
  // and ParentPage / ChildReportPage Server Components.
  return <>{children}</>;
}
