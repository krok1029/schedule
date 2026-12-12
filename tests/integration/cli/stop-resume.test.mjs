import { spawnSync } from "node:child_process";
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { expect, it } from "vitest";

// Isolated handoff rehearsal only: no model calls, scheduling or production runner.
const worker = `
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
const mode = process.argv[2];
const git = (...args) => execFileSync("git", args, {encoding:"utf8"}).trim();
const save = (s) => writeFileSync("handoff.json", JSON.stringify(s, null, 2));
let state = existsSync("handoff.json") ? JSON.parse(readFileSync("handoff.json")) : {
  taskId:"TKT-018", branch:git("branch", "--show-current"), commit:git("rev-parse", "HEAD"),
  completed:[], failure:null, attempts:0, nextStep:"verify receipt then finish pending operation"
};
if (state.branch !== git("branch", "--show-current") || state.commit !== git("rev-parse", "HEAD")) {
  state.failure="version mismatch"; save(state); process.exit(3);
}
const controls = JSON.parse(readFileSync("controls.json"));
const reason = controls.elapsedMs >= 3600000 ? "60-minute limit" :
  state.attempts >= 3 ? "three repairs without progress" :
  controls.charged >= 28 || controls.accountUsed >= 98 || !controls.usageKnown ? "budget stop" : null;
if (reason) { state.failure=reason; save(state); process.exit(2); }
if (mode === "repair") {
  state.attempts++; state.failure="controlled failure persists"; save(state);
  process.exit(state.attempts >= 3 ? 2 : 17);
}
if (mode === "interrupt") {
  save(state);
  writeFileSync("operation-a.receipt", "TKT-018:operation-a", {flag:"wx"});
  // Real process termination after the side effect, before its receipt reaches the handoff.
  process.kill(process.pid, "SIGKILL");
}
if (existsSync("operation-a.receipt")) {
  if (readFileSync("operation-a.receipt", "utf8") !== "TKT-018:operation-a") {
    state.failure="receipt mismatch"; save(state); process.exit(3);
  }
  state.completed=["operation-a"];
} else { state.failure="missing completed operation"; save(state); process.exit(3); }
save(state);
if (!existsSync("operation-b.receipt")) writeFileSync("operation-b.receipt", "TKT-018:operation-b", {flag:"wx"});
if (readFileSync("operation-b.receipt", "utf8") !== "TKT-018:operation-b") {
  state.failure="receipt mismatch"; save(state); process.exit(3);
}
state.completed=["operation-a", "operation-b"]; state.failure=null; state.nextStep="review results"; save(state);
`;

it("should recover a killed process by checking actual effects and saved version", async () => {
  const root = await mkdtemp(join(tmpdir(), "schedule-handoff-"));
  try {
    function git(...args) {
      const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
      expect(result.status, result.stderr).toBe(0);
      return result.stdout.trim();
    }
    git("init", "-b", "ticket/24-rehearsal");
    git(
      "-c",
      "user.name=Rehearsal",
      "-c",
      "user.email=rehearsal@example.invalid",
      "commit",
      "--allow-empty",
      "-m",
      "isolated baseline",
    );
    await writeFile(join(root, "worker.mjs"), worker);
    const controls = { elapsedMs: 0, charged: 1, accountUsed: 1, usageKnown: true };
    const setControls = (change = {}) =>
      writeFile(join(root, "controls.json"), JSON.stringify({ ...controls, ...change }));
    const run = (mode) =>
      spawnSync(process.execPath, ["worker.mjs", mode], { cwd: root, encoding: "utf8" });
    const state = async () => JSON.parse(await readFile(join(root, "handoff.json"), "utf8"));
    await setControls();
    const killed = run("interrupt");
    expect(killed.signal).toBe("SIGKILL");
    expect(await state()).toMatchObject({
      taskId: "TKT-018",
      branch: "ticket/24-rehearsal",
      commit: git("rev-parse", "HEAD"),
      completed: [],
      attempts: 0,
    });
    const receiptA = await readFile(join(root, "operation-a.receipt"), "utf8");
    // Preserve a traceable failure reason before resuming, as the monitoring operator would.
    const saved = await state();
    saved.failure = "SIGKILL after operation-a before handoff receipt";
    await writeFile(join(root, "handoff.json"), JSON.stringify(saved));
    for (const [change, reason] of [
      [{ elapsedMs: 3600000 }, "60-minute limit"],
      [{ charged: 28 }, "budget stop"],
      [{ accountUsed: 98 }, "budget stop"],
      [{ usageKnown: false }, "budget stop"],
    ]) {
      await setControls(change);
      expect(run("resume").status).toBe(2);
      expect((await state()).failure).toBe(reason);
      expect(await readFile(join(root, "operation-a.receipt"), "utf8")).toBe(receiptA);
      await expect(readFile(join(root, "operation-b.receipt"), "utf8")).rejects.toMatchObject({
        code: "ENOENT",
      });
    }
    await setControls();
    expect(run("resume").status).toBe(0);
    expect(await state()).toMatchObject({
      completed: ["operation-a", "operation-b"],
      failure: null,
      nextStep: "review results",
    });
    expect(await readFile(join(root, "operation-a.receipt"), "utf8")).toBe(receiptA);
    const receiptB = await readFile(join(root, "operation-b.receipt"), "utf8");
    expect(run("resume").status).toBe(0);
    expect(await readFile(join(root, "operation-b.receipt"), "utf8")).toBe(receiptB);
    for (let attempt = 1; attempt <= 3; attempt++) {
      expect(run("repair").status).toBe(attempt === 3 ? 2 : 17);
      expect((await state()).attempts).toBe(attempt);
    }
    expect(run("resume").status).toBe(2);
    expect((await state()).failure).toBe("three repairs without progress");
    git(
      "-c",
      "user.name=Rehearsal",
      "-c",
      "user.email=rehearsal@example.invalid",
      "commit",
      "--allow-empty",
      "-m",
      "changed version",
    );
    expect(run("resume").status).toBe(3);
    expect((await state()).failure).toBe("version mismatch");
  } finally {
    await rm(root, { recursive: true, force: true });
  }
});
