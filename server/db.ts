import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";

// Keep Postgres `date` columns (OID 1082) as plain "YYYY-MM-DD" strings so
// calendar dates never shift across timezones via JS Date conversion.
pg.types.setTypeParser(1082, (value: string) => value);

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL must be set. Did you forget to provision a database?");
}

function shouldUseSsl(connectionString: string): boolean {
  try {
    const parsed = new URL(connectionString);
    if (parsed.searchParams.get("sslmode") === "disable") return false;
    const host = parsed.hostname;
    return host !== "localhost" && host !== "127.0.0.1" && host !== "::1";
  } catch {
    return true;
  }
}

export const pool = new pg.Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: shouldUseSsl(process.env.DATABASE_URL) ? { rejectUnauthorized: false } : false,
  max: 5,
});

export const db = drizzle(pool);
