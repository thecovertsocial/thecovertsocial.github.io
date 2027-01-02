import {
  archive,
  readArchive,
  bytesOf,
  deviceLimit,
  media,
  pack,
  unpack,
} from "./archive.js";
import offCodes from "./docs/off-codes.json";
import { shelfMatch } from "./shelf-search.js";
import { mergeReadings } from "./view-evidence.js";
import {
  roles,
  views,
  withViews,
  nextView,
  compress,
  scanImages,
  workbook,
  unpackPhotos,
} from "./bottle-photos.js";
import { editorControls, settingsSearch, picker } from "./mobile-ui.js";
import { mountMarket } from "./gift-market.js";
import { createRefresh, compatiblePhoto } from "./intelligence/refresh.js";
import { readBottle } from "./vision-reader.js";
import { labelCorrections } from "./label-facts.js";
import { labelFocus } from "./label-focus.js";
import { attachCatalog } from "./gift-editor.js";
import { intelligenceUI, attribution } from "./intelligence/ui.js";
import { bottleArt } from "./illustration.js";
import { recognize, labelHints } from "./recognize.js";
import { reference } from "./reference.js";
import { localPrice, lookup, openPrices, sameCode } from "./providers.js";
import {
  validInventory,
  passwordMin,
  passwordMax,
  validPassword,
} from "./validation.js";
import { canonical, reconcile } from "./merge.js";
import {
  Wine,
  Library,
  ChartNoAxesColumn,
  Settings,
  Plus,
  Heart,
  Search,
  SlidersHorizontal,
  LayoutGrid,
  List,
  X,
  Eye,
  EyeOff,
  ScanLine,
  ScanBarcode,
  Camera,
  Share2,
  RefreshCw,
  RotateCw,
  Shuffle,
  ArrowRight,
  Bookmark,
  Download,
  Image as PhotoIcon,
  createElement,
} from "lucide";
import { get, set, del, update } from "idb-keyval";
import {
  parseCatalog,
  quotes,
  validCode,
  suggestions,
  types,
  priceKinds,
  normalize,
} from "./catalog.js";
const $ = (s) => document.querySelector(s),
  app = $("#app"),
  modal = $("dialog");
const esc = (x) =>
  String(x ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const icon = (i) =>
  i
    ? createElement(i, { "aria-hidden": "true", "stroke-width": 1.7 }).outerHTML
    : "";
const btn = (a, label, i, cls = "", hide = false) =>
  `<button type="button" data-act="${esc(a)}" class="${cls}" aria-label="${esc(label)}" title="${esc(label)}">${icon(i)}${hide ? "" : esc(label)}</button>`;
const field = (k, label, v = "", type = "text", attrs = "") =>
  `<label>${esc(label)}<input name="${k}" type="${type}" value="${esc(v)}" ${attrs}></label>`;
const opts = (values, v) =>
  [...new Set(values)]
    .map((x) => `<option ${x === v ? "selected" : ""}>${esc(x)}</option>`)
    .join("");
const select = (k, label, vs, v) =>
  `<label>${label}<select name="${k}">${opts(vs, v)}</select></label>`;
const segments = (key, label, choices, value) =>
  `<fieldset class="segments"><legend>${esc(label)}</legend>${choices.map((c) => `<label><input type="radio" name="${key}" value="${esc(c)}" ${c === (choices.includes(value) ? value : choices[0]) ? "checked" : ""}><span>${esc(c || "None")}</span></label>`).join("")}</fieldset>`;
const submit = (s) =>
  `<button class="primary" type="submit">${s} ${icon(ArrowRight)}</button>`;
const money = (n) =>
  Number(n).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 2,
  });
const brand = `<div class="brand"><span>${icon(Wine)}</span>Covert Social</div>`;
const gift = !!__GIFT_MODE__;
const lab = __GIFT_MODE__ === "lab";
const research = createRefresh({
  lookup,
  history: (code) => openPrices.history(code),
});

let legacyNotice = false;
const namespace = gift
  ? __GIFT_PROJECT__
  : __FIREBASE__
    ? "firebase-demo"
    : "preview";
const prefsKey = gift ? "gift-prefs:" + namespace : "csPrefs";
const catalogKey = (uid) =>
  gift ? "gift-catalog:" + namespace + ":" + uid : "catalog:" + uid;
const legacyGuest = gift && location.pathname.endsWith("/guest.html");
const guestCode = () =>
  legacyGuest ? location.hash.slice(1) : location.hash.slice(7);
let timer,
  stream,
  state = {},
  page = "Collection",
  tab = "In stock",
  query = "",
  category = "All spirits",
  order = "Recently added",
  locationFilter = "",
  min = "",
  prefs = JSON.parse(localStorage[prefsKey] || "{}"),
  draft,
  comp = [],
  blind,
  guest = false,
  offline = false,
  busy = false;
const themes = ["System", "Light", "Dark"];
function theme() {
  document.documentElement.dataset.mode = prefs.mode || "System";
  localStorage[prefsKey] = JSON.stringify(prefs);
}
theme();
function toast(s) {
  const t = $("#toast");
  (modal.open ? modal : document.body).append(t);
  t.textContent = s;
  clearTimeout(timer);
  timer = setTimeout(() => (t.textContent = ""), 2200);
}
function close() {
  document.body.append($("#toast"));
  stream?.stop();
  stream = null;
  modal.close();
  modal.innerHTML = "";
}
modal.oncancel = close;
function show(title, html) {
  close();
  modal.innerHTML = `<header><h2 id="modalTitle">${esc(title)}</h2>${btn("close", "Close", X, "", true)}</header>${html}`;
  modal.showModal();
  modal.scrollTop = 0;
}
async function api(path, body = {}) {
  if (__FIREBASE__) {
    const adapter =
      __GIFT_MODE__ === "lab"
        ? await import("./scan-lab.js")
        : __GIFT_MODE__
          ? await import("./firebase-gift.js").catch(() => {
              throw Object.assign(
                Error(
                  __GIFT_MODE__ === "pages"
                    ? "Vault unavailable."
                    : "Staging setup unavailable.",
                ),
                {
                  status: 503,
                },
              );
            })
          : await import("./firebase-demo.js");
    return adapter.request(path, {
      ...body,
      actor: state.me,
      trusted: prefs.trusted,
    });
  }
  const { base, ...data } = body;
  const r = await fetch("/" + path, {
    signal: AbortSignal.timeout(20000),
    method: "POST",
    headers: { "Content-Type": "application/json", "X-Vault": "2" },
    body: JSON.stringify({ ...data, actor: state.me }),
  });
  const x = await r.json();
  if (!r.ok) throw Object.assign(Error(x.error), { status: r.status });
  return x;
}

const shelfKey = (uid) => "cs2:" + namespace + ":" + uid;
const trusted = () =>
  state.me && state.owner === state.me && prefs.trusted === state.me && !guest;
let merging = false,
  review = null;
async function cache(snapshot = state) {
  if (snapshot.owner !== snapshot.me || prefs.trusted !== snapshot.me) return;
  const id = snapshot.me;
  const copy = { ...snapshot, owners: [], links: [] };
  await update(shelfKey(id), (previous) => {
    // Never replace another tab's pending changes or a newer snapshot.
    if (
      previous?.stamp &&
      previous.stamp !== state.stamp &&
      (previous.pending || snapshot.pending || previous.rev > snapshot.rev)
    )
      throw Error(
        "This device has newer changes in another tab. Reload before editing.",
      );
    copy.stamp = crypto.randomUUID();
    return copy;
  });
  snapshot.stamp = copy.stamp;
}
function conflictDialog() {
  const c = review.conflicts.find((x) => !review.decisions.has(x.id));
  const fields = new Set([
    ...Object.keys(c.mine || {}),
    ...Object.keys(c.theirs || {}),
  ]);
  // If one device deleted the bottle, compare the surviving edit to the
  // original. Do not bury the decision beneath an entire empty form.
  const left = c.mine ?? c.before,
    right = c.theirs ?? c.before;
  const different = [...fields].filter(
    (k) =>
      k !== "id" &&
      k !== "name" &&
      canonical(left?.[k]) !== canonical(right?.[k]),
  );
  const count = review.conflicts.length - review.decisions.size;
  const option = (record, action, label) => `<section><h3>${label}</h3>${
    record
      ? "<b>" +
        esc(record.name) +
        "</b>" +
        different
          .map(
            (k) =>
              "<p>" +
              esc(labels[k] || k) +
              " · " +
              (k === "extraPhotos"
                ? views(record)
                    .slice(1)
                    .map((v) => art(v))
                    .join("")
                : k === "photo" && record.photo
                  ? art(record)
                  : esc(
                      typeof record[k] === "object"
                        ? JSON.stringify(record[k])
                        : (record[k] ?? "—"),
                    )) +
              "</p>",
          )
          .join("")
      : "<p>Deleted</p>"
  }
 ${btn(action, record ? "Keep " + label.toLowerCase() : "Keep deletion", null, "primary")}</section>`;
  show(
    "Review changes",
    `<p>Choose which version to keep. ${count === 1 ? "This is the last change to review." : count + " changes left."} ${!c.theirs ? "Keeping the device copy creates a new record." : ""}</p><div class="pair choices">${option(c.mine, "localChoice", "This device")}${option(c.theirs, "cloudChoice", "Cloud copy")}</div>`,
  );
}
async function synchronize(pending, remote) {
  const decisions = review?.remote === remote ? review.decisions : new Map();
  const { rows, conflicts } = reconcile(
    pending.base,
    pending.rows,
    remote.rows,
    decisions,
  );
  if (conflicts.length) {
    review = { pending, remote, conflicts, decisions };
    state = pending;
    offline = false;
    render();
    conflictDialog();
    return false;
  }
  // A reviewed recovery of a remotely deleted bottle gets a new ID. Never overwrite a tombstone.
  for (let i = 0; i < rows.length; i++) {
    const id = rows[i].id;
    if (
      decisions.get(id) === "local" &&
      !remote.rows.some((x) => x.id === id) &&
      pending.base.some((x) => x.id === id)
    )
      rows[i] = { ...rows[i], id: crypto.randomUUID() };
  }
  if (canonical(rows) !== canonical(remote.rows)) {
    try {
      const written = await api("save", {
        owner: remote.owner,
        rev: remote.rev,
        rows,
        base: remote.rows,
      });
      remote = { ...remote, rows, rev: written.rev };
    } catch (e) {
      if (e.status === 409) {
        review = null;
        throw Error(
          "Collection changed during review. Sync again to compare with the latest copy.",
        );
      }
      throw e;
    }
  }
  review = null;
  state = { ...remote, stamp: pending.stamp };
  offline = false;
  close();
  render();
  if (trusted()) await cache();
  else await del(shelfKey(pending.me));
  toast("Changes synced");
  return true;
}
async function load(owner, auto = false) {
  const prior = state;
  const next = await api("load", {
    owner,
    knownRevision:
      auto && !prior.pending && prior.owner === owner ? prior.rev : undefined,
  });
  if (auto && (busy || modal.open || prior !== state)) return;
  if (lab && prior.me && !prior.device && next.device) {
    if (auto) return;
    throw Error(
      "A device collection exists in another tab. Back up this tab before reloading.",
    );
  }
  if (prior.me && prior.me !== next.me) return location.reload();
  if (lab && prior.device && !next.device)
    throw Error("Device copy removed. Back up this tab before reloading.");
  if (!next.rows) next.rows = prior.rows;
  const copy =
    next.owner === next.me
      ? await get(shelfKey(next.me)).catch(() => null)
      : null;
  if (auto && (busy || modal.open || prior !== state)) return;
  if (next.owner !== prior.owner) {
    if (gift) {
      legacyNotice =
        localStorage.getItem("covert-sync-owner") ===
          namespace + ":" + next.me &&
        (await api("legacyStatus", { owner: next.owner }).catch(
          () => "unknown",
        ));
    }
    comp = [];
    blind = null;
    references = (await get(catalogKey(next.me)).catch(() => [])) || [];
  }
  const pending =
    prior.owner === next.owner && prior.me === next.me && prior.pending
      ? prior
      : copy?.pending
        ? copy
        : null;
  if (pending) {
    if (pending.me !== next.me || pending.owner !== next.owner)
      throw Error("Account mismatch. Sign in again.");
    if (auto && review) return;
    if (copy?.pending && pending.stamp !== copy.stamp)
      throw Error("Changes in another tab. Reload first.");
    state = pending;
    if (!auto) render();
    merging = true;
    try {
      return await synchronize(pending, next);
    } finally {
      merging = false;
    }
  }
  if (
    auto &&
    (prior.rev === next.rev ||
      (__FIREBASE__ &&
        !lab &&
        canonical(prior.rows) === canonical(next.rows))) &&
    !offline &&
    JSON.stringify(prior.intel) === JSON.stringify(next.intel) &&
    JSON.stringify(prior.links) === JSON.stringify(next.links) &&
    JSON.stringify(prior.owners) === JSON.stringify(next.owners)
  )
    return;
  state = { ...next, stamp: copy?.stamp };
  offline = false;
  render();
  try {
    await cache();
  } catch {
    toast("Offline copy could not be updated. Check device storage.");
  }
}
async function start() {
  if (legacyGuest || location.hash.startsWith("#guest=")) {
    guest = true;
    try {
      state = await api("guest", { code: guestCode() });
      render();
    } catch {
      app.innerHTML =
        brand +
        "<h1>Showcase unavailable</h1><p>Check your connection or ask the owner for a fresh link.</p>";
    }
    return;
  }
  try {
    await load();
  } catch (e) {
    if (
      isNetwork(e) &&
      prefs.trusted &&
      (!gift || e.trusted === prefs.trusted)
    ) {
      const copy = await get(shelfKey(prefs.trusted)).catch(() => null);
      if (copy && copy.me === prefs.trusted && copy.me === copy.owner) {
        state = copy;
        offline = true;
        references = (await get(catalogKey(copy.me)).catch(() => [])) || [];
        render();
        return;
      }
    }
    if (gift && e.status === 503) {
      app.innerHTML =
        brand +
        (__GIFT_MODE__ === "pages"
          ? "<h1>Vault unavailable</h1><p>Open https://thecovertsocial.github.io/ in a browser window and try again.</p>"
          : "<h1>Staging setup unavailable</h1><p>Open the approved staging address and check the web configuration.</p>");
      return;
    }
    if (gift && e.status === 403) {
      app.innerHTML =
        brand +
        "<h1>Collection access unavailable</h1><p>Check with the collection owner. Your account remains separate.</p>" +
        btn("logout", "Sign out") +
        btn("retry", "Try again");
      return;
    }
    if (e.status === 401) {
      delete prefs.trusted;
      theme();
      auth("login");
    } else if (state.pending) {
      render();
      toast(e.message);
    } else
      app.innerHTML =
        brand +
        "<h1>Connect to open your vault</h1>" +
        btn("retry", "Try again", RefreshCw);
  }
}
function isNetwork(e) {
  return (
    e instanceof TypeError ||
    e.name === "TimeoutError" ||
    e.code === "unavailable" ||
    e.code === "auth/network-request-failed"
  );
}
async function save(rows) {
  if (lab) rows = rows.map(pack);
  if (gift && rows.some((row) => !row.brand?.trim()))
    throw Error(
      "Add a brand for each bottle to keep your collection compatible.",
    );
  if (
    !validInventory(rows) ||
    (lab
      ? bytesOf(rows) > deviceLimit
      : new Blob([JSON.stringify(rows)]).size > 31000000)
  )
    throw Error(
      "Check record IDs, names, brands, quantities, amounts, photos and the " +
        (lab ? "1.9 GB" : "31 MB") +
        " limit.",
    );
  const pending = {
    ...state,
    pending: true,
    base: state.base || state.rows,
    rows,
  };
  const stage = async () => {
    if (!trusted())
      throw Error(
        "Reconnect to save. Only trusted personal vaults can edit offline.",
      );
    await cache(pending);
    state = pending;
    offline = true;
    close();
    render();
    toast("Saved on this device. Reconnect to sync.");
  };
  // A modal deliberately defers background refresh. After a reconnect,
  // attempt the ordinary conflict-checked transaction without replacing the
  // open draft. Pending local edits must still reconcile against their base.
  if (state.pending || (offline && !lab && (!gift || !navigator.onLine)))
    return stage();
  try {
    const result = await api("save", {
      owner: state.owner,
      rev: state.rev,
      rows,
      base: state.rows,
    });
    if (gift) offline = false;
    state = { ...state, rows, rev: result.rev, intel: result.intel };
  } catch (e) {
    if (lab) throw e;
    if (isNetwork(e)) return stage();
    if (e.status !== 409) throw e;
    if (trusted()) await cache(pending);
    state = pending;
    close();
    render();
    return load(state.owner);
  }
  close();
  render();
  toast(
    lab
      ? state.device
        ? "Saved on this device"
        : "Saved in this tab"
      : "Collection saved",
  );
  try {
    await cache();
  } catch {
    toast("Saved online. Offline copy could not be updated.");
  }
}

