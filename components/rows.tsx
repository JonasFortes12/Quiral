import Link from "next/link";
import { Icon } from "@/components/icons";

/** One bordered card with hairline-divided rows (DESIGN.md: one level, no nested cards). */
export function Rows({ children }: { children: React.ReactNode }) {
  return <ul className="overflow-hidden rounded-2xl border border-line bg-surface">{children}</ul>;
}

export function Row({
  href,
  bold,
  detail,
  children,
}: {
  href: string;
  bold?: boolean;
  detail?: string;
  children: React.ReactNode;
}) {
  return (
    <li className="border-t border-line first:border-t-0">
      <Link
        href={href}
        className={`flex min-h-16 items-center justify-between gap-3 px-4 py-3 focus-visible:-outline-offset-3 ${
          bold ? "text-lg/[1.3] font-semibold" : ""
        }`}
      >
        <span className="flex flex-col">
          <span>{children}</span>
          {detail && <span className="text-sm font-normal text-ink-muted">{detail}</span>}
        </span>
        <Icon name="chevronRight" className="text-line-strong" />
      </Link>
    </li>
  );
}
