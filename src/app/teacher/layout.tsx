import React from "react";

export default function TeacherLayout({ children }: { children: React.ReactNode }) {
  // Route-level authorization (creator roles for studio subroutes, parent marketplace access
  // on /teacher/lessons, and role-preview handling on /teacher) is enforced in src/proxy.ts
  // and page-level Server Components.
  return <>{children}</>;
}
