import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { connection } from "next/server";
import type { Database } from "./database.types";
import { supabaseEnv } from "./env";

/**
 * Supabase client for Server Components, Server Actions and Route Handlers. Create one per
 * request. Reads cookies, so with cacheComponents the caller must render inside <Suspense>
 * and must never run inside "use cache".
 */
export async function createClient() {
  // The auth client reads the clock (token expiry) — with cacheComponents that is only allowed
  // at request time, so opt out of prerendering explicitly before any auth call.
  await connection();
  const cookieStore = await cookies();
  const { url, key } = supabaseEnv();
  return createServerClient<Database>(url, key, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) cookieStore.set(name, value, options);
        } catch {
          // Server Components cannot set cookies; proxy.ts already refreshed the session.
        }
      },
    },
  });
}
