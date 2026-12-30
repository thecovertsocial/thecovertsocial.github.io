// Preserve whole lines and measurements from every view inside the server's
// text budget. A dense back label must not crowd out the brand or close-up.
import { readFacts } from "./label-facts.js";
export function mergeReadings(parts) {
  const blocks = parts.map((s) => String(s || "").trim());
  const all = blocks.join("\n").trim();
  if (all.length <= 600) return all;
  const seen = new Set(),
    queues = blocks.map((block) =>
      block
        .split(/\r?\n/)
        .flatMap(
          (line) => line.trim().match(/.{1,130}(?:\s+|$)|\S{1,130}/gu) || [],
        )
        .map((s) => s.trim())
        .filter((s) => {
          const key = s.toLowerCase().replace(/\s+/g, " ");
          if (!key || seen.has(key)) return false;
          seen.add(key);
          return true;
        }),
    );
  const keep = queues.map(() => new Set());
  let left = 601;
  function add(i, j) {
    const line = queues[i][j];
    if (line && !keep[i].has(j) && left > line.length) {
      keep[i].add(j);
      left -= line.length + 1;
    }
  }
  queues.forEach((q, i) => add(i, 0));
  for (let j = 0; j < Math.max(...queues.map((q) => q.length)); j++)
    queues.forEach((q, i) => {
      if (
        q[j] &&
        /\d/.test(q[j]) &&
        (/proof|batch|release|%|ml|cl|aged|years?|yo\b|abv/i.test(q[j]) ||
          Object.keys(readFacts(q[j]).hints).length)
      )
        add(i, j);
    });
  for (let j = 1; j < Math.max(...queues.map((q) => q.length)); j++)
    queues.forEach((q, i) => add(i, j));
  return queues
    .flatMap((q, i) => q.filter((_, j) => keep[i].has(j)))
    .join("\n");
}

// Based on the owner's Base44 next/engine/recognize.js. Only propose
// marked identifiers. "Single barrel" and "barrel proof" have no ID.
export function labelExtras(text, values = {}) {
  const { hints, ambiguous } = readFacts(text);
  if (ambiguous) return {};
  const out = {};
  for (const k of ["size", "proof", "abv", "age", "year", "edition"]) {
    if (hints[k] && values[k] && String(hints[k]) !== String(values[k]))
      return {};
    if (hints[k] && !values[k]) out[k] = hints[k];
  }
  const { proof, abv } = { ...values, ...out };
  if (proof && abv && Math.abs(+proof - 2 * abv) > 0.11) return {};
  if (!values.type) {
    const styles = [
      ...new Set(
        [
          ...text.matchAll(
            /\b(single barrel|small batch|barrel proof|cask strength|bottled in bond|single cask|london dry gin|irish whiskey|single malt|extra añejo|reposado|blanco|añejo|vsop)\b/gi,
          ),
        ].map((m) => m[0].toLowerCase()),
      ),
    ];
    if (styles.length === 1)
      out.type = styles[0]
        .replace(/\b\w/g, (c) => c.toUpperCase())
        .replace("Vsop", "VSOP");
  }
  if (!values.edition && !out.edition) {
    const ids = new Set(
      [
        ...text.matchAll(
          /\b(?:barrel|cask)\s*(?:no\.?|number|#)\s*([a-z0-9-]{1,14})\b(?![-/.])/gi,
        ),
      ]
        .filter((m) => /\d/.test(m[1]))
        .map(
          (m) =>
            (/^cask/i.test(m[0]) ? "Cask " : "Barrel ") + m[1].toUpperCase(),
        ),
    );
    if (ids.size === 1) out.edition = [...ids][0];
  }
  return out;
}

// Device OCR can finish while a request is already in flight. Never
// silently merge two different measurements or release identifiers.
export function conflictingDetails(text, values) {
  const { hints } = readFacts(text);
  const conflicts = ["size", "age", "year", "edition", "proof", "abv"].filter(
    (key) =>
      hints[key] && values[key] && String(hints[key]) !== String(values[key]),
  );
  if (
    (values.proof &&
      hints.abv &&
      Math.abs(values.proof - 2 * hints.abv) > 0.11) ||
    (values.abv &&
      hints.proof &&
      Math.abs(hints.proof - 2 * values.abv) > 0.11) ||
    conflicts.some((k) => k === "abv" || k === "proof")
  )
    for (const key of ["proof", "abv"])
      if (values[key] && !conflicts.includes(key)) conflicts.push(key);
  return conflicts;
}
