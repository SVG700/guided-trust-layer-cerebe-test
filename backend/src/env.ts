// Loads backend/.env if it exists (on Render, settings come from the dashboard instead).
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
