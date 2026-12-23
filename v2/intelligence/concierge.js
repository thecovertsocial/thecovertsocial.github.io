// Providers choose from a finite set of intents. No model can write data,
// invent a valuation, or see the vault. Collection arithmetic stays local.
const examples = {
  flight: [
    "suggest a tasting flight",
    "recommend pours for tonight",
    "pick three spirits to sample",
    "what should i try next",
    "plan a tasting from lighter to stronger",
    "make a flight",
  ],
  compare: [
    "compare these bottles",
    "compare two whiskies",
    "show the difference between bottles",
    "which one is stronger",
    "side by side comparison",
    "versus vs",
  ],
  value: [
    "what is my collection worth",
    "explain my valuations",
    "value and cost",
    "which is most valuable",
    "prices and appreciation",
    "estimated market price history",
    "how much money did i spend",
  ],
  guide: [
    "how do i share my collection",
    "where is backup export excel restore",
    "help scan barcode",
    "how can i add a bottle",
    "how to invite a guest",
    "help me navigate settings",
    "how do i research",
  ],
  find: [
    "tell me about this whiskey",
    "find my bottle",
    "show strength proof abv or age",
    "mash bill and distillery",
    "where was it made",
    "what do i know about",
  ],
  overview: [
    "how many bottles are in my collection",
    "summarize my vault",
    "which bottles are open",
    "list favorites",
    "how many bourbons do i own",
    "what is on my wishlist",
    "give me an overview",
  ],
};
const tokenize = (s) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "")
    .match(/[\p{L}\d]+/gu) || [];
// Small multinomial Naive Bayes model, trained on bundled examples only.
function train(samples) {
  const words = new Set(),
    model = Object.entries(samples).map(([name, phrases]) => {
      const counts = new Map(),
        tokens = phrases.flatMap(tokenize);
      for (const token of tokens) {
        words.add(token);
        counts.set(token, (counts.get(token) || 0) + 1);
      }
      return { name, counts, total: tokens.length };
    });
  return {
    features: (q) => tokenize(q).filter((w) => words.has(w)),
    predict(tokens) {
      const scores = model.map((m) => ({
        name: m.name,
        score: tokens.reduce(
          (s, t) =>
            s + Math.log(((m.counts.get(t) || 0) + 1) / (m.total + words.size)),
          0,
        ),
      }));
      return scores.sort((a, b) => b.score - a.score)[0].name;
    },
  };
}
const classifier = train(examples);
export const localModel = {
  name: "Private · local classifier",
  async classify(tokens) {
    return tokens.length ? classifier.predict(tokens) : "find";
  },
};
export function modelProvider(env = process.env, send = fetch) {
  const mode = env.COVERT_MODEL;
  if (!["ollama-gemma", "ollama-oss", "cloudflare-gemma"].includes(mode))
    return localModel;
  const cloud = mode === "cloudflare-gemma";
  if (
    cloud &&
    (!/^[a-f0-9]{32}$/.test(env.CF_ACCOUNT_ID) ||
      !env.CF_AI_TOKEN ||
      env.COVERT_CF_FREE_ONLY !== "confirmed")
  )
    return localModel;
  const model =
    mode === "ollama-oss"
      ? "gpt-oss:20b"
      : cloud
        ? "@cf/google/gemma-3-12b-it"
        : "gemma3:1b";
  const url = cloud
    ? "https://api.cloudflare.com/client/v4/accounts/" +
      env.CF_ACCOUNT_ID +
      "/ai/run/" +
      model
    : "http://127.0.0.1:11434/api/chat";
  return {
    name: cloud ? "Cloudflare · Gemma" : "Local · " + model,
    cloud,
    async classify(tokens) {
      const messages = [
        {
          role: "user",
          content:
            "Return just one label from " +
            Object.keys(examples).join(", ") +
            " for the intent keywords " +
            tokens.join(" "),
        },
      ];
      const r = await send(url, {
        method: "POST",
        signal: AbortSignal.timeout(4500),
        redirect: "error",
        headers: {
          "content-type": "application/json",
          ...(cloud ? { Authorization: "Bearer " + env.CF_AI_TOKEN } : {}),
        },
        body: JSON.stringify(
          cloud
            ? { messages, max_tokens: 10, temperature: 0 }
            : {
                model,
                messages,
                stream: false,
                options: { temperature: 0, num_predict: 16 },
              },
        ),
      });
      if (!r.ok) throw Error("Unavailable");
      const data = await r.json();
      const result = (cloud ? data.result?.response : data.message?.content)
        ?.trim()
        .toLowerCase();
      if (!Object.hasOwn(examples, result)) throw Error("Out of scope");
      return result;
    },
  };
}
const price = (x) =>
  Number(x).toLocaleString("en-US", { style: "currency", currency: "USD" });
