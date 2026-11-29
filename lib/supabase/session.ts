import { redirect } from "next/navigation";
import { createClient } from "./server";

/**
 * Signed-in user with a completed profile, for Server Components (render inside <Suspense>).
 * Redirects to /login without a session and to /profile until the dominant hand is set.
 */
export async function getSessionProfile() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getClaims();
  if (!auth) redirect("/login");
  const { data: profile } = await supabase
    .from("profiles")
    .select("role, dominant_hand, display_name")
    .eq("user_id", auth.claims.sub)
    .single();
  if (!profile?.dominant_hand) redirect("/profile");
  return {
    supabase,
    userId: auth.claims.sub,
    email: String(auth.claims.email ?? ""),
    role: profile.role,
    dominantHand: profile.dominant_hand,
    displayName: profile.display_name,
  };
}
