import { PrismaPg } from "@prisma/adapter-pg";
import { config } from "dotenv";

import { PrismaClient } from "../lib/generated/prisma/client";

config({ quiet: true });
if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is not set. Copy .env.example to .env first.");
export const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }) });

export async function inBatches<T>(items: T[], size: number, fn: (chunk: T[]) => Promise<unknown>, label: string) {
  for (let i = 0; i < items.length; i += size) {
    await fn(items.slice(i, i + size));
    process.stdout.write(`\r  ${label}: ${Math.min(i + size, items.length).toLocaleString("en-IN")} / ${items.length.toLocaleString("en-IN")}`);
  }
  process.stdout.write("\n");
}
