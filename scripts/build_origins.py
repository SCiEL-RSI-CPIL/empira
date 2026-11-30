#!/usr/bin/env python3
"""Build web/data/origins.json: where the arena's tasks come from.

Every task belongs to exactly one origin, chosen from its paper_ids in this order: open instances from maintained
records, the SCiEL task collection, prize-bank problems, scientific source collections, papers of the Human Harness
Corpus, and the community challenge. For each origin the file lists its size, its families, the papers or collections
behind it, examples and how many tasks carry a published reference value.
"""
from __future__ import annotations

import argparse
from collections import Counter
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ARENA = ROOT.parent / "empira-rsi-arena"
OUTPUT = ROOT / "public" / "data" / "origins.json"

ORIGINS = {
    "corpus": ("Papers on self-improving systems",
               "The problems that the 98 systems of the Human Harness Corpus were evaluated on, read from each paper "
               "and its code."),
    "open": ("Open instances from maintained records",
             "Each instance has a public best value and an exact verifier, checked against the maintained "
             "table on 15 November 2026."),
    "prize": ("Prize problems",
              "Finite certificate tasks chosen from the 1,022 records of the Justin Sun Prize bank."),
    "science": ("Scientific source collections",
                "Problems from the primary literature of physics, chemistry, biology, earth science, finance and "
                "software, with their data."),
    "sciel": ("SCiEL examples",
              "The examples/ folder of the SCiEL repository at a pinned commit, without the 17 that repeat an "
              "AlphaEvolve problem: mathematical tasks and benchmarks such as ARC-AGI, prompt optimization, "
              "scaling laws and kernels."),
    "community": ("Community challenge", "Kaggle Santa 2025."),
}

SCIEL_DUPLICATES = {
    "sciel-math-circle-packing", "sciel-math-circle-packing-rect", "sciel-math-erdos-min-overlap",
    "sciel-math-first-autocorr-ineq", "sciel-math-second-autocorr-ineq", "sciel-math-third-autocorr-ineq",
    "sciel-math-heilbronn-convex-13", "sciel-math-heilbronn-convex-14", "sciel-math-heilbronn-triangle",
    "sciel-math-hexagon-packing-11", "sciel-math-hexagon-packing-12", "sciel-math-kissing-number", "sciel-math-matmul",
    "sciel-math-minimizing-max-min-dist-2", "sciel-math-minimizing-max-min-dist-3",
    "sciel-math-sums-diffs-finite-sets", "sciel-math-uncertainty-ineq",
}

FAMILY_NAMES = {
    "sphere": "spherical codes", "thomson": "Thomson problem", "miplib": "MIPLIB open instances",
    "cvrplib": "CVRPLIB routing", "dnacode": "DNA codes", "gset": "G-set max-cut", "jssp": "job shop",
    "epfl": "EPFL logic synthesis", "qaplib": "QAPLIB assignment", "tdc": "TDC ADMET", "sorting": "sorting networks",
    "matbench": "Matbench", "snake": "snake-in-the-box",
}


def part_name(key: str, titles: dict) -> str:
    if key in titles and titles[key]:
        return titles[key].split(":")[0]
    if key.startswith("science-prize_"):
        return f"round {key.rsplit('_', 1)[1].upper()}"
    name = key.removeprefix("science-").replace("_", " ")
    for suffix in (" expansion", " research"):
        name = name.removesuffix(suffix)
    return name


def origin(task: dict, corpus: set[str]) -> str:
    papers = task["paper_ids"]
    if "open-problems-2026-11" in papers:
        return "open"
    if "sciel-supplement" in papers:
        return "sciel"
    if any(p.startswith("science-prize") for p in papers):
        return "prize"
    if any(p.startswith("science-") for p in papers):
        return "science"
    if any(p in corpus for p in papers):
        return "corpus"
    return "community"


