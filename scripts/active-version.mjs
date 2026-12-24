#!/usr/bin/env node
// Which plugin versions does a session in this directory really load? Starts one short Claude Code run and
// compares two independent sources: the run's start event and the OpenTelemetry `plugin_loaded` events,
// received by a collector on localhost. Prints names and versions only; account attributes are dropped.
//
//   node <marketplace>/scripts/active-version.mjs [cwd] [-- extra claude arguments]
import { spawn } from "node:child_process";
import { createServer } from "node:http";

const split = process.argv.indexOf("--");
const own = process.argv.slice(2, split < 0 ? undefined : split);
const extra = split < 0 ? [] : process.argv.slice(split + 1);
const ours = /^(?:engineering-practices|research-tools|architecture-review|sdd-engineering)$/;
const loaded = new Map();

const server = createServer((req, res) => {
  let body = "";
  req.on("data", (d) => (body += d));
  req.on("end", () => {
    res.setHeader("content-type", "application/json").end("{}");
    let payload = {};
    try {
      payload = JSON.parse(body);
    } catch {}
    for (const r of payload.resourceLogs ?? [])
      for (const s of r.scopeLogs ?? [])
        for (const record of s.logRecords ?? []) {
          const a = Object.fromEntries((record.attributes ?? []).map((x) => [x.key, x.value?.stringValue]));
          if (a["event.name"] === "plugin_loaded" && ours.test(a["plugin.name"] ?? "")) loaded.set(a["plugin.name"], { version: a["plugin.version"], marketplace: a["marketplace.name"] });
        }
  });
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));

const env = {
  ...Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|AI_AGENT|OTEL_)/.test(k) || k === "CLAUDE_CONFIG_DIR")),
  CLAUDE_CODE_ENABLE_TELEMETRY: "1", OTEL_LOGS_EXPORTER: "otlp", OTEL_EXPORTER_OTLP_PROTOCOL: "http/json",
  OTEL_EXPORTER_OTLP_ENDPOINT: `http://127.0.0.1:${server.address().port}`, OTEL_LOGS_EXPORT_INTERVAL: "500", OTEL_LOG_TOOL_DETAILS: "1",
};
const args = ["-p", "Reply with ok.", "--model", "haiku", "--max-turns", "1", "--output-format", "stream-json", "--verbose", ...extra];
let out = "";
await new Promise((done, fail) => {
  const child = spawn("claude", args, { cwd: own[0] ?? process.cwd(), env, stdio: ["ignore", "pipe", "inherit"] });
  child.stdout.on("data", (d) => (out += d));
  child.on("error", fail);
  child.on("close", done);
});
await new Promise((r) => setTimeout(r, 300));
server.close();
server.closeAllConnections();

const init = out.split("\n").filter(Boolean).map((l) => JSON.parse(l)).find((e) => e.subtype === "init");
const active = (init?.plugins ?? []).filter((p) => ours.test(p.name));
console.log("plugin                   run start event   OpenTelemetry plugin_loaded");
for (const p of active) console.log(`${p.name.padEnd(24)} ${String(p.version).padEnd(17)} ${loaded.get(p.name)?.version ?? "-"} (${loaded.get(p.name)?.marketplace ?? "-"})`);
const agree = active.length > 0 && active.every((p) => loaded.get(p.name)?.version === p.version);
console.log(agree ? "both sources agree" : "MISMATCH or nothing loaded");
process.exit(agree ? 0 : 1);
