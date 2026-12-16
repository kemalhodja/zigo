import { expect, type Page,test } from "@playwright/test";

import { demoLogin, dismissAppIntro, isDemoAuthAvailable } from "./helpers";

const SEED_ROUTES = [
  "/",
  "/pricing",
  "/about",
  "/exams",
  "/lgs-puan-hesaplama",
  "/yks-puan-hesaplama",
  "/konular",
  "/help",
  "/rooms",
  "/games",
  "/badges",
  "/auth",
  "/legal/terms",
  "/legal/privacy",
  "/legal/kvkk",
];

const MAX_ROUTES_TO_CRAWL = 80;

type RouteIssue = {
  route: string;
  type: "http-error" | "hidden-404" | "js-error" | "console-error" | "broken-image" | "overflow";
  detail: string;
};

async function collectInternalLinks(page: Page, origin: string): Promise<string[]> {
  const hrefs = await page.evaluate((baseOrigin) => {
    const anchors = Array.from(document.querySelectorAll<HTMLAnchorElement>("a[href]"));
    const results: string[] = [];
    for (const a of anchors) {
      const raw = a.getAttribute("href") ?? "";
      if (!raw || raw.startsWith("#") || raw.startsWith("mailto:") || raw.startsWith("tel:")) {
        continue;
      }
      try {
        const url = new URL(a.href, baseOrigin);
        if (url.origin !== baseOrigin) continue;
        if (url.pathname.startsWith("/api/") || url.pathname.startsWith("/_next/")) continue;
        results.push(url.pathname + url.search);
      } catch {
        // Ignore invalid URLs
      }
    }
    return Array.from(new Set(results));
  }, origin);

  return hrefs;
}

async function auditCurrentPage(
  page: Page,
  route: string,
  pageErrors: string[],
  consoleErrors: string[],
  failedResponses: string[],
): Promise<RouteIssue[]> {
  const issues: RouteIssue[] = [];

  // Wait briefly for hydration, redirects & images
  await page.waitForLoadState("load").catch(() => {});
  await page.waitForTimeout(550);

  for (const err of pageErrors) {
    issues.push({ route, type: "js-error", detail: err });
  }
  for (const err of consoleErrors) {
    issues.push({ route, type: "console-error", detail: err });
  }
  for (const resp of failedResponses) {
    issues.push({ route, type: "http-error", detail: resp });
  }

  // Check for Next.js hidden 404 / error boundary text inside 200 responses (retry once if client redirect destroys context)
  let domCheck: {
    has404Heading: boolean;
    hasNextNotFound: boolean;
    brokenImgs: string[];
    overflowPx: number;
  };
  try {
    domCheck = await page.evaluate(async () => {
      const html = document.documentElement.innerHTML;
      const bodyText = document.body?.innerText ?? "";
      const headings = Array.from(document.querySelectorAll("h1, h2")).map((el) =>
        (el.textContent ?? "").trim(),
      );
      const has404Heading = headings.some((h) => h === "404" || h.includes("Sayfa Bulunamadı"));
      const hasNextNotFound =
        html.includes("NEXT_HTTP_ERROR_FALLBACK;404") ||
        bodyText.includes("This page could not be found.") ||
        bodyText.includes("Application error: a client-side exception");

      // Wait for visible eager images (or already-started images) to finish loading
      await Promise.all(
        Array.from(document.querySelectorAll<HTMLImageElement>("img"))
          .filter((img) => {
            const rect = img.getBoundingClientRect();
            return rect.width > 0 && rect.height > 0 && img.loading !== "lazy";
          })
          .map((img) =>
            img.complete
              ? Promise.resolve()
              : new Promise<void>((resolve) => {
                  img.addEventListener("load", () => resolve(), { once: true });
                  img.addEventListener("error", () => resolve(), { once: true });
                  setTimeout(resolve, 4000);
                }),
          ),
      );

      const imgs = Array.from(document.querySelectorAll<HTMLImageElement>("img"));
      const brokenImgs = imgs
        .filter((img) => {
          const rect = img.getBoundingClientRect();
          const isVisible = rect.width > 0 && rect.height > 0;
          // Only report images that finished loading with naturalWidth === 0 (failed/broken);
          // network 4xx/5xx are already caught by page.on("response").
          return isVisible && img.complete && img.naturalWidth === 0;
        })
        .map((img) => img.getAttribute("src") || img.alt || "unknown-img");

      const overflowPx = Math.round(document.documentElement.scrollWidth - window.innerWidth);

      return {
        has404Heading,
        hasNextNotFound,
        brokenImgs,
        overflowPx,
      };
    });
  } catch {
    await page.waitForLoadState("load").catch(() => {});
    await page.waitForTimeout(400);
    domCheck = await page.evaluate(async () => {
      const html = document.documentElement?.innerHTML ?? "";
      const bodyText = document.body?.innerText ?? "";
      const headings = Array.from(document.querySelectorAll("h1, h2")).map((el) =>
        (el.textContent ?? "").trim(),
      );
      return {
        has404Heading: headings.some((h) => h === "404" || h.includes("Sayfa Bulunamadı")),
        hasNextNotFound:
          html.includes("NEXT_HTTP_ERROR_FALLBACK;404") ||
          bodyText.includes("This page could not be found.") ||
          bodyText.includes("Application error: a client-side exception"),
        brokenImgs: [],
        overflowPx: Math.round((document.documentElement?.scrollWidth ?? window.innerWidth) - window.innerWidth),
      };
    });
  }

  if (domCheck.has404Heading || domCheck.hasNextNotFound) {
    issues.push({
      route,
      type: "hidden-404",
      detail: "Page rendered Next.js 404 / client-side exception UI",
    });
  }

  for (const src of domCheck.brokenImgs) {
    issues.push({
      route,
      type: "broken-image",
      detail: `Broken image: ${src}`,
    });
  }

  if (domCheck.overflowPx > 4) {
    issues.push({
      route,
      type: "overflow",
      detail: `Horizontal overflow detected: +${domCheck.overflowPx}px (scrollWidth > innerWidth)`,
    });
  }

  return issues;
}

