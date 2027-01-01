import { describe, expect, it } from "vitest";
import { stamp } from "@/components/av/trim-picker";
import { regenTooLong } from "@/lib/catalog/regenerate";
import { durationLabel } from "@/lib/composer";
import { clock } from "@/lib/trim-range";

/** Seconds are rounded before they are split from the minutes, so a label never reads ":60". */
describe("time labels just under a whole minute", () => {
  it("carries into the minutes on the trimmer's clock", () => {
    expect(clock(59.96)).toBe("1:00.0");
    expect(clock(119.97)).toBe("2:00.0");
    expect(clock(59.94)).toBe("0:59.9");
    expect(clock(65.3)).toBe("1:05.3");
  });

  it("carries into the minutes in the part picker", () => {
    expect(stamp(59.96, true)).toBe("1:00.0");
    expect(stamp(59.96)).toBe("0:59");
    expect(stamp(75.3, true)).toBe("1:15.3");
  });

  it("carries into the minutes when Regenerate says a clip is too long", () => {
    expect(regenTooLong(719.7)).toContain("this clip runs 12:00.");
    expect(regenTooLong(725.2)).toContain("this clip runs 12:05.");
  });

  it("carries into the minutes on a length chip", () => {
    expect(durationLabel(119.7)).toBe("2:00");
    expect(durationLabel(270)).toBe("4:30");
    expect(durationLabel(10)).toBe("10s");
  });
});
