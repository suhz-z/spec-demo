import { describe, expect, it } from "vitest";

import { safeNextPath } from "./redirect";

describe("safeNextPath", () => {
  it("keeps same-site absolute paths", () => {
    expect(safeNextPath("/villa/A-01")).toBe("/villa/A-01");
    expect(safeNextPath("/plots/1/review?from=map")).toBe("/plots/1/review?from=map");
  });

  it("rejects missing, relative, and protocol-relative destinations", () => {
    expect(safeNextPath(undefined)).toBe("/");
    expect(safeNextPath("")).toBe("/");
    expect(safeNextPath("villa/A-01")).toBe("/");
    expect(safeNextPath("//example.com/login")).toBe("/");
    expect(safeNextPath("https://example.com")).toBe("/");
  });
});
