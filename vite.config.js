import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";
import { VitePWA } from "vite-plugin-pwa";

// https://vite.dev/config/
export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: "autoUpdate",
      workbox: {
        maximumFileSizeToCacheInBytes: 4 * 1024 * 1024,
      },
      devOptions: {
        enabled: false,
      },
      manifest: {
        name: "My PWA App",
        short_name: "App",
        description: "An offline capable React application",
        theme_color: "#ffffff",
        icons: [
          {
            src: "/vite.svg",
            sizes: "192x192",
            type: "image/svg+xml",
          },
          {
            src: "/vite.svg",
            sizes: "512x512",
            type: "image/svg+xml",
          },
        ],
      },
    }),
    {
      name: "local-api-mock",
      configureServer(server) {
        server.middlewares.use("/api/verify-captcha", (req, res) => {
          res.setHeader("Content-Type", "application/json");
          res.setHeader("X-Content-Type-Options", "nosniff");
          res.end(
            JSON.stringify({
              success: true,
              score: 1.0,
              note: "Local dev bypass",
            }),
          );
        });
        server.middlewares.use("/api/middleware/health", (req, res) => {
          res.setHeader("Content-Type", "application/json");
          res.setHeader("X-Content-Type-Options", "nosniff");
          res.end(
            JSON.stringify({
              ok: true,
              gateway: "PRAAMAN Zero-Trust Middleware (Dev)",
              timestamp: new Date().toISOString(),
            }),
          );
        });
        server.middlewares.use("/api/middleware/transfer", (req, res) => {
          const apiKey = req.headers["x-praaman-api-key"];
          res.setHeader("Content-Type", "application/json");
          res.setHeader("X-Content-Type-Options", "nosniff");
          if (!apiKey || !String(apiKey).startsWith("prm_")) {
            res.statusCode = 401;
            res.end(
              JSON.stringify({
                error: "Missing or malformed X-Praaman-Api-Key header",
              }),
            );
            return;
          }
          res.end(
            JSON.stringify({
              ok: true,
              gateway: "PRAAMAN Zero-Trust Middleware (Dev)",
              direction: "site-a-to-site-b",
              timestamp: new Date().toISOString(),
            }),
          );
        });
      },
    },
  ],
});
