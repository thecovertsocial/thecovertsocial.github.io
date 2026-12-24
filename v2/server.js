import { dialogue } from "./intelligence/dialogue.js";
import { intelligence } from "./intelligence/engine.js";
import {
  answer,
  modelProvider,
  localModel,
  proposals,
} from "./intelligence/concierge.js";
import {
  validInventory,
  passwordMin,
  passwordMax,
  validPassword,
} from "./validation.js";
import { homedir } from "node:os";
import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes, createHash, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import { readFileSync, existsSync } from "node:fs";
import { execFile } from "node:child_process";
import { project } from "./projection.js";
process.umask(0o077);
const db = new DatabaseSync(
  process.env.DB_FILE ||
    (existsSync("/workspace/scratch") ? "/workspace/scratch" : homedir()) +
      "/.covert-preview.sqlite",
);
db.exec(`PRAGMA foreign_keys=ON;
CREATE TABLE IF NOT EXISTS users(email TEXT PRIMARY KEY,salt TEXT,hash BLOB);
CREATE TABLE IF NOT EXISTS sessions(key TEXT PRIMARY KEY,email TEXT,expires INT);
CREATE TABLE IF NOT EXISTS vault(owner TEXT PRIMARY KEY,rev INT,data TEXT);
CREATE TABLE IF NOT EXISTS shares(key TEXT PRIMARY KEY,owner TEXT,kind TEXT,member TEXT,expires INT,options TEXT);`);
const run = (sql, ...p) => db.prepare(sql).run(...p),
  one = (sql, ...p) => db.prepare(sql).get(...p),
  all = (sql, ...p) => db.prepare(sql).all(...p);
const token = () => randomBytes(24).toString("hex"),
  digest = (x) => createHash("sha256").update(x).digest("hex");
const derive = (pw, salt) =>
  promisify(scrypt)(pw, salt, 64, { N: 32768, maxmem: 67108864 });
const now = Date.now,
  day = 86400000;
if (process.argv[2] === "reset") {
  const email = process.argv[3]?.toLowerCase();
  if (!one("SELECT email FROM users WHERE email=?", email))
    throw Error("Unknown account");
  const key = token();
  run("DELETE FROM shares WHERE owner=? AND kind='reset'", email);
  run(
    "INSERT INTO shares VALUES(?,?,'reset',NULL,?,NULL)",
    digest(key),
    email,
    now() + 900000,
  );
  console.log("Private single-use recovery code (15 minutes)", key);
  process.exit();
}
const limits = new Map();
setInterval(() => {
  for (const [key, entry] of limits)
    if (entry.until < now()) limits.delete(key);
}, 60000).unref();
function check(ok, message = "Access denied", status = 403) {
  if (!ok) throw { status, message };
}
function limit(id, max) {
  const item = limits.get(id);
  if (!item || item.until < now())
    limits.set(id, { n: 1, until: now() + 60000 });
  else check(++item.n <= max, "Please wait a minute and retry.", 429);
}
function transaction(fn) {
  db.exec("BEGIN IMMEDIATE");
  try {
    const out = fn();
    db.exec("COMMIT");
    return out;
  } catch (e) {
    db.exec("ROLLBACK");
    throw e;
  }
}
const ai = intelligence(
  { one, all, run, transaction, db },
  {
    delay: Math.min(
      6000,
      Math.max(1600, +process.env.COVERT_RESEARCH_DELAY || 1600),
    ),
  },
);
if (process.argv[2] === "maintenance") {
  ai.maintain();
  console.log(
    JSON.stringify(
      proposals(
        all("SELECT kind,sum(n) AS n FROM health_events GROUP BY kind"),
      ),
      null,
      2,
    ),
  );
  process.exit();
}
const model = modelProvider();
let chat = null;
if (process.env.COVERT_MODEL === "local-qwen") {
  try {
    const { createLocalChat } = await import("./llm/local.js");
    chat = dialogue(await createLocalChat());
  } catch {
    ai.incident("provider");
    console.warn(
      "Local conversational model unavailable. Using the private classifier.",
    );
  }
}
ai.start();
const assets = {
  gz: "application/octet-stream",
  html: "text/html",
  js: "text/javascript",
  css: "text/css",
  webp: "image/webp",
  png: "image/png",
  woff2: "font/woff2",
  webmanifest: "application/manifest+json",
};
const origin = process.env.ORIGIN;
if (
  process.env.HOST &&
  !["127.0.0.1", "localhost"].includes(process.env.HOST) &&
  !origin?.startsWith("https://")
)
  throw Error("External preview requires HTTPS ORIGIN");
