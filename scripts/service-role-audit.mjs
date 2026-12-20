/* global console, process */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";

const root = process.cwd();

const ALLOWED_ADMIN_IMPORTS = new Set([
  "src/lib/supabase/admin.ts",
  "src/app/api/billing/webhook/route.ts",
  "src/lib/domain/live-gates.ts",
  "src/lib/domain/setup-progress.ts",
  "src/app/admin/page.tsx",
  "src/app/api/admin/ads/approve/route.ts",
  "src/app/api/admin/ads/pending/route.ts",
  "src/app/api/admin/billing/grant/route.ts",
  "src/app/api/ads/campaigns/route.ts",
  "src/app/api/ads/click/route.ts",
  "src/app/api/auth/forgot-password/route.ts",
  "src/app/api/auth/sign-up/route.ts",
  "src/app/api/billing/google-play/route.ts",
  "src/app/api/billing/mobile-verify/route.ts",
  "src/app/api/social/posts/route.ts",
  "src/app/post/[id]/page.tsx",
  "src/app/profile/[id]/page.tsx",
  "src/app/questions/[id]/page.tsx",
  "src/app/api/billing/google-play/webhook/route.ts",
  "src/app/api/billing/role-upgrade/route.ts",
  "src/app/api/account/parental-consent/decide/route.ts",
  "src/app/api/account/parental-consent/route.ts",
  "src/app/api/cron/churn-reengagement/route.ts",
  "src/app/api/cron/cleanup-orphan-media/route.ts",
  "src/app/api/cron/trial-reminders/route.ts",
  "src/app/api/admin/users/delete/route.ts",
  "src/app/api/billing/dev-activate/route.ts",
  "src/app/api/profile/delete/route.ts",
  "src/app/api/subscriptions/verify/route.ts",
  "src/app/_components/home/data.ts",
  "src/lib/domain/bank-transfer.ts",
  "src/lib/domain/billing.ts",
  "src/lib/domain/subscription.ts",
  "src/app/api/admin/posts/toggle-visibility/route.ts",
  "src/app/api/admin/users/grant-plus/route.ts",
  "src/app/api/admin/users/notes/route.ts",
  "src/app/api/admin/users/reset-trial/route.ts",
  "src/app/api/admin/users/update/route.ts",
  "src/app/api/auth/reset-password/route.ts",
  "src/app/api/cron/weekly-league-reset/route.ts",
  "src/app/api/games/check-limit/route.ts",
  "src/app/api/parent/game-settings/route.ts",
  "src/app/sitemap.ts",
  "src/lib/domain/admin-user-details.ts",
  "src/app/api/admin/bank-transfer/receipt-url/route.ts",
  "src/app/api/games/finish/route.ts",
  "src/app/api/learning/pomodoro/route.ts",
  "src/app/api/rooms/leaderboard/route.ts",
  "src/app/api/social/media/route.ts",
  "src/app/api/social/upload/route.ts",
  "src/lib/domain/admin.ts",
  "src/lib/domain/creator-subscription.ts",
  "src/app/api/explore/route.ts",
  "src/lib/domain/game-limits-server.ts",
  "src/app/api/family/student-link/route.ts",
  "src/app/api/streak/track/route.ts",
  "src/app/api/ads/sponsor-checkout/route.ts",
  "src/app/api/billing/paytr/callback/route.ts",
  "src/app/api/billing/paytr/checkout/route.ts",
]);

const ALLOWED_SERVICE_ROLE_MENTIONS = new Set([
  "src/components/hosted-deploy-card.tsx",
  "src/components/live-gates-panel.tsx",
  "src/components/supabase-setup-card.tsx",
]);

const FORBIDDEN_IN_CLIENT_DIRS = ["src/components", "src/app"];

function walkFiles(dir, acc = []) {
  if (!existsSync(dir)) return acc;

  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === "node_modules") continue;
      walkFiles(full, acc);
    } else if (/\.(ts|tsx|js|jsx|mjs)$/.test(entry.name)) {
      acc.push(full);
    }
  }

  return acc;
}

function rel(path) {
  return relative(root, path).replace(/\\/g, "/");
}

const violations = [];

for (const filePath of walkFiles(join(root, "src"))) {
  const content = readFileSync(filePath, "utf8");
  const fileRel = rel(filePath);

  if (content.includes("SUPABASE_SERVICE_ROLE_KEY") && !fileRel.endsWith("admin.ts")) {
    if (ALLOWED_SERVICE_ROLE_MENTIONS.has(fileRel)) continue;
    const inClientDir = FORBIDDEN_IN_CLIENT_DIRS.some((prefix) => fileRel.startsWith(prefix));
    const mentionsServerOnly = content.includes("serverOnly") || content.includes("DeployEnvRow");
    if (inClientDir && !mentionsServerOnly) {
      violations.push(`${fileRel}: references SUPABASE_SERVICE_ROLE_KEY in client-facing code`);
    }
  }

  if (content.includes("createAdminClient") && !/\.test\.[jt]sx?$/.test(fileRel)) {
    if (!ALLOWED_ADMIN_IMPORTS.has(fileRel)) {
      violations.push(`${fileRel}: createAdminClient must stay server-only (allowed: ${[...ALLOWED_ADMIN_IMPORTS].join(", ")})`);
    }
  }
}

if (violations.length > 0) {
  console.error("FAIL service-role audit");
  for (const violation of violations) {
    console.error(`- ${violation}`);
  }
  process.exit(1);
}

console.log(`PASS service-role audit (${ALLOWED_ADMIN_IMPORTS.size} allowed import sites)`);
