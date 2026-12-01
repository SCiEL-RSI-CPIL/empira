import { url, taskUrl } from "../lib/url";
interface Approach { name: string; kind: string; about: string; url: string; records: number; reached: number; problems: number }
interface Row {
  id: string; problem: string; name: string; area: string; direction: string;
  record: { value: string | number; holder: string; by: string };
  human: { value: number | null; by: string | null; year: number | null };
  approaches: { name: string; value: number }[];
  arena: { system: string; model: string; value: number; status: string | null; verified: string | null } | null;
}
interface Frontier { as_of: string; tasks: number; problems: number; approaches: Approach[]; rows: Row[] }
type Fold = { fold: true; name: string; rows: Row[] };

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (v: number | string | null | undefined) => {
  if (v == null) return "–";
  if (typeof v === "string") return esc(v);
  return Number(v.toPrecision(10)).toLocaleString("en-US", { maximumFractionDigits: 10 });
};
const KIND: Record<string, string> = { ai: "AI system", people: "People", solver: "Solver", arena: "In the arena" };
const HOLDER: Record<string, string> = { ai: "ai", human: "people", mixed: "mixed", unknown: "solver" };
const STATUS: Record<string, string> = { above: "Holds the record", matched: "Reaches the record", below: "Below the record", set: "Set a record, since improved" };

