import { createElement, Search } from "lucide";
// Search in memory. Keep the real form inputs as the single source of truth.
const make = (tag, text, cls) => {
  const el = document.createElement(tag);
  if (text != null) el.textContent = text;
  if (cls) el.className = cls;
  return el;
};
const action = (text, handler, cls) => {
  const b = make("button", text, cls);
  b.type = "button";
  b.onclick = handler;
  return b;
};
const fold = (s) =>
  s.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().trim();
export function picker(input, title, items, allowNew = true) {
  const dlg = make("dialog", null, "picker");
  dlg.setAttribute("aria-label", title);
  const search = make("input");
  search.type = "search";
  search.autofocus = true;
  search.placeholder = "Search " + title.toLowerCase();
  search.setAttribute("aria-label", search.placeholder);
  search.maxLength = input.maxLength > 0 ? input.maxLength : 180;
  const header = make("header"),
    list = make("div", null, "pickList"),
    note = make("p");
  note.setAttribute("role", "status");
  header.append(
    make("h2", title),
    action("Cancel", () => dlg.close()),
  );
  const choices = [
    ...new Set(
      items.filter(
        (v) =>
          typeof v === "string" && v.trim() && v.length <= search.maxLength,
      ),
    ),
  ]
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value, key: fold(value) }));
  function choose(value) {
    if (!input.isConnected) return dlg.close();
    input.value = value;
    dlg.close();
    for (const event of ["input", "change"])
      input.dispatchEvent(new Event(event, { bubbles: true }));
  }
  function draw() {
    const term = fold(search.value);
    const results = choices
      .filter((x) => x.key.includes(term))
      .sort(
        (a, b) =>
          Number(b.key.startsWith(term)) - Number(a.key.startsWith(term)),
      );
    list.replaceChildren();
    note.textContent =
      results.length > 40
        ? "First 40 of " + results.length + " · Type to narrow results"
        : results.length + (results.length === 1 ? " option" : " options");
    if (
      allowNew &&
      term &&
      !results.some((v) => v.value === search.value.trim())
    )
      list.append(
        action(
          "Use “" + search.value.trim() + "”",
          () => choose(search.value.trim()),
          "selected",
        ),
      );
    const addPage = (offset) => {
      for (const { value } of results.slice(offset, offset + 40))
        list.append(
          action(
            value,
            () => choose(value),
            value === input.value ? "selected" : "",
          ),
        );
      if (results.length > offset + 40) {
        const more = action("Show more", () => {
          more.remove();
          const next = list.childElementCount;
          addPage(offset + 40);
          list.children[next]?.focus();
          note.textContent =
            "Showing " +
            Math.min(offset + 80, results.length) +
            " of " +
            results.length;
        });
        list.append(more);
      }
    };
    addPage(0);
    list.scrollTop = 0;
  }
  search.oninput = draw;
  dlg.append(header, search, note, list);
  document.body.append(dlg);
  dlg.onclose = () => dlg.remove();
  draw();
  dlg.showModal();
}
export function editorControls(form, brands, types, statuses) {
  for (const [key, title, values] of [
    ["brand", "Brands", brands],
    ["category", "Spirits", types],
    ["status", "Bottle status", statuses],
  ]) {
    const field = form.elements.namedItem(key);

    const wrap = make("div", null, "fieldPick");
    field.parentNode.after(wrap);
    const b = action("", () => picker(field, title, values));
    b.replaceChildren(createElement(Search, { "aria-hidden": "true" }));
    b.setAttribute("aria-label", "Browse " + title.toLowerCase());
    b.setAttribute("aria-haspopup", "dialog");
    wrap.append(field.parentNode, b);
  }
  const qty = form.elements.qty;
  const wrap = make("div", null, "stepper");
  qty.parentNode.after(wrap);
  const step = (delta) => {
    const b = action(delta > 0 ? "+" : "−", () => {
      if (delta > 0) qty.stepUp();
      else qty.stepDown();
      qty.dispatchEvent(new Event("input", { bubbles: true }));
    });
    b.setAttribute(
      "aria-label",
      delta > 0 ? "Increase quantity" : "Decrease quantity",
    );
    return b;
  };
  wrap.append(qty.parentNode, step(-1), step(1));
  form.querySelector(".manual").onclick = () =>
    form.elements.namedItem("name").focus();
  form.addEventListener(
    "invalid",
    (e) => {
      const group = e.target.closest("details");
      if (group) group.open = true;
    },
    true,
  );
}
export function settingsSearch(root) {
  const sections = [...root.querySelectorAll(".panels > section")];
  const field = root.querySelector("#settings-search");
  if (!field) return;
  const msg = make("p");
  msg.setAttribute("role", "status");
  field.parentNode.after(msg);
  field.oninput = () => {
    let count = 0;
    for (const panel of sections) {
      panel.hidden = !fold(panel.textContent).includes(fold(field.value));
      if (!panel.hidden) count++;
    }
    msg.textContent = count
      ? ""
      : "No matching settings. Try a shorter search.";
  };
}
