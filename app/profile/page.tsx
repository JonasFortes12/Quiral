"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/lib/supabase/database.types";
import { strings } from "@/lib/strings";
import { Notice } from "@/components/notice";

type BodySide = Database["public"]["Enums"]["body_side"];

const t = strings.profile;

/** Onboarding (first sign-in) and later changes of the dominant hand (FR-03, US-A2). */
export default function ProfilePage() {
  const router = useRouter();
  const [supabase] = useState(createClient);
  const [userId, setUserId] = useState<string | null>(null);
  const [hand, setHand] = useState<BodySide | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    (async () => {
      const { data: auth } = await supabase.auth.getClaims();
      const sub = auth?.claims.sub;
      if (!sub) return router.replace("/login");
      setUserId(sub);
      const { data } = await supabase.from("profiles").select("dominant_hand").eq("user_id", sub).maybeSingle();
      // A signed-in user without a profile row cannot save anything: say so instead of looping.
      if (!data) return setMissing(true);
      setHand(data.dominant_hand);
    })();
  }, [supabase, router]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId || !hand) return;
    setBusy(true);
    setError(false);
    const { data, error: err } = await supabase
      .from("profiles")
      .update({ dominant_hand: hand })
      .eq("user_id", userId)
      .select("user_id");
    if (err || data.length === 0) {
      setBusy(false);
      setError(true);
      return;
    }
    // Full load, not router.replace: the client router cached "/" → redirect("/profile") from before
    // the hand was set and would replay it, leaving this page stuck on "Salvando…".
    window.location.replace("/");
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{t.title}</h1>
      <p>{t.intro}</p>
      <form onSubmit={save} className="flex flex-col gap-3">
        <fieldset className="flex gap-3">
          <legend className="sr-only">{t.title}</legend>
          {(["left", "right"] as const).map((side) => (
            <label
              key={side}
              className="flex min-h-12 flex-1 items-center justify-center gap-2 rounded-xl border border-line-strong bg-surface has-[:checked]:border-2 has-[:checked]:border-drape has-[:checked]:bg-drape-tint has-[:checked]:font-semibold"
            >
              <input
                type="radio"
                name="hand"
                value={side}
                checked={hand === side}
                onChange={() => setHand(side)}
                required
              />
              {strings.hands[side]}
            </label>
          ))}
        </fieldset>
        <button
          type="submit"
          disabled={busy || !hand || !userId}
          className="min-h-12 rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong disabled:bg-page disabled:text-ink-muted"
        >
          {busy ? t.saving : t.save}
        </button>
      </form>
      {missing && (
        <Notice kind="error" role="alert">{t.missing}</Notice>
      )}
      {error && (
        <Notice kind="error" role="alert">{t.error}</Notice>
      )}
    </main>
  );
}
