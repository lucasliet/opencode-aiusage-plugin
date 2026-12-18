import { Plugin } from "@opencode/plugin";
import { AiusageRpc } from "./src/rpc.ts";
import { fetchUsage } from "./src/usagebar/client.ts";
import { readUsageOptions } from "./src/usagebar/options.ts";
import { buildUsageView } from "./src/usagebar/view.ts";

/**
 * Server half of the plugin. The TUI calls `ai-usagebar` directly; the Desktop GUI runs in a
 * sandbox that cannot spawn processes, so this half exposes the same quotas over RPC.
 */
export default Plugin.define({
  id: "aiusage.server",
  async setup(ctx) {
    const options = readUsageOptions(ctx.options);
    await ctx.rpc.register(AiusageRpc, {
      usage: async () => {
        try {
          const document = await fetchUsage({
            binary: options.binary,
            args: options.args,
            timeoutMs: options.timeoutMs,
          });
          return { ok: true, ...buildUsageView(document) };
        } catch (error) {
          return {
            ok: false,
            message: error instanceof Error ? error.message : String(error),
            entries: [],
          };
        }
      },
    });
  },
});
