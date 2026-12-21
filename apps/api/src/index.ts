import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { serve } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import { migrate } from "drizzle-orm/mysql2/migrator";
import { Hono } from "hono";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { db, pool } from "./db/client.js";
import { env } from "./env.js";
import { HttpError } from "./lib/http.js";
import type { AppEnv } from "./lib/auth.js";
import { roomsRoute } from "./routes/rooms.js";

const app = new Hono<AppEnv>();

app.onError((err, c) => {
  if (err instanceof HttpError) {
    return c.json(
      { error: err.message, ...(err.issues ? { issues: err.issues } : {}) },
      err.status as ContentfulStatusCode,
    );
  }
  console.error(err);
  return c.json({ error: "サーバーエラーが発生しました" }, 500);
});

app.get("/api/health", (c) => c.json({ ok: true }));
app.route("/api/rooms", roomsRoute);
app.all("/api/*", (c) => c.json({ error: "Not Found" }, 404));

const moduleDir = path.dirname(fileURLToPath(import.meta.url));
const webDistCandidates = [
  process.env.WEB_DIST_DIR,
  path.resolve(process.cwd(), "apps/web/dist"),
  path.resolve(moduleDir, "../../web/dist"),
].filter((candidate): candidate is string => Boolean(candidate));

const webDist = webDistCandidates.find((candidate) =>
  fs.existsSync(path.join(candidate, "index.html")),
);

if (webDist) {
  app.use("*", serveStatic({ root: webDist }));
  app.get("*", async (c) => {
    const html = await fs.promises.readFile(path.join(webDist, "index.html"), "utf8");
    return c.html(html);
  });
} else {
  app.get("*", (c) => c.text("Frontend is not built yet. Run `pnpm build` first.", 404));
}

async function waitForDatabaseAndMigrate(): Promise<void> {
  const migrationsFolder = fileURLToPath(new URL("../drizzle", import.meta.url));
  const maxAttempts = 30;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      await migrate(db, { migrationsFolder });
      return;
    } catch (error) {
      if (attempt === maxAttempts) throw error;
      console.warn(`Database not ready (attempt ${attempt}/${maxAttempts}), retrying...`);
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
  }
}

async function main(): Promise<void> {
  await waitForDatabaseAndMigrate();

  const server = serve(
    {
      fetch: app.fetch,
      port: env.port,
    },
    (info) => {
      console.log(`Triplette server listening on http://localhost:${info.port}`);
    },
  );

  const shutdown = async (): Promise<void> => {
    server.close();
    await pool.end();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((error) => {
  console.error("Failed to start server:", error);
  process.exit(1);
});