test.describe("Full App Click & Crawl Audit (Guest)", () => {
  test("crawls all reachable routes, clicks guest feed posts, and checks 404/JS/images/overflow", async ({
    page,
    baseURL,
  }) => {
    test.setTimeout(180_000);
    const origin = new URL(baseURL ?? "http://127.0.0.1:3005").origin;

    const visited = new Set<string>();
    const queue: string[] = [...SEED_ROUTES];
    const allIssues: RouteIssue[] = [];

    let pageErrors: string[] = [];
    let consoleErrors: string[] = [];
    let failedResponses: string[] = [];

    page.on("pageerror", (err) => {
      pageErrors.push(err.message);
    });
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        // Ignore expected unauthenticated 401 and headless Chrome Google One Tap / FedCM noise
        const isExpectedNoise =
          text.includes("status of 401") ||
          text.includes("_next/webpack-hmr") ||
          text.includes("Not signed in with the identity provider") ||
          text.includes("Provider's accounts list is empty") ||
          text.includes("[GSI_LOGGER]") ||
          text.includes("status of 403 ()") ||
          text.includes("net::ERR_NAME_NOT_RESOLVED");
        if (!isExpectedNoise) {
          consoleErrors.push(text);
        }
      }
    });
    page.on("response", (res) => {
      const status = res.status();
      const url = res.url();
      if (status >= 400 && (url.startsWith(origin) || url.includes("supabase.co/storage"))) {
        // Allow /api/auth or /api/user/me returning 401 when unauthenticated
        if (status === 401 && url.includes("/api/")) return;
        failedResponses.push(`${status} ${url}`);
      }
    });

    // 1. Real interactive click test from Guest Home "/" -> click ALL visible post detail links & verify BackButton
    await page.goto(`${origin}/`, { waitUntil: "load" });
    const postHrefs = await page.evaluate(() =>
      Array.from(new Set(Array.from(document.querySelectorAll<HTMLAnchorElement>('a[href^="/post/"]')).map((a) => a.getAttribute("href") ?? ""))).filter(Boolean),
    );
    for (const targetHref of postHrefs.slice(0, 6)) {
      pageErrors = [];
      consoleErrors = [];
      failedResponses = [];
      await page.goto(`${origin}/`, { waitUntil: "load" });
      const link = page.locator(`a[href="${targetHref}"]`).first();
      if ((await link.count()) > 0) {
        await link.click();
        await page.waitForURL(/\/post\//, { timeout: 15_000 });
        const clickIssues = await auditCurrentPage(
          page,
          `CLICK:${targetHref}`,
          pageErrors,
          consoleErrors,
          failedResponses,
        );
        allIssues.push(...clickIssues);
        visited.add(targetHref);
      }
    }

    // 1b. Interactive UI checks on /exams (countdown toggles + score calculator modal)
    pageErrors = [];
    consoleErrors = [];
    failedResponses = [];
    await page.goto(`${origin}/exams`, { waitUntil: "networkidle" }).catch(() => {});
    const toggleAllBtn = page.getByRole("button", { name: /Tümünü Kapat/i });
    if ((await toggleAllBtn.count()) > 0) {
      await toggleAllBtn.waitFor({ state: "visible" });
      await toggleAllBtn.click();
      await expect(page.getByText(/sayaçları şu an kapalı/i)).toBeVisible();
      await page.getByRole("button", { name: /Tümünü Aç/i }).click();
    }
    const calcBtn = page.getByRole("button", { name: /Puanımı Hesapla/i });
    if ((await calcBtn.count()) > 0) {
      await calcBtn.click();
      await page.waitForTimeout(300);
    }
    allIssues.push(...(await auditCurrentPage(page, "INTERACTIVE:/exams", pageErrors, consoleErrors, failedResponses)));

    // 1c. Interactive UI checks on /pricing (billing interval / plan cards)
    pageErrors = [];
    consoleErrors = [];
    failedResponses = [];
    await page.goto(`${origin}/pricing`, { waitUntil: "load" });
    const pricingSwitches = page.locator('button:has-text("Yıllık"), button:has-text("Aylık")');
    if ((await pricingSwitches.count()) > 0) {
      await pricingSwitches.first().click().catch(() => {});
    }
    allIssues.push(...(await auditCurrentPage(page, "INTERACTIVE:/pricing", pageErrors, consoleErrors, failedResponses)));

    // 2. BFS crawl across all discovered internal links
    while (queue.length > 0 && visited.size < MAX_ROUTES_TO_CRAWL) {
      const route = queue.shift()!;
      if (visited.has(route)) continue;
      visited.add(route);

      pageErrors = [];
      consoleErrors = [];
      failedResponses = [];

      let response = null;
      try {
        response = await page.goto(`${origin}${route}`, {
          waitUntil: "load",
          timeout: 25_000,
        });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        // Client-side redirect (e.g., /billing/havale -> /auth) can abort initial goto
        if (!msg.includes("ERR_ABORTED")) {
          allIssues.push({
            route,
            type: "http-error",
            detail: `Navigation failed: ${msg}`,
          });
          continue;
        }
        await page.waitForLoadState("load").catch(() => {});
      }

      if (response && response.status() >= 400) {
        allIssues.push({
          route,
          type: "http-error",
          detail: `Navigation returned HTTP ${response.status()}`,
        });
        continue;
      }

      const routeIssues = await auditCurrentPage(
        page,
        route,
        pageErrors,
        consoleErrors,
        failedResponses,
      );
      allIssues.push(...routeIssues);

      const discovered = await collectInternalLinks(page, origin);
      for (const nextRoute of discovered) {
        if (!visited.has(nextRoute) && !queue.includes(nextRoute)) {
          queue.push(nextRoute);
        }
      }
    }

    console.log(`[CRAWL_AUDIT] Visited ${visited.size} routes. Issues found: ${allIssues.length}`);
    if (allIssues.length > 0) {
      console.error("[CRAWL_AUDIT] Detailed issues:\n" + JSON.stringify(allIssues, null, 2));
    }

    expect(
      allIssues,
      `Found ${allIssues.length} issue(s) across ${visited.size} routes:\n${JSON.stringify(allIssues, null, 2)}`,
    ).toEqual([]);
  });
});

