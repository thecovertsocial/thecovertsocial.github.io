/* Demo collection: 20 realistic bottles, stored separately from the shipped
   app's data (its own localStorage key) so nothing real is ever touched.
   `comps` are the collector's own comparable sales; `price` is cost basis. */

const d = (iso) => iso;

export const DEMO_RECORDS = [
  {
    id: "demo-1", name: "Weller Full Proof", brand: "Weller",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    edition: "Full Proof", proof: 114, abv: 57, size: 750, qty: 2,
    status: "Unopened", price: 59.99, date: d("2024-11-02"),
    location: "Rack A · shelf 2", flags: ["barrel proof"], favorite: true,
    notes: "Picked up two on release day.",
    comps: [
      { amount: 245, source: "Bourbon Blue Book (indicative)", date: d("2026-06-12") },
      { amount: 265, source: "Local secondary group", date: d("2026-09-30") },
    ],
  },
  {
    id: "demo-2", name: "Weller Special Reserve", brand: "Weller",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    proof: 90, abv: 45, size: 750, qty: 3, status: "Unopened",
    price: 27.99, date: d("2023-08-19"), location: "Rack A · shelf 1",
    comps: [],
  },
  {
    id: "demo-3", name: "Eagle Rare 17 Year", brand: "Eagle Rare",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    age: 17, proof: 101, abv: 50.5, size: 750, qty: 1, status: "Unopened",
    price: 99.99, date: d("2025-10-11"), location: "Safe · box 1",
    flags: ["limited"], favorite: true,
    notes: "Antique Collection, 2025 release.",
    comps: [{ amount: 1250, source: "Auction result", date: d("2026-03-04") }],
  },
  {
    id: "demo-4", name: "George T. Stagg", brand: "George T. Stagg",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    proof: 136.1, abv: 68.05, size: 750, qty: 1, status: "Unopened",
    price: 99.99, date: d("2025-11-20"), location: "Safe · box 1",
    flags: ["barrel proof", "limited"],
    comps: [],
  },
  {
    id: "demo-5", name: "Blanton's Original Single Barrel", brand: "Blanton's",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    proof: 93, abv: 46.5, size: 750, qty: 2, status: "Opened",
    price: 74.99, date: d("2024-02-14"), location: "Bar cart",
    flags: ["single barrel"], rating: 4,
    comps: [],
  },
  {
    id: "demo-6", name: "E.H. Taylor Jr. Small Batch", brand: "E.H. Taylor",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    proof: 100, abv: 50, size: 750, qty: 1, status: "Unopened",
    price: 49.99, date: d("2025-06-07"), location: "Rack B · shelf 3",
    flags: ["bottled in bond", "small batch"],
    comps: [],
  },
  {
    id: "demo-7", name: "Stagg Batch 24B", brand: "Stagg",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    edition: "Batch 24B", proof: 130.2, abv: 65.1, size: 750, qty: 1,
    status: "Unopened", price: 69.99, date: d("2026-01-18"),
    location: "Safe · box 2", flags: ["barrel proof"],
    comps: [{ amount: 210, source: "Local secondary group", date: d("2026-11-02") }],
  },
  {
    id: "demo-8", name: "Booker's Small Batch", brand: "Booker's",
    category: "Bourbon", distillery: "Jim Beam",
    proof: 126.5, abv: 63.25, size: 750, qty: 1, status: "Opened",
    price: 89.99, date: d("2023-12-01"), location: "Bar cart",
    flags: ["barrel proof", "small batch"], rating: 5,
    comps: [],
  },
  {
    id: "demo-9", name: "Four Roses Single Barrel", brand: "Four Roses",
    category: "Bourbon", distillery: "Four Roses Distillery",
    proof: 100, abv: 50, size: 750, qty: 2, status: "Unopened",
    price: 44.99, date: d("2025-03-22"), location: "Rack B · shelf 1",
    flags: ["single barrel"],
    comps: [],
  },
  {
    id: "demo-10", name: "Elijah Craig Barrel Proof A126", brand: "Elijah Craig",
    category: "Bourbon", distillery: "Heaven Hill",
    edition: "A126", proof: 129.8, abv: 64.9, size: 750, qty: 1,
    status: "Unopened", price: 79.99, date: d("2026-02-09"),
    location: "Rack C · shelf 1", flags: ["barrel proof"],
    comps: [],
  },
  {
    id: "demo-11", name: "Russell's Reserve 10 Year", brand: "Russell's Reserve",
    category: "Bourbon", distillery: "Wild Turkey",
    age: 10, proof: 90, abv: 45, size: 750, qty: 1, status: "Opened",
    price: 42.99, date: d("2024-07-04"), location: "Bar cart", rating: 4,
    comps: [],
  },
  {
    id: "demo-12", name: "Wild Turkey Rare Breed", brand: "Wild Turkey",
    category: "Bourbon", distillery: "Wild Turkey",
    proof: 116.8, abv: 58.4, size: 750, qty: 2, status: "Unopened",
    price: 49.99, date: d("2025-01-15"), location: "Rack C · shelf 2",
    flags: ["barrel proof"],
    comps: [],
  },
  {
    id: "demo-13", name: "Michter's 10 Year Bourbon", brand: "Michter's",
    category: "Bourbon", distillery: "Michter's Distillery",
    age: 10, proof: 94.4, abv: 47.2, size: 750, qty: 1, status: "Unopened",
    price: 179.99, date: d("2025-09-05"), location: "Safe · box 2",
    comps: [],
  },
  {
    id: "demo-14", name: "Old Forester 1920 Prohibition Style", brand: "Old Forester",
    category: "Bourbon", distillery: "Brown-Forman",
    proof: 115, abv: 57.5, size: 750, qty: 1, status: "Opened",
    price: 64.99, date: d("2024-10-27"), location: "Bar cart", rating: 4,
    comps: [],
  },
  {
    id: "demo-15", name: "Knob Creek 12 Year", brand: "Knob Creek",
    category: "Bourbon", distillery: "Jim Beam",
    age: 12, proof: 100, abv: 50, size: 750, qty: 1, status: "Unopened",
    price: 69.99, date: d("2025-05-30"), location: "Rack C · shelf 3",
    comps: [],
  },
  {
    id: "demo-16", name: "Rittenhouse Rye Bottled in Bond", brand: "Rittenhouse",
    category: "Rye", distillery: "Heaven Hill",
    proof: 100, abv: 50, size: 750, qty: 2, status: "Opened",
    price: 32.99, date: d("2023-04-11"), location: "Bar cart",
    flags: ["bottled in bond"], rating: 4,
    comps: [],
  },
  {
    id: "demo-17", name: "WhistlePig 10 Year Rye", brand: "WhistlePig",
    category: "Rye", distillery: "WhistlePig Farm",
    age: 10, proof: 100, abv: 50, size: 750, qty: 1, status: "Unopened",
    price: 89.99, date: d("2024-12-24"), location: "Rack D · shelf 1",
    comps: [],
  },
  {
    id: "demo-18", name: "Lagavulin 16 Year", brand: "Lagavulin",
    category: "Scotch", distillery: "Lagavulin Distillery",
    age: 16, proof: 86, abv: 43, size: 750, qty: 1, status: "Opened",
    price: 94.99, date: d("2025-02-01"), location: "Bar cart", rating: 5,
    comps: [],
  },
  {
    id: "demo-19", name: "Redbreast 12 Year", brand: "Redbreast",
    category: "Irish Whiskey", distillery: "Midleton Distillery",
    age: 12, proof: 80, abv: 40, size: 750, qty: 1, status: "Unopened",
    price: 74.99, date: d("2025-08-16"), location: "Rack D · shelf 2",
    comps: [],
  },
  {
    id: "demo-20", name: "Pappy Van Winkle 15 Year", brand: "Pappy Van Winkle",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    age: 15, proof: 107, abv: 53.5, size: 750, qty: 1, status: "Unopened",
    price: 119.99, date: d("2022-12-15"), location: "Safe · box 1",
    flags: ["limited"], favorite: true,
    notes: "Inherited allocation. Never opened.",
    comps: [],
  },
  {
    id: "demo-21", name: "Buffalo Trace Kosher Rye Recipe", brand: "Buffalo Trace",
    category: "Bourbon", distillery: "Buffalo Trace Distillery",
    proof: 94, abv: 47, size: 750, qty: 1, status: "Unopened",
    price: 39.99, date: d("2024-05-08"), location: "Rack B · shelf 2",
    comps: [],
  },
];

