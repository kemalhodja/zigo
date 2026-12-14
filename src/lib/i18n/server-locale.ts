import { cookies } from "next/headers";
import { cache } from "react";

import { type Locale, LOCALE_COOKIE, parseLocale } from "./locale";

export const getServerLocale = cache(async (): Promise<Locale> => {
  const cookieStore = await cookies();
  const cookieValue = cookieStore.get(LOCALE_COOKIE)?.value;

  // 1. Saved user preference (cookie)
  if (cookieValue === "tr" || cookieValue === "en") {
    return parseLocale(cookieValue);
  }

  // 2. Default to Turkish ("tr") so Turkish-first UI never mixes with English headers
  return parseLocale(null);
});

