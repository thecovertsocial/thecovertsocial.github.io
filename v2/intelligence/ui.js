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
const prompts = [
  "Summarize my collection",
  "Suggest a tasting flight",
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
const attribution =
  '<p class="credit">Adapted from <a href="https://github.com/the-remade-agency/global-spirits-inventory" target="_blank" rel="noreferrer">Global Spirits Inventory</a> by E. Pace, The Remade Agency · <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">CC BY 4.0</a></p>';
export function intelligenceUI({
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
  const askIcon = icon(Sparkles);
  const tabs = (active) =>
    `<div class="ci-tabs">${btn("ask", "Concierge", Sparkles, active === "ask" ? "selected" : "")}${btn("research", "Research", ScanSearch, active === "research" ? "selected" : "")}</div>`;
  function launcher() {
    const data = state().intel || {},
      pending = (data.queued || 0) + (data.retry || 0) + (data.running || 0);
    return `<div class="ci-launch"><button type="button" data-act="ask">${askIcon}<span>Covert Intelligence</span></button>
     ${btn("research", data.review ? data.review + " to review" : pending ? pending + " checking" : "Research", ChevronRight, "ci-count")}</div>`;
  }
  function ask() {
    show(
      "Covert Intelligence",
      tabs("ask") +
        `<section class="ci-body">
   <div class="ci-intro">${askIcon}<h3>What’s on your shelf?</h3><p>Ask about your collection, plan a tasting or find a feature.</p></div>
   <div class="ci-prompts">${prompts.map((q, i) => btn("prompt:" + i, q)).join("")}</div>
   <div id="conversation" role="log" aria-label="Concierge answers" aria-live="polite"></div>
   <form id="askForm">${state().cloudAvailable ? '<label class="check"><input type="checkbox" name="allowCloud">Let Cloudflare classify filtered keywords for this question</label>' : ""}
   <div class="ci-message"><input name="question" type="text" aria-label="Ask about your collection" autocomplete="off" placeholder="Ask the concierge…" maxlength="400" required><button type="submit" aria-label="Send question" class="primary">${icon(ArrowUp)}</button></div>
   <p class="ci-note">Private by default · Answers use saved records.</p></form>
   </section>`,
    );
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
        owner: state().owner,
        allowCloud,
      });
      if (!form.isConnected) return;
      row.querySelector("[role=status]").remove();
      row.insertAdjacentHTML(
        "beforeend",
        `<div class="ci-reply"><small>${esc(result.model)}</small><h3>${esc(result.title)}</h3><p>${esc(result.text)}</p>${result.route ? btn("go:" + result.route, result.route === "research" ? "Open research" : result.route, ArrowRight) : ""}</div>`,
      );
      modal.scrollTop = modal.scrollHeight;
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
  <p>Research continues after sign-out while the private server runs. Only empty fields can be filled. Verify the label before confirming a match.</p>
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
   <p class="ci-note">${c.id === "off" ? "Open Food Facts · ODbL" : "Inventory verified " + esc(c.date)} · <a href="${esc(c.source)}" target="_blank" rel="noreferrer">Source ${icon(ArrowRight)}</a>${c.secondary ? "<br>" + esc(c.secondary) : ""}</p>`;
  }
  async function inspect(i) {
    const row = state().rows[i];
    if (!row) return;
    const info = await api("intelligence", {
      owner: state().owner,
      id: row.id,
    });
    if (info.rev !== state().rev) {
      await load(state().owner);
      i = state().rows.findIndex((r) => r.id === row.id);
      if (i < 0 || state().rev !== info.rev) return hub();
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
  <p>${waiting ? "Checking saved details. Return here after processing." : info.status === "manual" ? "No reliable match yet. Add a distillery, barcode or expression to narrow the search." : info.status === "failed" ? "The lookup failed after retries. Existing details are safe." : info.status === "review" ? "Which expression is on the label? Check strength and release. Choosing one fills empty fields only." : selected ? (info.confirmed ? "Confirmed by you." : "High confidence · Corroborated expression.") + " Bottle size and release can vary." : ""}</p>
  ${notice ? "<p>" + esc(notice) + "</p>" : ""}
  ${info.checked ? `<p class="ci-note">Researched ${esc(new Date(info.checked).toLocaleString())}</p>` : ""}
  ${selected ? `<div class="ci-option"><b>${esc(selected.label)}</b>${info.applied?.length ? "<p class=ci-note>" + info.applied.length + " details added</p>" : "<p>No fields changed.</p>"}${evidence(selected)}</div>` : ""}
  ${info.status === "review" ? info.candidates.map((c) => `<section class="ci-option"><b>${esc(c.label)}</b>${c.id === "off" && info.photo ? `<img alt="Product photo" src="${esc(info.photo)}"><p>Open Food Facts contributors · CC BY-SA 3.0</p>` : ""}${evidence(c)}${btn("choose:" + i + ":" + c.id, "Confirm match", Check, "primary")}</section>`).join("") : ""}
  ${info.evidence?.length ? `<details><summary>Sources for saved details</summary>${info.evidence.map((s) => `<p><a href="${esc(s.source)}" target="_blank" rel="noreferrer">${esc(s.label)}</a><br>${esc(s.fields.map((k) => labels[k] || k).join(", "))}</p><p class="ci-note">${esc(s.confidence)} · ${esc(new Date(s.checked).toLocaleDateString())}${s.date ? " · Inventory verified " + esc(s.date) : ""}${s.secondary ? "<br>" + esc(s.secondary) : ""}</p>`).join("")}</details>` : ""}
  ${(info.observations || []).map((q) => `<div class="ci-option"><b>$${Number(q.amount).toFixed(2)} · ${esc(q.kind)}</b><p>${esc(q.date)} · ${esc(q.source)} · Low confidence for current value</p><p>Your estimate stays unchanged.</p></div>`).join("")}
  <div class="actions">${btn("edit:" + i, "Edit manually")}${waiting ? btn("updateResearch:" + i, "Refresh", RotateCw) : btn("retryResearch:" + i, "Research again", RotateCw)}${waiting || info.status === "review" ? btn("dismissResearch:" + i, "Set aside") : ""}</div>
  ${row.barcode && !waiting ? `<p>Optional background lookup sends only this barcode to Open Food Facts and Open Prices. Verify photos and prices before use.</p>${btn("onlineResearch:" + i, "Check public sources", ScanSearch)}` : ""}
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
    }[a];
    const request = {
      owner: state().owner,
      id: row.id,
      rev: state().rev,
      kind,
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