/** Sample label text used by the scan screen, shaped like real OCR output. */
export const SAMPLE_LABELS = [
  {
    id: "weller-fp",
    label: "Weller Full Proof",
    text: `WELLER
FULL PROOF
KENTUCKY STRAIGHT BOURBON WHISKEY
114 PROOF · 750 ML
BUFFALO TRACE DISTILLERY
FRANKFORT, KENTUCKY`,
  },
  {
    id: "eagle-17",
    label: "Eagle Rare 17",
    text: `EAGLE RARE
17 YEARS OLD
KENTUCKY STRAIGHT BOURBON WHISKEY
101 PROOF
750ml
BUFFALO TRACE DISTILLERY
BOTTLED 2025`,
  },
  {
    id: "blantons",
    label: "Blanton's",
    text: `BLANTON'S
ORIGINAL SINGLE BARREL
KENTUCKY STRAIGHT BOURBON WHISKEY
93 PROOF
750 ML
RICK NO. 12 · FLOOR 3 · WAREHOUSE H
DSP-KY-19`,
  },
  {
    id: "store-pick",
    label: "Store pick (noisy OCR)",
    text: `WELLER ANT1QUE 107
STORE PICK - SELECTED BY MAIN ST WINE
KENTUCKY STRAIGHT BOURBON WHISKEY
107 PRO0F   750ML
AGED 7 YEARS`,
  },
  {
    id: "lagavulin",
    label: "Lagavulin 16",
    text: `LAGAVULIN
AGED 16 YEARS
ISLAY SINGLE MALT SCOTCH WHISKY
43% ALC/VOL
750 ML`,
  },
];
