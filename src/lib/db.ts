import "server-only";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { drizzle as drizzlePg } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import * as schema from "./schema";

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set");

// Neon's HTTP driver in production; a plain Postgres pool for local development and tests.
const isLocal = /@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url);
const neonDb = () => drizzle(neon(url), { schema });

export const db: ReturnType<typeof neonDb> = isLocal
  ? (drizzlePg(new Pool({ connectionString: url }), { schema }) as unknown as ReturnType<typeof neonDb>)
  : neonDb();
export { schema };
