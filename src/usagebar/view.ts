import type { Severity, UsageDocument } from "./types.ts";
import { formatEntryError, formatEntryHeader, summarizeEntryMetrics } from "./summary.ts";
import { getRiskyEntries, parseElapsedFraction } from "./format.ts";

/** One summarized row as the Desktop GUI renders it. */
export interface UsageRowView {
  group?: string;
  label: string;
  text: string;
  percent?: number;
  /** Fraction of the quota window already elapsed (0.42 = 42%), where the pace marker sits. */
  elapsed?: number;
  severity: Severity;
}

/** One vendor's rows and optional error line. */
export interface UsageEntryView {
  header: string;
  error?: string;
  rows: UsageRowView[];
}

/** The metric most at risk across every vendor. */
export interface UsageRiskView {
  vendor: string;
  metric: string;
  percent: number;
  severity: Severity;
}

/** What the Desktop GUI part receives from the server RPC. */
export interface UsageView {
  entries: UsageEntryView[];
  risk?: UsageRiskView;
}

/**
 * Builds the Desktop view model from an ai-usagebar document: the same summarized rows the TUI
 * renders, each paired with the percent and severity it came from, plus the riskiest metric for
 * the titlebar pill.
 * @param doc - A parsed `ai-usagebar usage --json` document.
 * @returns The entries the GUI renders and the riskiest metric, when any vendor is over pace.
 */
export function buildUsageView(doc: UsageDocument): UsageView {
  const entries = (doc.entries ?? []).map((entry) => {
    const error = formatEntryError(entry);
    return {
      header: formatEntryHeader(entry),
      ...(error === null ? {} : { error }),
      rows: summarizeEntryMetrics(entry).map(({ row, metric }) => {
        const percent =
          typeof metric.percent === "number" && !Number.isNaN(metric.percent) ? metric.percent : undefined;
        const elapsed = parseElapsedFraction(metric.detail);
        return {
          ...(row.group === undefined ? {} : { group: row.group }),
          label: row.label,
          text: row.text,
          ...(percent === undefined ? {} : { percent }),
          ...(elapsed === null ? {} : { elapsed }),
          severity: metric.severity,
        };
      }),
    };
  });

  const riskiest = getRiskyEntries(doc)[0];
  if (!riskiest) return { entries };
  const percent = riskiest.metric.percent;
  return {
    entries,
    risk: {
      vendor: riskiest.entry.display_name || riskiest.entry.id,
      metric: riskiest.metric.label,
      percent: typeof percent === "number" && !Number.isNaN(percent) ? percent : 0,
      severity: riskiest.metric.severity,
    },
  };
}
