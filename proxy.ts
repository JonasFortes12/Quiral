import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseEnv } from "@/lib/supabase/env";

/** Paths reachable without a session. */
const PUBLIC_PREFIXES = ["/login", "/dev/"];

/**
 * Refreshes the Supabase session on every page request and sends signed-out users to /login.
 * getClaims() verifies the JWT signature; never trust getSession() on the server.
 */
export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  const { url, key } = supabaseEnv();
  const supabase = createServerClient(url, key, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(cookiesToSet, headers) {
        // Refreshed tokens go to the request (for Server Components) and the response (browser).
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) response.cookies.set(name, value, options);
        // No-store headers: a cached response must never carry one user's session to another.
        for (const [name, value] of Object.entries(headers)) response.headers.set(name, value);
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  const path = request.nextUrl.pathname;
  if (!data?.claims && !PUBLIC_PREFIXES.some((prefix) => path.startsWith(prefix))) {
    const login = request.nextUrl.clone();
    login.pathname = "/login";
    login.search = "";
    const redirect = NextResponse.redirect(login);
    // Keep any cookie changes (e.g. a cleared expired session) and the no-store headers.
    for (const cookie of response.cookies.getAll()) redirect.cookies.set(cookie);
    response.headers.forEach((value, name) => {
      if (["cache-control", "expires", "pragma"].includes(name)) redirect.headers.set(name, value);
    });
    return redirect;
  }
  return response;
}

export const config = {
  // Skip static files and the self-hosted MediaPipe assets (large, public, never need a session).
  matcher: ["/((?!_next/static|_next/image|favicon.ico|mediapipe/|models/).*)"],
};
