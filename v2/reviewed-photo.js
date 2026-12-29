// Hashes only. These exact Open Food Facts contributor photos were
// visually checked against their labels on 2026-12-27. A new upload
// always goes back through manual review, even on a known barcode.
const reviewed = new Map(
  Object.entries({
    "00080686001409":
      "04962cad27e6ad9b502a294e7dd6d54c79d7f152907e4a0cd83079135d71ea30",
    "00080686012405":
      "75f34d2fdf2b8dd88b524a9dbcffd65398f9efd8dedc24e27eb7303aff1aacc2",
    "00082184038727":
      "1eaa1c7cf37125f7e47645f9dccae295e372d180f9c2505f06e562becffc7b27",
    "00083664872466":
      "0d6d95d52f401a923680a2c3b719cf29b6d660bbec71c725485aa6a9c1ede204",
    "00085246139431":
      "585061a329bcce8d33a69a62c6fc66fd74958ff91ec20ff5ce26f13b6a717594",
    "00087000005525":
      "8b26eebac28ebf158a8d1abc26769d20bd35bd6161c361b97959fdb1a9702382",
    "00096749021345":
      "7cc05e402db52fde059cf206bd49e58414cd13391e91d1ebefd30a65b6697f22",
    "00096749702756":
      "709d6cfdc5460d8884be80fce60d7c9cf50b21eb8329cef1fc4e64cd3bc14c03",
    "00721059897501":
      "278dd3ef761459b0c4189ce0c73bd028bef2c7985a9ec839570b103293a6db06",
  }),
);
export async function reviewedImage(code, photo) {
  const expected = reviewed.get(String(code).padStart(14, "0"));
  if (!expected || !globalThis.crypto?.subtle) return false;
  try {
    const bytes = Uint8Array.from(atob(photo.split(",")[1]), (c) =>
      c.charCodeAt(0),
    );
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return (
      expected ===
      Array.from(new Uint8Array(digest), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("")
    );
  } catch {
    return false;
  }
}
