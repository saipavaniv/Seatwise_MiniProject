import { config as loadEnv } from "dotenv";
import { defineConfig } from "prisma/config";

loadEnv({ quiet: true });

export default defineConfig({
  schema: "prisma/schema.prisma",
  datasource: {
    // `prisma generate` does not need a database, so an empty fallback is fine there.
    url: process.env.DATABASE_URL ?? "",
  },
});
