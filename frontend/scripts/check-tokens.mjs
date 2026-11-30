// Fails when a raw colour (hex / rgb() / hsl()) appears outside src/styles/tokens.css + globals.css.
// Design rule: components use tokens only (DESIGN_SYSTEM §2, yolmo-design-system skill).
// Escape hatch for unavoidable literals (e.g. <meta theme-color>): a "token-ok:" comment on the line or the line above.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const ROOTS = ["src/components", "src/app", "src/lib", "src/hooks"];
const PATTERN = /#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/;
const files = [];
const walk = (dir) => {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) walk(p);
    else if (/\.(tsx?|css)$/.test(name)) files.push(p);
  }
};
ROOTS.forEach(walk);

const problems = [];
for (const file of files) {
  const lines = readFileSync(file, "utf8").split("\n");
  lines.forEach((line, i) => {
    if (!PATTERN.test(line)) return;
    if (line.includes("token-ok:") || (lines[i - 1] ?? "").includes("token-ok:")) return;
    // Hash links like href="#main" are not colours.
    if (
      /["'`]#[a-z][\w-]*["'`]/.test(line) &&
      !/#[0-9a-fA-F]{3,8}\b(?!["'`-])/.test(line.replace(/["'`]#[a-z][\w-]*["'`]/g, ""))
    )
      return;
    problems.push(`${file}:${String(i + 1)}: ${line.trim()}`);
  });
}

if (problems.length) {
  console.error(`Raw colour values outside tokens (${String(problems.length)}):\n${problems.join("\n")}`);
  console.error("Use a token (bg-tea-shade, text-cloud-slate, var(--…)) or add a token to src/styles/tokens.css.");
  process.exit(1);
}
console.log(`check-tokens: ${String(files.length)} files clean.`);
