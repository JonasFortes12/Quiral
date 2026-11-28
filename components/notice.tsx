import type { ReactNode } from "react";
import { Icon } from "@/components/icons";

const KINDS = {
  error: { box: "bg-brick-tint", icon: "text-brick", name: "error" },
  info: { box: "border border-line bg-surface", icon: "text-drape", name: "info" },
  caution: { box: "bg-amber-tint", icon: "text-amber", name: "caution" },
} as const;

/** Icon + text notice (DESIGN.md): info for the disclaimer, caution for reference warnings, error for failures. */
export function Notice({ kind, children, role }: { kind: keyof typeof KINDS; children: ReactNode; role?: "alert" | "status" }) {
  const k = KINDS[kind];
  return (
    <div role={role} className={`flex items-start gap-3 rounded-xl px-3.5 py-3 text-sm ${k.box}`}>
      <Icon name={k.name} className={`mt-px ${k.icon}`} />
      <p>{children}</p>
    </div>
  );
}
