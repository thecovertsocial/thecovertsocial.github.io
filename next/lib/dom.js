/* Minimal DOM helpers. Everything is built as real nodes with textContent for
   user data — the shipped app renders whole screens with innerHTML template
   strings, which is why it needs a hand-written escape helper everywhere. */

export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(props ?? {})) {
    if (value === null || value === undefined || value === false) continue;
    if (key === "class") el.className = value;
    else if (key === "dataset") Object.assign(el.dataset, value);
    else if (key === "style" && typeof value === "object") {
      for (const [prop, v] of Object.entries(value)) el.style.setProperty(prop, v);
    } else if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === "text") el.textContent = value;
    else if (key in el) el[key] = value;
    else el.setAttribute(key, value);
  }
  append(el, children);
  return el;
}

export function append(el, children) {
  for (const child of children.flat(4)) {
    if (child === null || child === undefined || child === false) continue;
    el.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return el;
}

export function clear(el) {
  el.replaceChildren();
  return el;
}

const PATHS = {
  shelf: "M8 3h8v4l1.6 2.4A4 4 0 0 1 18.4 12v8H5.6v-8a4 4 0 0 1 .8-2.6L8 7z M8 13h8",
  scan: "M4 8V6a2 2 0 0 1 2-2h2 M16 4h2a2 2 0 0 1 2 2v2 M20 16v2a2 2 0 0 1-2 2h-2 M8 20H6a2 2 0 0 1-2-2v-2 M4 12h16",
  value: "M4 19V9 M10 19V5 M16 19v-7 M22 19H2",
  gear: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M12 2v3 M12 19v3 M2 12h3 M19 12h3 M5 5l2 2 M17 17l2 2 M19 5l-2 2 M7 17l-2 2",
  search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z M21 21l-4.3-4.3",
  plus: "M12 5v14 M5 12h14",
  close: "M6 6l12 12 M18 6L6 18",
  check: "M4 12l5 5L20 6",
  chevron: "M9 6l6 6-6 6",
  spark: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z",
  camera: "M4 8h3l1.5-2h7L17 8h3v11H4z M12 16a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  trash: "M4 7h16 M9 7V5h6v2 M6 7l1 13h10l1-13",
  trend: "M3 17l6-6 4 4 7-8 M16 7h4v4",
};

export function icon(name, size = 20) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", size);
  svg.setAttribute("height", size);
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of (PATHS[name] ?? "").split(" M").filter(Boolean)) {
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", d.startsWith("M") ? d : `M${d}`);
    svg.append(path);
  }
  return svg;
}

export const money = (n) =>
  Number.isFinite(Number(n))
    ? `$${Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 })}`
    : "—";

export const pct = (n) =>
  Number.isFinite(n) ? `${Math.round(n * 100)}%` : "—";

export function initials(value) {
  const words = String(value ?? "")
    .replace(/[^\p{L}\p{N} ]/gu, " ")
    .split(/\s+/)
    .filter((w) => w && !/^\d+$/.test(w));
  return (words[0]?.[0] ?? "?") + (words[1]?.[0] ?? "");
}

export function throttle(fn, ms = 120) {
  let last = 0;
  let timer;
  return (...args) => {
    const now = Date.now();
    const wait = Math.max(0, ms - (now - last));
    clearTimeout(timer);
    timer = setTimeout(() => {
      last = Date.now();
      fn(...args);
    }, wait);
  };
}
