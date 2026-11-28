"use client";

import { Notice } from "@/components/notice";
import { strings } from "@/lib/strings";

/** Last-resort boundary: an unexpected throw while rendering results never leaves a blank screen. */
export default function ResultsError({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5">
      <Notice kind="error" role="alert">
        {strings.results.loadError}
      </Notice>
      <button
        type="button"
        onClick={reset}
        className="min-h-12 rounded-xl border border-line-strong bg-surface px-5 font-semibold text-drape"
      >
        {strings.results.retry}
      </button>
    </main>
  );
}
