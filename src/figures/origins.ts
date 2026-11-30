import { url } from "../lib/url";
interface Part { name: string; n: number }
interface Example { id: string; name: string }
interface Origin {
  id: string; label: string; about: string; n: number; parts: Part[]; published: number; exact: number;
  examples: Example[];
}
interface Flow { axis: string; source: string; target: string; label: string; n: number; top: [string, number][] }
interface Data { total: number; origins: Origin[]; flows: Flow[] }
interface Slot { id: string; n: number; y0: number; y1: number }
interface Band { flow: Flow; y0: number; y1: number; h: number; el: SVGPathElement }

const NS = "http://www.w3.org/2000/svg";
const HEIGHT = 880;
const GAP = 16;
const CARD_MIN = 146;
const LABEL_MIN = 30;
const LABEL_W = 262;
const NODE = 8;
const NARROW = 720;
const SHOWN = ["corpus", "open", "prize", "science", "sciel"];

const SOURCE: Record<string, { name: string; color: string; from: string }> = {
  corpus: { name: "Papers on self-improving AI", color: "#2b63d9", from: "the benchmarks of 87 papers" },
  open: { name: "Open record tables", color: "#169bab", from: "open instances from 13 maintained tables" },
  prize: { name: "Prize problems", color: "#e8621f", from: "certified, from the Justin Sun Prize bank" },
  science: { name: "Scientific literature", color: "#3f8a52", from: "real data, 22 research collections" },
  sciel: { name: "SCiEL examples", color: "#8a5aa6", from: "math and benchmarks not found elsewhere" },
};
const CONTRIBUTION: Record<string, string> = {
  open_problem: "Open problem",
  discovery: "Discovery",
  rediscovery: "Rediscovery",
  method: "Method",
  engineering: "Engineering",
  benchmark: "Model benchmark",
};

const ICON: Record<string, string> = {
  corpus: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  open: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M3 14h18M9 4v16"/>',
  prize: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/>',
  science: '<path d="M9 3h6M10 3v6L4.5 18.5A1.7 1.7 0 0 0 6 21h12a1.7 1.7 0 0 0 1.5-2.5L14 9V3"/><path d="M7 15h10"/>',
  sciel: '<path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14"/>',
  mathematics: '<path d="M5 5h14M8 5v14M16 5c0 7 0 14-3 14"/>',
  "operations-research": '<circle cx="6" cy="18" r="2"/><circle cx="18" cy="6" r="2"/><path d="M8 18h4a3 3 0 0 0 3-3V9a3 3 0 0 1 3-3"/>',
  "machine-learning": '<circle cx="5" cy="12" r="2"/><circle cx="12" cy="5" r="2"/><circle cx="12" cy="19" r="2"/><circle cx="19" cy="12" r="2"/><path d="m7 11 3.5-4.5M7 13l3.5 4.5M14 6.5l3.5 4.5M14 17.5l3.5-4.5"/>',
  physics: '<circle cx="12" cy="12" r="1.5"/><ellipse cx="12" cy="12" rx="9" ry="4"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(60 12 12)"/><ellipse cx="12" cy="12" rx="9" ry="4" transform="rotate(120 12 12)"/>',
  "computer-systems": '<rect x="6" y="6" width="12" height="12" rx="1.5"/><rect x="9.5" y="9.5" width="5" height="5"/><path d="M9 3v3M15 3v3M9 18v3M15 18v3M3 9h3M3 15h3M18 9h3M18 15h3"/>',
  "chemistry-materials": '<path d="M12 3 4.5 7.5v9L12 21l7.5-4.5v-9z"/><path d="m12 12 7.5-4.5M12 12v9M12 12 4.5 7.5"/>',
  "earth-environment": '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.5 3 14.5 0 18M12 3c-3 3.5-3 14.5 0 18"/>',
  "software-engineering": '<path d="m8 9-4 3 4 3M16 9l4 3-4 3M14 5l-4 14"/>',
  "robotics-control": '<rect x="5" y="8" width="14" height="11" rx="2"/><path d="M12 4v4M9 13h.01M15 13h.01M2 13h3M19 13h3"/>',
  "biology-health": '<path d="M7 3c0 6 10 6 10 12s-10 6-10 6M17 3c0 6-10 6-10 12M8 7h8M8 17h8"/>',
  "finance-economics": '<path d="M4 19V5M4 19h16M8 15l4-4 3 3 5-6"/>',
  unknown: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
  open_problem: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.6V14M12 17h.01"/>',
  discovery: '<circle cx="11" cy="11" r="7"/><path d="m20 20-4-4"/>',
  rediscovery: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5"/>',
  method: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2"/>',
  engineering: '<path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L3 18l3 3 6.3-6.3a4 4 0 0 0 5.4-5.4l-2.5 2.5-2.4-.6-.6-2.4z"/>',
  benchmark: '<path d="M4 20h16M7 16v-5M12 16V6M17 16v-8"/>',
};
const icon = (id: string, size: number) =>
  `<svg class="og-ic" viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${ICON[id] || ICON.unknown}</svg>`;

