"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/notice";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";

type Status = Database["public"]["Enums"]["practice_status"];

const t = strings.manage;
const secondary =
  "min-h-12 flex-1 rounded-xl border border-line-strong bg-surface px-4 font-semibold disabled:text-ink-muted";

/** Publish / archive / delete. The DB enforces the rules (publish needs a recording, delete needs no analyses). */
export function StatusActions({ id, status, hasRecordings }: { id: string; status: Status; hasRecordings: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function setStatus(next: Status) {
    setBusy(true);
    setMessage(null);
    const { data, error } = await createClient().from("practices").update({ status: next }).eq("id", id).select("id");
    setBusy(false);
    if (error?.code === "23514") return setMessage(t.publishHint);
    if (error || data.length === 0) return setMessage(t.actionError);
    router.refresh();
  }

  async function remove() {
    if (!window.confirm(t.deleteConfirm)) return;
    setBusy(true);
    setMessage(null);
    const { data, error } = await createClient().from("practices").delete().eq("id", id).select("id");
    setBusy(false);
    // 23503: analyses.practice_id is "on delete restrict" (students used it).
    if (error?.code === "23503") return setMessage(t.deleteInUse);
    if (error || data.length === 0) return setMessage(t.actionError);
    router.push("/preceptor");
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex gap-3">
        {status === "published" ? (
          <button type="button" onClick={() => setStatus("archived")} disabled={busy} className={secondary}>
            {t.archive}
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setStatus("published")}
            disabled={busy || !hasRecordings}
            aria-describedby={hasRecordings ? undefined : "publish-hint"}
            className="min-h-12 flex-1 rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong disabled:bg-page disabled:text-ink-muted"
          >
            {t.publish}
          </button>
        )}
        <button type="button" onClick={remove} disabled={busy} className={`${secondary} text-brick`}>
          {t.delete}
        </button>
      </div>
      {!hasRecordings && status !== "published" && (
        <p id="publish-hint" className="text-sm text-ink-muted">
          {t.publishHint}
        </p>
      )}
      {message && (
        <Notice kind="error" role="alert">
          {message}
        </Notice>
      )}
    </div>
  );
}
