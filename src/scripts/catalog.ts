type Row = [string, string, string, string, string, number, string];

const PROTOCOL: Record<string, string> = { original: "Original", recreated_verified: "Recreated, verified", recreated: "Recreated" };
const OUTCOME: Record<string, string> = { above: "Above it", matched: "Matched", below: "Below it", ran: "Run in the arena", not_run: "" };
const PAGE = 60;
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

async function mount(): Promise<void> {
  const root = document.getElementById("catalog");
  if (!root) return;
  const rows = (await (await fetch(root.dataset.src || "")).json()) as Row[];
  const fields = JSON.parse(root.dataset.fields || "{}") as Record<string, string>;
  const origins = JSON.parse(root.dataset.origins || "{}") as Record<string, string>;
  const base = root.dataset.base || "";
  const body = root.querySelector("tbody")!;
  const count = root.querySelector(".cat-count")!;
  const more = root.querySelector<HTMLButtonElement>(".cat-more")!;
  const input = root.querySelector<HTMLInputElement>("input[type=search]")!;
  const ref = root.querySelector<HTMLInputElement>("[data-filter=ref]")!;
  const state = { q: "", origin: "", field: "", ref: false, shown: PAGE };
  const params = new URLSearchParams(location.search);
  state.q = params.get("q") || "";
  state.field = params.get("field") || "";
  state.origin = params.get("source") || "";
  state.ref = params.get("published") === "1";
  input.value = state.q;
  ref.checked = state.ref;

  const render = () => {
    const words = state.q.toLowerCase().split(/\s+/).filter(Boolean);
    const hits = rows.filter((r) => {
      if (state.origin && r[3] !== state.origin) return false;
      if (state.field && r[2] !== state.field) return false;
      if (state.ref && !r[5]) return false;
      const hay = `${r[0]} ${r[1]}`.toLowerCase();
      return words.every((w) => hay.includes(w));
    });
    body.innerHTML = hits
      .slice(0, state.shown)
      .map((r) => {
        const out = r[6] ? `<span class="fr-st s-${esc(r[6])}">${OUTCOME[r[6]] ?? ""}</span>` : "";
        const pub = r[5] ? `<span class="cat-ref">Published</span>` : "";
        return `<tr><td><a href="${base}${encodeURIComponent(r[0])}/">${esc(r[1])}</a><span class="cat-id">${esc(r[0])}</span></td>` +
          `<td>${esc(fields[r[2]] || r[2])}</td><td>${esc(origins[r[3]] || r[3])}</td><td>${PROTOCOL[r[4]] || r[4]}</td><td class="cat-res">${pub}${out}</td></tr>`;
      })
      .join("");
    count.textContent = `${hits.length.toLocaleString("en-US")} of ${rows.length.toLocaleString("en-US")} tasks`;
    more.hidden = hits.length <= state.shown;
    const p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    if (state.field) p.set("field", state.field);
    if (state.origin) p.set("source", state.origin);
    if (state.ref) p.set("published", "1");
    history.replaceState(null, "", p.toString() ? `?${p}` : location.pathname);
  };

  root.querySelectorAll<HTMLElement>("[data-filter=origin], [data-filter=field]").forEach((group) => {
    const key = group.dataset.filter as "origin" | "field";
    const buttons = [...group.querySelectorAll<HTMLButtonElement>("button")];
    buttons.forEach((b) => b.classList.toggle("on", (b.dataset.v || "") === state[key]));
    buttons.forEach((b) =>
      b.addEventListener("click", () => {
        state[key] = b.dataset.v || "";
        state.shown = PAGE;
        buttons.forEach((x) => x.classList.toggle("on", x === b));
        render();
      }),
    );
  });
  input.addEventListener("input", () => {
    state.q = input.value.trim();
    state.shown = PAGE;
    render();
  });
  ref.addEventListener("change", () => {
    state.ref = ref.checked;
    state.shown = PAGE;
    render();
  });
  more.addEventListener("click", () => {
    state.shown += PAGE * 2;
    render();
  });
  render();
}

mount();