function legacyNote(action) {
  return `<div class="syncState" role="status"><span>Version 1.3 has local changes on this device. Keep a private backup and compare it before editing. Nothing has been imported.</span>${btn(action, "Download 1.3 backup", Download)}</div>`;
}
function auth(action) {
  if (__FIREBASE__ && action === "reset") {
    app.innerHTML =
      brand +
      `<section class="auth"><form id="reset"><h1>Reset password</h1><p>Request a secure email reset link.${__GIFT_MODE__ === "pages" || __GIFT_MODE__ === "staging" ? "" : " The local emulator captures it without sending mail."}</p>` +
      field(
        "email",
        "Email address",
        "",
        "email",
        'required autocomplete="username"',
      ) +
      submit("Request link") +
      btn("login", "Sign in", null, "link") +
      '<div role="alert"></div></form></section>';
    return;
  }
  const title = {
      login: "Welcome back",
      register: "Create account",
      reset: "Reset password",
    }[action],
    login = action === "login";
  app.innerHTML = `<section class="welcome"><div class="art">${brand}<div><small>THE PRIVATE VAULT</small><h1>A private spirits<br>collection.</h1></div></div><div class="auth"><form id="${action}"><small>MEMBER ACCESS</small><h2>${title}</h2><p>${login ? "Sign in to your collection." : action === "register" ? "Choose a password of at least " + passwordMin + " characters." : "Enter the single-use code saved from Settings or a temporary operator code."}</p>
 ${field("email", "Email address", "", "email", 'required autocomplete="username" placeholder="you@example.com"')}
 ${action === "reset" ? field("code", "Recovery code", "", "text", 'required autocomplete="one-time-code"') : ""}
 <div class="password">${field("password", login ? "Password" : "New password", "", "password", `required minlength="${passwordMin}" maxlength="${passwordMax}" placeholder="${passwordMin} or more characters" autocomplete="${login ? "current" : "new"}-password"`)}${btn("eye", "Show password", Eye, "", true)}</div>
 ${login ? btn("reset", "Forgot password?", null, "link") : ""}<div role="alert"></div>${submit(login ? "Sign in" : title)}
 <div class="switch">${login ? "New here?" : "Already a member?"} ${btn(login ? "register" : "login", login ? "Create account" : "Sign in", null, "link")}</div></form></div></section>`;
  if (gift && login && !localStorage.getItem("covert-sync-owner")) {
    const form = $("#login");
    api("unlinked")
      .then((rows) => {
        if (rows && form.isConnected)
          form.insertAdjacentHTML("beforeend", legacyNote("unlinked"));
      })
      .catch(() => {
        if (form.isConnected)
          toast(
            "Could not check Version 1.3 storage. Keep this device’s data.",
          );
      });
  }
}
const inStock = (x) => !["Finished", "Wishlist"].includes(x.status);
const qty = (x) => Number(x.qty ?? 1) || 0;
const active = () => state.rows.filter(inStock);
const sum = (a, k) => a.reduce((n, x) => n + (Number(x[k]) || 0) * qty(x), 0);
const total = (a) => a.reduce((n, x) => n + qty(x), 0);
const art = (x) =>
  x.photo
    ? `<img loading="lazy" src="${esc(x.photo)}" alt="">`
    : bottleArt(x.category, x.name || x.brand, esc);
