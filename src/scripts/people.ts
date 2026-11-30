function mountPeople(): void {
  const root = document.getElementById("people");
  if (!root) return;
  const rows = [...root.querySelectorAll<HTMLTableRowElement>("tbody tr")];
  const input = root.querySelector<HTMLInputElement>("input[type=search]")!;
  const count = root.querySelector(".cat-count")!;
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-filter=family] button")];
  let family = "";
  const render = () => {
    const words = input.value.toLowerCase().split(/\s+/).filter(Boolean);
    let shown = 0;
    for (const r of rows) {
      const on = (!family || r.dataset.family === family) && words.every((w) => (r.dataset.q || "").includes(w));
      r.hidden = !on;
      if (on) shown += 1;
    }
    count.textContent = `${shown} of ${rows.length} systems`;
  };
  buttons.forEach((b) =>
    b.addEventListener("click", () => {
      family = b.dataset.v || "";
      buttons.forEach((x) => x.classList.toggle("on", x === b));
      render();
    }),
  );
  input.addEventListener("input", render);
  render();
}

mountPeople();
