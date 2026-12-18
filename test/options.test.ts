import { describe, expect, test } from "bun:test";
import { readUsageOptions } from "../src/usagebar/options";

describe("readUsageOptions", () => {
  test("applies defaults for missing or empty options", () => {
    expect(readUsageOptions(undefined)).toEqual({
      binary: "ai-usagebar",
      args: [],
      timeoutMs: undefined,
      refreshSeconds: 300,
    });
    expect(readUsageOptions({})).toEqual({
      binary: "ai-usagebar",
      args: [],
      timeoutMs: undefined,
      refreshSeconds: 300,
    });
  });

  test("keeps valid overrides", () => {
    expect(readUsageOptions({ binary: "/usr/bin/ai-usagebar", args: ["--verbose"], timeoutMs: 5_000, refreshSeconds: 120 })).toEqual({
      binary: "/usr/bin/ai-usagebar",
      args: ["--verbose"],
      timeoutMs: 5_000,
      refreshSeconds: 120,
    });
  });

  test("ignores malformed values", () => {
    expect(
      readUsageOptions({ binary: "", args: ["ok", 1], timeoutMs: "soon", refreshSeconds: "often" }),
    ).toEqual({ binary: "ai-usagebar", args: [], timeoutMs: undefined, refreshSeconds: 300 });
  });

  test("clamps the refresh interval to the minimum", () => {
    expect(readUsageOptions({ refreshSeconds: 5 }).refreshSeconds).toBe(30);
    expect(readUsageOptions({ refreshSeconds: 0 }).refreshSeconds).toBe(30);
    expect(readUsageOptions({ refreshSeconds: -10 }).refreshSeconds).toBe(30);
  });
});
