import assert from "node:assert/strict";
import { cpSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { ROOT, pin, pinnedVersion, releaseOrder } from "./lib/repo.mjs";
import { validate } from "./validate.mjs";

/** A copy of the real catalog and plugins, with one edit applied. */
function broken(edit) {
  const root = mkdtempSync(join(tmpdir(), "mkt-"));
  for (const d of [".claude-plugin", "plugins"]) cpSync(join(ROOT, d), join(root, d), { recursive: true });
  edit((file, change) => {
    const path = join(root, file);
    writeFileSync(path, change(readFileSync(path, "utf8")));
  }, root);
  return validate(root).join("\n");
}
const SDD = "plugins/sdd-engineering";

test("the repository itself is valid", () => assert.deepEqual(validate(), []));

const cases = {
  "catalog and folder disagree": [(e, r) => mkdirSync(join(r, "plugins/extra")), /plugins\/extra is not listed/],
  "missing changelog entry": [(e) => e(`${SDD}/.claude-plugin/plugin.json`, (s) => s.replace(/"version": "[\d.]+",\n  "displayName"/, '"version": "9.9.9",\n  "displayName"')), /no "## 9\.9\.9/],
  "bare dependency": [(e) => e(`${SDD}/.claude-plugin/plugin.json`, (s) => JSON.stringify({ ...JSON.parse(s), dependencies: ["research-tools"] })), /needs a version range/],
  "undeclared cross-plugin reference": [(e) => e("plugins/research-tools/agents/researcher.md", (s) => `${s}\nengineering-practices:zod`), /not a dependency of research-tools/],
  "unknown component": [(e) => e(`${SDD}/agents/implementer.md`, (s) => `${s}\nengineering-practices:nope`), /unknown component/],
  "absolute path": [(e) => e(`${SDD}/README.md`, (s) => `${s}\n/Users${"/someone"}/x`), /absolute user path/],
  "source project mentioned": [(e) => e(`${SDD}/README.md`, (s) => `${s}\nDev${"Digest"}`), /project the content came from/],
  "link out of the plugin": [(e) => e(`${SDD}/README.md`, (s) => `${s}\n[x](../research-tools/README.md)`), /link leaves the plugin/],
  "guards drift apart": [(e) => e("plugins/research-tools/hooks/guard.mjs", (s) => `${s}\n// x`), /differs from/],
  "non-English text": [(e) => e(`${SDD}/README.md`, (s) => `${s}\n\u0442\u0435\u0441\u0442`), /non-English/],
  "wrong frontmatter name": [(e) => e(`${SDD}/agents/implementer.md`, (s) => s.replace("name: implementer", "name: builder")), /must be "implementer"/],
};
for (const [name, [edit, expected]] of Object.entries(cases)) test(`rejects: ${name}`, () => assert.match(broken(edit), expected));

test("dependencies are released first and cycles are rejected", () => {
  const m = (name, ...deps) => ({ name, dependencies: deps.map((d) => ({ name: d })) });
  assert.deepEqual(releaseOrder([m("c", "a", "b"), m("b", "a"), m("a")]), ["a", "b", "c"]);
  assert.throws(() => releaseOrder([m("a", "b"), m("b", "a")]), /cycle/);
});

test("a stable pin names the tag and the commit", () => {
  const entry = pin({ name: "x", source: "./plugins/x" }, "1.2.3", "f".repeat(40));
  assert.equal(entry.source.ref, "x--v1.2.3");
  assert.equal(entry.source.path, "plugins/x");
  assert.equal(pinnedVersion(entry), "1.2.3");
});
