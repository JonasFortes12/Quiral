import type { MetricKey } from "@/lib/cv/types";

const DECIMALS: Record<MetricKey, number> = { hand_orientation: 0, thumb_index_dist: 2 };

/** Metric value for display, pt-BR number format, with the criterion's unit. */
export function formatValue(metric: MetricKey, value: number, unit: string): string {
  const n = value.toLocaleString("pt-BR", {
    minimumFractionDigits: DECIMALS[metric],
    maximumFractionDigits: DECIMALS[metric],
  });
  return unit === "°" ? `${n}°` : `${n} ${unit}`;
}
