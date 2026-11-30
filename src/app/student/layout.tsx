import React from "react";

export default function StudentLayout({ children }: { children: React.ReactNode }) {
  // Student role access and signed-out / role-preview handling are enforced in src/proxy.ts
  // and StudentPage Server Component.
  return <>{children}</>;
}
