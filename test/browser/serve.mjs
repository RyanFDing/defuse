// A tiny static server for a built site, mounted under /defuse/ like GitHub Pages (same rules as scripts/serve-site.mjs,
// but as a function that serves any directory on any port and can be closed).
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { extname, join, normalize } from "node:path";

const types = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".json": "application/json", ".ics": "text/calendar", ".webmanifest": "application/manifest+json" };

/** Serves `root` under /defuse/. Resolves to { url, close } once listening; port 0 picks a free port. */
export function serveSite(root, port = 0) {
  const server = createServer(async (req, res) => {
    const url = new URL(req.url, "http://x");
    if (!url.pathname.startsWith("/defuse/") && url.pathname !== "/defuse") { res.writeHead(404).end("not under /defuse"); return; }
    const p = normalize(decodeURIComponent(url.pathname.slice("/defuse".length)) || "/");
    if (p.includes("..")) { res.writeHead(400).end(); return; }
    let file = join(root, p);
    try { if ((await stat(file)).isDirectory()) file = join(file, "index.html"); } catch { /* 404 below */ }
    try {
      const body = await readFile(file);
      res.writeHead(200, { "content-type": types[extname(file)] ?? "application/octet-stream" }).end(body);
    } catch { res.writeHead(404).end("not found"); }
  });
  return new Promise((resolve) => server.listen(port, "127.0.0.1", () => {
    const { port: actual } = server.address();
    resolve({ url: `http://127.0.0.1:${actual}/defuse/`, close: () => new Promise((r) => { server.closeAllConnections?.(); server.close(() => r()); }) });
  }));
}
