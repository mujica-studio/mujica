import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const port = parseInt(process.env.PORT || "4180", 10);
const mime = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".wasm": "application/wasm",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".svg": "image/svg+xml",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".sf2": "application/octet-stream",
  ".mpk": "application/octet-stream",
};

function findLocalSoundFont() {
  const candidates = [
    path.join(dir, "A320U.sf2"),
    path.join(dir, "soundfonts", "A320U.sf2"),
    process.env.APPDATA ? path.join(process.env.APPDATA, "Mujica", "soundfonts", "A320U.sf2") : "",
    process.env.APPDATA ? path.join(process.env.APPDATA, "Surf", "soundfonts", "A320U.sf2") : "",
    path.join(os.homedir(), ".config", "mujica", "soundfonts", "A320U.sf2"),
    path.join(os.homedir(), "Library", "Application Support", "Mujica", "soundfonts", "A320U.sf2"),
  ];
  for (const p of candidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  if (urlPath === "/A320U.sf2" || urlPath === "/soundfonts/A320U.sf2") {
    const sf2Path = findLocalSoundFont();
    if (!sf2Path) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("A320U.sf2 not found");
      return;
    }
    const stat = fs.statSync(sf2Path);
    res.writeHead(200, {
      "Content-Type": "application/octet-stream",
      "Content-Length": String(stat.size),
      "Cache-Control": "public, max-age=86400",
    });
    fs.createReadStream(sf2Path).pipe(res);
    return;
  }
  const rel = urlPath === "/" ? "index.html" : urlPath.replace(/^\/+/, "");
  const full = path.resolve(dir, rel);
  if (!full.startsWith(dir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
    res.writeHead(404, { "Content-Type": "text/plain" });
    res.end("Not Found");
    return;
  }
  const ext = path.extname(full).toLowerCase();
  res.writeHead(200, {
    "Content-Type": mime[ext] || "application/octet-stream",
    "Cache-Control": "no-cache",
  });
  fs.createReadStream(full).pipe(res);
});

server.listen(port, "127.0.0.1", () => {
  const sf2 = findLocalSoundFont();
  console.log(`Mujica Studio WebGL2 preview listening on http://127.0.0.1:${port} (A320U.sf2: ${sf2 || "missing"})`);
});
