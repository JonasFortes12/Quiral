import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Icon } from "@/components/icons";
import { getSessionProfile } from "@/lib/supabase/session";
import { strings } from "@/lib/strings";
import { PracticeForm } from "../../practice-form";

export default function NewPracticePage() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-4 p-5 pt-0">
      <nav aria-label={strings.manage.back} className="flex h-14 items-center">
        <Link href="/preceptor" className="-ml-2 flex min-h-12 items-center gap-1 rounded-lg px-2 font-semibold text-drape">
          <Icon name="chevronLeft" />
          {strings.manage.back}
        </Link>
      </nav>
      <h1 className="text-[28px]/[1.2] font-bold tracking-[-0.01em]">{strings.manage.create}</h1>
      <Suspense fallback={<p>{strings.home.loading}</p>}>
        <NewPractice />
      </Suspense>
    </main>
  );
}

async function NewPractice() {
  const { role, displayName } = await getSessionProfile();
  if (role !== "preceptor" && role !== "admin") return <p>{strings.common.noAccess}</p>;
  // The author name is required (RLS checks it too): collect it first.
  if (!displayName) redirect("/profile");
  return <PracticeForm />;
}
