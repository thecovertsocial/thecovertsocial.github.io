import { checkedSKU } from "./market.js";
import { sameCode } from "../providers.js";
const norm = (s) =>
  String(s || "")
    .normalize("NFKC")
    .toLowerCase()
    .trim();
export function compatiblePhoto(row, item) {
  const checked = checkedSKU(row);
  return !!(
    checked &&
    item?.photo &&
    sameCode(item.barcode, row.barcode) &&
    (item.reviewedImage ||
      (norm(row.brand) === norm(item.brand) &&
        norm(row.name) === norm(item.name))) &&
    (!item.abv || +item.abv === +checked.abv) &&
    (item.reviewedImage ||
      !item.category ||
      norm(item.category) === norm(row.category)) &&
    (!item.size || +item.size === +row.size) &&
    item.source?.startsWith("Open Food Facts · ODbL") &&
    item.source.includes("CC BY-SA 3.0")
  );
}
// Owner opt-in and results live only in one tab. Never write to the collection.
export function createRefresh({ lookup, history, now = Date.now }) {
  let owner,
    epoch = 0,
    busy = false,
    remaining = 16,
    next = 0;
  const hits = new Map();
  const active = (id) => !!owner && id === owner;
  function stop() {
    owner = null;
    epoch++;
    hits.clear();
  }
  return {
    active,
    stop,
    start(id) {
      stop();
      owner = id;
    },
    read(id, row) {
      if (!active(id) || !checkedSKU(row)) return;
      const hit = hits.get(row.barcode);
      if (hit?.until > now()) return hit;
    },
    async tick(state) {
      if (
        !active(state.me) ||
        state.owner !== owner ||
        busy ||
        remaining <= 0 ||
        now() < next ||
        state.pending
      )
        return;
      const eligible = state.rows.filter((r) => !r.deleted && checkedSKU(r));
      const row =
        eligible.find((r) => !hits.has(r.barcode)) ||
        eligible.find((r) => now() >= hits.get(r.barcode).retry);
      if (!row) return;
      const generation = epoch,
        code = row.barcode;
      busy = true;
      next = now() + 30000;
      remaining--;
      try {
        const [product, prices] = await Promise.allSettled([
          !row.photo ? lookup(code) : null,
          history(code),
        ]);
        if (generation !== epoch) return;
        const failed =
          prices.status === "rejected" || product.status === "rejected";
        const old = hits.get(code);
        const failures = failed ? (old?.failures || 0) + 1 : 0;
        hits.set(code, {
          prices: prices.value || [],
          item: compatiblePhoto(row, product.value) ? product.value : undefined,
          checked: now(),
          until: now() + 900000,
          failures,
          retry:
            now() + (failed ? Math.min(900000, 60000 * 2 ** failures) : 900000),
        });
      } finally {
        busy = false;
      }
    },
  };
}
