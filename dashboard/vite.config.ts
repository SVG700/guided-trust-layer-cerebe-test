import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// In development, API calls go to the backend on :8080. In the demo, the backend serves this build itself.
const backend = "http://localhost:8080";

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    proxy: Object.fromEntries(["/auth", "/trusted", "/holds", "/admin", "/health", "/playground", "/check-qr"].map((p) => [p, backend])),
  },
});
