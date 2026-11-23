import type { Quality } from "@/lib/cv/quality";
import { strings } from "@/lib/strings";

/** Shown when an analysis fails the quality gate (FR-36, US-D2): main cause first. */
export function QualityGate({ quality }: { quality: Quality }) {
  return (
    <div role="alert" className="flex flex-col gap-2 rounded border border-amber-600 p-3">
      <p className="font-medium">⚠️ {strings.quality.notEvaluable}</p>
      <ul className="list-disc pl-5">
        {quality.issues.map((issue) => (
          <li key={issue}>{strings.quality.tips[issue]}</li>
        ))}
      </ul>
      <p>{strings.quality.retakeHint}</p>
    </div>
  );
}
