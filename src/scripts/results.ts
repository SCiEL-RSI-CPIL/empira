function mountResults(): void {
  const root = document.getElementById("results");
  if (!root) return;
  const rows = [...root.querySelectorAll<HTMLTableRowElement>("tbody tr")];
  const count = root.querySelector(".cat-count")!;
  const more = root.querySelector<HTMLButtonElement>(".cat-more")!;
  const state: Record<string, string> = { outcome: "", field: "" };
  let limit = 60;
  const render = () => {
    let shown = 0;
    for (const r of rows) {
      const on = (!state.outcome || r.dataset.outcome === state.outcome) && (!state.field || r.dataset.field === state.field);
      r.hidden = !on || shown >= limit;
      if (on) shown += 1;
    }
    count.textContent = `${shown} of ${rows.length} tasks`;
    more.hidden = shown <= limit;
  };
  more.addEventListener("click", () => {
    limit += 120;
    render();
  });
  root.querySelectorAll<HTMLElement>("[data-filter]").forEach((group) => {
    const key = group.dataset.filter || "";
    const buttons = [...group.querySelectorAll<HTMLButtonElement>("button")];
    buttons.forEach((b) =>
      b.addEventListener("click", () => {
        state[key] = b.dataset.v || "";
        limit = 60;
        buttons.forEach((x) => x.classList.toggle("on", x === b));
        render();
      }),
    );
  });
  render();
}

mountResults();
