import { strings } from "@/lib/strings";

export default function Home() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-3xl font-semibold">{strings.home.title}</h1>
      <p className="max-w-md text-zinc-600 dark:text-zinc-400">{strings.home.intro}</p>
      <p className="text-sm text-zinc-500">{strings.home.status}</p>
    </main>
  );
}
