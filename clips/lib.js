const ease = (u) => (u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2);
const clamp = (v) => Math.min(1, Math.max(0, v));

export function stage({ camera, duration, setup }) {
  const world = document.getElementById("world");
  const items = [...document.querySelectorAll("[data-in]")];
  for (const el of items) {
    if (el instanceof SVGPathElement || el instanceof SVGLineElement || el instanceof SVGPolylineElement) {
      const length = el.getTotalLength();
      el.style.strokeDasharray = `${length}`;
      el.dataset.len = String(length);
    }
  }
  const extra = setup ? setup() : () => {};

  function cam(t) {
    let a = camera[0];
    let b = camera[camera.length - 1];
    for (let i = 0; i < camera.length - 1; i += 1) {
      if (t >= camera[i].t && t <= camera[i + 1].t) {
        a = camera[i];
        b = camera[i + 1];
        break;
      }
    }
    if (t <= camera[0].t) b = a;
    const u = b === a ? 1 : ease(clamp((t - a.t) / (b.t - a.t)));
    const s = a.s + (b.s - a.s) * u;
    const x = a.x + (b.x - a.x) * u;
    const y = a.y + (b.y - a.y) * u;
    world.style.transform = `translate(${960 - x * s}px, ${540 - y * s}px) scale(${s})`;
  }

  window.render = (t) => {
    cam(t);
    for (const el of items) {
      const start = Number(el.dataset.in);
      const dur = Number(el.dataset.dur || 0.7);
      const out = el.dataset.out ? Number(el.dataset.out) : Infinity;
      const u = ease(clamp((t - start) / dur));
      const v = Number.isFinite(out) ? 1 - ease(clamp((t - out) / 0.5)) : 1;
      if (el.dataset.len) {
        el.style.strokeDashoffset = String(Number(el.dataset.len) * (1 - u));
        el.style.opacity = String(v * (u > 0 ? 1 : 0));
      } else {
        el.style.opacity = String(u * v);
        if (!el.dataset.still) el.style.translate = `0 ${(1 - u) * 14}px`;
      }
    }
    extra(t);
  };
  window.duration = duration;
  window.render(0);
}

export const lerp = (a, b, u) => a + (b - a) * clamp(u);
export { ease, clamp };
