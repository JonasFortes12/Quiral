import type { MetricKey } from "@/lib/cv/types";
import { strings } from "@/lib/strings";

const DECIMALS: Record<MetricKey, number> = { hand_orientation: 0, thumb_index_dist: 2 };

/** Gauge scale end labels per metric (DESIGN.md: meaning, not just numbers). `max` is the layout's domain end. */
export function gaugeEnds(metric: MetricKey, max: number): { start: string; end: string } {
  if (metric === "hand_orientation") return { start: "0° palma para baixo", end: "180° palma para cima" };
  const n = max.toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return { start: "0 dedos juntos", end: strings.results.gaugeFar(n) };
}

export interface GaugeLayout {
  /** Domain end of the scale (180 for orientation). */
  max: number;
  /** Student's mark, 0–100 % of the track, clamped. */
  you: number;
  /** True when the value lies outside the domain (mark sits at the edge). */
  clamped: boolean;
  /** Reference band as 0–100 % left/width, or null when there is no reference or no value domain. */
  band: { left: number; width: number } | null;
}

/** Positions for the band gauge. Orientation domain is 0–180; distance is 0 … max(1.2, P90, value) × 1.1. */
export function gaugeLayout(
  metric: MetricKey,
  value: number | null,
  band: { p10: number; p90: number } | null,
): GaugeLayout {
  const max =
    metric === "hand_orientation" ? 180 : Math.max(1.2, band?.p90 ?? 0, value ?? 0) * 1.1;
  const pct = (v: number) => Math.min(100, Math.max(0, (v / max) * 100));
  const left = band ? pct(band.p10) : 0;
  return {
    max,
    you: value === null ? 0 : pct(value),
    clamped: value !== null && (value < 0 || value > max),
    band: band ? { left, width: pct(band.p90) - left } : null,
  };
}

/** Metric value for display, pt-BR number format, with the criterion's unit. */
export function formatValue(metric: MetricKey, value: number, unit: string): string {
  const n = value.toLocaleString("pt-BR", {
    minimumFractionDigits: DECIMALS[metric],
    maximumFractionDigits: DECIMALS[metric],
  });
  if (unit === "°") return `${n}°`;
  return unit ? `${n} ${unit}` : n;
}

/** One history row's summary: counts in-band criteria among those compared; no single score (CLAUDE.md). */
export function historySummary(statuses: (string | null)[]): string {
  const compared = statuses.filter((s) => s !== null);
  if (compared.length === 0) return strings.history.noComparison;
  return strings.history.withinCount(compared.filter((s) => s === "within").length, compared.length);
}
