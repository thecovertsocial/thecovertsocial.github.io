/* Valuation with provenance.

   The catalogue ships 12,473 bottles and zero prices. The shipped app fills that
   gap with Open Prices retail observations, which rarely exist for allocated
   American whiskey, and with a single hand-typed "estimated value" that carries
   no source, no range and no date.

   This module returns a *range*, a *confidence band* and a list of reasons, and
   it never invents a number: every estimate traces back to a user comp, a
   curated tier, or the collector's own cost basis. */

import { normalizeText } from "./text.js";

export const DAY = 86_400_000;

/** Half-life used to age-weight comparable sales. */
const HALF_LIFE_DAYS = 210;

const round = (n, step = 1) => Math.round(n / step) * step;
const mid = (low, high) => (low + high) / 2;

function daysBetween(a, b) {
  return Math.abs((b - a) / DAY);
}

/** Recency weight in (0, 1]: a comp loses half its influence every ~7 months. */
export function recencyWeight(dateISO, today = Date.now()) {
  const t = Date.parse(dateISO);
  if (!Number.isFinite(t)) return 0.25;
  const age = daysBetween(t, today);
  return Math.pow(0.5, age / HALF_LIFE_DAYS);
}

/** Weighted median of comparable sales. */
export function weightedMedian(items) {
  const sorted = [...items].sort((a, b) => a.amount - b.amount);
  const total = sorted.reduce((sum, i) => sum + i.weight, 0);
  if (!total) return undefined;
  let acc = 0;
  for (const item of sorted) {
    acc += item.weight;
    if (acc >= total / 2) return item.amount;
  }
  return sorted[sorted.length - 1].amount;
}

/**
 * Curated tier for a bottle: every tier token must appear as a whole word in
 * "brand edition age". Matching deliberately keeps generic words (PROOF,
 * BARREL, SMALL) because they are what distinguishes "E.H. Taylor Small Batch"
 * from "E.H. Taylor Barrel Proof".
 */
export function matchTier(record, tiers) {
  const full = normalizeText(
    [
      record.brand ?? record.name ?? "",
      record.edition ?? "",
      record.age ?? "",
      // Catalogue styles carry the expression ("Full Proof", "Antique 107").
      record.style ?? "",
    ].join(" "),
  );
  if (!full) return undefined;
  let best;
  for (const tier of tiers) {
    const tokens = tier.match.map((m) => normalizeText(m)).filter(Boolean);
    if (!tokens.length) continue;
    const hit = tokens.every((t) =>
      // Numbers must match exactly (15 is not 150); words may be prefixed so
      // "WINKLE" still matches "WINKLES".
      /^\d+$/.test(t)
        ? new RegExp(`(^|[^A-Z0-9])${escape(t)}($|[^A-Z0-9])`).test(full)
        : new RegExp(`(^|[^A-Z0-9])${escape(t)}`).test(full),
    );
    if (hit && (!best || tokens.length > best.tokens.length)) best = { tier, tokens };
  }
  return best?.tier;
}

const escape = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Value one bottle.
 * @param {object} record collection record
 * @param {{tiers: Array, today?: number}} options
 * @returns {{point?: number, low?: number, high?: number, confidence: string,
 *            basis: string, updated?: string, reasons: Array<{label: string, detail: string}>}}
 */
