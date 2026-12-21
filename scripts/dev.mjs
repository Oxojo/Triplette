import { spawn } from "node:child_process";

const isWindows = process.platform === "win32";
const pnpmCli = process.env.npm_execpath;

function quoteShellArg(arg) {
  if (!/[\s"]/u.test(arg)) return arg;
  return `"${arg.replaceAll('"', '\\"')}"`;
}

function spawnPnpm(args) {
  if (pnpmCli) {
    return spawn(process.execPath, [pnpmCli, ...args], {
      stdio: "inherit",
      env: process.env,
      detached: !isWindows,
    });
  }

  const command = [isWindows ? "pnpm.cmd" : "pnpm", ...args].map(quoteShellArg).join(" ");
  return spawn(command, {
    stdio: "inherit",
    env: process.env,
    shell: true,
    detached: !isWindows,
  });
}

const filters = ["@triplette/api", "@triplette/web"];
const children = [];
let shuttingDown = false;

function stopChild(child) {
  if (child.exitCode !== null || child.killed) return;
  const fallback = () => {
    try {
      child.kill();
    } catch {
      // すでに終了している場合は無視する
    }
  };

  if (child.pid) {
    if (isWindows) {
      const killer = spawn("taskkill", ["/pid", String(child.pid), "/T", "/F"], {
        stdio: "ignore",
      });
      killer.on("error", fallback);
      killer.on("exit", (code) => {
        if (code !== 0) fallback();
      });
      return;
    }

    try {
      process.kill(-child.pid, "SIGTERM");
      return;
    } catch {
      // プロセスグループが存在しない場合は個別終了へフォールバック
    }
  }

  fallback();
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
