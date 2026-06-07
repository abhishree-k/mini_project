import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

// Allow overriding backend target for local development via env vars.
// Example: BACKEND_URL=http://localhost:8000 WS_URL=ws://localhost:8000
const apiTarget = process.env.BACKEND_URL || "http://localhost:8001";
const wsTarget = process.env.WS_URL || "ws://localhost:8001";

export default defineConfig({
  plugins: [react()],
  server: {
    host: "0.0.0.0",
    port: 5173,
    proxy: {
      "/api": {
        target: apiTarget,
        changeOrigin: true,
      },
      "/ws": {
        target: wsTarget,
        ws: true,
        changeOrigin: true,
      },
    },
  },
});
