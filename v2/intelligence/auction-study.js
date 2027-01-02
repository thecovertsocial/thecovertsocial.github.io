// Research-only, single bounded run with injected transport. No authorized
// auction domains by default. Nothing from this module writes market cards.
import { checkedSKU } from "./market.js";
export function auctionStudy({ domains = [], search, limit = 3 } = {}) {
  const allowed = new Set(domains);
  if (
    !Number.isInteger(limit) ||
    limit < 0 ||
    limit > 3 ||
    allowed.size > 5 ||
    domains.some((d) => !/^([a-z0-9-]+\.)+[a-z]{2,}$/.test(d))
  )
    throw Error("Check auction study scope");
  const seen = new Set();
  return async (row, consent) => {
    const sku = checkedSKU(row);
    if (
      consent !== true ||
      !sku?.proof ||
      !allowed.size ||
      !search ||
      seen.has(sku.barcode) ||
      !limit
    )
      return [];
    // Construct from the checked public record, never the private row.
    seen.add(sku.barcode);
    limit--;
    try {
      const data = await search({
        query: `"${sku.name}" "${sku.size} ml" "${sku.proof} proof" completed auction hammer sold`,
        search_depth: "basic",
        max_results: 5,
        include_domains: [...allowed],
        include_domains_mode: "restrict",
        include_answer: false,
        include_images: false,
        include_raw_content: false,
      });
      if (!Array.isArray(data?.results) || data.code || data.error) {
        limit = 0;
        return [];
      }
      const links = new Set();
      for (const r of data.results.slice(0, 5)) {
        if (typeof r?.url !== "string" || r.url.length > 512) continue;
        try {
          const u = new URL(r.url);
          if (
            u.protocol === "https:" &&
            allowed.has(u.hostname) &&
            !u.username &&
            !u.password &&
            !u.port &&
            !u.search &&
            !u.hash &&
            u.pathname !== "/"
          )
            links.add(u.href);
        } catch {
          /* discard unusable leads */
        }
      }
      // Search snippets prove neither a sale nor permission to republish it.
      return [...links].map((url) => ({ url, review: true }));
    } catch {
      limit = 0;
      return [];
    }
  };
}
