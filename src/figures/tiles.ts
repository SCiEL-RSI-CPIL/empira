import { DOMAINS, esc, fmt, loadOutcomes, outcomeOf, type TaskOutcome } from "./outcomes";
import { taskUrl } from "../lib/url";

const LABEL: Record<string, string> = {
  above: "arena record beats the published result",
  matched: "arena record matches it",
  below: "published result still stands",
  not_run: "no arena result yet",
};

export async function mount(): Promise<void> {
  const root = document.getElementById("tiles");
  const seg = document.getElementById("tiles-field");
  const legend = document.getElementById("tiles-legend");
  if (!root || !seg || !legend) return;
  const data = await loadOutcomes();
  const tasks = data.tasks
    .filter((t) => t.reference)
    .sort((a, b) => (DOMAINS[a.domain] || a.domain).localeCompare(DOMAINS[b.domain] || b.domain) || a.name.localeCompare(b.name));
  const number = new Map(tasks.map((t, i) => [t.id, i + 1]));
  const fields = [...new Set(tasks.map((t) => t.domain))];
  seg.innerHTML =
    `<button class="on" data-f="">All fields</button>` +
    fields.map((f) => `<button data-f="${esc(f)}">${esc(DOMAINS[f] || f)}</button>`).join("");
  const tip = document.createElement("div");
  tip.className = "tip";
  tip.hidden = true;
  root.parentElement!.style.position = "relative";
  root.parentElement!.append(tip);

  const draw = (field: string) => {
    const shown = field ? tasks.filter((t) => t.domain === field) : tasks;
    const counts: Record<string, number> = {};
    for (const t of shown) counts[outcomeOf(t)] = (counts[outcomeOf(t)] || 0) + 1;
    legend.innerHTML = ["above", "matched", "below", "not_run"]
      .map((k) => `<span><i class="tl-${k}"></i>${LABEL[k][0].toUpperCase()}${LABEL[k].slice(1)} <b>${counts[k] || 0}</b></span>`)
      .join("");
    root.innerHTML = shown
      .map((t) => {
        const o = outcomeOf(t);
        const checked = t.systems.some((s) => s.verified);
        return `<a class="tl tl-${o}" href="${taskUrl(t.id)}" data-id="${esc(t.id)}">${number.get(t.id)}${checked ? '<i aria-label="re-checked">✓</i>' : ""}</a>`;
      })
      .join("");
  };
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const describe = (t: TaskOutcome) => {
    const s = t.systems[0];
    const better = t.direction === "maximize" ? "higher is better" : "lower is better";
    return (
      `<div class="t-n">${number.get(t.id)}. ${esc(t.name)}</div>` +
      `<div class="t-m">${esc(DOMAINS[t.domain] || t.domain)} · ${better}</div>` +
      `<div class="t-i">Published result <b>${fmt(t.reference!.value)}</b>` +
      (s
        ? `<br>Arena record <b>${fmt(s.best)}</b> · ${esc(s.label)}${s.model ? ` (${esc(s.model)})` : ""}` +
          t.systems.slice(1, 4).map((x) => `<br><span class="t-m">${esc(x.label)}${x.model ? ` (${esc(x.model)})` : ""} ${fmt(x.best)}</span>`).join("")
        : "<br>No arena result yet") +
      (s?.verified ? `<br>Re-checked: ${esc(s.verified)}` : "") +
      `</div>`
    );
  };
  root.addEventListener("mousemove", (e) => {
    const a = (e.target as Element).closest<HTMLElement>("a.tl");
    const t = a && byId.get(a.dataset.id || "");
    if (!t) {
      tip.hidden = true;
      return;
    }
    tip.innerHTML = describe(t);
    tip.hidden = false;
    const box = root.parentElement!.getBoundingClientRect();
    let x = e.clientX - box.left + 16;
    let y = e.clientY - box.top + 16;
    if (x + 340 > box.width) x = Math.max(0, x - 360);
    tip.style.left = `${x}px`;
    tip.style.top = `${y}px`;
  });
  root.addEventListener("mouseleave", () => {
    tip.hidden = true;
  });
  seg.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!b) return;
    seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    draw(b.dataset.f || "");
  });
  draw("");
}