function approachesList(list: Approach[], total: number): string {
  const max = Math.max(...list.map((a) => Math.max(a.records, a.reached)));
  const pct = (n: number) => ((n / max) * 100).toFixed(1);
  const rows = list
    .map((a) => {
      const name = a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.name)}</a>` : esc(a.name);
      const about = [KIND[a.kind] === a.name ? "" : KIND[a.kind] || a.kind, a.about].filter(Boolean).map(esc).join(" · ");
      return `<li class="k-${a.kind}"><div class="fa-who"><b><i class="fa-dot"></i>${name}</b><span>${about}</span></div>` +
        `<div class="fa-bar" aria-hidden="true"><i class="fa-reach" style="width:${pct(a.reached)}%"></i><i class="fa-held" style="width:${pct(a.records)}%"></i></div>` +
        `<div class="fa-n"><b>${a.records}</b><span>${a.reached}</span></div></li>`;
    })
    .join("");
  return `<div class="fa-head"><span>Approach</span><span class="fa-key"><i class="fa-held"></i>Records held<i class="fa-reach"></i>Set or reached</span><span class="fa-n"><b>Held</b><span>Reached</span></span></div>` +
    `<ol class="fa-list">${rows}</ol><p class="board-note">Records on ${total} open-optimum tasks. <i>Held</i>: the approach set the current record. <i>Reached</i>: it set or matched the record at some point.</p>`;
}

function foldRows(rows: Row[]): (Row | Fold)[] {
  const mm = rows.filter((r) => r.id.includes("matrix-multiplication"));
  const rest: (Row | Fold)[] = rows.filter((r) => !r.id.includes("matrix-multiplication"));
  if (mm.length) rest.push({ fold: true, name: "Matrix multiplication, tensor rank", rows: mm });
  return rest;
}

function arenaCell(r: Row): string {
  if (!r.arena) return `<span class="fr-none">Not attempted yet</span>`;
  const s = r.arena.status || "below";
  return `<span class="fr-st s-${s}">${STATUS[s]}</span><span class="fr-val">${fmt(r.arena.value)} · ${esc(r.arena.system)}${r.arena.verified ? ` <span class="fr-ok" title="re-checked outside the run">✓</span>` : ""}</span>`;
}

function alsoCell(r: Row): string {
  const items = r.approaches.filter((a) => a.name !== r.record.by).map((a) => `<li>${esc(a.name)} <b>${fmt(a.value)}</b></li>`);
  const rec = Number(String(r.record.value).replace(/[^0-9.\-]/g, ""));
  if (r.human.value != null && r.record.holder !== "human" && Math.abs(Number(r.human.value) - rec) > 1e-9) {
    items.push(`<li>People <b>${fmt(r.human.value)}</b>${r.human.year ? ` <span>${r.human.year}</span>` : ""}</li>`);
  }
  return items.length ? `<ul class="fr-also">${items.join("")}</ul>` : `<span class="fr-none">–</span>`;
}

function foldRow(it: Fold): string {
  const held: Record<string, number> = {};
  it.rows.forEach((r) => { held[r.record.by] = (held[r.record.by] || 0) + 1; });
  const reached = it.rows.filter((r) => r.arena && (r.arena.status === "matched" || r.arena.status === "above")).length;
  const by = Object.entries(held).sort((a, b) => b[1] - a[1]).map(([n, c]) => `<li>${esc(n)} <b>${c}</b></li>`).join("");
  return `<tr><td class="fr-p"><b>${esc(it.name)}</b><span class="fr-about">fewer multiplications is better</span></td>` +
    `<td class="fr-r" data-l="Record"><span class="fr-rec">${it.rows.length} instances</span></td>` +
    `<td class="fr-a" data-l="Held by"><ul class="fr-also">${by}</ul></td>` +
    `<td class="fr-s" data-l="Arena"><span class="fr-st s-${reached ? "matched" : "below"}">Reaches ${reached} of ${it.rows.length}</span></td></tr>`;
}

function problemsTable(rows: Row[], filter: string): string {
  const pick = rows.filter((r) =>
    filter === "ai" ? r.record.holder !== "human" : filter === "arena" ? r.arena && r.arena.status && r.arena.status !== "below" : filter === "open" ? !r.arena : true);
  const rank = (r: Row) => (!r.arena ? 3 : r.arena.status === "below" ? 2 : r.arena.status === "set" ? 1 : 0);
  pick.sort((a, b) => rank(a) - rank(b) || a.name.localeCompare(b.name));
  const body = foldRows(pick)
    .map((it) => {
      if ("fold" in it) return foldRow(it);
      const r = it;
      const kind = HOLDER[r.record.holder] || "people";
      return `<tr><td class="fr-p"><a href="${esc(taskUrl(r.id))}">${esc(r.name)}</a><span class="fr-about">${r.direction === "maximize" ? "higher is better" : "lower is better"}</span></td>` +
        `<td class="fr-r" data-l="Record"><span class="fr-rec">${fmt(r.record.value)}</span><span class="fr-by k-${kind}"><i class="fa-dot"></i>${esc(r.record.by)}</span></td>` +
        `<td class="fr-a" data-l="Also reached by">${alsoCell(r)}</td>` +
        `<td class="fr-s" data-l="Arena">${arenaCell(r)}</td></tr>`;
    })
    .join("");
  return `<table class="board fr-pr"><colgroup><col class="c-p"><col class="c-r"><col class="c-a"><col class="c-s"></colgroup>` +
    `<thead><tr><th>Problem</th><th>Record</th><th>Also reached by</th><th>Arena</th></tr></thead><tbody>${body}</tbody></table>` +
    `<p class="board-note">${pick.length} problems</p>`;
}

export async function mount(): Promise<void> {
  const ap = document.getElementById("frontier-approaches");
  const pr = document.getElementById("frontier-problems");
  const seg = document.getElementById("frontier-filter");
  const asOf = document.getElementById("frontier-asof");
  if (!ap || !pr || !seg) return;
  const r = await fetch(url("/data/frontier.json"));
  if (!r.ok) return;
  const data: Frontier = await r.json();
  if (asOf) asOf.textContent = data.as_of;
  ap.innerHTML = approachesList(data.approaches, data.tasks);
  const draw = (f: string) => { pr.innerHTML = problemsTable(data.rows, f); };
  seg.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!b) return;
    seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    draw(b.dataset.f || "ai");
  });
  draw("ai");
}
