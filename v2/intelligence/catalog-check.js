// Read-only verification of upstream CC BY 4.0 data. Never replaces the
// installed index or approves a new release without an independent review.
import { createHash } from "node:crypto";
import { verifyCatalog } from "./research.js";
import { execFileSync } from "node:child_process";
const read = (file) =>
  execFileSync(
    "curl",
    [
      "--silent",
      "--show-error",
      "--fail",
      "--max-time",
      "45",
      "--max-filesize",
      "12000000",
      "https://raw.githubusercontent.com/the-remade-agency/global-spirits-inventory/main/data/" +
        file,
    ],
    { maxBuffer: 12000000 },
  );
const manifest = JSON.parse(read("manifest.json"));
const csv = read("spirits_inventory.csv");
const sha = createHash("sha256").update(csv).digest("hex");
if (sha !== manifest.sha256_spirits_inventory_csv)
  throw Error("Source checksum mismatch");
if (sha !== "8711e4b3c0b4b8762ed4cf9c7afa8f02f09e8004b4412ff12c56c502f8385836")
  throw Error(
    "New inventory available. Review its license, schema and merges before updating.",
  );
verifyCatalog();
console.log(
  "PASS published catalog, current pin and installed index verified",
  manifest.built,
  manifest.rows,
);
