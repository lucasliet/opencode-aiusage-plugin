import { Rpc } from "@opencode/plugin/rpc";

const SEVERITY = { enum: ["low", "mid", "high", "critical"] };

const USAGE_ROW = {
  type: "object",
  properties: {
    group: { type: "string" },
    label: { type: "string" },
    text: { type: "string" },
    percent: { type: "number" },
    elapsed: { type: "number" },
    severity: SEVERITY,
  },
  required: ["label", "text", "severity"],
  additionalProperties: false,
};

const USAGE_ENTRY = {
  type: "object",
  properties: {
    header: { type: "string" },
    error: { type: "string" },
    rows: { type: "array", items: USAGE_ROW },
  },
  required: ["header", "rows"],
  additionalProperties: false,
};

const USAGE_RISK = {
  type: "object",
  properties: {
    vendor: { type: "string" },
    metric: { type: "string" },
    percent: { type: "number" },
    severity: SEVERITY,
  },
  required: ["vendor", "metric", "percent", "severity"],
  additionalProperties: false,
};

/**
 * RPC contract between the plugin's server half and its Desktop GUI half: the summarized
 * `ai-usagebar` quotas, computed where the binary can be spawned.
 */
export const AiusageRpc = Rpc.define({
  id: "aiusage",
  methods: {
    usage: {
      input: { type: "object", properties: {}, required: [], additionalProperties: false },
      output: {
        type: "object",
        properties: {
          ok: { type: "boolean" },
          message: { type: "string" },
          entries: { type: "array", items: USAGE_ENTRY },
          risk: USAGE_RISK,
        },
        required: ["ok", "entries"],
        additionalProperties: false,
      },
    },
  },
  events: {},
});
