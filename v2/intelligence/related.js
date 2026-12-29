// DramValue's CC0 names do not verify facts, editions, strength or price.
export function relatedLabels(labels, row) {
  if (
    row.barcode ||
    row.year ||
    row.edition ||
    row.age ||
    row.abv ||
    row.proof ||
    row.brand ||
    row.size
  )
    return [];
  const key = (s) =>
    s.normalize("NFKC").trim().toLowerCase().replace(/\s+/g, " ");
  const name = key(row.name);
  if (
    name.length < 6 ||
    name.length > 120 ||
    /\b(?:whiskey|whisky|bourbon|private|pick|batch|release|edition)\b/.test(
      name,
    )
  )
    return [];
  const found = [];
  for (const label of labels) {
    const text = key(label);
    if (
      text.startsWith(name + " ") &&
      label.length <= 160 &&
      !/\d|\b(private|pick|batch|release|edition)\b/.test(
        text.slice(name.length),
      )
    )
      found.push(label);
  }
  return found.sort((a, b) => a.length - b.length).slice(0, 3);
}
