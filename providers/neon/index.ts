// NeonDatabaseProvider: the one shared database connection for the whole app.
// It's a singleton: the connection is created the first time someone asks for it,
// and every later call gets that same connection back.
// Only services/ should use this. Routes and pages never touch the database directly.
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "@/drizzle/schema";

function createDb() {
  const url = process.env.DATABASE_URL;
  if (!url) {
    throw new Error("DATABASE_URL is not set. Copy .env.example to .env.local and fill it in.");
  }
  return drizzle(neon(url), { schema });
}

export type Database = ReturnType<typeof createDb>;

export class NeonDatabaseProvider {
  private static instance: NeonDatabaseProvider | null = null;
  readonly db: Database;

  // private: nobody outside this class can call `new NeonDatabaseProvider()`
  private constructor() {
    this.db = createDb();
  }

  static getInstance(): NeonDatabaseProvider {
    if (!NeonDatabaseProvider.instance) {
      NeonDatabaseProvider.instance = new NeonDatabaseProvider();
    }
    return NeonDatabaseProvider.instance;
  }
}
