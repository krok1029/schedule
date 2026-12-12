import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

import { expect, it } from "vitest";

it("should allow root tests and reject test files, configurations and folders in ordinary code", async () => {
  const root = await mkdtemp(join(tmpdir(), "schedule-test-layout-"));
  const script = fileURLToPath(new URL("../../../scripts/check-test-layout.mjs", import.meta.url));
  const run = () => spawnSync(process.execPath, [script], { cwd: root, encoding: "utf8" });
  try {
    await mkdir(join(root, "tests/unit"), { recursive: true });
    await writeFile(join(root, "tests/unit/example.test.ts"), "");
    await writeFile(join(root, "tests/vitest.config.ts"), "");
    await mkdir(join(root, "apps/web/src"), { recursive: true });
    await writeFile(join(root, "apps/web/src/app.ts"), "");
    expect(run().status).toBe(0);
    for (const path of ["apps/web/src/app.test.ts", "vitest.config.ts", "playwright.config.ts"]) {
      await writeFile(join(root, path), "");
      const result = run();
      expect(result.status).toBe(1);
      expect(result.stderr).toContain(path);
      await rm(join(root, path));
    }
    await mkdir(join(root, "apps/web/src/__tests__"));
    expect(run().status).toBe(1);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
