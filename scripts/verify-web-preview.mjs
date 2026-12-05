import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout } from "node:timers/promises";

const url = "http://127.0.0.1:5173/";
const profile = await mkdtemp(join(tmpdir(), "schedule-web-"));
const children = [];

function run(command, args) {
  const child = spawn(command, args, { detached: true, stdio: "ignore" });
  children.push(child);
  return child;
}

async function retry(check, label) {
  for (let attempt = 0; attempt < 100; attempt++) {
    try {
      const value = await check();
      if (value) return value;
    } catch {
      // Vite and Chrome are still starting.
    }
    await setTimeout(200);
  }
  throw new Error(`${label} 未就緒`);
}

async function verify() {
  run("pnpm", ["--filter", "@schedule/web", "dev", "--host", "127.0.0.1"]);
  await retry(async () => (await fetch(url)).ok, "網頁");
  run("google-chrome", [
    "--headless",
    "--no-sandbox",
    "--disable-gpu",
    "--remote-debugging-port=0",
    `--user-data-dir=${profile}`,
    url,
  ]);
  const port = await retry(async () => {
    const value = (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0];
    return Number(value) || undefined;
  }, "Chrome DevTools");
  const tabs = await retry(async () => {
    const response = await fetch(`http://127.0.0.1:${port}/json/list`);
    return (await response.json()).find((tab) => tab.type === "page")?.webSocketDebuggerUrl;
  }, "Chrome 頁籤");
  const socket = new WebSocket(tabs);
  await new Promise((resolve, reject) => {
    socket.addEventListener("open", resolve, { once: true });
    socket.addEventListener("error", reject, { once: true });
  });
  let nextId = 0;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(data);
    if (message.id && pending.has(message.id)) {
      pending.get(message.id)(message);
      pending.delete(message.id);
    }
  });
  function evaluate(expression) {
    const id = ++nextId;
    socket.send(
      JSON.stringify({
        id,
        method: "Runtime.evaluate",
        params: { expression, returnByValue: true },
      }),
    );
    return new Promise((resolve) => pending.set(id, resolve)).then((reply) => {
      assert.ifError(reply.error);
      assert.ifError(reply.result.exceptionDetails);
      return reply.result.result.value;
    });
  }
  try {
    await retry(() => evaluate('document.querySelector("#preview-name") !== null'), "輸入畫面");
    for (const [input, expected] of [
      ["  英文學習  ", "有效：英文學習"],
      ["   ", "名稱需為 1 至 80 字，且不可全空白。"],
      ["中".repeat(81), "名稱需為 1 至 80 字，且不可全空白。"],
    ]) {
      await evaluate(`(() => {
        const input = document.querySelector("#preview-name");
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(input, ${JSON.stringify(input)});
        input.dispatchEvent(new Event("input", { bubbles: true }));
      })()`);
      const actual = await retry(async () => {
        const status = await evaluate('document.querySelector("[role=status]")?.textContent');
        return status === expected ? status : undefined;
      }, `畫面結果 ${expected}`);
      assert.equal(actual, expected);
    }
    console.log("網頁畫面驗證通過：有效、空白與 81 字輸入均顯示預期結果。");
  } finally {
    socket.close();
  }
}

try {
  await verify();
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  for (const child of children.reverse()) {
    if (child.pid) {
      try {
        process.kill(-child.pid, "SIGTERM");
      } catch (error) {
        if (error.code !== "ESRCH") throw error;
      }
    }
  }
  await rm(profile, { recursive: true, force: true });
}
