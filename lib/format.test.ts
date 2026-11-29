import { describe, expect, it } from "vitest";
import { formatValue, gaugeEnds, gaugeLayout, historySummary } from "@/lib/format";

describe("gaugeLayout", () => {
  it("places orientation on a fixed 0–180 domain", () => {
    const g = gaugeLayout("hand_orientation", 38, { p10: 24, p90: 52 });
    expect(g.you).toBeCloseTo(21.11, 1);
    expect(g.band?.left).toBeCloseTo(13.33, 1);
    expect(g.band?.width).toBeCloseTo(15.56, 1);
    expect(g.clamped).toBe(false);
  });
  it("clamps a value outside the domain to the edge", () => {
    const g = gaugeLayout("hand_orientation", 200, null);
    expect(g).toEqual({ max: 180, you: 100, clamped: true, band: null });
  });
  it("grows the distance domain with the value", () => {
    const g = gaugeLayout("thumb_index_dist", 2, { p10: 0.2, p90: 0.6 });
    expect(g.you).toBeCloseTo(90.9, 1);
  });

  it("labels the distance scale end with its domain number", () => {
    const { max } = gaugeLayout("thumb_index_dist", 0.4, { p10: 0.2, p90: 0.6 });
    expect(gaugeEnds("thumb_index_dist", max).end).toBe("1,32 afastados");
    expect(gaugeEnds("hand_orientation", 180).end).toBe("180° palma para cima");
  });
});

describe("formatValue", () => {
  it("has no trailing space for a unitless value", () => {
    expect(formatValue("thumb_index_dist", 0.214, "")).toBe("0,21");
  });
});

describe("historySummary", () => {
  it("counts in-band criteria among the compared ones", () => {
    expect(historySummary(["within", "low", "within", null])).toBe("2 de 3 critérios dentro da referência");
    expect(historySummary(["high"])).toBe("0 de 1 critério dentro da referência");
  });
  it("says there is no comparison when no criterion has a reference", () => {
    expect(historySummary([null, null])).toBe("Sem comparação");
    expect(historySummary([])).toBe("Sem comparação");
  });
});
