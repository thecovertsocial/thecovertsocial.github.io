// Imported only by --lab. Synthetic inventory in tab memory only.
const bottle = {
  name: "Sample Reserve",
  brand: "Sample",
  category: "Bourbon",
  size: "750",
  proof: "90",
  qty: 1,
  status: "Unopened",
  id: "practice",
  notes: "Fictional bottle for price comparison tests.",
};
let rows = [bottle],
  rev = 0;
export async function request(path, data) {
  if (path === "load")
    return {
      rows: structuredClone(rows),
      rev,
      owner: "lab",
      me: "lab",
      links: [],
      owners: [],
    };
  if (path === "save") {
    rows = structuredClone(data.rows);
    return { rev: ++rev };
  }
  throw Error("This preview supports local bottle testing only.");
}
export function examples(row) {
  if (row.id !== bottle.id) return;
  return {
    schema: "covert-quotes-1",
    quotes: [
      {
        source: "Example A",
        type: "secondary",
        amount: 60,
        low: 55,
        high: 70,
        samples: 12,
      },
      {
        source: "Example B",
        type: "secondary",
        amount: 65,
        low: 60,
        high: 72,
        samples: 6,
      },
      { source: "Example C", type: "hammer", amount: 48, samples: 1 },
      { source: "Example D", type: "inclusive", amount: 56, samples: 1 },
    ].map((q) => ({
      ...q,
      name: bottle.name,
      brand: bottle.brand,
      size: 750,
      proof: 90,
      currency: "USD",
      date: "2026-01-01",
    })),
  };
}