test.describe("Full App Click & Crawl Audit (Signed-In Student & Teacher)", () => {
  test("crawls authenticated student & teacher routes when demo auth is available", async ({
    page,
    request,
    baseURL,
  }) => {
    test.setTimeout(180_000);
    const origin = new URL(baseURL ?? "http://127.0.0.1:3005").origin;
    const studentAvailable = await isDemoAuthAvailable(request, "student");
    test.skip(!studentAvailable, "Demo student auth not available on target environment");

    const allIssues: RouteIssue[] = [];
    let pageErrors: string[] = [];
    let consoleErrors: string[] = [];
    let failedResponses: string[] = [];

    page.on("pageerror", (err) => pageErrors.push(err.message));
    page.on("console", (msg) => {
      if (msg.type() === "error") {
        const text = msg.text();
        if (
          !text.includes("status of 403") &&
          !text.includes("_next/webpack-hmr") &&
          !text.includes("Failed to fetch") &&
          !text.includes("Not signed in with the identity provider") &&
          !text.includes("Provider's accounts list is empty") &&
          !text.includes("[GSI_LOGGER]") &&
          !text.includes("net::ERR_NAME_NOT_RESOLVED")
        ) {
          consoleErrors.push(text);
        }
      }
    });
    page.on("response", (res) => {
      const status = res.status();
      const url = res.url();
      if (status >= 400 && (url.startsWith(origin) || url.includes("supabase.co/storage"))) {
        // Intentional Game Gate 403 (curfew 22:00-08:00 or non-subscribed student)
        if (status === 403 && url.includes("/api/games/check-limit")) return;
        failedResponses.push(`${status} ${url}`);
      }
    });

    await demoLogin(page, "student");
    await dismissAppIntro(page).catch(() => {});

    const studentRoutes = [
      "/",
      "/explore",
      "/micro",
      "/games",
      "/games/math",
      "/games/memory",
      "/games/word",
      "/games/sudoku",
      "/games/taboo",
      "/learn",
      "/questions",
      "/student",
      "/profile",
      "/notifications",
      "/store",
      "/exams",
      "/pricing",
      "/rooms?room=sessiz-odak",
    ];

    for (const route of studentRoutes) {
      pageErrors = [];
      consoleErrors = [];
      failedResponses = [];
      await page.goto(`${origin}${route}`, { waitUntil: "load", timeout: 25_000 }).catch(() => {});
      allIssues.push(...(await auditCurrentPage(page, `STUDENT:${route}`, pageErrors, consoleErrors, failedResponses)));
    }

    const teacherAvailable = await isDemoAuthAvailable(request, "teacher");
    if (teacherAvailable) {
      await demoLogin(page, "teacher");
      await dismissAppIntro(page).catch(() => {});
      const teacherRoutes = [
        "/",
        "/explore",
        "/teacher",
        "/teacher/lessons",
        "/teacher/homework",
        "/teacher/live",
        "/create",
        "/pricing",
        "/profile",
      ];
      for (const route of teacherRoutes) {
        pageErrors = [];
        consoleErrors = [];
        failedResponses = [];
        await page.goto(`${origin}${route}`, { waitUntil: "load", timeout: 25_000 }).catch(() => {});
        allIssues.push(...(await auditCurrentPage(page, `TEACHER:${route}`, pageErrors, consoleErrors, failedResponses)));
      }
    }

    console.log(`[AUTH_CRAWL_AUDIT] Completed. Issues found: ${allIssues.length}`);
    expect(allIssues, JSON.stringify(allIssues, null, 2)).toEqual([]);
  });
});
