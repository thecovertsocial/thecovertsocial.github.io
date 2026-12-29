// Compare by value, ignoring Firestore's field ordering. Missing IDs represent
// deletes only relative to the last acknowledged snapshot.
export const canonical = (value) =>
  JSON.stringify(value, (_, v) =>
    v && typeof v === "object" && !Array.isArray(v)
      ? Object.fromEntries(
          Object.entries(v).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)),
        )
      : v,
  );
const same = (l, r) => canonical(l) === canonical(r);
export const byId = (rows) => new Map(rows.map((x) => [x.id, x]));
export function reconcile(base, local, remote, decisions = new Map()) {
  const [b, l, r] = [base, local, remote].map(byId);
  const rows = [],
    conflicts = [];
  for (const id of new Set([...r.keys(), ...l.keys(), ...b.keys()])) {
    const before = b.get(id),
      mine = l.get(id),
      theirs = r.get(id);
    let result;
    if (same(mine, theirs) || same(before, mine)) result = theirs;
    else if (same(before, theirs)) result = mine;
    else if (decisions.has(id))
      result = decisions.get(id) === "local" ? mine : theirs;
    else {
      conflicts.push({ id, before, mine, theirs });
      continue;
    }
    if (result) rows.push(result);
  }
  return { rows, conflicts };
}
