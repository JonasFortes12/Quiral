import { useId } from "react";
import { Icon, type IconName } from "@/components/icons";
import { formatValue, gaugeEnds, gaugeLayout } from "@/lib/format";
import type { MetricKey } from "@/lib/cv/types";
import { strings } from "@/lib/strings";

const t = strings.results;

type Status = "low" | "within" | "high" | null;

const STATUS_STYLE: Record<"low" | "within" | "high" | "none", { icon: IconName; text: string }> = {
  low: { icon: "down", text: "text-amber" },
  high: { icon: "up", text: "text-amber" },
  within: { icon: "check", text: "text-drape" },
  none: { icon: "minus", text: "text-ink-muted" },
};

export interface ResultCardProps {
  label: string;
  hand: "dominant" | "non_dominant";
  metric: MetricKey;
  unit: string;
  explanation: string;
  value: number | null;
  status: Status;
  band: { p10: number; p90: number } | null;
  /** Feedback and tip for the current status (from `criteria` templates), when out of band. */
  feedback: string | null;
  tip: string | null;
  /** `criteria.texts_reviewed` is false: the guidance text is still a draft. */
  provisional: boolean;
}

/** One criterion result: label + hand, status, value, band gauge, band text, explanation, guidance (DESIGN.md order). */
export function ResultCard({
  label, hand, metric, unit, explanation, value, status, band, feedback, tip, provisional,
}: ResultCardProps) {
  const titleId = useId();
  const style = STATUS_STYLE[status ?? "none"];
  const gauge = gaugeLayout(metric, value, band);
  const ends = gaugeEnds(metric, gauge.max);
  const fmt = (v: number) => formatValue(metric, v, unit);

  return (
    <article aria-labelledby={titleId} className="flex flex-col gap-3.5 rounded-2xl border border-line bg-surface p-4">
      <h3 id={titleId} className="flex flex-col gap-0.5 text-lg/[1.3] font-semibold">
        {label}
        <span className="text-drape">{t.hand[hand]}</span>
      </h3>

      <p className={`flex items-center gap-2 text-sm font-semibold ${style.text}`}>
        <Icon name={style.icon} />
        {t.status[status ?? "none"]}
      </p>

      {value === null ? (
        <p>{t.noValue}</p>
      ) : (
        <p className="flex items-baseline gap-2">
          <span className="text-value font-bold">{fmt(value)}</span>
          <span className="text-sm text-ink-muted">{t.valueLabel}</span>
        </p>
      )}

      {(value !== null || band) && (
        <div aria-hidden="true" className="pt-[30px]">
          <div className="relative h-3 rounded-lg border border-line-strong bg-page">
            {gauge.band && (
              <div
                className="absolute -inset-y-px border-x-2 border-drape bg-drape-tint"
                style={{ left: `${gauge.band.left}%`, width: `${gauge.band.width}%` }}
              />
            )}
            {value !== null && (
              <>
                <div
                  className="absolute -top-[9px] h-7 w-[3px] -translate-x-1/2 rounded-sm bg-vicryl"
                  style={{ left: `${gauge.you}%` }}
                />
                <div
                  className="absolute -top-[30px] -translate-x-1/2 whitespace-nowrap rounded-md bg-vicryl-tint px-[7px] py-1 text-[14px] font-bold leading-none text-vicryl"
                  style={{ left: `clamp(28px, ${gauge.you}%, calc(100% - 28px))` }}
                >
                  {gauge.clamped && (gauge.you === 0 ? "‹ " : "")}
                  {t.you}
                  {gauge.clamped && (gauge.you === 100 ? " ›" : "")}
                </div>
              </>
            )}
          </div>
          <div className="mt-2 flex justify-between gap-4 text-sm text-ink-muted">
            <span>{ends.start}</span>
            <span className="text-right">{ends.end}</span>
          </div>
        </div>
      )}

      {band && (
        <p className="text-sm">{`${t.band}: ${fmt(band.p10)} – ${fmt(band.p90)}`}</p>
      )}

      <p className="text-ink-muted">{explanation}</p>

      {status === "within" && <p>{t.withinFeedback}</p>}
      {(status === "low" || status === "high") && (
        <div className="flex flex-col gap-1 rounded-xl bg-amber-tint px-3.5 py-3 text-base">
          {feedback || tip ? (
            <>
              {feedback && <p>{feedback}</p>}
              {tip && (
                <p>
                  <b className="font-semibold">{t.tipPrefix}</b> {tip}
                </p>
              )}
            </>
          ) : (
            <p>{t.noGuidance}</p>
          )}
          {provisional && <p className="text-sm text-ink-muted">{strings.criteria.draft}</p>}
        </div>
      )}
    </article>
  );
}
