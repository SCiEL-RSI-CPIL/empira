# Empira

The page of the paper *Let Them Predict Novel Facts: An Independent Arena for Self-Improving AI on the Stream of
Science* and the arena's catalog: https://sciel-rsi-cpil.github.io/empira/

Tasks, evaluators and submissions live in [SCiEL-RSI-CPIL/empira-rsi-arena](https://github.com/SCiEL-RSI-CPIL/empira-rsi-arena).

## Stack

[Astro](https://astro.build) + MDX + TypeScript, built and deployed to GitHub Pages by `.github/workflows/deploy.yml`
on every push to `main`.

## Layout

- `src/content/article.mdx` – the paper page text.
- `src/pages/` – the paper page, the task catalog and one page per task, participants, experiments and results.
- `src/components/`, `src/layouts/` – page pieces; `src/figures/*.ts` – the interactive figures.
- `src/styles/` – `tokens.css`, `site.css` and `figures.css` from the SCiEL page, `empira.css` and `pages.css` on top.
- `public/data/`, `src/data/gen/` – data built from the arena repository by `scripts/`.
- `clips/` – the figure clips, rendered to `public/video/` by `npm run clips <name>`.

## Working on it

```sh
npm install
npm run dev
npm run build
```

Rebuild the data from checkouts of the arena and of the task library:

```sh
python scripts/build_outcomes.py --arena ../empira-rsi-arena
python scripts/build_frontier.py --arena ../empira-rsi-arena ../autoresearch-tasks
python scripts/build_origins.py --arena ../empira-rsi-arena
python scripts/build_pages.py --arena ../empira-rsi-arena
```
