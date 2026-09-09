import { describe, expect, it } from "vitest";
import { formatDataTime } from "./display-time";

describe("Vietnam data timestamps", () => {
  it("only shows the time within the same Vietnam day", () => {
    expect(formatDataTime("2026-09-08T02:30:00Z", new Date("2026-09-08T08:00:00Z"))).toBe("09:30");
  });
  it("includes the date across Vietnam midnight, even on the same UTC day", () => {
    expect(formatDataTime("2026-09-08T16:59:00Z", new Date("2026-09-08T17:01:00Z"))).toContain(
      "08/09/2026"
    );
  });
  it("does not present an invalid time as a fresh update", () => {
    expect(formatDataTime("invalid")).toBe("Chưa có thời gian cập nhật");
  });
});
