import { describe, expect, it } from "vitest";

import { isUniqueViolation } from "./db-errors";

describe("isUniqueViolation", () => {
  it("detects a driver-level unique violation", () => {
    expect(isUniqueViolation({ code: "23505" })).toBe(true);
  });

  it("detects a wrapped DrizzleQueryError", () => {
    expect(isUniqueViolation(new Error("query failed", { cause: { code: "23505" } }))).toBe(true);
  });

  it("ignores other errors and circular causes", () => {
    const circular: { cause?: unknown } = {};
    circular.cause = circular;

    expect(isUniqueViolation({ code: "23503" })).toBe(false);
    expect(isUniqueViolation(circular)).toBe(false);
    expect(isUniqueViolation(undefined)).toBe(false);
  });
});
