import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import worker from "../worker/src/index.js";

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

const memKv = new Map();
const devEnv = {
  PUBLIC_ORIGIN: `http://127.0.0.1:${port}`,
  PIECES_KV: {
    async get(k, type) {
      if (!memKv.has(k)) return null;
      const v = memKv.get(k);
      return type === "json" ? JSON.parse(v) : v;
    },
    async put(k, v) { memKv.set(k, String(v)); },
    async delete(k) { memKv.delete(k); },
  },
  ASSETS: {
    async fetch(req) {
      const u = new URL(req.url);
      const rel = u.pathname === "/" ? "index.html" : u.pathname.replace(/^\/+/, "");
      const full = path.resolve(dir, rel);
      if (!full.startsWith(dir) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) {
        return new Response("Not Found", { status: 404 });
      }
      const ext = path.extname(full).toLowerCase();
      return new Response(fs.readFileSync(full), {
        status: 200,
        headers: { "Content-Type": mime[ext] || "application/octet-stream", "Cache-Control": "no-cache" },
      });
    },
  },
};

const server = http.createServer(async (req, res) => {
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

  try {
    const origin = `http://127.0.0.1:${port}`;
    const chunks = [];
    if (req.method !== "GET" && req.method !== "HEAD") {
      for await (const c of req) chunks.push(c);
    }
    const webReq = new Request(origin + (req.url || "/"), {
      method: req.method,
      headers: req.headers,
      body: chunks.length ? Buffer.concat(chunks) : undefined,
    });
    const webRes = await worker.fetch(webReq, devEnv);
    const hdrs = {};
    webRes.headers.forEach((v, k) => { hdrs[k] = v; });
    res.writeHead(webRes.status, hdrs);
    if (req.method === "HEAD") {
      res.end();
      return;
    }
    const buf = Buffer.from(await webRes.arrayBuffer());
    res.end(buf);
  } catch (err) {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end(String(err?.stack || err));
  }
});

server.listen(port, "127.0.0.1", () => {
  const sf2 = findLocalSoundFont();
  console.log(`Mujica Studio full-stack preview listening on http://127.0.0.1:${port} (A320U.sf2: ${sf2 || "missing"})`);
});
