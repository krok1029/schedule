import { readdir } from "node:fs/promises";
import { join, relative } from "node:path";

const root = process.cwd();
const ignored = new Set([
  ".git",
  "node_modules",
  "dist",
  "coverage",
  ".temp",
  ".agent",
  ".vite",
  "target",
  "build",
  ".branches",
]);
const violations = [];
async function inspect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.isSymbolicLink()) {
      continue;
    }
    const path = join(directory, entry.name);
    if (directory === root && entry.name === "tests" && entry.isDirectory()) {
      continue;
    }
    if (entry.isDirectory()) {
      if (ignored.has(entry.name)) {
        continue;
      }
      if (["tests", "__tests__"].includes(entry.name)) {
        violations.push(relative(root, path));
      }
      await inspect(path);
    } else if (
      /\.(?:test|spec|e2e-spec)\.[cm]?[jt]sx?$/.test(entry.name) ||
      /^(?:vitest|playwright)\.config\./.test(entry.name)
    ) {
      violations.push(relative(root, path));
    }
  }
}
await inspect(root);
if (violations.length) {
  console.error(`測試案例與測試設定必須放在根目錄 tests/：\n${violations.join("\n")}`);
  process.exitCode = 1;
} else {
  console.log("測試目錄檢查通過：案例與測試設定均與一般程式分開。");
}
