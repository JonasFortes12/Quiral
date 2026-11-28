"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import type { AuthError } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";
import { Notice } from "@/components/notice";

const t = strings.login;

/** Must match `minimum_password_length` in supabase/config.toml and the cloud Auth settings. */
const MIN_PASSWORD_LENGTH = 6;

type Mode = "signIn" | "signUp";

export default function LoginPage() {
  const router = useRouter();
  const [supabase] = useState(createClient);
  const [mode, setMode] = useState<Mode>("signIn");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [domains, setDomains] = useState<string[]>([]);

  useEffect(() => {
    supabase
      .from("allowed_email_domains")
      .select("domain")
      .then(({ data }) => setDomains((data ?? []).map((row) => `@${row.domain}`)));
  }, [supabase]);

  const domainList = domains.join(", ");

  function message(err: AuthError): string {
    if (err.message === "email_domain_not_allowed") return t.errors.domain(domainList);
    if (err.code === "invalid_credentials") return t.errors.credentials;
    if (err.code === "user_already_exists") return t.errors.exists;
    if (err.code === "weak_password") return t.errors.weakPassword(MIN_PASSWORD_LENGTH);
    if (err.status === 429) return t.errors.rateLimit;
    return t.errors.generic;
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email")).trim().toLowerCase();
    const password = String(form.get("password"));
    setBusy(true);
    setError(null);
    // Sign-up domain is checked server-side by the Before User Created hook.
    const { error: err } =
      mode === "signIn"
        ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.signUp({ email, password });
    if (err) {
      setBusy(false);
      setError(message(err));
      return;
    }
    router.replace("/");
    router.refresh();
  }

  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-4 p-6">
      <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{t.title[mode]}</h1>

      <form onSubmit={submit} className="flex flex-col gap-3">
        <label htmlFor="email" className="font-medium">
          {t.emailLabel}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          aria-describedby="email-hint"
          className="min-h-12 rounded-xl border border-line-strong bg-surface px-3"
        />
        {domainList && (
          <p id="email-hint" className="text-sm text-ink-muted">
            {t.emailHint(domainList)}
          </p>
        )}

        <label htmlFor="password" className="font-medium">
          {t.passwordLabel}
        </label>
        <input
          id="password"
          name="password"
          type="password"
          required
          minLength={MIN_PASSWORD_LENGTH}
          autoComplete={mode === "signIn" ? "current-password" : "new-password"}
          aria-describedby={mode === "signUp" ? "password-hint" : undefined}
          className="min-h-12 rounded-xl border border-line-strong bg-surface px-3"
        />
        {mode === "signUp" && (
          <p id="password-hint" className="text-sm text-ink-muted">
            {t.passwordHint(MIN_PASSWORD_LENGTH)}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-12 rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong disabled:bg-page disabled:text-ink-muted"
        >
          {busy ? t.busy : t.submit[mode]}
        </button>
      </form>

      <button
        type="button"
        className="min-h-12 text-drape underline"
        onClick={() => {
          setMode(mode === "signIn" ? "signUp" : "signIn");
          setError(null);
        }}
      >
        {t.switchTo[mode === "signIn" ? "signUp" : "signIn"]}
      </button>

      {error && (
        <Notice kind="error" role="alert">{error}</Notice>
      )}
    </main>
  );
}
