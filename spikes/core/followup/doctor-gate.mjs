// node doctor-gate.mjs <folder> <allowed stylesheet imports>   CI gate over `astryx doctor --built <folder> --json`.
// Doctor's exit code ignores warnings and its JSON only has the finding *count* per category (five findings are listed), so:
//   any fail, any warn other than built-astryx-purity -> red
//   purity categories other than Styling               -> red
//   Styling findings not explained by a stylex.create or the one globals.css import -> red
import { execFileSync } from "node:child_process";
import { globSync, readFileSync } from "node:fs";
const [dir = ".", allowedSheets = "1"] = process.argv.slice(2);
const cli = "node_modules/@astryxdesign/cli/clients/cli/bin/astryx.mjs";
let out; try { out = execFileSync("node", [cli, "doctor", "--built", dir, "--json"], { encoding: "utf8" }); } catch (e) { out = e.stdout; }
const checks = JSON.parse(out).data.checks;
const errors = checks.filter((c) => c.status === "fail" || (c.status === "warn" && c.id !== "built-astryx-purity")).map((c) => `${c.status} ${c.id}: ${c.message}`);
const purity = checks.find((c) => c.id === "built-astryx-purity");
if (!purity || purity.status === "info") errors.push(`purity was not (fully) inspected: ${purity?.message ?? "check missing"}`);
if (purity && /unread|Only the first/.test(purity.message)) errors.push("some files were not read");
if (purity?.status === "warn") {
  const summary = /^\d+ findings? \(([^)]*)\)/.exec(purity.message);
  if (!summary) errors.push(`unknown message format, update this gate: ${purity.message.slice(0, 120)}`);
  const counts = Object.fromEntries((summary?.[1] ?? "").split(", ").filter(Boolean).map((p) => [p.replace(/ \d+$/, ""), Number(/\d+$/.exec(p)[0])]));
  for (const [category, count] of Object.entries(counts)) if (category !== "Styling") errors.push(`${category}: ${count}`);
  const files = globSync(`${dir}/**/*.{ts,tsx}`, { exclude: (f) => /node_modules|\.next/.test(String(f.name ?? f)) });
  const creates = files.reduce((n, f) => n + (readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|^\s*\/\/.*$/gm, "").match(/\bstylex\.create\s*\(/g) ?? []).length, 0);
  const unexplained = (counts.Styling ?? 0) - creates - Number(allowedSheets);
  console.log(`Styling ${counts.Styling ?? 0} = ${creates} stylex.create + ${allowedSheets} stylesheet import + ${unexplained} unexplained`);
  if (unexplained > 0) errors.push(`${unexplained} Styling finding(s) that are inline style, className or an extra stylesheet`);
}
console.log(errors.length ? `RED\n- ${errors.join("\n- ")}` : "GREEN");
process.exitCode = errors.length ? 1 : 0;