const fmt = (v: number) => v.toLocaleString("en-US");
const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function svgEl<K extends keyof SVGElementTagNameMap>(name: K, attrs: Record<string, string | number>): SVGElementTagNameMap[K] {
  const node = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  return node;
}

function htmlEl(tag: string, className: string, html = ""): HTMLElement {
  const node = document.createElement(tag);
  node.className = className;
  node.innerHTML = html;
  return node;
}

function slots(items: { id: string; n: number }[], min: number): { slots: Slot[]; scale: number } {
  const total = items.reduce((a, b) => a + b.n, 0);
  const free = HEIGHT - GAP * (items.length - 1);
  const fixed = new Set<number>();
  let heights = items.map((x) => (x.n / total) * free);
  for (let pass = 0; pass < items.length; pass += 1) {
    heights.forEach((h, i) => {
      if (h < min) fixed.add(i);
    });
    const rest = items.reduce((a, x, i) => a + (fixed.has(i) ? 0 : x.n), 0);
    const room = free - fixed.size * min;
    heights = items.map((x, i) => (fixed.has(i) ? min : (x.n / rest) * room));
    if (heights.every((h, i) => fixed.has(i) || h >= min)) break;
  }
  const free_i = items.findIndex((_, i) => !fixed.has(i));
  let y = 0;
  const out = items.map((x, i) => {
    const slot = { id: x.id, n: x.n, y0: y, y1: y + heights[i] };
    y += heights[i] + GAP;
    return slot;
  });
  return { slots: out, scale: heights[free_i] / items[free_i].n };
}

function cardHtml(o: Origin, total: number, height: number): string {
  const s = SOURCE[o.id];
  const share = (o.n / total) * 100;
  const made = o.parts.length
    ? o.parts.slice(0, height > 200 ? 3 : 2).map((p) => `${esc(p.name)} ${fmt(p.n)}`).join(" · ")
    : o.examples.slice(0, 1).map((e) => esc(e.name)).join("");
  return `<p class="og-name">${icon(o.id, 20)}<span>${esc(s.name)}</span></p>
    <p class="og-num"><b>${fmt(o.n)}</b><span>tasks · ${share < 1 ? "<1" : Math.round(share)}% of the arena</span></p>
    <p class="og-from">${esc(s.from)}</p>
    ${height > 200 ? `<p class="og-about">${esc(o.about)}</p>` : ""}
    <p class="og-made">${made}</p>`;
}

