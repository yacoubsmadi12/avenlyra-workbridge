import "dotenv/config";
import { createApp } from "../server/_core/app";

// Vercel serverless entrypoint: the whole Express API is exported as a
// single handler. vercel.json rewrites /api/* here so tRPC, health and
// OAuth routes keep working exactly as they do locally.
const app = createApp();

export default app;