createServer(async (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; worker-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'; img-src 'self' data: blob:; connect-src 'self' https://world.openfoodfacts.org https://images.openfoodfacts.org https://prices.openfoodfacts.org; style-src 'self' 'unsafe-inline'",
  );
  const reply = (data) => {
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  };
  try {
    const path = req.url === "/" ? "index.html" : req.url.slice(1);
    if (req.method === "GET") {
      const type = assets[path.split(".").pop()];
      check(
        /^[\w.-]+$/.test(path) && type && existsSync("public/" + path),
        "Not found",
        404,
      );
      res.setHeader("Content-Type", type);
      return res.end(readFileSync("public/" + path));
    }
    check(
      req.method === "POST" &&
        req.headers["content-type"] === "application/json" &&
        req.headers["x-vault"] === "2" &&
        (!req.headers.origin ||
          req.headers.origin === (origin || "http://" + req.headers.host)),
    );
    const chunks = [];
    let len = 0;
    for await (const c of req) {
      len += c.length;
      check(len <= 32000000, "Collection exceeds 32 MB preview limit", 413);
      chunks.push(c);
    }
    const b = JSON.parse(Buffer.concat(chunks)),
      email = String(b.email || "")
        .trim()
        .toLowerCase(),
      pw = typeof b.password === "string" ? b.password : "";
    const sid = digest(
      req.headers.cookie?.match(/(?:^|; )cs2=([a-f0-9]{48})/)?.[1] || "",
    );
    const cookie = (id, seconds) =>
      res.setHeader(
        "Set-Cookie",
        "cs2=" +
          id +
          "; Path=/; HttpOnly; SameSite=Strict; Max-Age=" +
          seconds +
          (origin?.startsWith("https:") ? "; Secure" : ""),
      );
    if (["register", "login", "reset"].includes(path)) {
      limit(req.socket.remoteAddress, 30);
      limit("user:" + email, 10);
      check(
        /^\S+@\S+\.\S+$/.test(email) &&
          email.length <= 254 &&
          validPassword(pw),
        `Enter a valid email and a password with ${passwordMin}–${passwordMax} characters.`,
        400,
      );
      const user = one("SELECT * FROM users WHERE email=?", email);
      const salt = path === "login" && user ? user.salt : token(),
        hash = await derive(pw, salt);
      transaction(() => {
        if (path === "register") {
          check(
            run("INSERT OR IGNORE INTO users VALUES(?,?,?)", email, salt, hash)
              .changes,
            "Unable to register. Try signing in.",
            400,
          );
          run("INSERT INTO vault VALUES(?,0,'[]')", email);
        } else if (path === "reset") {
          check(
            run(
              "DELETE FROM shares WHERE owner=? AND key=? AND kind='reset' AND expires>?",
              email,
              digest(String(b.code).trim()),
              now(),
            ).changes,
            "Invalid or expired recovery code",
          );
          run(
            "UPDATE users SET salt=?,hash=? WHERE email=?",
            salt,
            hash,
            email,
          );
          run("DELETE FROM sessions WHERE email=?", email);
        } else
          check(
            user &&
              timingSafeEqual(hash, user.hash) &&
              one("SELECT salt FROM users WHERE email=?", email).salt === salt,
            "Email or password incorrect.",
          );
        const id = token();
        run("DELETE FROM sessions WHERE expires<=? OR key=?", now(), sid);
        run(
          "INSERT INTO sessions VALUES(?,?,?)",
          digest(id),
          email,
          now() + 30 * day,
        );
        cookie(id, 2592000);
      });
      return reply({ email });
    }
    if (path === "guest") {
      const link = one(
        "SELECT * FROM shares WHERE kind='guest' AND key=? AND expires>?",
        digest(String(b.code)),
        now(),
      );
      check(link, "This showcase is no longer available.");
      return reply({
        rows: project(
          JSON.parse(
            one("SELECT data FROM vault WHERE owner=?", link.owner).data,
          ),
          JSON.parse(link.options),
        ),
      });
    }
    const me = one(
      "SELECT email FROM sessions WHERE key=? AND expires>?",
      sid,
      now(),
    )?.email;
    check(me, "Sign in again.", 401);
    if (path === "logout") {
      chat?.forget(sid);
      run("DELETE FROM sessions WHERE key=?", sid);
      cookie("", 0);
      return reply({});
    }
    if (b.actor)
      check(b.actor === me, "Account changed. Reload this page.", 401);
    if (path === "recovery") {
      limit("recovery:" + me, 5);
      const user = one("SELECT * FROM users WHERE email=?", me);
      const hash = await derive(pw, user.salt);
      check(
        timingSafeEqual(hash, user.hash) &&
          one(
            "SELECT email FROM sessions WHERE key=? AND expires>?",
            sid,
            now(),
          )?.email === me,
        "Verify your current password.",
      );
      const code = token();
      transaction(() => {
        run("DELETE FROM shares WHERE owner=? AND kind='reset'", me);
        run(
          "INSERT INTO shares VALUES(?,?,'reset',NULL,?,NULL)",
          digest(code),
          me,
          now() + 365 * day,
        );
      });
      return reply({ code });
    }
    if (path === "ocr" && process.env.TEST_OCR === "1") {
      limit("ocr:" + me, 5);
      check(
        /^data:image\/jpeg;base64,/.test(b.photo) && b.photo.length < 3000000,
      );
      const child = execFile(
        "tesseract",
        ["stdin", "stdout", "--psm", "6"],
        { timeout: 12000 },
        (err, out) => reply({ text: err ? "" : out.slice(0, 600) }),
      );
      child.stdin.on("error", () => {});
      child.stdin.end(Buffer.from(b.photo.split(",")[1], "base64"));
      return;
    }
    if (path === "join") {
      check(
        !one(
          "SELECT 1 FROM shares AS a JOIN shares AS b ON a.owner=b.owner WHERE a.kind='manager' AND a.member=? AND b.key=?",
          me,
          digest(String(b.code)),
        ),
        "You already manage this collection.",
      );
      check(
        run(
          "UPDATE shares SET member=?,kind='manager',expires=? WHERE kind='invite' AND owner<>? AND key=? AND expires>?",
          me,
          Number.MAX_SAFE_INTEGER,
          me,
          digest(String(b.code)),
          now(),
        ).changes,
        "Invalid or expired invitation",
      );
      return reply({
        owner: one("SELECT owner FROM shares WHERE key=?", digest(b.code))
          .owner,
      });
    }
    const owner = b.owner || me;
    check(
      me === owner ||
        one(
          "SELECT 1 FROM shares WHERE owner=? AND member=? AND kind='manager'",
          owner,
          me,
        ),
    );
    if (path === "intelligence") {
      check(owner === me);
      const result = ai.report(owner, b.id);
      check(result, "Bottle unavailable", 404);
      return reply({
        ...result,
        rev: one("SELECT rev FROM vault WHERE owner=?", owner).rev,
      });
    }
    if (path === "research") {
      check(owner === me);
      limit("research:" + me, 24);
      const result = ai.action(owner, b.id, b.kind, b.choice, b.rev);
      check(
        !result.error,
        "Refresh and review the current bottle.",
        result.error || 400,
      );
      return reply(result);
    }
    if (path === "signal") {
      check(owner === me && ["image", "ui"].includes(b.kind));
      limit("signal:" + me, 6);
      ai.incident(b.kind);
      return reply({});
    }
    if (path === "concierge") {
      check(owner === me);
      check(
        typeof b.question === "string" &&
          b.question.trim() &&
          b.question.length <= 400,
        "Enter a question of up to 400 characters.",
        400,
      );
      limit("ask:" + me, 20);
      const snapshot = one("SELECT data,rev FROM vault WHERE owner=?", me);
      const rows = JSON.parse(snapshot.data);
      const useModel =
        model !== localModel &&
        (!model.cloud || b.allowCloud === true) &&
        ai.quota(me, "model", 12) &&
        (!model.cloud || ai.quota("*", "cloud", 12));
      let response = await answer(
        b.question,
        rows,
        useModel ? model : localModel,
        () => ai.incident("provider"),
      );
      if (chat) {
        try {
          response = await chat.respond({
            key: sid,
            conversation: b.conversation,
            rev: snapshot.rev,
            question: b.question,
            rows,
            base: response,
            permit: () =>
              ai.quota(me, "localChat", 60) &&
              ai.quota("*", "localChatGlobal", 200),
          });
        } catch {
          ai.incident("provider");
          response = {
            ...response,
            model: response.model + " · chat fallback",
          };
        }
      }
      check(
        one(
          "SELECT email FROM sessions WHERE key=? AND email=? AND expires>?",
          sid,
          me,
          now(),
        ),
        "Session ended.",
        401,
      );
      check(
        one("SELECT rev FROM vault WHERE owner=?", me).rev === snapshot.rev,
        "Collection changed. Ask again.",
        409,
      );
      return reply(response);
    }
    if (path === "load") {
      const { rev } = one("SELECT rev FROM vault WHERE owner=?", owner);
      return reply({
        me,
        owner,
        rev,
        intel: me === owner ? ai.summary(owner) : undefined,
        chatAvailable: me === owner && !!chat,
        cloudAvailable: me === owner && !!model.cloud,
        rows:
          b.knownRevision === rev
            ? undefined
            : JSON.parse(
                one("SELECT data FROM vault WHERE owner=?", owner).data,
              ),
        owners: all(
          "SELECT DISTINCT owner FROM shares WHERE member=? AND kind='manager'",
          me,
        ).map((x) => x.owner),
        links:
          me === owner
            ? all(
                "SELECT substr(key,1,24) AS id,kind,member,expires FROM shares WHERE owner=? AND expires>? AND kind!='reset'",
                me,
                now(),
              )
            : [],
      });
    }
    if (path === "save") {
      const a = b.rows;
      check(
        Number.isSafeInteger(b.rev) &&
          validInventory(a) &&
          Buffer.byteLength(JSON.stringify(a)) <= 31000000,
        "Check name, quantity, amounts, IDs, photos and the 31 MB limit.",
        400,
      );
      const result = transaction(() => {
        const prior = one("SELECT data,rev FROM vault WHERE owner=?", owner);
        check(
          prior.rev === b.rev,
          "Collection changed on another device. Reload before retrying.",
          409,
        );
        run(
          "UPDATE vault SET data=?,rev=rev+1 WHERE owner=?",
          JSON.stringify(a),
          owner,
        );
        ai.reconcile(owner, a, JSON.parse(prior.data));
        return {
          rev: b.rev + 1,
          intel: me === owner ? ai.summary(owner) : undefined,
        };
      });
      return reply(result);
    }
    check(owner === me);
    if (path === "link") {
      check(["guest", "invite"].includes(b.kind));
      const code = token();
      run(
        "INSERT INTO shares VALUES(?,?,?,NULL,?,?)",
        digest(code),
        me,
        b.kind,
        now() + day * (b.kind === "guest" ? 30 : 1),
        JSON.stringify(b.options || {}),
      );
      return reply({ code });
    }
    if (path === "revoke") {
      run(
        "DELETE FROM shares WHERE owner=? AND substr(key,1,24)=? AND kind!='reset'",
        me,
        b.id,
      );
      return reply({});
    }
    check(false, "Unknown request", 404);
  } catch (e) {
    res.statusCode = e.status || 400;
    reply({ error: e.status ? e.message : "Unable to process request." });
  }
}).listen(Number(process.env.PORT || 4173), process.env.HOST || "127.0.0.1");
