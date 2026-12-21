import { defineConfig } from "drizzle-kit";

export default defineConfig({
  schema: "./src/db/schema.ts",
  out: "./drizzle",
  dialect: "mysql",
  dbCredentials: {
    host: process.env.NS_MARIADB_HOSTNAME ?? "localhost",
    port: Number(process.env.NS_MARIADB_PORT ?? 3306),
    user: process.env.NS_MARIADB_USERNAME ?? "triplette",
    password: process.env.NS_MARIADB_PASSWORD ?? "triplette",
    database: process.env.NS_MARIADB_DATABASE ?? "triplette",
  },
});
