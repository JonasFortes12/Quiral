"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { strings } from "@/lib/strings";

/** Secondary button that re-runs the current Server Component render (DESIGN.md: "Tentar novamente"). */
export function RetryButton() {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <button
      type="button"
      disabled={pending}
      onClick={() => start(() => router.refresh())}
      className="min-h-12 rounded-xl border border-line-strong bg-surface px-5 font-semibold text-drape disabled:bg-page disabled:text-ink-muted"
    >
      {strings.results.retry}
    </button>
  );
}
