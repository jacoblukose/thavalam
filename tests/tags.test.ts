import { describe, expect, it } from "vitest";
import { appendUniqueTags } from "@shared/tags";

describe("appendUniqueTags", () => {
  it("splits comma and newline input and trims whitespace", () => {
    expect(appendUniqueTags([], " Touring,  Daily \nWeekend  ")).toEqual([
      "Touring",
      "Daily",
      "Weekend",
    ]);
  });

  it("ignores empty segments and deduplicates case-insensitively", () => {
    expect(appendUniqueTags(["Daily", "Car"], "daily, , CAR, Touring, touring")).toEqual([
      "Daily",
      "Car",
      "Touring",
    ]);
  });
});
