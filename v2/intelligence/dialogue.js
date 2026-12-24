// Keep conversational context in transient memory, bound to the session and
// current vault revision. No raw inventory, notes, prices or photos enter prompts.
const factual =
  /\b(price|worth|cost|market|spent|valuation|estimate[s]?|proof|abv|strength|stronger|distill\w*|old|age|year|mash|quantity|how many|compare|versus|vs|count|summarize|total|backup|add|delete|share|invite|export|navigate|settings|account|sync|change|password|favorite[s]?|wishlist|scan|research)\b/i;
const sensory =
  /\b(hello|hi|hey|thanks|why|taste|tasting|scent|smell|aroma[s]?|palate|finish|nose|sip|savor|water|ice|glass\w*|flight|pour|pair\w*|snack\w*|food|beginner|recommend\w*|choose|enjoy|serve|serving|try|suggest\w*|describe|explain|flavou?r[s]?)\b/i;
function safeText(value) {
  return value.replace(/[<>\u0000-\u001f]/g, " ").slice(0, 400);
}
export function dialogue(chat, now = Date.now) {
  const memory = new Map(),
    ttl = 600000;
  const pending = new Map();
  function sweep() {
    for (const [key, v] of memory) if (v.expires <= now()) memory.delete(key);
  }
  const timer = setInterval(sweep, 60000);
  timer.unref();
  return {
    forget: (key) => {
      memory.delete(key);
      pending.delete(key);
    },
    async respond({ key, conversation, rev, question, rows, base, permit }) {
      sweep();
      if (!/^[a-f\d-]{36}$/.test(conversation || "")) return base;
      const prev = memory.get(key);
      const turns =
        prev?.conversation === conversation && prev.rev === rev
          ? prev.turns
          : [];
      const prior = turns.at(-1);
      if (factual.test(question) || (!sensory.test(question) && !prior))
        return base;
      if (!permit())
        return { ...base, model: base.model + " · daily chat limit reached" };
      const names = rows
        .filter(
          (r) =>
            !["Wishlist", "Finished"].includes(r.status) &&
            r.qty !== 0 &&
            r.qty !== "0",
        )
        .filter(
          (r) =>
            r.name.length <= 80 &&
            (question.toLowerCase().includes(r.name.toLowerCase()) ||
              (base.title === "A tasting flight" &&
                base.text.includes(r.name))),
        )
        .sort((a, b) => base.text.indexOf(a.name) - base.text.indexOf(b.name))
        .slice(0, 3)
        .map((r) => safeText(r.name));
      const topic = names.length
        ? "Bottles in this discussion: " + names.join(", ")
        : prior?.topic || "";
      const q = safeText(question);
      if (pending.has(key)) throw Error("Conversation busy");
      const token = Symbol();
      pending.set(key, token);
      let text;
      try {
        text = await chat.reply(q, turns, topic);
        if (pending.get(key) !== token) throw Error("Session ended");
      } finally {
        if (pending.get(key) === token) pending.delete(key);
      }

      // A model may suggest tasting technique. Numeric claims, asserted actions,
      // URLs and control markup must never be presented as verified data.
      const withoutNames = names.reduce((a, n) => a.replaceAll(n, ""), text);
      if (
        !text ||
        text.length > 720 ||
        /[<>$£€%]|https?:|\b(?:proof|abv|valuation|price|distilled|medical|diagnos\w*|guarantee|i(?:'ve| have)? (?:added|deleted|changed|saved|updated|sent))\b|\d/i.test(
          withoutNames,
        )
      )
        throw Error("Unsupported generated claim");
      const next = {
        turns: [...turns, { question: q, text, topic }].slice(-2),
        expires: now() + ttl,
        conversation,
        rev,
      };
      if (memory.size >= 64) memory.delete(memory.keys().next().value);
      memory.set(key, next);
      return {
        title: "Tasting conversation",
        text,
        model: "Local Qwen3 · AI suggestion",
        facts:
          base.title === "A tasting flight" &&
          /\b(flight|pour|which|order)\b/i.test(question)
            ? base.text
            : undefined,
      };
    },
  };
}