const nav = [
  ["Collection", Library],
  ["Wishlist", Bookmark],
  ["Add bottle", ScanLine],
  ["Insights", ChartNoAxesColumn],
  ["Settings", Settings],
];
function render() {
  coverObserver?.disconnect();
  const a = active(),
    mine = state.me === state.owner;
  const navHTML = guest
    ? ""
    : `<nav>${nav.map(([p, i]) => btn(p, p === "Add bottle" ? "Scan & add" : p, i, p === page ? "selected" : p === "Add bottle" ? "primary" : "")).join("")}</nav>`;
  app.innerHTML = `${__FIREBASE__ && __GIFT_MODE__ !== "pages" ? "<small>" + (lab ? (state.device ? "2.1 preview 12 · on this device only" : "2.1 preview 12 · temporary · reload to reset") : (__GIFT_MODE__ === "staging" ? "Staging" : "Local emulators") + " · synthetic data only") + "</small>" : ""}<header class="top">${brand}${navHTML}${guest ? "<small>GUEST ACCESS</small>" : lab ? btn("refresh", "Refresh collection", RefreshCw, "", true) : btn("refresh", offline ? "Reconnect" : "Sync", RefreshCw, "", !offline)}</header>
 ${review || state.pending || offline ? `<div role="status" class="syncState">${offline ? "Offline · " : ""}${review ? "Changes need review" : state.pending ? "Edits saved locally · awaiting sync" : trusted() ? "Editing on this device" : "Read only"} ${btn("refresh", review ? "Review" : "Sync now", RefreshCw)}</div>` : ""}
 ${!guest && !mine ? `<p>Managing ${esc(state.owner)}</p>` : ""}
 ${gift && !guest && !offline && legacyNotice ? (legacyNotice === "unknown" ? '<p role="alert">Unable to check Version 1.3 storage. Keep this device’s data and try again.</p>' : legacyNote("legacy")) : ""}
 <section class="content">${
   page === "Settings"
     ? settings()
     : page === "Insights"
       ? insights(a)
       : `
 <div class="hero"><small>${guest ? "GUEST SHOWCASE" : "A private spirits collection."}</small><h1>${guest ? "The collection" : page === "Wishlist" ? "Wishlist" : "My collection"}</h1>
 ${guest ? state.rows.length + " selections" : page === "Wishlist" ? state.rows.filter((x) => x.status === "Wishlist").length + " on your list" : `<div class="stats"><div><strong>${total(a)}</strong>Bottles</div>${prefs.hideValue ? "" : `<div><strong>${a.some((x) => x.value !== "" && x.value != null) ? money(sum(a, "value")) : "—"}</strong>Est. value</div>`}<div><strong>${new Set(a.map((x) => x.category).filter(Boolean)).size}</strong>Spirits</div></div>`}</div>
 ${canResearch() ? ci.launcher() : ""}
 <div class="toolbar"><label class="search">${icon(Search)}<input aria-label="Search collection" placeholder="Search bottles…" type="search" id="search" value="${esc(query)}"></label>${btn("filter", "Filters", SlidersHorizontal, category !== "All spirits" || min || locationFilter ? "selected" : "", true)}${btn("layout", prefs.list ? "Grid view" : "List view", prefs.list ? LayoutGrid : List, "", true)}${guest ? "" : btn("scan", "Scan", ScanBarcode, "", true)}</div>
 ${
   page === "Collection" && !guest
     ? `<div class="tabs">${[
         "In stock",
         "Favorites",
         "Opened",
         "Unopened",
         "Finished",
         "All",
         ...state.rows
           .map((x) => x.status)
           .filter(
             (x) =>
               x && !["Opened", "Unopened", "Finished", "Wishlist"].includes(x),
           ),
       ]
         .filter((x, i, a) => a.indexOf(x) === i)
         .map((x) =>
           btn(
             "tab:" + x,
             x,
             x === "Favorites" ? Heart : null,
             x === tab ? "selected" : "",
           ),
         )
         .join("")}</div>`
     : ""
 }
 <div id="spiritBar" class="spiritBar" role="group" aria-label="Filter by spirit"></div><div id="results"></div>${guest ? ci.attribution : ""}`
 }</section>`;
  if (page === "Settings") settingsSearch(app);
  if ($("#results")) {
    const bar = $("#spiritBar");
    const spirits = [
      ...new Set([
        "All spirits",
        ...state.rows.map((x) => x.category).filter(Boolean),
        category,
      ]),
    ];
    if (spirits.length > 1)
      for (const name of spirits) {
        const button = document.createElement("button");
        button.type = "button";
        button.textContent = name;
        button.setAttribute("aria-pressed", String(category === name));
        button.onclick = () => {
          category = name;
          for (const other of bar.children)
            other.setAttribute("aria-pressed", String(other === button));
          document
            .querySelector('[data-act="filter"]')
            .classList.toggle(
              "selected",
              !!(category !== "All spirits" || min || locationFilter),
            );
          results();
        };
        bar.append(button);
      }
    const activeSpirit = bar.querySelector("[aria-pressed=true]");
    if (activeSpirit)
      bar.scrollLeft = activeSpirit.offsetLeft - bar.offsetLeft - 5;

    $("#search").oninput = (e) => {
      query = e.target.value;
      results();
    };
    results();
  }
}
let filtered = [];
let coverObserver;
function observeCovers() {
  coverObserver?.disconnect();
  const images = document.querySelectorAll("#results [data-cover]");
  if (!images.length) return;
  const bind = async (img) => {
    const row = state.rows[Number(img.dataset.cover)];
    try {
      const full = await unpack(row);
      if (img.isConnected) img.src = full.photo;
    } catch {
      if (img.isConnected) img.alt = "Photo unavailable";
    }
  };
  if (!globalThis.IntersectionObserver) return images.forEach(bind);
  coverObserver = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          coverObserver.unobserve(entry.target);
          bind(entry.target);
        }
      }
    },
    { rootMargin: "250px" },
  );
  images.forEach((img) => coverObserver.observe(img));
}
function results(limit = 36) {
  const matchQuery = shelfMatch(query);
  const rows = state.rows
    .map((x, i) => ({ ...x, i }))
    .filter(
      (x) =>
        (guest ||
          (page === "Wishlist"
            ? x.status === "Wishlist"
            : tab === "All" ||
              (tab === "In stock"
                ? inStock(x)
                : tab === "Favorites"
                  ? x.favorite
                  : x.status === tab))) &&
        (category === "All spirits" || x.category === category) &&
        (!min || +x.value >= +min) &&
        normalize(x.location).includes(normalize(locationFilter)) &&
        matchQuery(state.rows[x.i]),
    );
  rows.sort((a, b) =>
    order === "Name"
      ? a.name.localeCompare(b.name)
      : order === "Most valuable"
        ? (+b.value || 0) - (+a.value || 0)
        : order === "Rating"
          ? (+b.rating || 0) - (+a.rating || 0)
          : b.i - a.i,
  );
  filtered = rows.map((x) => x.i);
  $("#results").innerHTML =
    `<div class="row"><p role="status">${rows.length} ${rows.length === 1 ? "selection" : "selections"} · ${esc(order)}</p>${guest ? "" : btn("random", "Surprise me", Shuffle, "link")}</div>` +
    (rows.length
      ? `<div class="cards ${prefs.list ? "list" : ""}">${rows
          .slice(0, limit)
          .map(
            (x) =>
              `<article><button data-act="view:${x.i}">${lab && x[media] ? `<img data-cover="${x.i}" alt="">` : art(x)}<span class="info"><small>${esc(x.category || x.brand || "Spirit")}</small><b>${esc(x.name)}</b><span>${esc([x.status, x.qty != null ? "× " + x.qty : "", x.abv ? x.abv + "%" : ""].filter(Boolean).join(" · "))}</span><em>${!prefs.hideValue && x.value ? money(x.value) : ""} ${x.rating ? "★ " + esc(x.rating) : ""}</em></span></button>${guest ? "" : btn("fav:" + x.i, x.favorite ? "Unfavorite" : "Favorite", Heart, x.favorite ? "liked" : "heart", true)}</article>`,
          )
          .join(
            "",
          )}</div>${rows.length > limit ? btn("moreRows:" + limit, "Show more · " + (rows.length - limit) + " remaining", null, "moreRows") : ""}`
      : `<div class="empty">${icon(Wine)}<h2>${state.rows.length ? "No matches" : "Your shelf awaits"}</h2><p>${state.rows.length ? "Try another search or filter." : guest ? "No bottles on display." : "Start with a label, a barcode or a name."}</p>${guest ? "" : btn(state.rows.length ? "clear" : "Add bottle", state.rows.length ? "Clear filters" : "Add your first bottle", Plus, "primary")}</div>`);
  if (lab) observeCovers();
}
function insights(a) {
  const priced = (x, k) => x[k] != null && x[k] !== "";
  const paired = a.filter((x) => priced(x, "value") && priced(x, "price"));
  const estimate = a.filter((x) => priced(x, "value"));
  const cost = a.filter((x) => priced(x, "price"));
  const delta = sum(paired, "value") - sum(paired, "price");
  const percentage = sum(paired, "price")
    ? ((100 * delta) / sum(paired, "price")).toFixed(1) + "%"
    : "";
  const metrics = [
    [
      "Est. value",
      estimate.length ? money(sum(estimate, "value")) : "—",
      total(estimate) + " valued",
    ],
    [
      "Cost",
      cost.length ? money(sum(cost, "price")) : "—",
      total(cost) + " priced",
    ],
    [
      "Change",
      paired.length ? money(delta) : "—",
      percentage || "Both prices required",
    ],
    [
      "Opened",
      total(a.filter((x) => x.status === "Opened")),
      total(a) + " in stock",
    ],
  ];
  const groups = new Map();
  for (const item of a) {
    const name = item.category || "Other";
    groups.set(name, (groups.get(name) || 0) + qty(item));
  }
  const colors = [
    "#bb7437",
    "#587868",
    "#867096",
    "#ce9a4c",
    "#647285",
    "#8d4840",
  ];
  const list = [...groups].sort((l, r) => r[1] - l[1]);
  let start = 0;
  const slices = list.map(([, count], i) => {
    const stop = start + (count * 100) / (total(a) || 1);
    const slice = colors[i % colors.length] + " " + start + "% " + stop + "%";
    start = stop;
    return slice;
  });
  const top = estimate.sort((l, r) => +r.value - +l.value).slice(0, 5);
  return `<h1>Insights</h1><div class="panels metrics">${metrics.map(([title, value, note]) => `<section><small>${title}</small><h2>${value}</h2><span>${note}</span></section>`).join("")}</div>
 <p>In stock only. Change compares the ${total(paired)} bottles with both a cost and a valuation.</p>
 <div class="panels report"><section><h2>By spirit</h2>${list.length ? `<div class="breakdown"><div class="donut" style="background:conic-gradient(${slices.join(",")})"><span>${total(a)}<small>Bottles</small></span></div><div>${list.map(([title, n], i) => `<div class="legend"><i style="background:${colors[i % colors.length]}"></i>${esc(title)}<b>${n}</b></div>`).join("")}</div></div>` : "<p>Your breakdown appears when you add a bottle.</p>"}</section>
 <section><h2>Most valuable</h2>${top.map((x) => `<button class="rank" data-act="view:${state.rows.indexOf(x)}"><span>${esc(x.name)}<span class="track"><i style="width:${(100 * Number(x.value)) / (Number(top[0].value) || 1)}%"></i></span></span>${money(x.value)}</button>`).join("") || "<p>Enter an estimated value to see the ranking per bottle.</p>"}</section></div>
 <h2>Compare bottles</h2><div class="actions">${btn("compare", "Compare (" + comp.length + ")", Library)}</div>`;
}
const labels = {
  name: "Product name",
  brand: "Brand",
  mashBill: "Mash bill / ingredients",
  category: "Spirit category",
  type: "Spirit type",
  edition: "Edition / batch",
  age: "Age statement (years)",
  year: "Release year",
  proof: "Proof",
  abv: "Alcohol content (%)",
  size: "Bottle size (mL)",
  qty: "Quantity",
  distillery: "Distillery",
  country: "Country",
  region: "State / region",
  status: "Bottle status",
  price: "Purchase price ($)",
  value: "Estimated value ($)",
  date: "Purchase date",
  location: "Storage location",
  rating: "Personal rating",
  notes: "Personal notes",
  favorite: "Favorite",
  barcode: "Barcode",
  source: "Catalog source",
  tasting: "Tasting notes",
  custom: "Custom fields",
  valueSource: "Valuation source",
  confidence: "Confidence",
};
const statuses = ["Unopened", "Opened", "Finished", "Wishlist"];
const input = (k) =>
  field(
    k,
    labels[k],
    draft[k],
    ["age", "year", "proof", "abv", "size", "qty", "price", "value"].includes(k)
      ? "number"
      : k === "date"
        ? "date"
        : "text",
    {
      brand: gift
        ? 'maxlength="180" placeholder="From label or catalog"'
        : 'maxlength="180" placeholder="Optional"',
      name: 'required maxlength="180"',
      status: "required",

      barcode: 'inputmode="numeric"',
      abv: 'min="0" max="100" step="any"',
      qty: 'min="0" max="99999" required',
      price: 'min="0" step=".01"',
      value: 'min="0" step=".01"',
    }[k] || 'min="0" step="any"',
  );
const fields = (keys) => keys.split(" ").map(input).join("");
let stagedPhoto;
let scanRequest = 0,
  matches = [],
  references = [];
