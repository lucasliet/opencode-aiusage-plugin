/** Options shared by the TUI and Desktop parts of the plugin. */
export interface UsageOptions {
  /** Binary executed as `binary usage --json`. */
  binary: string;
  /** Extra arguments appended after `usage --json`. */
  args: string[];
  /** Maximum time to wait for the binary; `undefined` uses the client default. */
  timeoutMs: number | undefined;
  /** Poll interval used by the Desktop GUI part, in seconds. */
  refreshSeconds: number;
}

const DEFAULT_BINARY = "ai-usagebar";
const DEFAULT_REFRESH_SECONDS = 300;
const MIN_REFRESH_SECONDS = 30;

/**
 * Normalizes the plugin's raw `options` object, applying defaults and dropping malformed values.
 * @param raw - The plugin options read from `opencode.json`.
 * @returns The options used by both the TUI and the Desktop GUI.
 */
export function readUsageOptions(raw: unknown): UsageOptions {
  const options = (raw ?? {}) as {
    binary?: unknown;
    args?: unknown;
    timeoutMs?: unknown;
    refreshSeconds?: unknown;
  };
  const binary = typeof options.binary === "string" && options.binary !== "" ? options.binary : DEFAULT_BINARY;
  const args =
    Array.isArray(options.args) && options.args.every((arg) => typeof arg === "string")
      ? (options.args as string[])
      : [];
  const timeoutMs = typeof options.timeoutMs === "number" ? options.timeoutMs : undefined;
  const refreshSeconds = Math.max(
    typeof options.refreshSeconds === "number" ? options.refreshSeconds : DEFAULT_REFRESH_SECONDS,
    MIN_REFRESH_SECONDS,
  );
  return { binary, args, timeoutMs, refreshSeconds };
}
