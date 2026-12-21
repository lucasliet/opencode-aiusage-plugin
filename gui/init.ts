import plugin from "@opencode/plugin";
import ui from "@opencode/ui";

/** Severity reported by ai-usagebar for one metric. */
type Severity = "low" | "mid" | "high" | "critical";

/** One summarized row delivered by the server RPC. */
interface UsageRowPayload {
  group?: string;
  label: string;
  text: string;
  percent?: number;
  elapsed?: number;
  severity: Severity;
}

/** One vendor's rows and optional error line. */
interface UsageEntryPayload {
  header: string;
  error?: string;
  rows: UsageRowPayload[];
}

/** The metric most at risk, shown by the titlebar pill. */
interface UsageRiskPayload {
  vendor: string;
  metric: string;
  percent: number;
  severity: Severity;
}

/** Response of the `aiusage.usage` RPC. */
interface UsageResponse {
  ok: boolean;
  message?: string;
  entries: UsageEntryPayload[];
  risk?: UsageRiskPayload;
}

type PanelState =
  | { tag: "loading" }
  | { tag: "ready"; response: UsageResponse; updatedAt: number }
  | { tag: "error"; message: string };

const ICON = "window-analytics";
const DEFAULT_REFRESH_SECONDS = 300;
const MIN_REFRESH_SECONDS = 30;
const BAR_HEIGHT = 5;
const MARKER_OVERHANG = 3;
const MARKER_WIDTH = 2;

const TONE_BY_SEVERITY: Record<Severity, "success" | "accent" | "warning" | "danger"> = {
  low: "success",
  mid: "accent",
  high: "warning",
  critical: "danger",
};

/**
 * Draws a row's progress bar with a thin marker at the share of the quota window already elapsed,
 * so the gap between the fill and the marker shows whether usage is ahead of or under pace.
 * @param row - The summarized row; the marker is omitted when it carries no elapsed fraction.
 */
function paceProgressBar(row: UsageRowPayload) {
  const bar = ui.progressBar({
    value: row.percent ?? 0,
    max: 100,
    tone: TONE_BY_SEVERITY[row.severity] ?? "accent",
    height: BAR_HEIGHT,
    pin: { left: 0, right: 0, top: MARKER_OVERHANG },
    label: `${row.label}: ${row.percent ?? 0}%`,
  });
  const frame = { grow: 1, h: BAR_HEIGHT + 2 * MARKER_OVERHANG } as const;
  if (row.elapsed === undefined) return ui.box(frame, [bar]);
  const elapsed = Math.min(Math.max(row.elapsed, 0), 1);
  const marker = ui.row(
    { pin: { left: 0, right: 0, top: 0, bottom: 0 }, help: `${Math.round(elapsed * 100)}% of the window elapsed` },
    [
      ui.box({ grow: elapsed }),
      ui.box({ w: MARKER_WIDTH, h: "full", fill: "text-strong", radius: 1 }),
      ui.box({ grow: 1 - elapsed }),
    ],
  );
  return ui.box(frame, [bar, marker]);
}

/**
 * Desktop half of the plugin: a titlebar pill showing the riskiest quota and an "AI usage" panel
 * with every vendor. Data comes from the server half over RPC, because the sandbox cannot run
 * `ai-usagebar` itself.
 */
