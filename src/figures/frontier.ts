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

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const fmt = (v: number | string | null | undefined) => {
  if (v == null) return "—";
  if (typeof v === "string") return esc(v);
  return Number(v.toPrecision(10)).toLocaleString("en-US", { maximumFractionDigits: 10 });
};
const KIND: Record<string, string> = { ai: "AI system", people: "People", solver: "Solver", arena: "In the arena" };
const STATUS: Record<string, string> = { above: "holds the record", matched: "reaches the record", below: "below the record", set: "set a record, since improved" };

function approachesTable(list: Approach[], total: number): string {
  const max = Math.max(...list.map((a) => a.records));
  return `<table class="board fr-ap"><thead><tr><th>Approach</th><th>Kind</th><th class="n">Records held</th><th></th><th class="n">Records reached</th></tr></thead><tbody>` +
    list
      .map((a) => `<tr class="k-${a.kind}"><td><b>${a.url ? `<a href="${esc(a.url)}" target="_blank" rel="noopener">${esc(a.name)}</a>` : esc(a.name)}</b>${a.about ? `<span class="fr-about">${esc(a.about)}</span>` : ""}</td>` +
        `<td><span class="fr-kind">${KIND[a.kind] || a.kind}</span></td><td class="n"><b>${a.records}</b></td>` +
        `<td class="fr-barcell"><div class="mini-bar"><i style="width:${((a.records / max) * 100).toFixed(1)}%"></i></div></td><td class="n">${a.reached}</td></tr>`)
      .join("") +
    `</tbody></table><p class="board-note">Records on ${total} open-optimum tasks. <i>Held</i>: the approach set the current record. <i>Reached</i>: it set or matched the record at some point.</p>`;
}

function foldRows(rows: Row[]): (Row | { fold: true; name: string; rows: Row[] })[] {
  const mm = rows.filter((r) => r.id.includes("matrix-multiplication"));
  const rest = rows.filter((r) => !r.id.includes("matrix-multiplication"));
  const out: (Row | { fold: true; name: string; rows: Row[] })[] = [...rest];
  if (mm.length) out.push({ fold: true, name: "Matrix multiplication, tensor rank", rows: mm });
  return out;
}

function arenaCell(r: Row): string {
  if (!r.arena) return `<span class="fr-none">not attempted yet</span>`;
  const s = r.arena.status || "below";
  return `<span class="fr-st s-${s}">${STATUS[s]}</span><span class="fr-val">${fmt(r.arena.value)} · ${esc(r.arena.system)}${r.arena.verified ? " ✓" : ""}</span>`;
}

function problemsTable(rows: Row[], filter: string): string {
  const pick = rows.filter((r) =>
    filter === "ai" ? r.record.holder !== "human" : filter === "arena" ? r.arena && r.arena.status !== "below" && r.arena.status : filter === "open" ? !r.arena : true);
  pick.sort((a, b) => Number(!a.arena || a.arena.status === "below") - Number(!b.arena || b.arena.status === "below"));
  const items = foldRows(pick);
  return `<table class="board fr-pr"><thead><tr><th>Problem</th><th>Record</th><th>Holder</th><th>Also reached by</th><th>Arena</th></tr></thead><tbody>` +
    items
      .map((it) => {
        if ("fold" in it) {
          const held: Record<string, number> = {};
          it.rows.forEach((r) => { held[r.record.by] = (held[r.record.by] || 0) + 1; });
          const reached = it.rows.filter((r) => r.arena && (r.arena.status === "matched" || r.arena.status === "above")).length;
          return `<tr><td><b>${esc(it.name)}</b><span class="fr-about">${it.rows.length} instances, fewer multiplications is better</span></td><td>—</td>` +
            `<td>${Object.entries(held).sort((a, b) => b[1] - a[1]).map(([n, c]) => `${esc(n)} <span class="fr-n">${c}</span>`).join(", ")}</td><td></td>` +
            `<td><span class="fr-st s-${reached ? "matched" : "below"}">reaches ${reached} of ${it.rows.length}</span></td></tr>`;
        }
        const r = it;
        const also = r.approaches.filter((a) => a.name !== r.record.by).map((a) => `<span class="fr-chip">${esc(a.name)} ${fmt(a.value)}</span>`).join("");
        const human = r.human.value != null && r.record.holder !== "human" && Math.abs(Number(r.human.value) - Number(String(r.record.value).replace(/[^0-9.\-]/g, ""))) > 1e-9 ? `<span class="fr-chip">people ${fmt(r.human.value)}${r.human.year ? ` (${r.human.year})` : ""}</span>` : "";
        const href = r.id ? taskUrl(r.id) : (r as Row & { url?: string }).url || "#";
        return `<tr><td><a href="${esc(href)}"${r.id ? "" : ' target="_blank" rel="noopener"'}><b>${esc(r.name)}</b></a><span class="fr-about">${r.direction === "maximize" ? "higher is better" : "lower is better"}</span></td>` +
          `<td class="fr-rec">${fmt(r.record.value)}</td><td><span class="fr-holder h-${r.record.holder}">${esc(r.record.by)}</span></td>` +
          `<td>${also}${human}</td><td>${arenaCell(r)}</td></tr>`;
      })
      .join("") +
    `</tbody></table>`;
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
  ap.innerHTML = approachesTable(data.approaches, data.tasks);
  const draw = (f: string) => { pr.innerHTML = problemsTable(data.rows, f); };
  seg.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!b) return;
    seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    draw(b.dataset.f || "ai");
  });
  draw("ai");
}
