import express, { type Express } from "express";
import type { Request, Response } from "express";
import { createExpressMiddleware } from "@trpc/server/adapters/express";
import { registerOAuthRoutes } from "./oauth";
import { publicPlatformScript } from "./publicConfig";
import { appRouter } from "../routers";
import { createContext } from "./context";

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
