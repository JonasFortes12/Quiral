"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";
import { Notice } from "@/components/notice";

const t = strings.admin;

/** Calls recompute_reference (admin-only, checked server-side) and reloads the table. */
export function RecomputeButton({ practiceId, pipelineVersion }: { practiceId: string; pipelineVersion: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function recompute() {
    setBusy(true);
    setFailed(false);
    const { error } = await createClient().rpc("recompute_reference", {
      p_practice_id: practiceId,
      p_pipeline_version: pipelineVersion,
    });
    setBusy(false);
    if (error) setFailed(true);
    else router.refresh();
  }

  return (
    <>
      <button
        type="button"
        onClick={recompute}
        disabled={busy}
        className="min-h-12 rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong disabled:bg-page disabled:text-ink-muted"
      >
        {busy ? t.recomputing : t.recompute}
      </button>
      {failed && (
        <Notice kind="error" role="alert">{t.error}</Notice>
      )}
    </>
  );
}