function edit(x) {
  stagedPhoto = null;
  draft = x || {
    id: crypto.randomUUID(),
    qty: 1,
    status: page === "Wishlist" ? "Wishlist" : "Unopened",
  };
  show(
    x && state.rows.some((r) => r.id === x.id) ? "Edit bottle" : "Add bottle",
    `<form id="editor">
 <div id="nextView" class="photoRoles" role="group" aria-label="Next photo"></div>
 <div class="capture">
 <label class="file primary">${icon(Camera)} Camera<input type="file" accept="image/*" capture="environment" id="camera"></label>
 <label class="file">${icon(PhotoIcon)} Photo library<input type="file" accept="image/*" id="photo" multiple></label>
 ${btn("camera", "Scan barcode", ScanBarcode)}
 <button type="button" class="manual">${icon(Plus)} Enter name</button></div>
 <p class="scan-note">${lab ? "Choose Cloudflare AI or scan offline. Select up to 3 views of one bottle. Nothing uploads automatically." : "Label reading stays on this device." + (gift ? " First use downloads the reader." : "")}</p>
 <div id="preview"></div>
 ${input("name")}${gift ? '<div id="label-help" class="label-help" aria-live="polite"></div>' : ""}${!gift && !x ? '<p class="ci-hint">A name is enough. Covert Intelligence checks for missing details after you save.</p>' : ""}<div id="matches"></div>
 <div class="coreFields">${fields("brand category status qty")}</div>
 <div class="pair codeRow">${input("barcode")}${btn("lookup", "Look up code", Search)}</div><p>Look up code sends only the barcode to Open Food Facts for details and a photo.</p>
 <details><summary>Spirit & release</summary><div class="pair">${fields("type distillery age year proof abv size edition country region")}</div>${input("mashBill")}${input("source")}</details>
 <details><summary>Purchase & valuation</summary><div class="pair">${fields("price date value valueSource")}${segments("confidence", "Confidence", ["Personal", "Low", "Medium", "High"], draft.confidence)}</div><p>Amounts per bottle in USD. Changes to your estimate are recorded automatically.</p><section class="priceSearch"><h3>Price references</h3>
 <p>Check Open Prices sends just the barcode. Review dated USD observations before adding one to history. Your estimate stays unchanged.</p>
 ${btn("prices", "Check Open Prices", Search)}
 <div id="quotes" aria-live="polite"></div>${gift ? '<div id="listing" aria-live="polite"></div>' : ""}</section><h3>Add a price observation</h3>${select("kind", "Price type", priceKinds.slice(1))}<div class="pair">${field("amount", "Amount ($)", "", "number", 'min="0" step=".01"')}${field("when", "Observed on", new Date().toISOString().slice(0, 10), "date")}</div>${field("origin", "Price source")}</details>
 <details><summary>Organization & notes</summary>${segments("rating", "Personal rating", ["", "1", "2", "3", "4", "5"], String(draft.rating || ""))}${fields("location tasting")}<label>Personal notes<textarea name="notes">${esc(draft.notes)}</textarea></label><label>Custom fields<textarea name="custom" placeholder="Shelf: A3">${esc(draft.custom)}</textarea></label></details>
 ${x ? "" : '<label class="check"><input type="checkbox" id="batch">Scan another after saving</label>'}<footer>${submit("Save bottle")}</footer></form>`,
  );
  selectedPhoto = 0;
  preview();
  $("#editor").elements.namedItem("name").oninput = (e) =>
    suggest(e.target.value);
  const form = $("#editor");
  if (
    x &&
    /^whisk(e)?y$/i.test(x.category) &&
    /\belmer\s+t\.?\s+lee\b/i.test(x.name)
  ) {
    const fix = document.createElement("button");
    fix.type = "button";
    fix.textContent = "Use Bourbon for Elmer T. Lee";
    fix.onclick = () => {
      form.elements.category.value = "Bourbon";
      fix.remove();
    };
    form.elements.category.parentNode.after(fix);
  }
  const choices = [...state.rows, ...reference, ...references];
  editorControls(
    form,
    [...choices.map((r) => r.brand), ...(__GIFT_MODE__ ? __BRANDS__ : [])],
    [...types, ...choices.map((r) => r.category)],
    [...statuses, ...state.rows.map((r) => r.status)],
  );
  let scanPanel;
  if (__GIFT_MODE__) {
    attachCatalog(form, !x, () => showPrices(form));
    form.addEventListener("gift:local-code", (e) => {
      suggest(e.detail);
      if (!matches.length && !$("#label-help").textContent)
        $("#label-help").textContent =
          "Code saved to draft. No local listing. Check the name or try Review photo.";
      showPrices(form);
    });
    if (__GIFT_MODE__ === "lab")
      scanPanel = import("./scan-lab.js")
        .then(({ practice }) => practice(form))
        .catch(() => null);
    form.addEventListener("gift:catalog-error", () => signal("catalog"));
    form.addEventListener("gift:lookup", (e) =>
      identify(e.detail, true).catch((err) => toast(err.message)),
    );
  }
  form.addEventListener("input", () => verifyDraftPhoto(form));
  form.addEventListener("gift:barcode", () => verifyDraftPhoto(form));
  let capture = 0;
  form.reviewPhotos = async () => {
    const ticket = ++capture;
    const snapshot = draft;
    const items = views(snapshot);
    const panel = await scanPanel;
    if (!items.length || !form.isConnected || ticket !== capture) return;
    const crop = panel ? await scanImages(items) : null;
    if (ticket !== capture || !form.isConnected || snapshot !== draft) return;
    form.dispatchEvent(new Event("gift:photo"));
    $("#matches").replaceChildren();
    if (panel && crop)
      panel(null, (text, png) => readLabel(false, png, text), {
        crop,
        items: items.length > 1 ? items : null,
      });
    else {
      const parts = [];
      for (const entry of items) {
        parts.push(
          await (gift ? readBottle(entry.photo) : recognize(entry.photo)),
        );
        if (ticket !== capture || !form.isConnected || snapshot !== draft)
          return;
      }
      await readLabel(false, undefined, mergeReadings(parts));
    }
  };
  form.elements.barcode.oninput = (e) => {
    suggest(e.target.value);
    showPrices(form);
  };
  form.elements.size.oninput = () => showPrices(form);
  chosen = null;
  form.elements.amount.oninput = () => {
    if (!form.elements.amount.value) chosen = null;
  };
  showPrices(form);
  for (const id of ["camera", "photo"])
    $("#" + id).onchange = async (e) => {
      const files = Array.from(e.target.files);
      if (!files.length) return;
      e.target.value = "";
      const prior = views(draft);
      if (files.length + prior.length > 3)
        return toast(
          "Choose up to " + (3 - prior.length) + " more photos of this bottle.",
        );
      if (form.dataset.preparing)
        return toast("Wait for the current photo to load.");
      const ticket = ++capture,
        before = draft;
      const role = form.querySelector(
        "#nextView [aria-pressed=true]",
      ).textContent;
      form.dataset.preparing = "yes";
      const note = form.querySelector(".scan-note");
      const message = note.textContent;
      form.dispatchEvent(new Event("gift:photo"));
      try {
        const items = [...prior];
        let c;
        for (const file of files) {
          note.textContent =
            "Preparing photo " +
            (items.length + 1) +
            " of " +
            (prior.length + files.length) +
            "…";
          const image = await createImageBitmap(file);
          try {
            if (!form.isConnected || ticket !== capture || draft !== before)
              return;
            const scale = Math.min(
              1,
              1440 / Math.max(image.width, image.height),
            );
            c = document.createElement("canvas");
            c.width = Math.max(1, Math.round(image.width * scale));
            c.height = Math.max(1, Math.round(image.height * scale));
            c.getContext("2d").drawImage(image, 0, 0, c.width, c.height);
          } finally {
            image.close();
          }
          const photo = compress(
            c,
            790000 - items.reduce((n, v) => n + v.photo.length, 0),
          );
          items.push({
            role: items.length === prior.length ? role : nextView(items),
            photo,
            credit: "",
          });
        }
        stream?.stop();
        scanRequest++;
        $("#matches").replaceChildren();
        draft = withViews(draft, items);
        selectedPhoto = items.length - 1;
        note.textContent = message;
        preview();
        if (items.length > 1) {
          if (!x && (lab || files.length > 1)) await form.reviewPhotos();
          else toast("Photo added. Save to keep it or review all photos.");
          return;
        }
        const photo = draft.photo;
        const active = () =>
          form.isConnected && capture === ticket && draft.photo === photo;
        if (scanPanel) {
          const analyze = await scanPanel;
          if (!active()) return;
          if (analyze) {
            analyze(
              c,
              (text, crop) => readLabel(false, crop, text),
              null,
              photo,
            );
            return;
          }
          form.querySelector(".scan-note").textContent =
            "Live scanner unavailable. Reading offline only. Nothing sent.";
        }
        try {
          const reader = await barcodeReader();
          if (!active()) return;
          const code = (await reader.decodeFromCanvas(c)).getText();
          if (!active()) return;
          if (!validCode(code)) throw Error();
          await identify(code);
          if (
            gift &&
            active() &&
            !matches.length &&
            !form.elements.namedItem("name").value
          )
            await readLabel();
        } catch {
          if (active()) await readLabel();
        }
      } catch (err) {
        toast(
          err.message?.startsWith("Photo too large")
            ? err.message
            : "Choose a supported photo.",
        );
      } finally {
        if (note.textContent.startsWith("Preparing photo"))
          note.textContent = message;
        delete form.dataset.preparing;
      }
    };
}
async function barcodeReader() {
  const { BrowserMultiFormatReader } = await import("@zxing/browser");
  return new BrowserMultiFormatReader();
}
function verifyDraftPhoto(form) {
  if (!stagedPhoto) return;
  if (draft.photo !== stagedPhoto.photo) {
    stagedPhoto = null;
    return;
  }
  if (compatiblePhoto(Object.fromEntries(new FormData(form)), stagedPhoto))
    return;
  draft = withViews(draft, views(draft).slice(1));
  stagedPhoto = null;
  preview();
}
async function identify(code, external = false) {
  const form = $("#editor");
  if (!form) return;
  code = code.trim();
  const prior = form.elements.barcode.value.trim();
  if (
    gift &&
    prior &&
    prior !== code &&
    !sameCode(prior, code) &&
    !confirm("The scanned barcode differs. Replace the entered code?")
  )
    return;
  form.elements.barcode.value = code;
  if (gift) form.dispatchEvent(new Event("gift:barcode"));
  showPrices(form);
  suggest(code);
  if (matches.length && !external && !prefs.external) return;
  if (!external && !prefs.external) {
    $("#matches").innerHTML =
      "<p>No local match. Try Look up code, scan the label or type the name below.</p>";
    return;
  }
  if (!validCode(code))
    throw Error("Check the barcode digits or enter bottle details manually.");
  const request = ++scanRequest;
  const current = () =>
    request === scanRequest &&
    form.isConnected &&
    form.elements.barcode.value === code &&
    form === document.querySelector("#editor");
  $("#matches").innerHTML = '<p role="status">Checking Open Food Facts…</p>';
  try {
    const result = await lookup(code);
    if (!current()) return;
    const size = form.elements.size.value;
    if (size && result.size && Number(size) !== Number(result.size))
      throw Error("Check the bottle size. It differs from the online listing.");
    suggest(code, result);
    if (
      gift &&
      !draft.photo &&
      form.dataset.photoRemoved !== "yes" &&
      result.reviewedImage &&
      compatiblePhoto(Object.fromEntries(new FormData(form)), result)
    ) {
      stagedPhoto = result;
      draft = { ...draft, photo: result.photo, photoCredit: result.source };
      preview();
      $("#preview").insertAdjacentHTML(
        "beforeend",
        "<p>Catalog photo added to draft. Check the bottle before saving.</p>",
      );
    }
  } catch (e) {
    if (!current()) return;
    suggest(code);
    $("#matches").insertAdjacentHTML(
      "afterbegin",
      '<p role="status">' +
        esc(
          e.name === "Error" ? e.message : "Unable to reach Open Food Facts.",
        ) +
        " " +
        (matches.length
          ? "Review local results below."
          : "Try a label photo or enter details manually.") +
        "</p>",
    );
  }
}
async function readLabel(standard = false, crop, priorText) {
  const form = $("#editor"),
    photo = draft.photo;
  const zone = $("#matches");
  if (!photo) return;
  const current = ++scanRequest;
  zone.innerHTML = '<p role="status">Reading label on this device…</p>';
  try {
    const text =
      priorText ??
      (gift
        ? await readBottle(crop || photo, standard)
        : await recognize(crop || photo));
    if (!form.isConnected || draft.photo !== photo || current !== scanRequest)
      return;
    const hints = labelHints(text);
    if (__GIFT_MODE__) {
      // Keep exact personal and imported references available alongside
      // catalog review. Do not send any private rows into the worker.
      const normalized = " " + normalize(text).trim() + " ";
      const custom = [...state.rows, ...references].filter(
        (r) =>
          r.name &&
          normalized.includes(" " + normalize(r.name).trim() + " ") &&
          ["age", "abv", "proof", "size"].every(
            (k) => !r[k] || !hints[k] || +r[k] === +hints[k],
          ),
      );
      matches = suggestions(custom, text);
      zone.innerHTML = `<details><summary>Review label text</summary><label>Correct the words read on this device<textarea id="label-text" maxlength="600">${esc(text)}</textarea></label><p></p><button type="button" id="rematch">Search corrected text</button><button type="button" id="retry-reader">Try standard reader</button></details>`;
      if (matches.length)
        zone.insertAdjacentHTML(
          "beforeend",
          matches
            .map((m, i) => btn("pick:" + i, "Saved label · " + m.name, Plus))
            .join(""),
        );
      const input = zone.querySelector("#label-text");
      const corrections = document.createElement("div");
      input.closest("label").after(corrections);
      const showCorrections = () => {
        corrections.replaceChildren();
        const edits = labelCorrections(input.value);
        const details = zone.querySelector("details");
        if (edits.length) details.open = true;
        for (const edit of edits) {
          const button = document.createElement("button");
          button.type = "button";
          button.textContent =
            "If printed, change " + edit.original + " to " + edit.replacement;
          button.onclick = () => {
            input.value = edit.corrected;
            showCorrections();
            input.focus();
          };
          corrections.append(button);
        }
        zone.querySelector("details p").textContent = Object.entries(
          labelHints(input.value),
        )
          .map(([k, v]) => labels[k] + " " + v)
          .join(" · ");
      };
      input.oninput = showCorrections;
      showCorrections();
      $("#retry-reader").onclick = () => readLabel(true, crop);
      $("#rematch").onclick = () => {
        const corrected = $("#label-text").value.trim();
        if (!corrected) return toast("Enter the brand and expression first.");
        matches = [];
        zone.querySelectorAll("[data-act]").forEach((b) => b.remove());
        zone.querySelector("details").open = false;
        zone.querySelector("details p").textContent = "";
        form.dispatchEvent(
          new CustomEvent("gift:label", { detail: corrected }),
        );
      };
      if (!text.trim()) {
        zone.insertAdjacentHTML(
          "afterbegin",
          "<p>Try a closer photo in even light, or type the name.</p>",
        );
        return;
      }
      form.dispatchEvent(new CustomEvent("gift:label", { detail: text }));
      return;
    }
    suggest(text);
    if (matches.length) matches = matches.map((m) => ({ ...hints, ...m }));
    if (!matches.length && Object.keys(hints).length) {
      matches = [hints];
      zone.innerHTML = btn("pick:0", "Use label details", Plus);
    }
    const hint = Object.entries(hints)
      .map(([key, value]) => labels[key] + " " + value)
      .join(" · ");
    zone.insertAdjacentHTML(
      "beforeend",
      `<p>${esc(hint)}</p><details><summary>Label text</summary><p>${esc(text || "No text found.")}</p></details>`,
    );
    if (!matches.length)
      zone.insertAdjacentHTML(
        "afterbegin",
        "<p>No match. Type the brand and name, or try a closer photo.</p>",
      );
  } catch {
    if (gift) signal("ocr");
    if (form.isConnected && draft.photo === photo && current === scanRequest)
      zone.innerHTML =
        "<p>Unable to read this label. Enter a name or try a well-lit photo.</p>";
  }
}

