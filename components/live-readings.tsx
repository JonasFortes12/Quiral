import type { LiveHand, LiveReadings } from "@/lib/cv/overlay";
import { formatValue, gaugeLayout } from "@/lib/format";
import { strings } from "@/lib/strings";

const t = strings.analyzer.live;

/**
 * Per-frame readings during analysis (DESIGN.md, Analysis progress). Visual only: the stable
 * status phrase is the announcement. `readings` null = no frame yet (both rows "—").
 */
export function LiveReadingsTable({ readings }: { readings: LiveReadings | null }) {
  return (
    <section aria-hidden="true" className="flex flex-col gap-2.5 rounded-2xl border border-line bg-surface px-4 py-3">
      <p className="text-sm text-ink-muted">
        <b className="font-semibold text-ink">{t.caption}</b> {t.captionRest}
      </p>
      <div className="grid grid-cols-[28px_1fr_46px_76px] items-center gap-x-2 gap-y-1.5 tabular-nums">
        <span />
        <span className="col-span-2 text-sm/[1.25] font-semibold">{t.orientation}</span>
        <span className="text-right text-sm/[1.25] font-semibold">{t.distance}</span>
        <Row label={t.dominantShort} dashed={false} live={readings ? readings.dominant : undefined} />
        <Row label={t.nonDominantShort} dashed live={readings ? readings.non_dominant : undefined} />
        <span />
        <div className="col-span-2 flex justify-between text-sm text-ink-muted">
          <span>{t.anchorStart}</span>
          <span>{t.anchorEnd}</span>
        </div>
      </div>
    </section>
  );
}

/** `live` undefined = waiting for the first frame; null = hand not detected in this frame. */
function Row({ label, dashed, live }: { label: string; dashed: boolean; live: LiveHand | null | undefined }) {
  const orientation = live?.orientation ?? null;
  const key = (
    <span className="flex items-center gap-1 text-sm font-bold text-vicryl">
      <span className={`w-2.5 border-t-[3px] border-vicryl ${dashed ? "border-dashed" : ""}`} />
      {label}
    </span>
  );
  const emptyTrack = <div className="h-3 rounded-lg border border-dashed border-line bg-page" />;
  const muted = "text-right text-sm leading-tight text-ink-muted";

  if (live === undefined) {
    return (
      <>
        {key}
        {emptyTrack}
        <span className={muted}>{t.empty}</span>
        <span className={muted}>{t.empty}</span>
      </>
    );
  }
  if (live === null) {
    return (
      <>
        {key}
        {emptyTrack}
        <span className={`col-span-2 ${muted}`}>{t.notDetected}</span>
      </>
    );
  }
  return (
    <>
      {key}
      <div className="relative h-3 rounded-lg border border-line-strong bg-page">
        {orientation !== null && (
          // No transition: the mark jumps with each frame (DESIGN.md: never slide marks).
          <div
            className={`absolute -top-[9px] h-7 -translate-x-1/2 rounded-sm ${dashed ? "w-[7px] border-2 border-vicryl bg-surface" : "w-[3px] bg-vicryl"}`}
            style={{ left: `${gaugeLayout("hand_orientation", orientation, null).you}%` }}
          />
        )}
      </div>
      <span className="text-right text-lg/none font-bold">
        {orientation === null ? t.empty : formatValue("hand_orientation", orientation, "°")}
      </span>
      <span className="text-right text-lg/none font-bold">
        {live.thumbIndex === null ? t.empty : formatValue("thumb_index_dist", live.thumbIndex, "")}
      </span>
    </>
  );
}
