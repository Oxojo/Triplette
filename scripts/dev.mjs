import { spawn } from "node:child_process";

const pnpmCli = process.env.npm_execpath;

function spawnPnpm(args) {
  if (pnpmCli) {
    return spawn(process.execPath, [pnpmCli, ...args], {
      stdio: "inherit",
      env: process.env,
    });
  }

  return spawn(process.platform === "win32" ? "pnpm.cmd" : "pnpm", args, {
    stdio: "inherit",
    env: process.env,
    shell: process.platform === "win32",
  });
}

const filters = ["@triplette/api", "@triplette/web"];
const children = [];
let shuttingDown = false;

function stopChild(child) {
  if (child.exitCode !== null || child.killed) return;

  if (process.platform === "win32" && child.pid) {
    spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
      stdio: "ignore",
    });
  } else {
    child.kill();
  }
}

function shutdown(code) {
  if (shuttingDown) return;
  shuttingDown = true;

  for (const child of children) {
    stopChild(child);
  }
  process.exitCode = code;
}

for (const filter of filters) {
  const child = spawnPnpm(["--filter", filter, "dev"]);
  children.push(child);

  child.on("error", (error) => {
    console.error(`Failed to start ${filter}:`, error);
    shutdown(1);
  });

  child.on("exit", (code, signal) => {
    if (shuttingDown) return;
    shutdown(code ?? (signal ? 1 : 0));
  });
}

process.on("SIGINT", () => shutdown(0));
process.on("SIGTERM", () => shutdown(0));