let selectedPhoto = 0;
function gallery(items, edit) {
  return (
    '<div class="photoStrip">' +
    items
      .map(
        (v, i) =>
          `<button type="button" data-act="${edit ? "selectPhoto" : "viewPhoto"}:${i}" aria-pressed="${i === (edit ? selectedPhoto : 0)}"><img src="${esc(v.photo)}" alt=""><span>${esc(v.role)}${!i ? " · Main" : ""}</span></button>`,
      )
      .join("") +
    "</div>"
  );
}
function preview() {
  const items = views(draft);
  selectedPhoto = Math.max(0, Math.min(selectedPhoto, items.length - 1));
  const chosen = items[selectedPhoto];
  $("#nextView").innerHTML =
    items.length < 3
      ? "<small>Next photo</small>" +
        roles
          .map(
            (r) =>
              `<button type="button" aria-pressed="${r === nextView(items)}" data-act="photoRole:${r}">${r}</button>`,
          )
          .join("")
      : "<small>3 of 3 photos · Remove one to add another</small>";
  for (const id of ["camera", "photo"])
    $("#" + id).disabled = items.length >= 3;

  $("#preview").innerHTML = draft.photo
    ? `${gallery(items, true)}<details class="photoNames"><summary>Photo label · ${esc(chosen.role)}</summary><div class="photoRoles">${roles.map((r) => btn("viewRole:" + r, r, null, r === chosen.role ? "selected" : "")).join("")}</div></details><div class="photoTools">${items.length > 1 ? btn("reviewPhotos", "Review all photos", null, "primary") : lab ? btn("reviewPhotos", "Review photo") : ""}${selectedPhoto ? btn("mainPhoto", "Make main") : ""}${btn("ocr", lab ? "Read offline" : "Read label")}${btn("rotatePhoto", "Rotate photo", RotateCw, "", true)}${btn("removePhoto", "Remove", X, "", true)}</div>`
    : "";
  if (__GIFT_MODE__ && draft.photo) {
    labelFocus(
      $("#preview"),
      chosen.photo,
      (crop) => {
        const form = $("#editor");
        form.dispatchEvent(new Event("gift:photo"));
        if (lab && form.scanCrop) {
          form.scanCrop(crop);
          return;
        }
        readLabel(false, crop);
        $("#matches").scrollIntoView({ block: "center" });
      },
      lab && $("#editor").scanCrop ? 650 : 1100,
    );
  }
}
function suggest(q, external) {
  scanRequest++;
  const age = gift ? labelHints(q).age : null;
  const local = suggestions(
    [
      ...references.filter((row) => !row.shelf),
      ...state.rows,
      ...reference,
      ...(lab && validCode(q)
        ? offCodes.products
            .filter((x) => sameCode(q, x.barcode))
            .map((x) => ({
              ...x,
              source: "Open Food Facts · ODbL · community listing · verify",
            }))
        : []),
      ...references.filter((row) => row.shelf),
    ],
    q,
  ).filter(
    (item) =>
      !age || Number(item.age || labelHints(item.name).age) === Number(age),
  );
  matches = external ? [...local, external] : local;
  $("#matches").innerHTML = matches.length
    ? `<p>Review the label · tap a match to fill</p>${matches
        .map((x, i) => {
          const title = [
            x.name || x.brand,
            x.size && x.size + " mL",
            x.abv && x.abv + "% ABV",
          ]
            .filter(Boolean)
            .join(" · ");
          const info =
            x === external
              ? "Open Food Facts"
              : x.source || x.brand || "Your collection";
          return `<div class="suggestion">${x.photo ? art(x) : ""}<div>${btn("pick:" + i, title, Plus)}<span>${esc(info)}</span>
       ${x === external && x.photo ? btn("usePhoto:" + i, "Use photo only", Camera, "link") : ""}</div></div>`;
        })
        .join("")}`
    : "";
}
let offered = [],
  chosen = null;
function showPrices(form, online = [], message = "") {
  const { barcode, size } = form.elements;
  const code = barcode.value.trim();
  const local = localPrice(code, size.value);
  const imported =
    validCode(code) &&
    references.find(
      (r) =>
        r.shelf &&
        sameCode(r.barcode, code) &&
        (!size.value || Number(r.size) === Number(size.value)),
    );
  const importedPrice = imported?.shelf && {
    ...imported.shelf,
    bottleSize: imported.size,
  };
  offered = [importedPrice, local, ...online]
    .filter(Boolean)
    .filter(
      (item, i, all) =>
        all.findIndex(
          (q) =>
            q.kind === item.kind &&
            q.date === item.date &&
            q.amount === item.amount &&
            (q.kind === "Historical shelf price" || q.source === item.source),
        ) === i,
    )
    .sort((a, b) => b.date.localeCompare(a.date));
  $("#quotes").innerHTML =
    (message ? "<p>" + esc(message) + "</p>" : "") +
    offered
      .slice(0, 6)
      .map(
        (q, i) =>
          `<div class="priceOption">${btn("usePrice:" + i, money(q.amount) + " · " + q.kind, Plus)}<span>${esc(q.date)} · USD · ${esc(q.source)} · Low confidence</span></div>`,
      )
      .join("");
}
async function searchPrices() {
  const form = $("#editor"),
    code = form.elements.barcode.value.trim(),
    size = form.elements.size.value;
  if (!validCode(code)) throw Error("Enter a valid barcode to check prices.");
  if (
    size &&
    [...reference, ...references].some(
      (r) =>
        r.size && sameCode(r.barcode, code) && Number(r.size) !== Number(size),
    )
  )
    throw Error(
      "Check the size. This barcode is listed for a different bottle size.",
    );
  const current = () =>
    form.isConnected &&
    code === form.elements.barcode.value.trim() &&
    size === form.elements.size.value;
  showPrices(form, [], "Checking Open Prices…");
  try {
    const rows = await quotes(openPrices, code);
    if (current())
      showPrices(
        form,
        rows,
        rows.length
          ? "Community observations · confirm size and location."
          : "No qualifying USD observations found.",
      );
  } catch {
    if (current())
      showPrices(
        form,
        [],
        "Open Prices is unavailable. You can add a price manually.",
      );
  }
}
async function scan() {
  if (!navigator.mediaDevices?.getUserMedia)
    return toast("Camera unavailable. Upload a photo or enter the code.");
  const el = $("#preview");
  el.innerHTML =
    "<video muted playsinline></video>" + btn("stop", "Stop scanning");
  try {
    const reader = await barcodeReader();
    const video = el.querySelector("video");
    if (!el.isConnected || !video || document.hidden) return;
    const controls = await reader.decodeFromConstraints(
      { video: { facingMode: { ideal: "environment" } } },
      video,
      (result, err, ctl) => {
        if (result && validCode(result.getText())) {
          ctl.stop();
          if (!el.isConnected) return;
          const code = result.getText();
          preview();
          identify(code).catch((e) => toast(e.message));
        }
      },
    );
    if (document.hidden || !el.isConnected || !el.querySelector("video"))
      controls.stop();
    else stream = controls;
  } catch {
    if (el.isConnected) preview();
    toast("Allow camera access or upload a photo.");
  }
}
function history(x) {
  const a = [...(x.history || [])].sort((a, b) =>
    String(a.date).localeCompare(String(b.date)),
  );
  if (!a.length) return "";
  const max = Math.max(1, ...a.map((h) => h.amount));
  return (
    "<h3>Price history · USD</h3>" +
    a
      .map(
        (h) =>
          `<div class="quote"><b>${esc(h.kind)}</b><b>${money(h.amount)}</b><span class="track"><i style="width:${(100 * h.amount) / max}%"></i></span><p>${esc(h.date)} · ${esc(h.source)}</p></div>`,
      )
      .join("")
  );
}
const detail = (x) =>
  `<div class="detail">${art(x)}<div class="specs">${[
    ["category", "Spirit", ""],
    ["proof", "Proof", ""],
    ["abv", "ABV", "%"],
    ["size", "Size", " mL"],
  ]
    .filter(([k]) => x[k] != null && x[k] !== "")
    .map(
      ([k, label, suffix]) =>
        `<div><small>${label}</small><b>${esc(x[k])}${suffix}</b></div>`,
    )
    .join("")}</div><dl>${Object.entries(labels)
    .filter(
      ([k]) =>
        x[k] !== "" &&
        x[k] != null &&
        !["name", "favorite", "category", "proof", "abv", "size"].includes(k),
    )
    .map(([k, l]) => `<dt>${l}</dt><dd>${esc(x[k])}</dd>`)
    .join(
      "",
    )}</dl>${guest && x.photo && x.photoCredit ? `<p class="credit">${esc(x.photoCredit)}</p>` : ""}${history(x)}</div>`;
