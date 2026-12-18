import { beforeEach, describe, expect, mock, test } from "bun:test";
import type { UsageDocument } from "../src/usagebar/types";

const usageDocument: UsageDocument = {
  schema_version: 1,
  primary: "zai",
  entries: [
    {
      id: "zai",
      brand: "zai",
      name: "Z.AI",
      display_name: "Z.AI",
      short_name: "Z.AI",
      icon: null,
      plan: null,
      error: null,
      status: "ready",
      stale: false,
      fetched_at: null,
      metrics: [
        {
          label: "Session",
          percent: 1,
          value: "1%",
          detail: "Resets in 4h 38m",
          reset_at: null,
          severity: "low",
          window_secs: null,
          headline: null,
        },
      ],
      reset_credits: null,
    },
  ],
};

const fetchUsage = mock(async (_options?: unknown): Promise<UsageDocument> => usageDocument);
mock.module("../src/usagebar/client.ts", () => ({ fetchUsage }));

const { default: serverPlugin } = await import("../index.ts");

interface RegisteredHandlers {
  [name: string]: (input: unknown, context: unknown) => Promise<unknown>;
}

/**
 * Minimal fake of the server plugin context: captures the RPC definition and its handlers so the
 * tests exercise them without a running OpenCode server or the real `ai-usagebar` binary.
 */
function createFakeContext(options: Record<string, unknown> = {}) {
  let definition: { id: string } | undefined;
  let handlers: RegisteredHandlers = {};
  const ctx = {
    options,
    rpc: {
      register: async (rpcDefinition: { id: string }, implementation: RegisteredHandlers) => {
        definition = rpcDefinition;
        handlers = implementation;
        return { dispose: async () => {}, events: { emit: async () => {} } };
      },
    },
  };
  return {
    ctx: ctx as any,
    definition: () => definition,
    handlers: () => handlers,
  };
}

describe("aiusage server RPC", () => {
  beforeEach(() => {
    fetchUsage.mockClear();
  });

  test("registers the usage method under the aiusage id", async () => {
    // Given
    const { ctx, definition, handlers } = createFakeContext();

    // When
    await serverPlugin.setup(ctx);

    // Then
    expect(definition()?.id).toBe("aiusage");
    expect(typeof handlers().usage).toBe("function");
  });

  test("returns the summarized view when the binary output parses", async () => {
    // Given
    const { ctx, handlers } = createFakeContext();
    await serverPlugin.setup(ctx);

    // When
    const response = (await handlers().usage({}, {})) as {
      ok: boolean;
      entries: Array<{ header: string }>;
      message?: string;
    };

    // Then
    expect(response.ok).toBe(true);
    expect(response.message).toBeUndefined();
    expect(response.entries.map((entry) => entry.header)).toEqual(["Z.AI"]);
    expect(fetchUsage).toHaveBeenCalledWith({ binary: "ai-usagebar", args: [], timeoutMs: undefined });
  });

  test("forwards the configured binary, arguments and timeout", async () => {
    // Given
    const { ctx, handlers } = createFakeContext({
      binary: "/opt/bin/ai-usagebar",
      args: ["--verbose"],
      timeoutMs: 4_000,
    });
    await serverPlugin.setup(ctx);

    // When
    await handlers().usage({}, {});

    // Then
    expect(fetchUsage).toHaveBeenCalledWith({
      binary: "/opt/bin/ai-usagebar",
      args: ["--verbose"],
      timeoutMs: 4_000,
    });
  });

  test("returns ok=false with the message when the binary fails", async () => {
    // Given
    fetchUsage.mockImplementationOnce(async () => {
      throw new Error("ai-usagebar exploded");
    });
    const { ctx, handlers } = createFakeContext();
    await serverPlugin.setup(ctx);

    // When
    const response = await handlers().usage({}, {});

    // Then
    expect(response).toEqual({ ok: false, message: "ai-usagebar exploded", entries: [] });
  });
});
