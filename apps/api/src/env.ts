import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

const moduleDir = path.dirname(fileURLToPath(import.meta.url));

const envCandidates = [
  process.env.DOTENV_PATH,
  path.resolve(process.cwd(), ".env"),
  path.resolve(process.cwd(), "../../.env"),
  path.resolve(moduleDir, "../../../.env"),
].filter((candidate): candidate is string => Boolean(candidate));

for (const candidate of envCandidates) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate, override: false });
    break;
  }
}

export const env = {
  port: Number(process.env.PORT ?? 3000),
  db: {
    host: process.env.NS_MARIADB_HOSTNAME ?? "localhost",
    port: Number(process.env.NS_MARIADB_PORT ?? 3306),
    user: process.env.NS_MARIADB_USERNAME ?? "triplette",
    password: process.env.NS_MARIADB_PASSWORD ?? "triplette",
    database: process.env.NS_MARIADB_DATABASE ?? "triplette",
  },
} as const;
