/// <reference types="vitest/config" />
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

// SPEC-036 / ADR-011 §3, ADR-015. The SPA and its backend share one site so the session cookie works.
// The portal talks only to web-api (:3100), which serves what it owns (SPEC-040 attributes) and
// forwards every other /api route to the mobile api-service (:3000). The browser only ever sees
// http://localhost:5173, so cookies land on this origin and no CORS is needed.
export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  server: {
    port: 5173,
    strictPort: true,
    proxy: {
      "/api": { target: "http://localhost:3100", changeOrigin: false },
    },
  },
  preview: { port: 5173 },
  test: {
    environment: "jsdom",
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
  },
});
