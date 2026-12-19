// Always use a separate, empty-by-default development database. Only an exact
// owner portal hostname may opt into a non-loopback listener.
import { existsSync } from "node:fs";
import { homedir } from "node:os";
const host = process.env.CODEX_PREVIEW_HOST;
if (host && (!/^[a-zA-Z0-9.-]+$/.test(host) || !host.includes(".")))
  throw Error("Pass only the host from the HTTPS portal.");
process.env.HOST = host ? "0.0.0.0" : "127.0.0.1";
process.env.PORT = "3000";
process.env.ORIGIN = host ? "https://" + host : "";
process.env.DB_FILE =
  (existsSync("/workspace/scratch") ? "/workspace/scratch" : homedir()) +
  "/.covert-phone-preview.sqlite";
await import("./server.js");