def build() -> dict:
    tasks = json.loads((ARENA / "tasks" / "catalog" / "tasks.json").read_text(encoding="utf-8"))
    corpus_file = json.loads((ARENA / "tasks" / "catalog" / "corpus.json").read_text(encoding="utf-8"))
    corpus_papers = corpus_file if isinstance(corpus_file, list) else corpus_file.get("papers", [])
    corpus = {p.get("id") or p.get("paper_id") for p in corpus_papers}
    titles = {p.get("id") or p.get("paper_id"): p.get("title") or p.get("name") for p in corpus_papers}
    groups: dict[str, list[dict]] = {key: [] for key in ORIGINS}
    duplicates = [task for task in tasks if task["id"] in SCIEL_DUPLICATES]
    for task in tasks:
        if task["id"] not in SCIEL_DUPLICATES:
            groups[origin(task, corpus)].append(task)

    insights = json.loads((ARENA / "registry" / "insights.json").read_text(encoding="utf-8"))
    domain_label = {d["id"]: d["label"] for d in insights["domains"]}
    domain_of = {k: v.get("domain_id", "unknown") for k, v in insights["task_annotations"].items()}

    def family_name(task: dict, key: str) -> str:
        if key == "open":
            return FAMILY_NAMES.get(task["id"].split("-")[0], task["id"].split("-")[0])
        if key in ("corpus", "science", "community"):
            paper = next((p for p in task["paper_ids"] if p != "sciel-supplement"), "")
            return part_name(paper, titles)
        return task["name"]

    flows = []
    for key in ORIGINS:
        for axis, value_of, labels in (
            ("field", lambda t: domain_of.get(t["id"], "unknown"), domain_label),
            ("contribution", lambda t: (t.get("labels") or {}).get("scientific_contribution", "other"), {}),
        ):
            cells: dict[str, list[dict]] = {}
            for task in groups[key]:
                cells.setdefault(value_of(task), []).append(task)
            for target, members in cells.items():
                top = Counter(family_name(t, key) for t in members).most_common(3)
                flows.append({"axis": axis, "source": key, "target": target,
                              "label": labels.get(target, target.replace("_", " ")), "n": len(members),
                              "top": [[name, n] for name, n in top]})

    out = []
    for key, (label, about) in ORIGINS.items():
        members = groups[key]
        if not members:
            continue
        if key == "prize":
            parts = []
        elif key == "sciel":
            areas = Counter((t.get("labels") or {}).get("area", "other") for t in members)
            parts = [{"name": k.replace("_", " "), "n": n} for k, n in areas.most_common()]
        elif key == "open":
            families = Counter(t["id"].split("-")[0] for t in members)
            parts = [{"name": FAMILY_NAMES.get(k, k), "n": n} for k, n in families.most_common()]
        else:
            papers = Counter(p for t in members for p in t["paper_ids"] if p != "sciel-supplement")
            parts = [{"name": part_name(k, titles), "id": k, "n": n} for k, n in papers.most_common()]
        published = sum((t.get("labels") or {}).get("reference") == "published_value" for t in members)
        exact = sum((t.get("labels") or {}).get("verification") == "exact" for t in members)
        examples = [{"id": t["id"], "name": t["name"]} for t in members[:: max(1, len(members) // 6)][:6]]
        out.append({"id": key, "label": label, "about": about, "n": len(members), "parts": parts[:12],
                    "sources": len(parts), "published": published, "exact": exact, "examples": examples})
    return {"schema": "empira.origins/2", "total": len(tasks) - len(duplicates), "catalog": len(tasks),
            "duplicates": len(duplicates), "origins": out, "flows": flows}


def main() -> None:
    global ARENA
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arena", type=Path, default=ARENA, help="checkout of empira-rsi-arena")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    ARENA = args.arena
    data = build()
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(", ".join(f"{o['id']} {o['n']}" for o in data["origins"]), f"= {data['total']}")


if __name__ == "__main__":
    main()
