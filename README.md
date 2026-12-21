# opencode-aiusage-plugin

Show `ai-usagebar` subscription quotas in the OpenCode TUI's right sidebar and in OpenCode Desktop.

## Prerequisite

`ai-usagebar` must be on `PATH`:

```sh
which ai-usagebar
ai-usagebar usage --json | head -c 500
```

## Configuration

Install from GitHub with `opencode plugin add github:lucasliet/opencode-aiusage-plugin`.

For configuration options, use the `plugins` key (with an **s**):

```jsonc
{
  "plugins": [{
    "package": "github:lucasliet/opencode-aiusage-plugin",
    "options": { "refreshSeconds": 120 }
  }]
}
```

Options:

| Key | Default | Meaning |
| --- | ------- | ------- |
| `binary` | `"ai-usagebar"` | Binary to execute |
| `args` | `[]` | Extra args appended after `usage --json` |
| `refreshSeconds` | `300` | Poll interval in seconds (minimum `30`), used by the TUI and by the Desktop panel |
| `timeoutMs` | `30000` | Maximum time to wait for `ai-usagebar` |

## Commands

- Palette `Refresh AI usage quotas` — force a refresh (TUI and Desktop).
- The TUI sidebar shows each configured vendor, plan, quota percentage, reset/pacing details, and credential errors.
- Auto-refresh runs every `refreshSeconds`.

## OpenCode Desktop (2.6+)

The same plugin entry also loads a Desktop part (`./gui-experimental`); there is nothing else to
register. On the native Desktop 2.6+, a titlebar pill appears only while some metric is at risk
(over pace or high/critical severity), showing the riskiest vendor and percentage. Clicking it
opens the **AI usage** panel — also available from the side panel's `+` launcher — with one card per
vendor and a progress bar per window. A thin marker on each bar shows how much of the window has
already elapsed: a fill short of the marker is under pace, past it is ahead. The marker is drawn
only for windows that report an elapsed share. The palette command refreshes both parts.

- The Desktop sandbox cannot spawn processes, so its part asks the plugin's server part over RPC
  (`./rpc`, capability `server-rpc`).
- The first launch asks to enable the plugin and lists that capability; the answer is tied to the
  plugin files, so editing them asks again.
- OpenCode Desktop 2.5.x (Electron) ignores the GUI part; the TUI keeps working.

## License

MIT — see [LICENSE](./LICENSE).