async function view(i) {
  const row = state.rows[i];
  const x = lab ? await unpack(row) : row;
  if (state.rows[i] !== row) return;
  show(
    x.name,
    `${guest ? "" : `<div class="actions">${btn("edit:" + i, "Edit", null, "primary")}${btn("increase:" + i, inStock(x) ? "+1" : x.status === "Wishlist" ? "Acquire" : "Restock")}${inStock(x) ? btn("decrease:" + i, "−1") : ""}${btn("toggle:" + i, comp.includes(x.id) ? "Unpin" : "Compare")}</div>`}${canResearch() ? ci.link(i) : ""}${detail(x)}${gift && !guest ? '<section id="market"></section>' : ""}${guest ? "" : btn("delete:" + i, "Delete bottle", X, "danger")}`,
  );
  if (!guest && x.photo) {
    const image = $(".detail > img");
    image.outerHTML = `<section id="gallery" data-row="${i}"><img class="fullPhoto" alt="${esc(x.photoRole || "Front")}" src="${esc(x.photo)}">${gallery(views(x), false)}<p class="credit">${esc(x.photoCredit || "")}</p></section>`;
  }
  if (__GIFT_MODE__ && !guest) {
    const root = $("#market");
    const info = research.read(state.me, x);
    mountMarket(root, x, info, undefined, prefs.hideValue ? [] : state.rows);
    if (__GIFT_MODE__ === "lab" && x.id === "practice")
      import("./scan-lab.js").then(({ examples }) => {
        if (root?.isConnected) {
          root.replaceChildren();
          mountMarket(root, x, info, examples(x));
        }
      });
    if (!x.photo && compatiblePhoto(x, info?.item)) {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = "Review catalog photo";
      b.onclick = () => {
        edit(x);
        suggest(x.barcode, info.item);
      };
      root.before(b);
    }
  }
}
function settings() {
  const mine = state.owner === state.me;
  const start = `<h1>Settings</h1><label class="search settingsSearch">${icon(Search)}<input type="search" id="settings-search" aria-label="Find a setting" placeholder="Find a setting"></label><div class="panels"><section><h2>Display</h2>${segments("mode", "Appearance", themes, prefs.mode || "System")}<button type="button" class="valueSwitch" role="switch" aria-label="Hide card values" aria-checked="${!!prefs.hideValue}" data-act="values">Hide card values <span>${prefs.hideValue ? "On" : "Off"}</span></button></section>`;

  if (lab)
    navigator.storage
      ?.estimate?.()
      .then(({ quota, usage }) => {
        const line = $("#diskBudget");
        if (line && Number.isFinite(quota - usage))
          line.textContent =
            "Browser estimate · " +
            (Math.max(0, quota - usage) / 1e9).toFixed(1) +
            " GB free. Keep a private backup.";
      })
      .catch(() => {});
  if (lab)
    return `${start}<section><h2>Scan & privacy</h2><p>Camera and Photo library read labels on your device. Live Gemma sends the displayed views only with your permission. The private server can also receive the device text. Sample scans replay previous results. Barcode suggestions may use community listings from <a href="https://world.openfoodfacts.org/data" rel="noreferrer" target="_blank">Open Food Facts contributors · ODbL</a>. Check the size and expression.</p></section><section><h2>Device collection</h2><p>${state.device ? "Saved in this browser on this device. Clearing site data or browser eviction can erase it. Keep a private JSON backup." : "Test bottles stay in this tab. Reloading clears the collection unless you keep a copy on this device."}</p><p>${(bytesOf(state.rows) / 1000000).toFixed(1)} of 1,900 MB app limit · No cloud sync</p><p id="diskBudget">Available space depends on this browser.</p>${state.device ? btn("forgetLab", "Remove device copy") : btn("keepLab", "Keep on this device", null, "primary")}</section><section><h2>Private backup</h2><p>JSON preserves photos and history. Excel includes a photo sheet. Use JSON above 31 MB. Restore replaces this collection. Add new bottles imports only missing IDs from another device. Keep backup files private.</p><div class="actions">${btn("backup", "Backup JSON")}${btn("excel", "Export Excel")}<label class="file">Restore<input type="file" id="restore" accept=".xlsx,.json"></label><label class="file">Add new bottles<input type="file" id="mergeLab" accept=".json"></label></div></section><section><h2>Price references</h2><p>Sample Reserve uses fictional prices. Other bottles may have dated retail references. Check the source, date and size before using an estimate.</p></section></div>`;
  return `${start}<section><h2>Account</h2><p>${esc(state.email || state.me)}</p>${btn("logout", "Sign out")} ${__FIREBASE__ ? "" : btn("recovery", "Recovery code")}${gift ? "" : select("vault", "Current vault", [state.me, ...state.owners], state.owner)}</section>
 ${gift ? '<section class="install"><h2>Keep Covert Social close</h2><p>On iPhone, open this site in Safari, tap Share, then Add to Home Screen. Choose Open as Web App if offered.</p><p>Enable offline access below only on a private device. Keep a backup before clearing browser data.</p></section>' : ""}
 <section><h2>Local catalog</h2>${gift ? "<p>Name and photo matching checks 12,473 spirits on this device. Confirm the label, size and release. Prices are dated references.</p>" + ci.attribution : !__FIREBASE__ ? "<p>Save a name to search 12,473 spirits on the private server. Review possible matches in Covert Intelligence.</p>" + ci.attribution : ""}<p>Includes 36 checked 750 mL references and historical Michigan shelf prices. Optional automatic lookup sends scanned barcodes to Open Food Facts for details and photos. Open Prices runs only when you request it. Label photos stay on this device until saved.</p>${gift && mine ? `<h3>Automatic checks</h3><p>While this tab is active, check up to 16 exact bottle barcodes with Open Prices and Open Food Facts for recent retail observations and missing photos. Results appear for review and expire after 15 minutes. Nothing is saved automatically.</p>${btn("checkCatalogTab", research.active(state.me) ? "Stop background checks" : "Enable checks in this tab")}` : ""}${btn("external", prefs.external ? "Turn off automatic lookup" : "Enable automatic lookup")}<p>${references.length} products. Search by name or barcode when adding a bottle. Import only licensed, non-sensitive reference data. This browser retains it until cleared.</p><div class="actions"><label class="file">Import catalog<input hidden id="catalog" type="file" accept=".json,.csv,.txt"></label>${references.length ? btn("forgetCatalog", "Clear catalog") : ""}</div><p>Use JSON or CSV with name, brand and source. A CSV with “Whisky Name” imports names only. Michigan price books (.txt, 194 columns) add unambiguous codes and dated shelf prices. Confirm the brand on the label. Import replaces this device’s catalog.</p></section>
 ${gift ? `<section><h2>Device diagnostics</h2><p>Errors in this tab only. Nothing is sent or saved.</p><p>Label reader ${counts.ocr} · Catalog ${counts.catalog} · Images ${counts.image} · Interface ${counts.ui}</p></section>` : ""}
 <section><h2>Data & backup</h2><p>Backups include photos and history. Keep them private. Excel includes a photo data sheet. Keep both sheets for restore.</p><div class="actions">${btn("backup", "Backup JSON", Download)}${btn("excel", "Export Excel", Download)}<label class="file">Restore JSON or import Excel<input id="restore" type="file" hidden accept=".json,.xlsx"></label></div>
 ${mine ? `<p>Edit offline on this private device. Your unencrypted copy syncs on reconnect. Sync before signing out.</p>${btn("trust", prefs.trusted === state.me ? "Remove offline copy" : "Enable offline access")}` : ""}</section>
 <section><h2>Shared collections</h2>${gift && !mine ? "<p>You manage this collection. Only its owner can invite or remove managers.</p>" : gift && state.rows.length ? "<p>Joining another collection requires an empty, unlinked personal collection.</p>" : `<form id="join">${field("code", "Manager invitation code", "", "text", "required")}${submit("Join collection")}</form>`}
 ${mine ? `<p>Managers can read, export and edit the entire collection. Single-use invitations expire in ${gift ? "seven days. Each code works independently." : "24 hours."} ${__FIREBASE__ && !gift ? "New invitations replace previous unused codes." : ""}</p>${btn("invite", "Invite manager", Plus)}` : ""}</section>
 ${mine || gift ? `<section><h2>Guest showcase</h2><p>Anyone with the link can view bottle details ${gift ? "until you revoke it. Publishing updates the existing link." : "for 30 days."} ${__FIREBASE__ && !gift ? "Publishing replaces the previous snapshot and link." : ""} Choose extra fields to share. Photos may reveal private details.</p><form id="guest">${["photo", "price", "value", "notes", "qty", "finished"].map((k) => `<label class="check"><input type="checkbox" name="${k}">${labels[k] || k}</label>`).join("")}${submit("Create guest link")}</form></section><section><h2>Access</h2>${state.links.map((x) => `<div class="row">${esc(x.member || x.kind + " · " + x.id.slice(0, 6))}${gift && x.kind === "guest" ? btn("guestLink:" + x.id.slice(6), "View link", Share2) : ""}${btn("revoke:" + x.id, "Revoke")}</div>`).join("") || "<p>No active sharing.</p>"}</section>` : ""}</div>`;
}

