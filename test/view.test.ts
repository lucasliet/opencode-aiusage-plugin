import { describe, expect, test } from "bun:test";
import type { UsageDocument, UsageEntry, UsageMetric } from "../src/usagebar/types";
import { buildUsageView } from "../src/usagebar/view";

function metric(overrides: Partial<UsageMetric> & { label: string }): UsageMetric {
  return {
    percent: 0,
    value: "",
    detail: null,
    reset_at: null,
    severity: "low",
    window_secs: null,
    headline: null,
    ...overrides,
  };
}

function entry(overrides: Partial<UsageEntry> & { id: string }): UsageEntry {
  return {
    brand: null,
    name: null,
    display_name: "",
    short_name: null,
    icon: null,
    plan: null,
    error: null,
    status: "ready",
    stale: false,
    fetched_at: null,
    metrics: [],
    reset_credits: null,
    ...overrides,
  };
}

function document(entries: UsageEntry[]): UsageDocument {
  return { schema_version: 1, primary: entries[0]?.id ?? null, entries };
}

const anthropic = entry({
  id: "anthropic",
  display_name: "Claude",
  metrics: [
    metric({ label: "Session (5h)", percent: 17, value: "17%", detail: "Resets in 1h 43m", severity: "low", window_secs: 18000 }),
    metric({ label: "Weekly (7d)", percent: 59, value: "59%", detail: "Resets in 3d 15h", severity: "mid", window_secs: 604800 }),
    metric({ label: "Fable (7d)", percent: 76, value: "76%", detail: "Resets in 3d 15h", severity: "high", window_secs: 604800 }),
  ],
});

const antigravity = entry({
  id: "antigravity",
  display_name: "Antigravity",
  metrics: [
    metric({ label: "Gemini", percent: 20, value: "20%", detail: "Resets in 3h", severity: "low", window_secs: 18000 }),
    metric({ label: "Claude & GPT OSS", percent: 81, value: "81%", detail: "Resets in 1h · 9pts ahead", severity: "high", window_secs: 18000 }),
    metric({ label: "Gemini", percent: 35, value: "35%", detail: "Resets in 4d", severity: "low", window_secs: 604800 }),
  ],
});

const failing = entry({
  id: "commandcode",
  display_name: "Command Code",
  status: "error",
  error: "credentials error: Command Code is not signed in.",
});

const openai = entry({
  id: "openai",
  display_name: "Codex",
  metrics: [
    metric({
      label: "Codex weekly",
      percent: 93,
      value: "93%",
      detail: "Resets in 4d 0h · 51pts ahead",
      severity: "critical",
    }),
  ],
});

const zai = entry({
  id: "zai",
  display_name: "Z.AI",
  metrics: [metric({ label: "Session", percent: 1, value: "1%", detail: "Resets in 4h 38m · 3pts under", severity: "low" })],
});

const percentless = entry({
  id: "credits",
  display_name: "Credits",
  metrics: [metric({ label: "Balance", percent: null, value: "42 credits", detail: null, severity: "low" })],
});

describe("buildUsageView", () => {
  test("keeps the percent and severity each summarized row came from", () => {
    const view = buildUsageView(document([anthropic]));
    const rows = view.entries[0]?.rows ?? [];

    expect(rows.map((row) => row.label)).toEqual(["5h", "7d · Weekly", "7d · Fable"]);
    expect(rows.map((row) => row.percent)).toEqual([17, 59, 76]);
    expect(rows.map((row) => row.severity)).toEqual(["low", "mid", "high"]);
    expect(rows.map((row) => row.group)).toEqual([undefined, undefined, undefined]);
  });

  test("keeps the per-model group of per-model vendors", () => {
    const view = buildUsageView(document([antigravity]));
    const rows = view.entries[0]?.rows ?? [];

    expect(rows.map((row) => `${row.group} ${row.label} ${row.percent}`)).toEqual([
      "Gemini 5h 20",
      "Gemini 7d 35",
      "Claude & GPT OSS 5h 81",
    ]);
  });

  test("carries the vendor error line and no rows for failing vendors", () => {
    const view = buildUsageView(document([failing]));

    expect(view.entries[0]?.header).toBe("Command Code");
    expect(view.entries[0]?.error).toContain("credentials error");
    expect(view.entries[0]?.rows).toEqual([]);
  });

  test("reports the riskiest metric across vendors", () => {
    const view = buildUsageView(document([zai, openai, anthropic]));

    expect(view.risk).toEqual({
      vendor: "Codex",
      metric: "Codex weekly",
      percent: 93,
      severity: "critical",
    });
  });

  test("omits the risk when no vendor is over pace", () => {
    expect(buildUsageView(document([zai])).risk).toBeUndefined();
  });

  test("carries the elapsed fraction only when the detail reports it", () => {
    const withElapsed = entry({
      id: "openai",
      display_name: "Codex",
      metrics: [
        metric({
          label: "Codex weekly",
          percent: 70,
          value: "70%",
          detail: "Resets in 5d 3h · 26% elapsed · 44pts ahead",
          window_secs: 604800,
        }),
      ],
    });

    expect(buildUsageView(document([withElapsed])).entries[0]?.rows[0]?.elapsed).toBe(0.26);
    expect(buildUsageView(document([anthropic])).entries[0]?.rows[0]?.elapsed).toBeUndefined();
  });

  test("omits the percent when the metric has none", () => {
    const row = buildUsageView(document([percentless])).entries[0]?.rows[0];

    expect(row?.percent).toBeUndefined();
    expect(row?.text).toContain("42 credits");
  });
});
