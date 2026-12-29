import { checkedSKU } from "./market.js";
import {
  Sparkles,
  ScanSearch,
  ArrowUp,
  ArrowRight,
  ChevronRight,
  BookOpen,
  Check,
  RotateCw,
} from "lucide";
import { compatibleListing } from "./fill.js";
function safeURL(raw) {
  try {
    const u = new URL(raw);
    if (u.protocol === "https:" && !u.username && !u.password) return u.href;
  } catch {}
  return "#";
}
const prompts = [
  "Summarize my collection",
  "Compare two bottles",
  "Explain my estimates",
  "How do I share?",
];
const labelsByState = {
  queued: "In queue",
  running: "Checking",
  retry: "Retry scheduled",
  failed: "Check failed",
  manual: "Add details",
  review: "Review match",
  ready: "Checked",
  dismissed: "Set aside",
};
export const attribution =
  '<p class="credit">Adapted from <a href="https://github.com/the-remade-agency/global-spirits-inventory" target="_blank" rel="noreferrer">Global Spirits Inventory</a> by E. Pace, The Remade Agency · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>';
export function intelligenceUI({
  researchOnly = false,
  btn,
  icon,
  esc,
  api,
  state,
  show,
  close,
  modal,
  load,
  edit,
  labels,
  toast,
  navigate,
}) {
  let ticket;
  const askIcon = icon(Sparkles);
  const tabs = (active) =>
    researchOnly
      ? ""
      : `<div class="ci-tabs">${btn("ask", "Concierge", Sparkles, active === "ask" ? "selected" : "")}${btn("research", "Research", ScanSearch, active === "research" ? "selected" : "")}</div>`;
  function launcher() {
    const data = state().intel || {},
      pending = (data.queued || 0) + (data.retry || 0) + (data.running || 0);
    if (researchOnly)
      return `<div class="ci-launch">${btn("research", "Bottle research", ScanSearch)}<span class="ci-note">${data.review ? data.review + " to review" : "Private"}</span></div>`;
    return `<div class="ci-launch"><button type="button" data-act="ask">${askIcon}<span>Covert Intelligence</span></button>
     ${btn("research", data.review ? data.review + " to review" : pending ? pending + " checking" : "Research", ChevronRight, "ci-count")}</div>`;
  }
  let conversation;
  // iOS can shrink the visual viewport without resizing the page layout.
  function fitChat() {
    const form = modal.querySelector("#askForm");
    if (!form || !modal.open) return;
    const viewport = window.visualViewport;
    if (viewport && viewport.scale === 1) {
      modal.style.setProperty(
        "--chat-height",
        Math.round(viewport.height) + "px",
      );
      modal.style.setProperty(
        "--chat-bottom",
        Math.max(
          0,
          Math.round(window.innerHeight - viewport.height - viewport.offsetTop),
        ) + "px",
      );
    }
    if (form.matches(":focus-within") || modal.querySelector(".ci-reply"))
      modal.scrollTop = modal.scrollHeight;
  }
  window.visualViewport?.addEventListener("resize", fitChat);
  window.addEventListener("resize", fitChat);

  function ask() {
    conversation = crypto.randomUUID();
    show(
      "Covert Intelligence",
      tabs("ask") +
        `<section class="ci-body">
   <div class="ci-intro">${askIcon}<h3>What’s on your shelf?</h3><p>Find bottles, compare details, understand recorded values or get help managing your collection.</p></div>
   <div class="ci-prompts">${prompts.map((q, i) => btn("prompt:" + i, q)).join("")}</div>
   <div id="conversation" role="log" aria-label="Concierge answers" aria-live="polite"></div>
   <form id="askForm">${state().cloudAvailable ? '<label class="check"><input type="checkbox" name="allowCloud">Let Cloudflare classify filtered keywords for this question</label>' : ""}
   <div class="ci-message"><input name="question" type="text" aria-label="Ask about your collection" autocomplete="off" placeholder="Ask the concierge…" maxlength="400" required><button type="submit" aria-label="Send question" class="primary">${icon(ArrowUp)}</button></div>
   <p class="ci-note">${state().chatAvailable ? "Local Qwen3 · Suggestions can be wrong. Collection facts use saved records." : "Private by default · Answers use saved records."}</p></form>
   </section>`,
    );
    modal.querySelector("#askForm").addEventListener("focusin", fitChat);
    fitChat();
  }
  async function send(question) {
    const form = modal.querySelector("#askForm"),
      log = modal.querySelector("#conversation");
    if (!form || !question.trim()) return;
    const q = question.trim();
    const row = document.createElement("div");
    row.innerHTML = `<p class="ci-question">${esc(q)}</p><p role="status">Checking your collection…</p>`;
    log.appendChild(row);
    modal.querySelector(".ci-intro")?.remove();
    modal.querySelector(".ci-prompts")?.remove();
    form.elements.question.value = "";
    form.elements.question.blur();
    modal.scrollTop = modal.scrollHeight;
    try {
      const allowCloud = form.elements.allowCloud?.checked;
      if (form.elements.allowCloud) form.elements.allowCloud.checked = false;
      const result = await api("concierge", {
        question: q,
        conversation,
        owner: state().owner,
        allowCloud,
      });
      if (!form.isConnected) return;
      row.querySelector("[role=status]").remove();
      row.insertAdjacentHTML(
        "beforeend",
        `<div class="ci-reply"><small>${esc(result.model)}</small><h3>${esc(result.title)}</h3>${result.facts ? "<p><b>From your collection</b><br>" + esc(result.facts) + "</p>" : ""}<p>${esc(result.text)}</p>${result.route ? btn("go:" + result.route, result.route === "research" ? "Open research" : result.route, ArrowRight) : ""}</div>`,
      );
      row.scrollIntoView({ block: "start", behavior: "instant" });
    } catch (e) {
      row.querySelector("[role=status]").textContent =
        "Unable to answer right now. Try again later or open your collection.";
      if (e.status === 401) throw e;
    }
  }
  function itemLine(j) {
    const index = state().rows.findIndex((x) => x.id === j.id);
    const row = state().rows[index];
    return row
      ? `<button type="button" class="ci-line" data-act="inspect:${index}"><b>${esc(row.name)}</b><span>${esc(labelsByState[j.status])}</span>${icon(ChevronRight)}</button>`
      : "";
  }
  async function hub() {
    await load(state().owner);
    const data = await api("intelligence", { owner: state().owner });
    show(
      "Covert Intelligence",
      tabs("research") +
        `<section class="ci-body">
  <div class="ci-head"><h3>Bottle research</h3>${btn("researchRefresh", "Refresh research", RotateCw, "link", true)}</div>
  <p>${researchOnly ? "The separate worker can check names after sign-out. Results apply when you sync." : "Research continues after sign-out while the private server runs."} Only empty fields can be filled. Verify the label before confirming a match.</p>
  <div class="ci-totals"><div><b>${data.summary.ready || 0}</b>Checked</div><div><b>${data.summary.review || 0}</b>To review</div><div><b>${(data.summary.manual || 0) + (data.summary.failed || 0)}</b>Need details</div></div>
  ${data.jobs.length ? data.jobs.map(itemLine).join("") : btn("go:Add bottle", "Add a bottle", ArrowRight)}
  <p class="ci-note">Up to 80 recent results, with reviews first. You can also open research from any bottle.</p>
  ${attribution}</section>`,
    );
  }
  function evidence(c) {
    const values = Object.entries(c.fields).filter(
      ([key, v]) => v && key !== "attribution",
    );
    return `<dl class="ci-fields">${values.map(([k, v]) => "<dt>" + esc(labels[k] || k) + "</dt><dd>" + esc(v) + "</dd>").join("")}</dl>
   ${c.conflicts.length ? `<p class="ci-caution">Check ${esc(c.conflicts.map((k) => labels[k] || k).join(", "))}. Existing entries take priority.</p>` : ""}
   <p class="ci-note">${c.id === "off" ? "Open Food Facts · ODbL" : "Inventory verified " + esc(c.date)} · <a href="${esc(safeURL(c.source))}" target="_blank" rel="noreferrer">Source ${icon(ArrowRight)}</a>${c.secondary ? "<br>" + esc(c.secondary) : ""}</p>`;
  }
  function references(info, row) {
    const p = info.listing;
    const hints = info.related?.length
      ? `<details class="ci-option"><summary>Similar label names</summary><p>Compare spellings only. These suggestions are unverified.</p><ul>${info.related.map((n) => "<li>" + esc(n) + "</li>").join("")}</ul><a href="https://huggingface.co/datasets/datamatters24/dramvalue-whisky-prices" target="_blank" rel="noreferrer">DramValue · CC0</a></details>`
      : "";
    if (!compatibleListing(row, p)) return hints;
    return (
      hints +
      `<section class="ci-option">
    <small>Dated US price references</small><h3>${esc(p.name)}</h3>
    <p>${esc(p.size)} mL · ${esc(p.proof)} proof<br>Matched by name. Check the bottle and release. Your valuation stays unchanged.</p>
    ${p.entries.map((e) => `<p><b>$${Number(e.amount).toFixed(2)} · ${esc(e.kind)}</b><br>${e.edition ? esc(e.edition) + "<br>" : ""}<span class="ci-note">Retrieved ${esc(e.date)} · <a href="${esc(safeURL(e.url))}" target="_blank" rel="noreferrer">${esc(e.source)}</a></span></p>`).join("")}
    <p class="credit">Adapted from <a href="https://barreldex.com/data/" target="_blank" rel="noreferrer">BarrelDex (barreldex.com)</a> · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a> · Low confidence for current value</p></section>`
    );
  }
  async function inspect(i) {
    let row = state().rows[i];
    if (!row) return;
    const info = await api("intelligence", {
      owner: state().owner,
      id: row.id,
    });
    ticket = info.token;
    if (info.rev !== undefined && info.rev !== state().rev) {
      await load(state().owner);
      i = state().rows.findIndex((r) => r.id === row.id);
      if (i < 0 || state().rev !== info.rev) return hub();
      row = state().rows[i];
    }
    const selected = info.candidates?.find((c) => c.id === info.selected);
    const waiting = ["queued", "running", "retry"].includes(info.status);
    const notice = {
      quota:
        "Daily public lookup limit reached. Local research is still available.",
      partial: "Only some public data was available.",
      conflict: "The public listing has a different bottle size.",
      checked: "Public lookup complete.",
    }[info.online];
    show(
      "Bottle research",
      `<section class="ci-body">
  ${btn("research", "Research list", BookOpen, "link")}
  <small>${esc(labelsByState[info.status])}</small><h3>${esc(row.name)}</h3>
  <p>${waiting ? "Checking saved details. Return here after processing." : info.status === "manual" ? "No reliable match yet. Add a distillery, barcode or expression to narrow the search." : info.status === "failed" ? "The lookup failed after retries. Existing details are safe." : info.status === "review" ? "Which expression is on the label? Check strength and release. Choosing one fills empty fields only." : selected ? (info.confirmed ? "Confirmed by you." : selected.confidence === "Medium" ? "Medium confidence · Single catalog match. Check the label before relying on these details." : "High confidence · Corroborated expression.") + " Bottle size and release can vary." : ""}</p>
  ${notice ? "<p>" + esc(notice) + "</p>" : ""}
  ${info.sources?.length ? `<p class="ci-note">${info.sources.map(esc).join("<br>")}</p>` : ""}
  ${info.checked ? `<p class="ci-note">Researched ${esc(new Date(info.checked).toLocaleString())}</p>` : ""}
  ${selected ? `<div class="ci-option"><b>${esc(selected.label)}</b>${info.applied?.length ? "<p class=ci-note>" + info.applied.length + " details added</p>" : "<p>No fields changed.</p>"}${evidence(selected)}</div>` : ""}
  ${info.status === "review" ? info.candidates.map((c) => `<section class="ci-option"><b>${esc(c.label)}</b>${c.id === "off" && info.photo ? `<img alt="Product photo" src="${esc(info.photo)}"><p>Open Food Facts contributors · CC BY-SA 3.0</p>` : ""}${evidence(c)}${btn("choose:" + i + ":" + c.id, "Confirm match", Check, "primary")}</section>`).join("") : ""}
  ${info.evidence?.length ? `<details><summary>Sources for saved details</summary>${info.evidence.map((s) => `<p><a href="${esc(safeURL(s.source))}" target="_blank" rel="noreferrer">${esc(s.label)}</a><br>${esc(s.fields.map((k) => labels[k] || k).join(", "))}</p><p class="ci-note">${esc(s.confidence)} · ${esc(new Date(s.checked).toLocaleDateString())}${s.date ? " · Inventory verified " + esc(s.date) : ""}${s.secondary ? "<br>" + esc(s.secondary) : ""}</p>`).join("")}</details>` : ""}
  ${references(info, row)}
  ${(info.observations || []).map((q) => `<div class="ci-option"><b>$${Number(q.amount).toFixed(2)} · ${esc(q.kind)}</b><p>${esc(q.date)} · ${esc(q.source)} · Low confidence for current value</p><p>Your estimate stays unchanged.</p></div>`).join("")}
  <div class="actions">${btn("edit:" + i, "Edit manually")}${waiting ? btn("updateResearch:" + i, "Refresh", RotateCw) : btn("retryResearch:" + i, "Research again", RotateCw)}${waiting || info.status === "review" ? btn("dismissResearch:" + i, "Set aside") : ""}</div>
  ${
    !researchOnly && checkedSKU(row)
      ? `<section class="ci-option"><h3>Daily retail checks</h3><p>While this private server runs, send only the barcode to Open Prices once a day, including after sign-out. Checks can retry on failure. Changes to the bottle identity cancel them. Your estimate stays unchanged.</p>
  ${info.watch?.checked ? `<p>Last successful check · ${esc(new Date(info.watch.checked).toLocaleString())}</p>${info.watch.observations.map((q) => `<p><b>USD ${Number(q.amount).toFixed(2)} · ${esc(q.kind)}</b><br>${esc(q.date)} · ${esc(q.source)} ${q.url ? `<a href="${esc(safeURL(q.url))}" target="_blank" rel="noreferrer">Source</a>` : ""}</p>`).join("") || "<p>No matching retail prices.</p>"}` : ""}
  ${info.watch?.failed ? "<p>Latest check failed. Retry scheduled.</p>" : ""}
  ${info.watch ? btn("stopPriceWatch:" + i, "Stop daily checks") : btn("priceWatch:" + i, "Enable daily checks")}</section>`
      : ""
  }
  ${!researchOnly && row.barcode && !waiting ? `<p>Optional background lookup sends only this barcode to Open Food Facts and Open Prices. Verify photos and prices before use.</p>${btn("onlineResearch:" + i, "Check public sources", ScanSearch)}` : ""}
  ${attribution}</section>`,
    );
  }
  async function action(a, id) {
    if (a === "ask") return ask();
    if (a === "prompt") return send(prompts[Number(id)]);
    if (a === "research") return hub();
    if (a === "researchRefresh") return hub();
    if (a === "go") {
      close();
      return id === "research" ? hub() : navigate(id);
    }
    const [num, choice] = id.split(":"),
      i = Number(num),
      row = state().rows[i];
    if (!row) return;
    if (a === "inspect") return inspect(i);
    if (a === "updateResearch") {
      await load(state().owner);
      return inspect(state().rows.findIndex((x) => x.id === row.id));
    }
    const kind = {
      choose: "choose",
      dismissResearch: "dismiss",
      retryResearch: "retry",
      onlineResearch: "online",
      priceWatch: "watch",
      stopPriceWatch: "unwatch",
    }[a];
    const request = {
      owner: state().owner,
      id: row.id,
      rev: state().rev,
      kind,
      token: ticket,
      choice,
    };
    try {
      await api("research", request);
    } catch (e) {
      if (e.status !== 409) throw e;
      await load(request.owner);
      await hub();
      toast("Collection updated. Review the latest result.");
      return;
    }
    close();
    if (kind === "choose" || kind === "dismiss") await load(request.owner);
    if (kind === "choose") {
      toast("Match confirmed. Existing details kept.");
      return;
    }
    if (kind === "watch" || kind === "unwatch") return inspect(i);
    if (kind === "dismiss") return toast("Research set aside");
    return hub();
  }
  return {
    attribution,
    launcher,
    action,
    send,
    link: (i) =>
      btn("inspect:" + i, "Bottle research", ScanSearch, "ci-detail"),
  };
}
