import { and, eq, or } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { authSessions, organizations, type InsertUser, users } from "../drizzle/schema";
import { ENV } from "./_core/env";
import { createPostgrestDb } from "./postgrest-db";

let pool: Pool | null = null;
let _db: any = null;

function needsSsl(connectionString: string) {
  return /supabase\.co|pooler\.supabase\.com|sslmode=require/i.test(connectionString);
}

export async function getDb() {
  // Preferred: Supabase via PostgREST (works from any network; direct
  // Postgres ports are often blocked by firewalls). Falls back to a direct
  // pg connection when only DATABASE_URL is configured.
  if (!_db && ENV.supabaseUrl && ENV.supabaseServiceKey) {
    try {
      _db = createPostgrestDb({ url: ENV.supabaseUrl, key: ENV.supabaseServiceKey });
      return _db;
    } catch (error) {
      console.warn("[Database] Failed to init Supabase PostgREST client:", error);
      _db = null;
    }
  }
  const connectionString = ENV.databaseUrl;
  if (!_db && connectionString) {
    try {
      pool = new Pool({
        connectionString,
        max: 10,
        idleTimeoutMillis: 30_000,
        connectionTimeoutMillis: 10_000,
        ...(needsSsl(connectionString) ? { ssl: { rejectUnauthorized: false } } : {}),
      });
      _db = drizzle(pool);
    } catch (error) {
      console.warn("[Database] Failed to connect to PostgreSQL:", error);
      pool = null;
      _db = null;
    }
  }
  return _db;
}

export async function closeDb() {
  if (pool) await pool.end();
  pool = null;
  _db = null;
}

export async function getOrganizationBySlug(slug: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(organizations).where(eq(organizations.slug, slug)).limit(1);
  return result[0];
}

export async function getUserById(id: number) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.id, id)).limit(1);
  return result[0];
}

export async function getUserByEmail(email: string, organizationSlug?: string) {
  const db = await getDb();
  if (!db) return undefined;
  const identifier = email.toLowerCase().trim();
  // Prefer an exact email match; fall back to username. (The PostgREST
  // layer executes OR filters unordered, so query email first explicitly.)
  const emailConditions = [eq(users.email, identifier)];
  const orConditions = [or(eq(users.email, identifier), eq(users.username, identifier))!];
  if (organizationSlug) {
    const organization = await getOrganizationBySlug(organizationSlug);
    if (!organization) return undefined;
    emailConditions.push(eq(users.organizationId, organization.id));
    orConditions.push(eq(users.organizationId, organization.id));
  }
  const byEmail = await db.select().from(users).where(and(...emailConditions)).limit(1);
  if (byEmail[0]) return byEmail[0];
  const result = await db.select().from(users).where(and(...orConditions)).limit(1);
  return result[0];
}

export async function createLocalSession(userId: number, sessionId: string, expiresAt: Date) {
  const db = await getDb();
  if (!db) throw new Error("Database is not configured. Set DATABASE_URL.");
  await db.insert(authSessions).values({ id: sessionId, userId, expiresAt });
}

export async function getUserBySession(sessionId: string) {
  const db = await getDb();
  if (!db) return undefined;
  // Two-step lookup (session -> user) instead of a SQL join so the same
  // code works on both the direct pg driver and the PostgREST layer.
  const sessions = await db.select().from(authSessions).where(eq(authSessions.id, sessionId)).limit(1);
  const session = sessions[0];
  if (!session) return undefined;
  const expiresAt = session.expiresAt instanceof Date ? session.expiresAt : new Date(session.expiresAt);
  if (expiresAt.getTime() <= Date.now()) {
    await db.delete(authSessions).where(eq(authSessions.id, sessionId));
    return undefined;
  }
  return getUserById(session.userId);
}

export async function deleteLocalSession(sessionId: string) {
  const db = await getDb();
  if (!db) return;
  await db.delete(authSessions).where(eq(authSessions.id, sessionId));
}

export async function upsertUser(user: InsertUser): Promise<void> {
  if (!user.organizationId || !user.email) throw new Error("organizationId and email are required");
  const db = await getDb();
  if (!db) throw new Error("Database is not configured. Set DATABASE_URL.");
  const existing = await getUserByEmail(user.email);
  if (existing) {
    await db.update(users).set({ ...user, updatedAt: new Date() }).where(eq(users.id, existing.id));
  } else {
    await db.insert(users).values({ ...user, email: user.email.toLowerCase().trim() });
  }
}

export async function getUserByOpenId(openId: string) {
  const db = await getDb();
  if (!db) return undefined;
  const result = await db.select().from(users).where(eq(users.openId, openId)).limit(1);
  return result[0];
}

export function isDatabaseConfigured() {
  return Boolean(ENV.databaseUrl || (ENV.supabaseUrl && ENV.supabaseServiceKey));
}
