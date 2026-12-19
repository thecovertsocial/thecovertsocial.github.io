// Original neutral fallback illustrations. No branded product labels.
const finishes = [
  ["#25100b", "#ae4917", "#f09932", "#ebe0c2", "#633019", "#e5d7c2"],
  ["#0f221d", "#20473a", "#9aad77", "#152d27", "#eed6a4", "#d7dfd3"],
  ["#240b0e", "#873226", "#dc6e30", "#731f22", "#f6d48f", "#e8d1c6"],
  ["#17272f", "#527280", "#c6dbde", "#f4efe3", "#273c43", "#d5dee1"],
];
let serial = 0;
export function bottleArt(category, brand, escape) {
  const k = String(category || "").toLowerCase();
  const variant = /vodka|gin|tequila/.test(k)
    ? 3
    : /cognac|rum|brandy/.test(k)
      ? 2
      : /rye|irish|scotch/.test(k)
        ? 1
        : 0;
  const [edge, mid, glint, paper, ink, bg] = finishes[variant];
  const id = "glass" + serial++;
  const shape = [
    "M40 22H60V57Q60 62 69 66L82 72Q87 75 87 84V186Q87 194 80 194H20Q13 194 13 186V84Q13 75 18 72L31 66Q40 62 40 57Z",
    "M41 22H59V56Q59 67 68 73Q81 80 81 100V185Q81 194 74 194H26Q19 194 19 185V100Q19 80 32 73Q41 67 41 56Z",
    "M40 22H60V63C60 81 95 76 93 110L87 185Q86 194 78 194H22Q14 194 13 185L7 110C5 76 40 81 40 63Z",
    "M41 20H59V65Q59 72 69 75Q80 78 80 94V185Q80 194 74 194H26Q20 194 20 185V94Q20 78 31 75Q41 72 41 65Z",
  ][variant];
  const mark = escape(
    Array.from(String(brand || "C").trim())[0]?.toUpperCase() || "C",
  );
  return `<div class="bottle" style="--ground:${bg}"><svg aria-hidden="true" viewBox="0 0 100 210">
 <defs><linearGradient id="${id}"><stop stop-color="${edge}"/><stop offset=".12" stop-color="${mid}"/><stop offset=".21" stop-color="${glint}"/><stop offset=".27" stop-color="${mid}"/><stop offset=".65" stop-color="${edge}"/><stop offset=".9" stop-color="${mid}"/><stop offset="1" stop-color="${edge}"/></linearGradient>
 <linearGradient id="${id}cap"><stop stop-color="#312318"/><stop offset=".35" stop-color="#bb9359"/><stop offset=".7" stop-color="#775227"/><stop offset="1" stop-color="#231711"/></linearGradient></defs>
 <ellipse cx="50" cy="194" rx="40" ry="4" fill="#261d14" opacity=".18"/>
 <path d="${shape}" fill="url(#${id})" stroke="${edge}" stroke-width="1"/>
 <rect x="38" y="9" width="24" height="24" rx="3" fill="url(#${id}cap)"/>
 <path d="M39 26H61 M40 30H60 M44 39V57 M25 97V173" stroke="#ffeed3" stroke-opacity=".5" stroke-width="1.4"/>
 <rect x="22" y="100" width="56" height="66" rx="2" fill="${paper}"/>
 <rect x="25" y="103" width="50" height="60" fill="none" stroke="${ink}" stroke-width=".65" opacity=".75"/>
 <path d="M36 114H64 M34 150H66 M42 154H58" stroke="${ink}"/>
 <text x="50" y="141" text-anchor="middle" font-size="27" font-family="Fraunces" fill="${ink}">${mark}</text>
 <path d="M27 185Q50 188 73 185" stroke="${glint}" opacity=".6" stroke-width="2" fill="none"/></svg></div>`;
}
