"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/notice";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";

const t = strings.manage;
const link = "min-h-12 font-semibold text-drape underline underline-offset-[3px]";

/** One reference recording: note (editable), date, summary values, remove. */
export function RecordingItem({
  id,
  note,
  date,
  values,
}: {
  id: string;
  note: string;
  date: string;
  values: { label: string; value: string }[];
}) {
  const router = useRouter();
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(note);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  async function run(action: () => PromiseLike<{ data: unknown[] | null; error: unknown }>) {
    setBusy(true);
    setFailed(false);
    const { data, error } = await action();
    setBusy(false);
    // RLS turns an unauthorized write into 0 rows, not an error.
    if (error || !data?.length) return setFailed(true);
    setEditing(false);
    router.refresh();
  }

  function saveNote(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    run(() => createClient().from("expert_recordings").update({ note: draft.trim() }).eq("id", id).select("id"));
  }

  function remove() {
    if (!window.confirm(t.removeConfirm)) return;
    run(() => createClient().from("expert_recordings").delete().eq("id", id).select("id"));
  }

  return (
    <li className="flex flex-col gap-2 border-t border-line px-4 py-3 first:border-t-0">
      {editing ? (
        <form onSubmit={saveNote} className="flex flex-col gap-2">
          <label className="flex flex-col gap-1">
            <span className="sr-only">{strings.preceptor.noteLabel}</span>
            <textarea
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              required
              maxLength={200}
              rows={2}
              className="rounded-xl border border-line-strong bg-surface px-3 py-2"
            />
          </label>
          <div className="flex gap-6">
            <button type="submit" disabled={busy || !draft.trim()} className={link}>
              {t.saveNote}
            </button>
            <button type="button" onClick={() => (setEditing(false), setDraft(note))} className={link}>
              {t.cancel}
            </button>
          </div>
        </form>
      ) : (
        <p className="font-semibold">{note}</p>
      )}
      <p className="text-sm text-ink-muted">{date}</p>
      <dl className="grid grid-cols-[1fr_auto] gap-x-3 text-sm">
        {values.map((v) => (
          <div key={v.label} className="contents">
            <dt className="text-ink-muted">{v.label}</dt>
            <dd className="text-right tabular-nums">{v.value}</dd>
          </div>
        ))}
      </dl>
      {!editing && (
        <div className="flex gap-6">
          <button type="button" onClick={() => setEditing(true)} disabled={busy} className={link}>
            {t.editNote}
          </button>
          <button type="button" onClick={remove} disabled={busy} className={`${link} text-brick`}>
            {t.remove}
          </button>
        </div>
      )}
      {failed && (
        <Notice kind="error" role="alert">
          {t.actionError}
        </Notice>
      )}
    </li>
  );
}