export default plugin.defineWindow((ctx) => {
  const Server = ctx.GetService("Server");
  const Layout = ctx.GetService("Layout");
  const changed = ctx.CreateSignal();
  const refreshSeconds = Math.max(
    typeof ctx.options.refreshSeconds === "number" ? ctx.options.refreshSeconds : DEFAULT_REFRESH_SECONDS,
    MIN_REFRESH_SECONDS,
  );

  let state: PanelState = { tag: "loading" };
  let attempt = 0;

  const refresh = () => {
    const current = ++attempt;
    task.spawn(async () => {
      const response = await Server.RpcAsync<{ output: UsageResponse }>("aiusage", "usage", {});
      if (attempt !== current) return;
      const payload = response.ok ? response.json?.output : undefined;
      if (response.ok && payload?.ok) {
        state = { tag: "ready", response: payload, updatedAt: Date.now() };
      } else {
        state = {
          tag: "error",
          message: payload?.message ?? response.error ?? `AI usage request failed (HTTP ${response.status})`,
        };
      }
      changed.Fire();
    });
  };

  const renderRow = (row: UsageRowPayload, index: number) =>
    ui.row({ key: `row-${index}`, gap: 8, align: "center" }, [
      ui.text(row.label, { size: 11, color: "text-weak", w: 92, noWrap: true, truncate: true, help: row.text }),
      paceProgressBar(row),
      ui.text(row.percent === undefined ? "—" : `${row.percent}%`, {
        size: 11,
        mono: true,
        w: 40,
        textAlign: "end",
      }),
      ui.text(row.text, { size: 11, color: "text-weaker", grow: 2, noWrap: true, truncate: true }),
    ]);

  const renderEntry = (entry: UsageEntryPayload, index: number) =>
    ui.col({ key: `entry-${index}`, gap: 6, pad: 10, fill: "surface-1", border: "border-weak", radius: 10 }, [
      ui.row({ gap: 8, align: "center" }, [
        ui.text(entry.header, { size: 12, weight: "semibold", noWrap: true, truncate: true }),
        ...(entry.error === undefined ? [] : [ui.badge({ text: "error", variant: "danger" })]),
      ]),
      ...entry.rows.map(renderRow),
      ...(entry.error === undefined
        ? []
        : [ui.text(entry.error, { size: 11, color: "status-warning", wrap: true })]),
    ]);

  const renderPanel = (view: View) => {
    if (state.tag === "loading") {
      return ui.col({ gap: 8, pad: 12 }, [ui.shimmer("Loading quotas…")]);
    }
    if (state.tag === "error") {
      return ui.col({ gap: 10, pad: 12 }, [
        ui.text("AI usage unavailable", { size: 13, weight: "semibold" }),
        ui.text(state.message, { size: 12, color: "status-warning", wrap: true }),
        ui.button({ text: "Retry", icon: "refresh", size: "small", onPress: view.Handler(() => refresh()) }),
      ]);
    }
    return ui.col({ gap: 10, pad: 12 }, [
      ui.row({ gap: 8, align: "center" }, [
        ui.text("Subscription quotas", { size: 13, weight: "semibold" }),
        ui.text(new Date(state.updatedAt).toTimeString().slice(0, 5), { size: 11, mono: true, color: "text-weaker" }),
        ui.spacer(),
        ui.button({
          text: "Refresh",
          icon: "refresh",
          size: "small",
          variant: "ghost",
          onPress: view.Handler(() => refresh()),
        }),
      ]),
      ...state.response.entries.map(renderEntry),
    ]);
  };

  ctx.AddTitlebarItem({
    id: "usage",
    show: () => {
      if (state.tag !== "ready" || state.response.risk === undefined) return null;
      const risk = state.response.risk;
      return {
        label: `${risk.vendor} ${risk.percent}%`,
        icon: ICON,
        title: `${risk.vendor} · ${risk.metric}: ${risk.percent}%`,
      };
    },
    run: () => Layout.TogglePanel("usage"),
  });

  ctx.AddPanel({
    id: "usage",
    title: "AI usage",
    description: "Subscription quotas reported by ai-usagebar",
    icon: ICON,
    width: 380,
    mobile: { title: "AI usage", order: 50, kind: "drawer", icon: ICON },
    render: (view) => view.Memo("aiusage-panel", changed.Version(), () => renderPanel(view)),
  });

  ctx.AddCommand({
    id: "refresh",
    title: "Refresh AI usage quotas",
    group: "AI Usage",
    run: () => refresh(),
  });

  const schedule = () => {
    task.delay(refreshSeconds, () => {
      refresh();
      schedule();
    });
  };

  refresh();
  schedule();
  ctx.FocusChanged.Connect((focused) => {
    if (focused) refresh();
  });
});