const money = (r, k) => r[k] !== "" && r[k] != null && Number.isFinite(+r[k]);
const desc = (r) =>
  [
    r.name,
    r.category,
    r.distillery,
    r.age && r.age + " yr",
    r.proof && r.proof + " proof",
    r.abv && r.abv + "% ABV",
    r.mashBill,
  ]
    .filter(Boolean)
    .join(" · ");
export async function answer(
  question,
  rows,
  provider = localModel,
  onFailure = () => {},
) {
  const tokens = classifier.features(question).slice(0, 36);
  let intent,
    model = provider.name;
  try {
    intent = await provider.classify(tokens);
    if (!Object.hasOwn(examples, intent)) throw Error();
  } catch {
    onFailure();
    intent = await localModel.classify(tokens);
    model = localModel.name + " · fallback";
  }
  const q = tokenize(question),
    phrase = " " + q.join(" ") + " ";
  const has = (re) => re.test(phrase);
  const named = rows.filter((r) =>
    [r.name, r.brand].some(
      (n) =>
        n &&
        n.trim().length >= 3 &&
        phrase.includes(" " + tokenize(n).join(" ") + " "),
    ),
  );
  const exact = named.filter((r) =>
    phrase.includes(" " + tokenize(r.name).join(" ") + " "),
  );
  const focus = exact.length ? exact : named;
  const list = rows.filter(
    (r) =>
      !["Wishlist", "Finished"].includes(r.status) && Number(r.qty ?? 1) > 0,
  );
  const category = phrase.match(
    /\b(bourbon|rye|scotch|rum|gin|vodka|tequila|whiskey)s?\b/,
  )?.[1];
  const inCategory = (r) =>
    !category || r.category?.toLowerCase().includes(category);
  const eligible = (r) =>
    inCategory(r) &&
    (!has(/\b(opened|open)\b/) || r.status === "Opened") &&
    (!has(/\bunopened\b/) || r.status === "Unopened") &&
    (!has(/\bfavou?rites?\b/) || r.favorite);
  const active = focus.length ? focus : list;
  const response = (title, text, route) => ({ title, text, route, model });
  if (
    has(/\b(guide|how to|how do i|where can|help)\b/) &&
    !has(/\b(compare|tasting|flight|worth)\b/)
  )
    intent = "guide";
  if (has(/\b(compare|versus|vs)\b/)) intent = "compare";
  if (has(/\bflight\b/)) intent = "flight";
  if (
    has(
      /\b(worth|valuation|value|valuations|appreciation|cost|price|valuable)\b/,
    ) &&
    intent !== "guide" &&
    intent !== "compare"
  )
    intent = "value";
  if (
    has(
      /\b(proof|abv|mash bill|distill(?:ery|ed)|age|how old|strength|ingredients)\b/,
    ) &&
    !has(/\b(compare|vs|versus|flight)\b/)
  )
    intent = "find";
  if (has(/\b(overview|summarize|how many|favorites|wishlist)\b/))
    intent = "overview";
  if (
    focus.length &&
    !has(
      /\b(how do i|how to|help|compare|versus|vs|flight|worth|valuation|value|price|cost|overview|how many|summarize)\b/,
    )
  )
    intent = "find";
  if (intent === "guide") {
    if (has(/\b(share|invite|guest|qr|showcase)\b/))
      return response(
        "Share privately",
        "In Settings, open Guest showcase for read-only access. Choose the visible fields first. Use Shared collections only for a trusted manager who can edit.",
        "Settings",
      );
    if (has(/\b(export|backup|restore|excel)\b/))
      return response(
        "Back up your collection",
        "Open Data & backup in Settings. JSON preserves photos and history. Excel is for bottle fields.",
        "Settings",
      );
    if (has(/\b(research|verify|review)\b/))
      return response(
        "Research a bottle",
        "Save its name. Open the research list to review sources or choose the exact expression. Check the physical label before confirming.",
        "research",
      );
    return response(
      "Add a bottle",
      "Enter a product name or scan a barcode. Save the bottle to start private research. You can edit the details later.",
      "Add bottle",
    );
  }
  if (!rows.length)
    return response(
      "Your first bottle",
      "Save just the name to begin. I can compare bottles and explain your estimates once you have a collection.",
      "Add bottle",
    );
  if (intent === "value") {
    if (
      !focus.length &&
      !has(
        /\b(collection|vault|shelf|my estimates|overall|total|valuable|i spend|i spent|my bottles|my valuations)\b/,
      ) &&
      has(/\b(worth|how much is|price of|value of)\b/)
    )
      return response(
        "Which bottle?",
        "I couldn’t match that name. Give me the exact name on the card or ask about your entire collection.",
      );
    const inStock = focus.length
        ? focus.filter((r) => list.includes(r))
        : list.filter(eligible),
      priced = inStock.filter((r) => money(r, "value"));
    const purchased = inStock.filter((r) => money(r, "price"));
    const total = (rs, k) =>
      rs.reduce((sum, r) => sum + Number(r[k]) * Number(r.qty ?? 1), 0);
    const both = priced.filter((r) => money(r, "price"));
    const top = [...priced].sort((a, b) => b.value - a.value)[0];
    return response(
      focus.length ? "Selected estimates" : "Your collection value",
      [
        priced.length
          ? price(total(priced, "value")) +
            " in estimates across " +
            priced.length +
            " of " +
            inStock.length +
            " in-stock entries."
          : "No estimates for these in-stock bottles.",
        purchased.length &&
          "Recorded purchase cost · " +
            price(total(purchased, "price")) +
            " across " +
            purchased.length +
            " entries.",
        top &&
          "Highest per bottle · " +
            top.name +
            " · " +
            price(top.value) +
            " (" +
            (top.valueSource || "personal estimate") +
            ")",
        both.length &&
          "Change vs purchase cost · " +
            price(total(both, "value") - total(both, "price")) +
            " across " +
            both.length +
            " entries with both amounts.",
        focus.length === 1 &&
          (focus[0].history || [])
            .slice(-3)
            .map(
              (h) =>
                h.kind +
                " · " +
                price(h.amount) +
                " · " +
                h.date +
                " · " +
                h.source,
            )
            .join("\n"),
        "Only your per-bottle estimates × quantity count. Historical shelf prices and unverified observations are excluded.",
      ]
        .filter(Boolean)
        .join("\n\n"),
      "Insights",
    );
  }
  if (intent === "compare") {
    const generic = has(
      /\b(compare (my )?(two |2 )?(bottles|spirits|whiskies)|compare two|side by side)\b/,
    );
    const picks = focus.length ? focus : generic ? active.slice(0, 2) : [];
    if (picks.length < 2 || picks.length > 4)
      return response(
        "Narrow the comparison",
        "Give me two to four distinct bottle names from your collection. I need the exact expressions to compare them.",
      );
    return response(
      "Side by side",
      picks
        .map(
          (r) =>
            desc(r) +
            (money(r, "value") ? " · your estimate " + price(r.value) : ""),
        )
        .join("\n\n"),
      "Insights",
    );
  }
  if (intent === "flight") {
    const stock = list.filter(eligible);
    const picks = stock.sort(
      (a, b) =>
        Number(b.status === "Opened") - Number(a.status === "Opened") ||
        Number(b.rating || 0) - Number(a.rating || 0),
    );
    const strength = (r) => Number(r.abv || Number(r.proof) / 2 || 101);
    const firstByCategory = new Map();
    for (const r of picks)
      if (!firstByCategory.has(r.category)) firstByCategory.set(r.category, r);
    const ordered = [...new Set([...firstByCategory.values(), ...picks])]
      .slice(0, 3)
      .sort((a, b) => strength(a) - strength(b));
    if (!ordered.length)
      return response(
        "No eligible pours",
        "I couldn’t find any in-stock bottles meeting that request.",
        "Collection",
      );
    return response(
      "A tasting flight",
      ordered.map((r, i) => i + 1 + ". " + desc(r)).join("\n\n") +
        "\n\nI favored open bottles and variety. Known strengths are ordered lightest first. Unknown strengths come last.",
    );
  }
  if (focus.length && intent !== "overview") {
    const requested = [
      [
        /\b(proof|abv|strength)\b/,
        "strength",
        (r) =>
          [r.proof && r.proof + " proof", r.abv && r.abv + "% ABV"]
            .filter(Boolean)
            .join(" · "),
      ],
      [/\b(age|how old)\b/, "age statement", (r) => r.age && r.age + " years"],
      [/\b(mash bill|ingredients)\b/, "mash bill", (r) => r.mashBill],
      [
        /\b(distillery|distilled|where was)\b/,
        "distillery",
        (r) => r.distillery,
      ],
    ].filter(([pattern]) => has(pattern));
    if (requested.length)
      return response(
        "From your collection",
        focus
          .slice(0, 4)
          .map(
            (r) =>
              r.name +
              "\n" +
              requested
                .map(([, label, get]) => get(r) || "No saved " + label)
                .join("\n"),
          )
          .join("\n\n"),
        "research",
      );
    return response(
      "From your collection",
      focus
        .slice(0, 4)
        .map((r) => [desc(r), r.source].filter(Boolean).join("\n"))
        .join("\n\n"),
    );
  }
  if (intent === "find")
    return response(
      "Find a bottle",
      "Try an exact bottle name or brand from your collection. I can also compare two bottles or explain your estimates.",
    );
  const wanted = has(/\bwish ?list\b/)
    ? rows.filter((r) => r.status === "Wishlist")
    : has(/\bfinished\b/)
      ? rows.filter((r) => r.status === "Finished")
      : list;
  const group = wanted.filter((r) =>
    focus.length ? focus.includes(r) : eligible(r),
  );
  return response(
    "Your shelf",
    group.reduce((sum, r) => sum + Number(r.qty ?? 1), 0) +
      " bottles across " +
      group.length +
      " entries.\n\n" +
      group
        .slice(0, 5)
        .map((r) => r.name)
        .join("\n"),
    "Collection",
  );
}

// Read-only maintenance triage. Suggested regression targets only.
const recommendations = {
  image:
    "Check image decoding and the fallback illustration. Reproduce with corrupt JPEG and PNG fixtures.",
  provider:
    "Check provider availability, rate limits and schema changes. Replay offline response fixtures.",
  worker:
    "Inspect queue claims and revision checks. Repeat the restart and deletion race tests.",
  validation:
    "Check input constraints and backup compatibility in an isolated restore test.",
  catalog:
    "Check the pinned checksum before rebuilding the catalog in an isolated branch.",
  database: "Verify the integrity check against a private development backup.",
  maintenance:
    "Check the scheduled catalog audit against a temporary database.",
  ui: "Reproduce a client error at mobile width with synthetic records before proposing any patch.",
};
export function proposals(events) {
  const triage = train(
    Object.fromEntries(
      Object.keys(recommendations).map((k) => [
        k,
        [k + " " + k + " " + recommendations[k]],
      ]),
    ),
  );
  return events
    .filter((e) => e.n > 0)
    .map((e) => ({
      signals: e.n,
      proposal: recommendations[triage.predict(triage.features(e.kind))],
    }));
}
