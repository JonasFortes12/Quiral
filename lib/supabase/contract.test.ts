import { describe, expectTypeOf, it } from "vitest";
import type { BodySide, Hand, MetricKey } from "@/lib/cv/types";
import type { Database } from "./database.types";

type Enums = Database["public"]["Enums"];

// Checked by `npm run typecheck`: the DB enums must stay identical to the pipeline's types,
// or payloads (task 8) would not match the tables.
describe("database ↔ pipeline contract", () => {
  it("uses the same enums", () => {
    expectTypeOf<Enums["metric_key"]>().toEqualTypeOf<MetricKey>();
    expectTypeOf<Enums["hand"]>().toEqualTypeOf<Hand>();
    expectTypeOf<Enums["body_side"]>().toEqualTypeOf<BodySide>();
  });
});