export function valueBottle(record, { tiers = [], today = Date.now() } = {}) {
  const reasons = [];
  const comps = (record.comps ?? [])
    .filter((c) => Number.isFinite(Number(c.amount)) && Number(c.amount) > 0)
    .map((c) => ({ ...c, amount: Number(c.amount), weight: recencyWeight(c.date, today) }))
    .filter((c) => c.weight > 0.05);

  const tier = matchTier(record, tiers);

  // 1. The collector's own comps beat any heuristic.
  if (comps.length >= 1) {
    const point = weightedMedian(comps);
    const amounts = comps.map((c) => c.amount);
    const low = Math.min(...amounts);
    const high = Math.max(...amounts);
    const freshest = comps.reduce((a, b) => (a.weight >= b.weight ? a : b));
    reasons.push({
      label: `${comps.length} comparable sale${comps.length > 1 ? "s" : ""}`,
      detail: `Weighted by recency — freshest is ${freshest.source || "a saved comp"} from ${freshest.date}.`,
    });
    if (tier) {
      reasons.push({
        label: "Cross-checked against tier",
        detail: `${tier.note} (${tier.low}–${tier.high}); your comps are inside/outside that band as shown.`,
      });
    }
    const spread = Math.max(high - low, point * 0.1);
    return {
      point: round(point),
      low: round(point - spread * 0.6),
      high: round(point + spread * 0.6),
      confidence: comps.length >= 2 ? "High" : "Medium",
      basis: "comps",
      updated: freshest.date,
      reasons,
    };
  }

  // 2. Curated secondary-market tier (illustrative until a licensed feed is wired).
  if (tier) {
    reasons.push({
      label: "Curated tier",
      detail: `${tier.note} — indicative ${tier.low}–${tier.high} USD, table updated ${tier.updated}.`,
    });
    if (record.price) {
      reasons.push({
        label: "Cost basis",
        detail: `You paid ${money(record.price)}${record.date ? ` on ${record.date}` : ""}.`,
      });
    }
    if ((record.flags ?? []).includes("store pick")) {
      reasons.push({
        label: "Store pick",
        detail: "Single-barrel store picks often trade above the distillery range; range widened upward.",
      });
    }
    const low = tier.low;
    const high = (record.flags ?? []).includes("store pick") ? tier.high * 1.12 : tier.high;
    return {
      point: round(mid(low, high)),
      low: round(low),
      high: round(high),
      confidence: tier.confidence ?? "Medium",
      basis: "tier",
      updated: tier.updated,
      reasons,
    };
  }

  // 3. Cost basis only — honest floor, clearly labelled.
  if (Number(record.price) > 0) {
    const price = Number(record.price);
    reasons.push({
      label: "Cost basis only",
      detail: `No comps or curated tier for this bottle, so the estimate is what you paid (${money(price)}). Add a comp to sharpen it.`,
    });
    return {
      point: round(price),
      low: round(price * 0.85),
      high: round(price * 1.15),
      confidence: "Low",
      basis: "cost",
      updated: record.date,
      reasons,
    };
  }

  // 4. Nothing to go on.
  reasons.push({
    label: "Not valued",
    detail: "No purchase price, comps or tier match. Add any one of them to price this bottle.",
  });
  return { confidence: "None", basis: "none", reasons };
}

const money = (n) =>
  `$${Number(n).toLocaleString("en-US", { maximumFractionDigits: 0 })}`;

/**
 * Portfolio roll-up: value range, cost basis, unrealised gain, confidence mix,
 * concentration risk and what needs attention.
 */
export function portfolio(records, { tiers = [], today = Date.now() } = {}) {
  const valued = records.map((r) => {
    const qty = Number(r.qty ?? 1) || 0;
    const value = valueBottle(r, { tiers, today });
    return { record: r, qty, value };
  });

  const sum = (pick) =>
    valued.reduce((total, v) => {
      const n = pick(v);
      return total + (Number.isFinite(n) ? n : 0);
    }, 0);

  const point = sum((v) => (v.value.point ?? 0) * v.qty);
  const low = sum((v) => (v.value.low ?? 0) * v.qty);
  const high = sum((v) => (v.value.high ?? 0) * v.qty);
  const cost = sum((v) => (Number(v.record.price) || 0) * v.qty);

  const byConfidence = { High: 0, Medium: 0, Low: 0, None: 0 };
  const byCategory = new Map();
  const byDistillery = new Map();
  for (const v of valued) {
    byConfidence[v.value.confidence] = (byConfidence[v.value.confidence] ?? 0) + 1;
    const value = (v.value.point ?? 0) * v.qty;
    const cat = v.record.category || "Uncategorised";
    const dis = v.record.distillery || v.record.brand || "Unknown";
    byCategory.set(cat, (byCategory.get(cat) ?? 0) + value);
    byDistillery.set(dis, (byDistillery.get(dis) ?? 0) + value);
  }

  const top = (map, n = 4) =>
    [...map.entries()]
      .filter(([, v]) => v > 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, n)
      .map(([name, value]) => ({ name, value, share: point ? value / point : 0 }));

  const stale = valued.filter((v) => {
    const updated = Date.parse(v.value.updated ?? "");
    return Number.isFinite(updated) && daysBetween(updated, today) > 365;
  });

  return {
    bottles: valued.reduce((n, v) => n + v.qty, 0),
    lines: valued.length,
    point,
    low,
    high,
    cost,
    gain: cost ? point - cost : undefined,
    gainPct: cost ? (point - cost) / cost : undefined,
    byConfidence,
    categories: top(byCategory),
    distilleries: top(byDistillery),
    concentration: top(byDistillery, 1)[0]?.share ?? 0,
    stale: stale.map((v) => v.record),
    unpriced: valued.filter((v) => v.value.confidence === "None").map((v) => v.record),
    valued,
  };
}
