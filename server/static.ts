import express, { type Express } from "express";
import fs from "fs";
import path from "path";

export function serveStatic(app: Express) {
  const distPath = path.resolve(__dirname, "public");
  if (!fs.existsSync(distPath)) {
    throw new Error(
      `Could not find the build directory: ${distPath}, make sure to build the client first`,
    );
  }

  app.use(
    express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".webmanifest")) {
          res.setHeader("Content-Type", "application/manifest+json; charset=utf-8");
        }
        const base = path.basename(filePath);
        if (base === "sw.js" || base === "index.html") {
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
          return;
        }
        // Hashed Vite bundles in /assets/ are immutable and safe to cache long-term.
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        }
      },
    }),
  );

  // fall through to index.html if the file doesn't exist (SPA routing)
  app.use("/{*path}", (req, res, next) => {
    if (req.originalUrl.startsWith("/api")) {
      return next();
    }
    // Never return index.html for missing JS/CSS/media assets (causes blank screen MIME errors).
    if (req.path.startsWith("/assets/")) {
      return res.status(404).end();
    }
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
    res.sendFile(path.resolve(distPath, "index.html"));
  });
}
