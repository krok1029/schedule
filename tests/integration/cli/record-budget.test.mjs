import { spawnSync } from "node:child_process";
import { mkdtemp, mkdir, readFile, writeFile, rm, copyFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { expect, it } from "vitest";

it("should preserve one ledger across CLI restarts, shared work and stop conditions", async () => {
  const root = await mkdtemp(join(tmpdir(), "schedule-budget-"));
  const snapshot = {
    limitId: "codex",
    windowDurationMins: 10080,
    resetsAt: 1797660088,
    usedPercent: 10,
    action: "start",
    taskId: "TKT-017",
    observedAt: "2026-12-12T08:00:00Z",
    source: "isolated synthetic fixture",
  };
  try {
    await mkdir(join(root, "config"));
    await mkdir(join(root, "scripts"));
    for (const file of [
      "scripts/record-budget.mjs",
      "scripts/budget-policy.mjs",
      "config/agent-budget.json",
    ]) {
      await copyFile(new URL(`../../../${file}`, import.meta.url), join(root, file));
    }
    const ledgerPath = join(root, ".agent/weekly-usage.json");
    const input = join(root, "snapshot.json");
    async function run(change, code, charged, active) {
      const before = await readFile(ledgerPath, "utf8").catch(() => null);
      await writeFile(input, JSON.stringify({ ...snapshot, ...change }));
      const result = spawnSync(process.execPath, [join(root, "scripts/record-budget.mjs"), input], {
        cwd: root,
        encoding: "utf8",
      });
      expect(result.status, result.stderr).toBe(code);
      const after = await readFile(ledgerPath, "utf8").catch(() => null);
      if (code === 1) {
        expect(after).toBe(before);
      } else {
        const ledger = JSON.parse(after);
        expect(ledger.chargedPercentagePoints).toBe(charged);
        expect(ledger.active).toBe(active);
        expect(ledger.taskId).toBe("TKT-017");
        expect(ledger.status).toBe(code === 2 ? "stop" : "monitored_only");
        const previousCount = before ? JSON.parse(before).observations.length : 0;
        expect(ledger.observations).toHaveLength(previousCount + 1);
        expect(ledger.observations.at(-1)).toMatchObject(
          JSON.parse(JSON.stringify({ ...snapshot, ...change })),
        );
      }
    }
    await run({}, 0, 0, true);
    await run({ action: "checkpoint", usedPercent: 15, phase: "review" }, 0, 5, true);
    await run({}, 1);
    for (const change of [
      { usedPercent: null },
      { usedPercent: undefined },
      { usedPercent: 14 },
      { resetsAt: 1798264888 },
      { limitId: "other" },
    ]) {
      await run({ action: "checkpoint", ...change }, 1);
    }
    await run({ action: "checkpoint", usedPercent: 16, phase: "retry" }, 0, 6, true);
    await run(
      { action: "checkpoint", usedPercent: 17, phase: "subagent-result-fixture" },
      0,
      7,
      true,
    );
    await run({ action: "end", usedPercent: 18 }, 0, 8, false);
    await run({ action: "checkpoint", usedPercent: 19 }, 1);
    await run({ usedPercent: 25 }, 0, 8, true);
    await run({ action: "checkpoint", usedPercent: 45 }, 2, 28, true);
    await run({ action: "end", usedPercent: 45 }, 2, 28, false);
    await run({ usedPercent: 45 }, 1);
    // Each independent threshold scenario has its own temporary fixture ledger.
    await rm(join(root, ".agent"), { recursive: true });
    await run({ usedPercent: 98 }, 1);
    await run({ usedPercent: 97 }, 0, 0, true);
    await run({ action: "checkpoint", usedPercent: 98 }, 2, 1, true);
    await run({ action: "end", usedPercent: 98 }, 2, 1, false);
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
