import express, { type Express } from "express";
import type { Request, Response } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";
import { ENV } from "./env";
import { getDb, isDatabaseConfigured } from "../db";
import { organizations } from "../../drizzle/schema";

function safeHost(url: string): string | null {
  try {
    return new URL(url).host;
  } catch {
    return null;
  }
}

/**
 * Build the Express API app (health, platform config, OAuth routes, tRPC).
 * Used both by the long-running local server (server/_core/index.ts) and by
 * the Vercel serverless entrypoint (api/index.ts). Static file serving is
 * intentionally NOT handled here — Vercel serves the built client itself.
 */
export function createApp(): Express {
  const app = express();
  // Configure body parser with larger size limit for file uploads
  app.use(express.json({ limit: "50mb" }));
  app.use(express.urlencoded({ limit: "50mb", extended: true }));
  app.get("/api/health", (_req: Request, res: Response) => res.json({ status: "ok" }));
  // Safe DB diagnostic: reports only booleans/hostnames/counts — never secrets.
  // Lets us verify Supabase connectivity on the deployed URL (e.g. Vercel)
  // without exposing keys. Remove or keep harmless: it reveals nothing sensitive.
  app.get("/api/health/db", async (_req: Request, res: Response) => {
    const info: Record<string, unknown> = {
      supabaseUrlSet: Boolean(ENV.supabaseUrl),
      supabaseKeySet: Boolean(ENV.supabaseServiceKey),
      databaseUrlSet: Boolean(ENV.databaseUrl),
      supabaseHost: ENV.supabaseUrl ? safeHost(ENV.supabaseUrl) : null,
      jwtSecretSet: Boolean(ENV.cookieSecret),
      isDatabaseConfigured: isDatabaseConfigured(),
    };
    if (!isDatabaseConfigured()) {
      return res.json({ ok: false, reason: "database_not_configured", ...info });
    }
    try {
      const db = await getDb();
      if (!db) return res.json({ ok: false, reason: "db_unavailable", ...info });
      const rows = await db.select({ id: organizations.id }).from(organizations).limit(1);
      return res.json({ ok: true, organizations: rows.length, ...info });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      // Truncate: PostgREST errors can echo request details; keep it short.
      return res.json({ ok: false, reason: "query_failed", error: message.slice(0, 300), ...info });
    }
  });
  app.get("/api/platform/config.js", (_req: Request, res: Response) => {
    res.set("Cache-Control", "no-store").type("application/javascript").send(publicPlatformScript());
  });
  registerOAuthRoutes(app);
  // tRPC API
  app.use(
    "/api/trpc",
    createExpressMiddleware({
      router: appRouter,
      createContext,
    })
  );
  return app;
}