export async function mount(): Promise<void> {
  const root = document.getElementById("origins-flow");
  const seg = document.getElementById("origins-axis");
  if (!root || !seg) return;
  const response = await fetch(url("/data/origins.json"));
  if (!response.ok) return;
  const data: Data = await response.json();
  const origins = SHOWN.map((id) => data.origins.find((o) => o.id === id)).filter((o): o is Origin => Boolean(o));
  let axis = "field";
  root.classList.add("og-look-solid");

  const tip = htmlEl("div", "tip");
  tip.hidden = true;

  const showTip = (html: string, e: MouseEvent) => {
    tip.innerHTML = html;
    tip.hidden = false;
    const box = root.getBoundingClientRect();
    let x = e.clientX - box.left + 16;
    if (x + 340 > box.width) x = Math.max(0, x - 360);
    tip.style.left = `${x}px`;
    tip.style.top = `${e.clientY - box.top + 16}px`;
  };

  const targetsFor = (flows: Flow[]) => {
    const order = origins.map((o) => o.id);
    return [...new Set(flows.map((f) => f.target))]
      .map((id) => {
        const rows = flows.filter((f) => f.target === id);
        const n = rows.reduce((a, f) => a + f.n, 0);
        const centre = rows.reduce((a, f) => a + f.n * order.indexOf(f.source), 0) / n;
        return { id, n, centre, label: axis === "field" ? rows[0].label : CONTRIBUTION[id] || id };
      })
      .sort((a, b) => Number(a.id === "unknown") - Number(b.id === "unknown") || a.centre - b.centre || b.n - a.n);
  };

  const drawWide = (width: number) => {
    const flows = data.flows.filter((f) => f.axis === axis && SHOWN.includes(f.source));
    const targets = targetsFor(flows);
    const cardW = Math.min(300, Math.round(width * 0.29));
    const left = slots(origins, CARD_MIN);
    const right = slots(targets, LABEL_MIN);
    const scale = Math.min(left.scale, right.scale);
    const FUNNEL = 44;
    const xs = cardW + FUNNEL;
    const xe = width - LABEL_W - 18;
    const drawn = (s: Slot) => {
      const h = Math.max(2, s.n * scale);
      const mid = (s.y0 + s.y1) / 2;
      return { top: mid - h / 2, h };
    };

    root.style.height = `${HEIGHT}px`;
    const svg = svgEl("svg", { width, height: HEIGHT, class: "og-flows", "aria-hidden": "true" });
    const bands: Band[] = [];
    const usedL = new Map<string, number>();
    const usedR = new Map<string, number>();
    for (const o of left.slots)
      for (const t of right.slots) {
        const flow = flows.find((f) => f.source === o.id && f.target === t.id);
        if (!flow) continue;
        const h = flow.n * scale;
        const y0 = drawn(o).top + (usedL.get(o.id) || 0);
        usedL.set(o.id, (usedL.get(o.id) || 0) + h);
        bands.push({ flow, y0, y1: 0, h, el: svgEl("path", {}) });
      }
    for (const t of right.slots)
      for (const o of left.slots) {
        const band = bands.find((b) => b.flow.source === o.id && b.flow.target === t.id);
        if (!band) continue;
        band.y1 = drawn(t).top + (usedR.get(t.id) || 0);
        usedR.set(t.id, (usedR.get(t.id) || 0) + band.h);
      }
    const c0 = xs + NODE + (xe - xs) * 0.42;
    const c1 = xs + NODE + (xe - xs) * 0.58;
    for (const b of bands) {
      const { y0, y1, h } = b;
      const a = xs + NODE;
      b.el.setAttribute("d", `M${a} ${y0}C${c0} ${y0} ${c1} ${y1} ${xe} ${y1}L${xe} ${y1 + h}C${c1} ${y1 + h} ${c0} ${y0 + h} ${a} ${y0 + h}Z`);
      b.el.setAttribute("fill", SOURCE[b.flow.source].color);
      b.el.setAttribute("class", "og-band");
      b.el.dataset.o = b.flow.source;
      b.el.dataset.t = b.flow.target;
      svg.append(b.el);
    }
    for (const o of left.slots) {
      const d = drawn(o);
      const m = cardW + FUNNEL * 0.55;
      svg.append(svgEl("path", {
        d: `M${cardW - 1} ${o.y0}C${m} ${o.y0} ${m} ${d.top} ${xs} ${d.top}L${xs} ${d.top + d.h}C${m} ${d.top + d.h} ${m} ${o.y1} ${cardW - 1} ${o.y1}Z`,
        class: "og-funnel", fill: SOURCE[o.id].color, "data-o": o.id,
      }));
      svg.append(svgEl("rect", { x: xs, y: d.top, width: NODE, height: d.h, fill: SOURCE[o.id].color }));
    }
    for (const t of right.slots) {
      const d = drawn(t);
      svg.append(svgEl("rect", { x: xe, y: d.top, width: NODE, height: d.h, rx: 2, class: "og-target" }));
    }

    const cards = origins.map((o, i) => {
      const s = left.slots[i];
      const card = htmlEl("div", "ogc", cardHtml(o, data.total, s.y1 - s.y0));
      card.style.cssText = `top:${s.y0}px;height:${s.y1 - s.y0}px;width:${cardW}px;--og:${SOURCE[o.id].color}`;
      card.dataset.o = o.id;
      return card;
    });
    const labels = targets.map((t, j) => {
      const s = right.slots[j];
      const label = htmlEl("div", "og-label", `${icon(t.id, 18)}<b>${esc(t.label)}</b><span>${fmt(t.n)}</span>`);
      label.style.cssText = `top:${(s.y0 + s.y1) / 2}px;left:${xe + NODE + 12}px`;
      label.dataset.t = t.id;
      return label;
    });
    root.replaceChildren(svg, ...cards, ...labels, tip);

    const focus = (o: string | null, t: string | null) => {
      root.classList.toggle("og-focus", Boolean(o || t));
      for (const b of bands) b.el.classList.toggle("on", (!o || b.flow.source === o) && (!t || b.flow.target === t));
      cards.forEach((c) => c.classList.toggle("on", !o || c.dataset.o === o));
    };
    root.onmousemove = (e) => {
      const hit = (e.target as Element).closest<HTMLElement | SVGElement>("[data-o],[data-t]");
      const o = hit?.dataset.o || null;
      const t = hit?.dataset.t || null;
      if (!o && !t) {
        tip.hidden = true;
        focus(null, null);
        return;
      }
      focus(o, t);
      if (o && t) {
        const band = bands.find((b) => b.el === hit);
        if (!band) return;
        const to = targets.find((x) => x.id === t)!.label;
        showTip(`<div class="t-n">${fmt(band.flow.n)} tasks</div><div class="t-m">${esc(SOURCE[o].name)} → ${esc(to)}</div>` +
          `<div class="t-i">${band.flow.top.map(([name, n]) => `${esc(name)} <b>${fmt(n)}</b>`).join("<br>")}</div>`, e);
      } else if (t) {
        const rows = flows.filter((f) => f.target === t).sort((a, b) => b.n - a.n);
        showTip(`<div class="t-n">${esc(targets.find((x) => x.id === t)!.label)}</div>` +
          `<div class="t-i">${rows.map((f) => `${esc(SOURCE[f.source].name)} <b>${fmt(f.n)}</b>`).join("<br>")}</div>`, e);
      } else {
        const g = origins.find((x) => x.id === o)!;
        showTip(`<div class="t-n">${esc(SOURCE[g.id].name)}</div><div class="t-m">${fmt(g.published)} with a published value · ${fmt(g.exact)} checked exactly</div>`, e);
      }
    };
    root.onmouseleave = () => {
      tip.hidden = true;
      focus(null, null);
    };
  };

  const drawNarrow = () => {
    root.style.height = "";
    root.onmousemove = null;
    const cards = origins.map((o) => {
      const card = htmlEl("div", "ogc ogc-static", cardHtml(o, data.total, 140));
      card.style.setProperty("--og", SOURCE[o.id].color);
      return card;
    });
    root.replaceChildren(...cards);
  };

  const draw = () => {
    const width = root.clientWidth;
    root.classList.toggle("og-narrow", width < NARROW);
    if (width < NARROW) drawNarrow();
    else drawWide(width);
  };

  seg.addEventListener("click", (e) => {
    const b = (e.target as Element).closest<HTMLButtonElement>("button");
    if (!b) return;
    seg.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === b));
    axis = b.dataset.axis || "field";
    draw();
  });
  let last = 0;
  new ResizeObserver(() => {
    if (Math.abs(root.clientWidth - last) < 8) return;
    last = root.clientWidth;
    draw();
  }).observe(root);
  draw();
}
