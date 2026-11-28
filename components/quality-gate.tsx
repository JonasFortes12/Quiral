import { Icon } from "@/components/icons";
import type { Quality } from "@/lib/cv/quality";
import { strings } from "@/lib/strings";

/** Shown when an analysis fails the quality gate (FR-36, US-D2): main cause first. */
export function QualityGate({ quality }: { quality: Quality }) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded-2xl bg-amber-tint p-4">
      <p className="flex items-start gap-2 font-semibold">
        <Icon name="caution" className="mt-0.5 text-amber" />
        {strings.quality.notEvaluable}
      </p>
      <ul className="list-disc pl-5">
        {quality.issues.map((issue) => (
          <li key={issue}>{strings.quality.tips[issue]}</li>
        ))}
      </ul>
      <p>{strings.quality.retakeHint}</p>
    </div>
  );
}