const replace = (i, x) => save(state.rows.map((r, j) => (i === j ? x : r)));
async function link(kind, options) {
  const { code } = await api("link", { kind, options, owner: state.owner });
  await load(state.owner);
  return showLink(kind, code);
}
async function showLink(kind, code) {
  const { default: qr } = await import("qrcode");
  const url = gift
    ? new URL(
        kind === "guest" ? "./guest.html#" + code : "./#invite=" + code,
        location.href,
      ).href
    : location.origin + "/#" + kind + "=" + code;
  show(
    kind === "guest" ? "Guest link" : "Manager invitation",
    `<img class="qr" alt="Sharing QR code" src="${await qr.toDataURL(url)}"><p>${gift && kind === "guest" ? "This link stays the same until revoked." : "Save this now. The code is shown only once."}</p><textarea readonly aria-label="Sharing link">${url}</textarea>${btn("copy", "Copy link", Share2)}<p>Code · ${code}</p>`,
  );
}
async function formSubmit(id, v) {
  if (id === "askForm" && canResearch()) return ci.send(v.question);
  if (id === "recovery") {
    const { code } = await api("recovery", v);
    show(
      "Save your recovery code",
      `<p>Store it securely. It works once, expires in one year and will not be shown again.</p><textarea aria-label="Recovery code" readonly>${esc(code)}</textarea>`,
    );
    return;
  }
  if ((state.pending && ["guest", "join"].includes(id)) || review)
    throw Error("Sync your changes first.");
  if (["login", "register", "reset"].includes(id)) {
    if (!(__FIREBASE__ && id === "reset") && !validPassword(v.password))
      throw Error(
        `Use a password with ${passwordMin}–${passwordMax} characters.`,
      );
    await api(id, v);
    if (__FIREBASE__ && id === "reset") {
      auth("login");
      toast("If the account exists, check for a reset link.");
      return;
    }
    await load();
    toast("Signed in");
    if (location.hash.startsWith("#invite=")) invitePrompt();
  } else if (id === "editor") {
    if ($("#editor").dataset.preparing)
      throw Error("Wait for the photo to finish loading.");
    const { kind, amount, origin, when, ...values } = v;
    verifyDraftPhoto($("#editor"));
    const x = {
      ...draft,
      ...values,
      brand: v.brand.trim(),
      name: v.name.trim(),
      status: v.status.trim(),
      history: [...(draft.history || [])],
    };
    if (x.photo && new Blob([JSON.stringify(x)]).size > 850000)
      throw Error(
        "Bottle exceeds the sync limit. Remove a photo or reduce notes before saving.",
      );
    if (gift && !x.brand) {
      $("#editor").elements.brand.focus();
      throw Error("Choose a matching label or enter the brand before saving.");
    }
    if (
      !x.category &&
      /\belmer\s+t\.?\s+lee\b/i.test(x.name) &&
      !/\b(?:liqueur|cocktail|rum|gin|tequila|vodka|rye)\b/i.test(x.name)
    )
      x.category = "Bourbon";
    if (!x.name || !x.status) throw Error("Name and status are required.");
    if (x.status === "Finished") x.qty = "0";
    else if (+x.qty === 0) x.qty = "1";
    if (amount !== "") {
      if (!origin.trim() || !when)
        throw Error("Add a price source and observation date.");
      if (
        chosen &&
        ((chosen.name && chosen.name !== x.name) ||
          !sameCode(chosen.code, x.barcode.trim()) ||
          (chosen.size && Number(chosen.size) !== Number(x.size)))
      )
        throw Error(
          "Bottle details changed. Clear the amount or select the price again.",
        );
      if (
        x.history.some(
          (q) =>
            q.kind === kind &&
            q.date === when &&
            q.source === origin &&
            q.amount === +amount,
        )
      )
        throw Error("This price is already in the bottle history.");
      x.history.push({ kind, amount: +amount, source: origin, date: when });
    }
    if (
      x.value !== "" &&
      (String(draft.value) !== x.value || draft.valueSource !== x.valueSource)
    )
      x.history.push({
        kind: "Personal estimate",
        amount: +x.value,
        source: x.valueSource || "Manual",
        date: new Date().toISOString().slice(0, 10),
      });
    const i = state.rows.findIndex((y) => x.id === y.id);
    if (
      i < 0 &&
      state.rows.some(
        (y) =>
          (x.barcode &&
            (y.barcode === x.barcode || sameCode(y.barcode, x.barcode))) ||
          normalize(y.name) === normalize(x.name),
      ) &&
      !confirm("Possible duplicate. Save another entry?")
    )
      return;
    if (i < 0) {
      clearFilters();
      page = x.status === "Wishlist" ? "Wishlist" : "Collection";
      if (x.status === "Finished") tab = "Finished";
      const again = $("#batch")?.checked;
      await save([...state.rows, x]);
      if (again && !review && state.rows.some((y) => y.id === x.id)) {
        edit();
        $("#batch").checked = true;
        if (!lab) await scan();
      }
    } else await replace(i, x);
  } else if (id === "filterForm") {
    category = v.category;
    order = v.order;
    locationFilter = v.location || "";
    min = v.min || "";
    close();
    render();
  } else if (id === "guest")
    await link(
      "guest",
      Object.fromEntries(Object.keys(v).map((k) => [k, true])),
    );
  else if (id === "join") {
    const { owner } = await api("join", {
      code: v.code.trim().split("=").pop().toLowerCase(),
      ...(gift ? { local: state.rows } : {}),
    });
    close();
    historyClear();
    page = "Collection";
    clearFilters();
    await load(owner);
    toast("Collection joined");
  }
}
function historyClear() {
  window.history.replaceState(null, "", gift ? "./" : "/");
}
function invitePrompt() {
  show(
    "Join shared collection",
    `<form id="join">${field("code", "Invitation code", location.hash.slice(8))}${submit("Accept invitation")}</form>`,
  );
}
function clearFilters() {
  query = locationFilter = min = "";
  tab = "In stock";
  category = "All spirits";
  order = "Recently added";
}
function backup(records = state.rows, prefix = "covert-") {
  const a = document.createElement("a");
  a.download = prefix + new Date().toISOString().slice(0, 10) + ".json";
  a.href = URL.createObjectURL(archive(records));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
async function restore(file, merge = false) {
  if (!file) return;
  if (file.size > 31000000 && (!lab || !/\.json$/i.test(file.name)))
    throw Error(
      lab
        ? "Use a JSON backup for larger device collections."
        : "File exceeds the 31 MB limit.",
    );
  const excel = /\.xlsx$/i.test(file.name);
  let rows = [];
  if (excel) {
    const { default: readBook } = await import("read-excel-file/browser");
    const sheets = await readBook(file),
      photos = unpackPhotos(sheets);
    for (const { data } of sheets) {
      if (data[0]?.[0] === "Covert photos 1") continue;
      const [header, ...records] = data;
      if (!header) continue;
      for (const row of records) {
        const x = Object.fromEntries(
          Object.entries(labels).map(([k, v]) => [
            k,
            String(row[header.indexOf(v)] ?? ""),
          ]),
        );
        if (row.some((v) => v != null && String(v).trim()) && !x.name.trim())
          throw Error("A populated row is missing its product name.");
        if (x.name.trim())
          rows.push(
            photos.attach(
              {
                ...x,
                id: crypto.randomUUID(),
                favorite: /^(true|yes|1)$/i.test(x.favorite),
                qty: x.qty || "1",
                status: x.status || "Unopened",
              },
              header,
              row,
            ),
          );
      }
    }
    photos.finish();
    if (!rows.length) throw Error("Use an exported Excel template.");
  } else rows = await readArchive(file, lab);
  if (!Array.isArray(rows)) throw Error("Expected a JSON collection array.");
  if (merge) {
    if (excel || !validInventory(rows))
      throw Error("Select a valid JSON backup.");
    const ids = new Map(state.rows.map((r) => [r.id, r]));
    const added = rows.filter((r) => !ids.has(r.id));
    const overlaps = rows.length - added.length;
    if (!added.length)
      return toast("No new bottle IDs. Existing records kept.");
    if (
      confirm(
        "Add " +
          added.length +
          " new bottles? " +
          overlaps +
          " existing IDs will stay unchanged. This does not transfer edits or deletions.",
      )
    )
      await save([...state.rows, ...added]);
    return;
  }
  if (
    confirm(
      (excel ? "Append " : "Replace this entire collection with ") +
        rows.length +
        " records? Back up current data first.",
    )
  )
    await save(excel ? [...state.rows, ...rows] : rows);
}
async function act(key) {
  const [a, ...args] = key.split(":"),
    id = args.join(":"),
    i = Number(id),
    x = state.rows?.[i];
  if (gift && !guest && (a === "unlinked" || a === "legacy")) {
    const rows = await api(a, { owner: state.owner });
    if (!rows)
      throw Error("Device inventory changed. Reload before continuing.");
    return backup(rows, "covert-1.3-device-");
  }
  if (a === "localChoice" || a === "cloudChoice") {
    const c = review.conflicts.find((x) => !review.decisions.has(x.id));
    review.decisions.set(c.id, a === "localChoice" ? "local" : "remote");
    if (review.conflicts.some((x) => !review.decisions.has(x.id)))
      return conflictDialog();
    close();
    const current = review;
    return synchronize(current.pending, current.remote);
  }
  if (
    review &&
    !["close", "refresh", "backup", "Settings", "Collection", "view"].includes(
      a,
    )
  )
    throw Error("Review your changes first.");
  if (state.pending && ["logout", "trust", "invite"].includes(a))
    throw Error("Sync your changes first.");
  if (
    [
      "ask",
      "research",
      "researchRefresh",
      "prompt",
      "inspect",
      "updateResearch",
      "go",
      "choose",
      "dismissResearch",
      "retryResearch",
      "onlineResearch",
      "priceWatch",
      "stopPriceWatch",
    ].includes(a)
  ) {
    if (!canResearch()) throw Error("Reconnect to your own collection first.");
    return ci.action(a, id);
  }
  if (a === "recovery")
    return show(
      "Emergency access",
      `<form id="recovery"><p>Save a single-use code in your password manager. Creating a new code invalidates your previous code.</p>${field("password", "Current password", "", "password", `required minlength="${passwordMin}" maxlength="${passwordMax}" autocomplete="current-password"`)}${submit("Create recovery code")}</form>`,
    );
  if (a === "close") return close();
  if (a === "retry") return location.reload();
  if (a === "eye") {
    const p = $("[name=password]");
    p.type = p.type === "password" ? "text" : "password";
    $("[data-act=eye]").outerHTML = btn(
      "eye",
      p.type === "text" ? "Hide password" : "Show password",
      p.type === "text" ? EyeOff : Eye,
      "",
      true,
    );
    return;
  }
  if (["register", "login", "reset"].includes(a)) return auth(a);
  if (a === "refresh") {
    const synced = await load(state.owner);
    if (synced === undefined) toast("Up to date");
    return;
  }
  if (
    a === "checkCatalogTab" &&
    gift &&
    !guest &&
    state.me &&
    state.me === state.owner
  ) {
    if (research.active(state.me)) research.stop();
    else {
      research.start(state.me);
      setTimeout(checkUpdates, 50);
    }
    render();
    return;
  }
  if (a === "logout") {
    research.stop();
    if ((await get(shelfKey(state.me)))?.pending)
      throw Error("Sync edits in your personal vault before signing out.");
    await api("logout");
    await del(shelfKey(state.me));
    localStorage.csLogout = crypto.randomUUID();
    delete prefs.trusted;
    theme();
    historyClear();
    location.reload();
    return;
  }
  if (a === "trust") {
    if (prefs.trusted === state.me) {
      if ((await get(shelfKey(state.me)))?.pending)
        throw Error("Sync pending edits first.");
      await del(shelfKey(state.me));
      delete prefs.trusted;
    } else {
      prefs.trusted = state.me;
      await cache();
    }
    theme();
    return render();
  }
  if (a === "layout" || a === "values") {
    const k = a === "layout" ? "list" : "hideValue";
    prefs[k] = !prefs[k];
    theme();
    if (a === "values") {
      const sw = $(".valueSwitch");
      sw.setAttribute("aria-checked", String(!!prefs.hideValue));
      sw.querySelector("span").textContent = prefs.hideValue ? "On" : "Off";
      return;
    }
    return render();
  }
  if (a === "moreRows") {
    results(i + 36);
    $("#results .cards").children[i]?.querySelector("button")?.focus();
    return;
  }
  if (a === "filter") {
    const choices = [
      ...new Set([
        "All spirits",
        ...state.rows.map((x) => x.category).filter(Boolean),
        category,
      ]),
    ];
    show(
      "Filters",
      `<form id="filterForm"><label>Spirit<button type="button" class="filterSpirit" aria-haspopup="dialog">${esc(category)} ${icon(Search)}</button></label><input type="hidden" name="category" value="${esc(category)}">${segments("order", "Sort by", guest ? ["Name"] : ["Recently added", "Name", "Most valuable", "Rating"], order)}${guest ? "" : field("location", "Storage location", locationFilter) + field("min", "Minimum estimate ($)", min, "number")}${submit("Apply filters")}</form>`,
    );
    const control = $("#filterForm .filterSpirit"),
      fieldValue = $("#filterForm [name=category]");
    control.onclick = () => picker(fieldValue, "Spirits", choices, false);
    fieldValue.onchange = () =>
      (control.firstChild.textContent = fieldValue.value + " ");
    return;
  }
  if (a === "clear") {
    clearFilters();
    page = "Collection";
    return render();
  }
  if (a === "tab") {
    tab = id;
    return render();
  }
  if (a === "view") return view(i);
  if (guest) return;
  if (a === "Add bottle" || a === "edit" || a === "scan") {
    if (offline && !trusted())
      throw Error("Reconnect to edit this collection.");
    edit(a === "edit" ? await unpack(x) : null);
    if (a === "scan") await scan();
    return;
  }
  if (nav.some((n) => n[0] === a)) {
    page = a;
    clearFilters();
    render();
    window.scrollTo(0, 0);
    return;
  }
  if (a === "camera") {
    stream?.stop();
    return scan();
  }
  if (a === "stop") {
    stream?.stop();
    return preview();
  }
  if (a === "viewPhoto") {
    const gallery = $("#gallery");
    const list = views(await unpack(state.rows[Number(gallery.dataset.row)]));
    if (!gallery.isConnected) return;
    const item = list[i];
    $("#gallery img.fullPhoto").src = item.photo;
    $("#gallery img.fullPhoto").alt = item.role;
    $("#gallery .credit").textContent = item.credit;
    $("#gallery")
      .querySelectorAll("button")
      .forEach((b, j) => b.setAttribute("aria-pressed", String(i === j)));
    return;
  }
  if (a === "photoRole") {
    $("#nextView")
      .querySelectorAll("button")
      .forEach((b) =>
        b.setAttribute("aria-pressed", String(b.textContent === id)),
      );
    return;
  }
  if (a === "selectPhoto") {
    selectedPhoto = i;
    return preview();
  }
  if (a === "reviewPhotos") return $("#editor").reviewPhotos();
  if (a === "viewRole") {
    const items = views(draft).map((item) => ({ ...item }));
    if (!roles.includes(id) || !items[selectedPhoto]) return;
    const prev = items[selectedPhoto].role;
    const other = items.find((item) => item.role === id);
    if (other) other.role = prev;
    items[selectedPhoto].role = id;
    draft = withViews(draft, items);
    return preview();
  }
  if (a === "mainPhoto") {
    const items = views(draft);
    items.unshift(...items.splice(selectedPhoto, 1));
    draft = withViews(draft, items);
    selectedPhoto = 0;
    // Changing the cover does not change the set of images being reviewed.
    return preview();
  }
  if (a === "rotatePhoto") {
    const items = views(draft),
      snapshot = draft,
      slot = selectedPhoto,
      original = items[slot].photo,
      form = $("#editor");
    if (!original || !form) return;
    if (!/^data:image\/(jpeg|webp|png);base64,/.test(original)) return;
    const bytes = Uint8Array.from(atob(original.split(",")[1]), (c) =>
      c.charCodeAt(0),
    );
    const img = await createImageBitmap(
      new Blob([bytes], { type: original.slice(5, original.indexOf(";")) }),
    );
    try {
      if (
        !form.isConnected ||
        snapshot !== draft ||
        views(draft)[slot]?.photo !== original
      )
        return;
      const canvas = document.createElement("canvas");
      canvas.width = img.height;
      canvas.height = img.width;
      const ctx = canvas.getContext("2d");
      ctx.translate(canvas.width, 0);
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, 0, 0);
      const credit = items[slot].credit;
      items[slot] = {
        ...items[slot],
        photo: compress(canvas),
        credit:
          credit.startsWith("Open Food Facts") && !credit.includes(" · Rotated")
            ? credit + " · Rotated"
            : credit,
      };
      draft = withViews(draft, items);
      form.dispatchEvent(new Event("gift:photo"));
      $("#matches").replaceChildren();
      preview();
    } finally {
      img.close();
    }
    return;
  }
  if (a === "removePhoto") {
    stagedPhoto = null;
    $("#editor").dataset.photoRemoved = "yes";
    $("#editor").dispatchEvent(new Event("gift:photo"));
    $("#matches").replaceChildren();
    const items = views(draft);
    items.splice(selectedPhoto, 1);
    draft = withViews(draft, items);
    return preview();
  }
  if (a === "lookup")
    return identify($("#editor").elements.barcode.value, true);
  if (a === "ocr") {
    $("#editor").dispatchEvent(new Event("gift:photo"));
    return readLabel(false, views(draft)[selectedPhoto]?.photo);
  }
  if (a === "external") {
    prefs.external = !prefs.external;
    theme();
    return render();
  }
  if (a === "prices") return searchPrices();
  if (a === "usePrice") {
    const form = $("#editor"),
      q = offered[i];
    if (!q) return;
    const fields = form.elements;
    chosen = {
      name: fields.namedItem("name").value.trim(),
      code: fields.barcode.value.trim(),
      size:
        fields.size.value ||
        q.bottleSize ||
        (q.kind === "Historical shelf price" ? "750" : ""),
    };
    if (!fields.size.value && chosen.size) fields.size.value = chosen.size;
    fields.amount.value = q.amount;
    fields.origin.value = q.source;
    fields.when.value = q.date;
    fields.kind.value = q.kind;
    return toast("Review the observation, then save the bottle.");
  }
  if (a === "usePhoto") {
    const el = $("#editor"),
      item = matches[i];
    if (!item?.photo || !sameCode(el.elements.barcode.value, item.barcode))
      return;
    if (draft.photo && !confirm("Replace the current photo?")) return;
    stagedPhoto = null;
    draft = {
      ...draft,
      photoCredit: item.source?.startsWith("Open Food Facts · ODbL")
        ? item.source
        : "",
      photo: item.photo,
    };
    const source = el.elements.source;
    source.value = [item.source, source.value].filter(Boolean).join(" · ");
    preview();
    return toast("Product photo selected. Save to keep it.");
  }
  if (a === "pick") {
    const el = $("#editor"),
      item = matches[i];
    if (!item) return;
    if (gift) {
      const conflicts = Object.keys(item).filter((k) => {
        const field = el.elements.namedItem(k);
        return (
          field?.value &&
          item[k] &&
          field.value !== String(item[k]) &&
          !(k === "barcode" && sameCode(field.value, item[k]))
        );
      });
      if (
        conflicts.length &&
        !confirm(
          "Replace these details with the selected listing? " +
            conflicts.map((k) => labels[k] || k).join(", "),
        )
      )
        return;
      el.dispatchEvent(new Event("gift:pick"));
    } else if (
      item.barcode &&
      item.size &&
      el.elements.size.value &&
      Number(item.size) !== Number(el.elements.size.value) &&
      !confirm("This listing has a different bottle size. Replace the size?")
    )
      return;
    const keepSource = el.elements.source.value;
    for (const k of Object.keys(item))
      if (el.elements.namedItem(k) && item[k])
        el.elements.namedItem(k).value = item[k];
    if (
      item.photo &&
      (!draft.photo ||
        confirm("Replace the current photo with the catalog photo?"))
    )
      draft = {
        ...draft,
        photoCredit: item.source?.startsWith("Open Food Facts · ODbL")
          ? item.source
          : "",
        photo: item.photo,
      };
    else if (
      draft.photo &&
      keepSource.startsWith("Open Food Facts · ODbL") &&
      keepSource !== el.elements.source.value
    )
      el.elements.source.value = keepSource + " · " + el.elements.source.value;
    showPrices(el);
    el.dispatchEvent(new Event("gift:picked"));
    verifyDraftPhoto(el);
    preview();
    $("#matches").innerHTML = "";
    return toast("Review suggested details before saving.");
  }
  if (a === "fav") return replace(i, { ...x, favorite: !x.favorite });
  if (a === "increase" || a === "decrease") {
    const n = inStock(x)
      ? Math.max(0, qty(x) + (a === "increase" ? 1 : -1))
      : 1;
    return replace(i, {
      ...x,
      qty: String(n),
      status: !n ? "Finished" : inStock(x) ? x.status : "Unopened",
    });
  }
  if (a === "delete" && confirm("Delete this record from all synced devices?"))
    return save(state.rows.filter((r) => r !== x));
  if (a === "toggle") {
    comp = comp.includes(x.id)
      ? comp.filter((k) => k !== x.id)
      : [...comp, x.id].slice(-2);
    close();
    return toast("Compare your last two pins in Insights.");
  }
  if (a === "compare") {
    const selected = await Promise.all(
      state.rows.filter((r) => comp.includes(r.id)).map(unpack),
    );
    if (selected.length !== 2)
      return toast("Select Compare on two bottles first.");
    return show(
      "Compare",
      `<div class="pair comparison">${selected.map((y) => "<div><h3>" + esc(y.name) + "</h3>" + detail(y) + "</div>").join("")}</div>`,
    );
  }
  if (a === "random" || a === "blind") {
    const pool = a === "random" ? filtered.map((i) => state.rows[i]) : active();
    if (!pool.length) return toast("Add an in-stock bottle first.");
    blind = pool[Math.floor(Math.random() * pool.length)];
    if (a === "random") return view(state.rows.indexOf(blind));
    return show(
      "Blind tasting",
      "<p>Hand the screen to your pourer. They can check the bottle, then hide it before returning the device.</p><details><summary>Reveal bottle</summary><h2>" +
        esc(blind.name) +
        "</h2></details>",
    );
  }
  if (a === "forgetCatalog") {
    await del(catalogKey(state.me));
    references = [];
    return render();
  }
  if (lab && !guest && (a === "keepLab" || a === "forgetLab")) {
    const keep = a === "keepLab";
    if (keep === !!state.device) return;
    if (
      !confirm(
        keep
          ? "Save bottles and photos in this browser? Anyone using this browser profile can access them. Only use a private device."
          : "Remove the device copy? This tab stays open. Export a backup first. Reloading will reset this collection.",
      )
    )
      return;
    const change = await api(keep ? "keep" : "forget", {
      rows: state.rows,
      rev: state.rev,
    });
    state = { ...state, ...change };
    render();
    return toast(keep ? "Device storage enabled" : "Device copy removed");
  }
  if (a === "backup") return backup();
  if (a === "excel" && lab && bytesOf(state.rows) > 31000000)
    throw Error("Use Backup JSON for collections larger than 31 MB.");
  if (a === "excel")
    return (await import("write-excel-file/browser"))
      .default(
        workbook(
          lab ? await Promise.all(state.rows.map(unpack)) : state.rows,
          labels,
        ),
      )
      .toFile("Covert Social.xlsx");
  if (gift && a === "guestLink") return showLink("guest", id);
  if (a === "invite") return link("invite");
  if (a === "copy") {
    await navigator.clipboard.writeText($("dialog textarea").value);
    return toast("Link copied");
  }
  if (a === "revoke") {
    if (
      gift &&
      !confirm("Revoke this access? Saved copies cannot be erased remotely.")
    )
      return;
    await api("revoke", { id, owner: state.owner });
    await load(state.owner);
    return toast("Access revoked");
  }
}
async function task(fn, b) {
  if (busy || merging) return;
  busy = true;
  app.setAttribute("aria-busy", "true");
  if (b) {
    b.disabled = true;
    b.setAttribute("aria-busy", "true");
  }
  try {
    await fn();
  } catch (e) {
    if (
      e.status === 401 ||
      (e.status === 403 && state.me && state.me !== state.owner)
    ) {
      close();
      state = {};
      review = null;
      references = [];
      clearFilters();
      page = "Collection";
      await start();
    } else if (e.status === 409) {
      toast("The collection changed. Sync again to review.");
    } else if ($("[role=alert]")) $("[role=alert]").textContent = e.message;
    else if (modal.open) {
      modal.querySelector(".warning")?.remove();
      modal
        .querySelector("header")
        .insertAdjacentHTML(
          "afterend",
          '<p role="status" class="warning">' + esc(e.message) + "</p>",
        );
      modal.scrollTop = 0;
    } else toast(e.message);
  } finally {
    busy = false;
    app.removeAttribute("aria-busy");
    if (b) {
      b.disabled = false;
      b.removeAttribute("aria-busy");
    }
  }
}
document.onclick = (e) => {
  const b = e.target.closest("[data-act]");
  if (b) {
    navigator.vibrate?.(8);
    task(() => act(b.dataset.act), b);
  }
};
document.onsubmit = (e) => {
  e.preventDefault();
  task(
    () => formSubmit(e.target.id, Object.fromEntries(new FormData(e.target))),
    e.submitter,
  );
};
document.onchange = (e) => {
  const t = e.target;
  if (t.name === "mode") {
    prefs.mode = t.value;
    theme();
  }
  if (t.name === "vault")
    task(async () => {
      if (state.pending) {
        t.value = state.owner;
        throw Error("Sync your changes first.");
      }
      await load(t.value);
      page = "Collection";
      clearFilters();
      render();
    });
  if (t.id === "catalog" && t.files.length)
    task(async () => {
      const file = t.files[0];
      if (file.size > 15000000) throw Error("Catalog limit is 15 MB.");
      const rows = await parseCatalog(file);
      await set(catalogKey(state.me), rows);
      references = rows;
      render();
      toast("Catalog imported");
    });
  if ((t.id === "restore" || (lab && t.id === "mergeLab")) && !review)
    task(() => restore(t.files[0], t.id === "mergeLab")).finally(
      () => (t.value = ""),
    );
};
window.onhashchange = () => location.reload();
function checkUpdates() {
  if (
    !guest &&
    !offline &&
    !busy &&
    !review &&
    !modal.open &&
    !document.hidden &&
    navigator.onLine
  )
    research.tick(state).catch(() => signal("catalog"));
}
if (__GIFT_MODE__ && !lab) setInterval(checkUpdates, 30000);
let refreshing = false;
async function refresh() {
  if (refreshing) return;
  refreshing = true;
  try {
    await refreshNow();
  } finally {
    refreshing = false;
  }
}
async function refreshNow() {
  if (busy || document.hidden || review) return;
  if (guest) {
    try {
      const { rows } = await api("guest", { code: guestCode() });
      if (JSON.stringify(rows) !== JSON.stringify(state.rows)) {
        close();
        state = { rows };
        render();
      }
    } catch {
      close();
      state = {};
      app.innerHTML = "<h1>Showcase unavailable</h1>";
    }
    return;
  }
  if (
    !state.me ||
    (modal.open && state.me === state.owner) ||
    (page === "Settings" &&
      document.activeElement?.matches("input,select,textarea"))
  )
    return;
  try {
    await load(state.owner, true);
  } catch (e) {
    if (e.status === 401 || e.status === 403) location.reload();
    else if (!offline && isNetwork(e)) {
      offline = true;
      render();
    } else if (!isNetwork(e)) toast(e.message);
  }
}
function canResearch() {
  return (
    !gift &&
    !!state.me &&
    state.me === state.owner &&
    !guest &&
    !offline &&
    !state.pending &&
    !review
  );
}
const ci = __GIFT_MODE__
  ? { attribution }
  : intelligenceUI({
      researchOnly: __FIREBASE__,
      btn,
      icon,
      esc,
      api,
      state: () => state,
      show,
      close,
      modal,
      load,
      labels,
      toast,
      navigate: act,
    });
