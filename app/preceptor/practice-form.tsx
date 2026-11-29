"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Notice } from "@/components/notice";
import { createClient } from "@/lib/supabase/client";
import { strings } from "@/lib/strings";

const t = strings.manage.form;

/** Creates a practice (author, slug, draft status and default criteria come from the DB) or edits one. */
export function PracticeForm({ practice }: { practice?: { id: string; title: string; instructions: string } }) {
  const router = useRouter();
  const [title, setTitle] = useState(practice?.title ?? "");
  const [instructions, setInstructions] = useState(practice?.instructions ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setState("saving");
    const values = { title: title.trim(), instructions: instructions.trim() };
    const supabase = createClient();
    if (!practice) {
      const { data, error } = await supabase.from("practices").insert(values).select("id").single();
      if (error) return setState("error");
      return router.push(`/preceptor/practices/${data.id}`);
    }
    // RLS turns an unauthorized update into 0 rows, not an error.
    const { data, error } = await supabase.from("practices").update(values).eq("id", practice.id).select("id");
    if (error || data.length === 0) return setState("error");
    setState("saved");
    router.refresh();
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className="font-semibold">{t.title}</span>
        <input
          value={title}
          onChange={(e) => (setTitle(e.target.value), setState("idle"))}
          required
          maxLength={120}
          className="min-h-12 rounded-xl border border-line-strong bg-surface px-3"
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className="font-semibold">{t.instructions}</span>
        <textarea
          value={instructions}
          onChange={(e) => (setInstructions(e.target.value), setState("idle"))}
          required
          rows={5}
          aria-describedby="instructions-hint"
          className="rounded-xl border border-line-strong bg-surface px-3 py-2"
        />
        <span id="instructions-hint" className="text-sm text-ink-muted">
          {t.instructionsHint}
        </span>
      </label>
      <button
        type="submit"
        disabled={state === "saving" || !title.trim() || !instructions.trim()}
        className="min-h-12 rounded-xl bg-drape font-semibold text-surface active:bg-drape-strong disabled:bg-page disabled:text-ink-muted"
      >
        {state === "saving" ? t.saving : practice ? t.save : t.create}
      </button>
      {state === "saved" && (
        <p role="status" className="text-sm font-semibold text-drape">
          {t.saved}
        </p>
      )}
      {state === "error" && (
        <Notice kind="error" role="alert">
          {t.error}
        </Notice>
      )}
    </form>
  );
}
