// Only generated public test assets. No uploads or proxy.
import { createServer } from "node:http";
import { readFileSync, readdirSync } from "node:fs";
const dir = new URL("./lab-dist/", import.meta.url);
const host = process.env.CODEX_PREVIEW_HOST;
if (host && !/^[a-zA-Z0-9.-]+--preview\.chatgpt\.site$/.test(host))
  throw Error("Invalid preview host");
const port = process.argv[2] === "3001" ? 3001 : 3000;
const mime = {
  json: "application/json; charset=utf-8",
  html: "text/html; charset=utf-8",
  js: "text/javascript",
  wasm: "application/wasm",
  webmanifest: "application/manifest+json",
  css: "text/css",
  woff2: "font/woff2",
  webp: "image/webp",
  png: "image/png",
  txt: "text/plain",
};
createServer((req, res) => {
  const file = req.url === "/" ? "index.html" : req.url.slice(1);
  if (
    !["GET", "HEAD"].includes(req.method) ||
    !readdirSync(dir).includes(file) ||
    !/^[\w.-]+$/.test(file) ||
    ![host, "localhost:" + port, "127.0.0.1:" + port]
      .filter(Boolean)
      .includes(req.headers.host)
  ) {
    res.writeHead(404);
    return res.end();
  }
  try {
    const bytes = readFileSync(new URL(file, dir));
    res.writeHead(200, {
      "Content-Type":
        mime[file.split(".").at(-1)] || "application/octet-stream",
      "Content-Length": bytes.length,
      "Cache-Control": "no-cache",
      "X-Content-Type-Options": "nosniff",
      "Referrer-Policy": "no-referrer",
    });
    res.end(req.method === "GET" ? bytes : undefined);
  } catch {
    res.writeHead(503);
    res.end();
  }
}).listen(port, host ? "0.0.0.0" : "127.0.0.1");