// Session-only counters. No error strings, stack traces, IDs or pictures.
const counts = { image: 0, ui: 0, ocr: 0, catalog: 0 };
let reported = false;
function signal(kind) {
  if (gift && Object.hasOwn(counts, kind))
    counts[kind] = Math.min(counts[kind] + 1, 999);
  if (__FIREBASE__ || !canResearch() || reported) return;
  reported = true;
  api("signal", { kind, owner: state.owner }).catch(() => {});
}
window.addEventListener(
  "error",
  (e) => {
    if (e.target instanceof HTMLImageElement) {
      const fallback = document.createElement("span");
      fallback.className = "ci-missing";
      fallback.textContent = "Photo unavailable";
      e.target.replaceWith(fallback);
      signal("image");
    } else if (e instanceof ErrorEvent) signal("ui");
  },
  true,
);
setInterval(() => {
  if (
    !__FIREBASE__ &&
    canResearch() &&
    (state.intel?.queued || state.intel?.running || state.intel?.retry) &&
    !modal.open &&
    !document.activeElement?.matches("input,select,textarea")
  )
    refresh();
}, 4000);
if (!gift) setInterval(refresh, 30000);
else {
  let dirty = false;
  window.addEventListener("gift:lock", () => {
    close();
    state = {};
    app.replaceChildren();
    location.reload();
  });
  window.addEventListener("gift:stale", () => {
    dirty = true;
  });
  window.addEventListener("gift:sync", () => {
    dirty = true;
  });
  setInterval(() => {
    if (
      !dirty ||
      refreshing ||
      busy ||
      document.hidden ||
      modal.open ||
      review ||
      !state.me ||
      (page === "Settings" &&
        document.activeElement?.matches("input,select,textarea"))
    )
      return;
    dirty = false;
    refresh();
  }, 800);
  window.addEventListener("gift:guest", () => {
    if (guest) refresh();
  });
  window.addEventListener("gift:unavailable", hideGuest);
}
function hideGuest() {
  if (!guest) return;
  close();
  state = {};
  app.innerHTML =
    brand +
    "<h1>Showcase unavailable</h1><p>Check your connection or ask the owner for a fresh link.</p>";
}
window.ononline = refresh;
window.onoffline = () => {
  if (gift && guest) return hideGuest();
  if (!guest && state.me) {
    if (lab) {
      toast("Offline · local scanning and saving available");
      return;
    }
    offline = true;
    if (!modal.open) render();
  }
};
window.addEventListener("storage", (e) => {
  if (e.key === "csLogout" && state.me) location.reload();
  if (
    e.key === prefsKey &&
    state.me &&
    prefs.trusted &&
    JSON.parse(e.newValue || "{}").trusted !== prefs.trusted
  )
    location.reload();
});
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) refresh();
  else if ($("#preview video")) {
    stream?.stop();
    stream = null;
    preview();
  }
});
// Retire the old, unscoped read-only preview cache.
if (!gift) del("private-shelf").catch(() => {});
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("./sw.js", { updateViaCache: "none" })
    .catch(() => toast("Offline files unavailable. Stay connected."));
start().then(() => {
  if (state.me && location.hash.startsWith("#invite=")) invitePrompt();
});
