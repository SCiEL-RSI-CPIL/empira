#!/usr/bin/env python3
"""Build web/data/outcomes.json: the published result of each Empira task and the best value every system reached.

Any system counts. Results come from two places: the arena's own published results (registry/results-overview.json:
every framework run under a shared evaluator cohort) and published run snapshots of individual systems (the
`data.json` of a results site, one record per run; SCiEL's public runs by default). For each task and system the best
raw value is compared with the task's published reference: above, matched (within a relative tolerance) or below.
These are evaluator values, not re-checked records, unless a run carries a verification note.
"""
from __future__ import annotations

import argparse
import json
import re
from pathlib import Path
import sys
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
ARENA = ROOT.parent / "empira-rsi-arena"
OUTPUT = ROOT / "public" / "data" / "outcomes.json"
RUNS_URL = "https://sciel-cpil.github.io/sciel-results/data.json"
RESULTS_PAGE = "https://sciel-cpil.github.io/sciel-results/"
MATCH_TOLERANCE = 1e-6
SYSTEM = {"id": "sciel", "label": "SCiEL", "model": "Qwen3.8-27B", "source": RESULTS_PAGE}
ARENA_RESULTS = "/results"
LABELS = {
    "shinka": "ShinkaEvolve", "openevolve": "OpenEvolve", "adaevolve": "AdaEvolve", "codeevolve": "CodeEvolve",
    "loongflow": "LoongFlow", "evox": "EvoX", "eoh": "EoH", "meoh": "MEoH", "reevo": "ReEvo", "hsevo": "HSEvo",
    "base": "BaSE", "coevo": "CoEvo", "sciel": "SCiEL", "sciel-release": "SCiEL",
}


def arena_entries(overview: dict, tasks: dict) -> dict[str, list[dict]]:
    """Best value per task, system and model from the arena's published results."""
    best: dict[tuple, dict] = {}
    points = [(c["task_id"], p) for c in overview.get("cohorts", []) for p in c.get("points", [])]
    points += [(n["task_id"], n) for n in overview.get("native_results", [])]
    for task_id, point in points:
        value = number(point.get("best_score"))
        if task_id not in tasks or value is None or point.get("valid") is False:
            continue
        maximize = tasks[task_id]["direction"].startswith("max")
        system = point["system"]
        key = (task_id, LABELS.get(system, system), point.get("model"))
        held = best.get(key)
        if held is None or (value > held["best"] if maximize else value < held["best"]):
            best[key] = {"id": f"{system}:{point.get('model')}", "label": key[1], "model": point.get("model") or "",
                         "source": ARENA_RESULTS, "runs": 1, "seed": number(point.get("seed_score")), "best": value,
                         "best_run": "", "program": None, "curve": [], "verified": None}
        else:
            held["runs"] += 1
    out: dict[str, list[dict]] = {}
    for (task_id, _, _), entry in best.items():
        out.setdefault(task_id, []).append(entry)
    return out


def number(value) -> float | None:
    if value in (None, "None", ""):
        return None
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def read_runs(source: str) -> dict:
    if source.startswith("https://"):
        with urllib.request.urlopen(source, timeout=60) as response:
            return json.load(response)
    return json.loads(Path(source).read_text(encoding="utf-8"))


def outcome(best: float, reference: float, maximize: bool) -> str:
    scale = max(1.0, abs(reference))
    margin = (best - reference) if maximize else (reference - best)
    if margin > MATCH_TOLERANCE * scale:
        return "above"
    return "matched" if margin >= -MATCH_TOLERANCE * scale else "below"


def spark(run: dict) -> list[list[float]]:
    points = run.get("spark")
    if isinstance(points, str):
        points = json.loads(points)
    return [[float(x), float(y)] for x, y in points or [] if number(y) is not None][:400]


def build(runs_source: str) -> dict:
    catalog = json.loads((ARENA / "registry" / "catalog.json").read_text(encoding="utf-8"))
    references = json.loads((ARENA / "registry" / "references.json").read_text(encoding="utf-8"))
    insights = json.loads((ARENA / "registry" / "insights.json").read_text(encoding="utf-8"))
    tasks = {task["id"]: task for task in catalog["tasks"]}
    published = {
        item["task_id"]: anchor
        for item in references["tasks"]
        for anchor in item["anchors"]
        if anchor["kind"] == "published_reference"
    }
    snapshot = read_runs(runs_source)
    overview = json.loads((ARENA / "registry" / "results-overview.json").read_text(encoding="utf-8"))
    arena = arena_entries(overview, tasks)
    by_task: dict[str, list[dict]] = {}
    for run in snapshot["runs"]:
        if run["suite_id"] in tasks and number(run["best_value"]) is not None:
            by_task.setdefault(run["suite_id"], []).append(run)

    records = []
    for task_id in sorted(set(published) | set(by_task) | set(arena)):
        task = tasks.get(task_id)
        if not task:
            continue
        maximize = task["direction"].startswith("max")
        anchor = published.get(task_id)
        runs = by_task.get(task_id, [])
        reference = None
        if anchor:
            reference = {"value": anchor["value"], "label": anchor.get("metric_label") or task["metric"],
                         "source": anchor.get("source", {}).get("url"), "scope": anchor.get("scope")}
        elif runs and number(runs[0]["published"]) is not None:
            reference = {"value": number(runs[0]["published"]), "label": task["metric"], "source": None,
                         "scope": "Reference value recorded with the run snapshot."}
        systems = []
        if runs:
            best_run = (max if maximize else min)(runs, key=lambda run: number(run["best_value"]))
            verified = [run["verified"] for run in runs if run.get("verified") not in (None, "None")]
            entry = {
                **SYSTEM,
                "runs": len(runs),
                "budgets": sorted({int(number(run["B_evals"]) or 0) for run in runs}),
                "seed": number(best_run["seed_value"]),
                "best": number(best_run["best_value"]),
                "best_run": best_run["run_id"],
                "program": f"{RESULTS_PAGE}{best_run['program']}" if best_run.get("program") else None,
                "curve": spark(best_run),
                "verified": verified[0] if verified else None,
            }
            if reference:
                entry["outcome"] = outcome(entry["best"], reference["value"], maximize)
            systems.append(entry)
        for entry in arena.get(task_id, []):
            if reference:
                entry["outcome"] = outcome(entry["best"], reference["value"], maximize)
            systems.append(entry)
        systems.sort(key=lambda e: e["best"], reverse=maximize)
        records.append({
            "id": task_id,
            "name": task["name"],
            "domain": insights["task_annotations"].get(task_id, {}).get("domain_id", "unknown"),
            "metric": task["metric"],
            "direction": "maximize" if maximize else "minimize",
            "reference": reference,
            "systems": systems,
        })
    return {
        "schema": "empira.outcomes/1",
        "generated_from": {"runs": RUNS_URL if runs_source.startswith("https://") else Path(runs_source).name,
                           "runs_generated_at": snapshot.get("generated_at")},
        "match_tolerance": MATCH_TOLERANCE,
        "systems": sorted({e["label"] for r in records for e in r["systems"]}),
        "tasks": records,
    }


def main() -> None:
    global ARENA
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arena", type=Path, default=ARENA, help="checkout of empira-rsi-arena")
    parser.add_argument("--runs", default=RUNS_URL, help="run snapshot URL or file (default: the public SCiEL runs)")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    ARENA = args.arena
    data = build(args.runs)
    args.output.parent.mkdir(parents=True, exist_ok=True)
    text = json.dumps(data, ensure_ascii=False, separators=(",", ":"))
    text = re.sub(r"https://github\.com/[\w-]+/arena/", "https://github.com/SCiEL-RSI-CPIL/empira-rsi-arena/", text)
    args.output.write_text(text + "\n", encoding="utf-8")
    with_reference = [task for task in data["tasks"] if task["reference"]]
    counts: dict[str, int] = {}
    for task in with_reference:
        key = task["systems"][0]["outcome"] if task["systems"] else "not_run"
        counts[key] = counts.get(key, 0) + 1
    print(f"{len(data['tasks'])} tasks, {len(with_reference)} with a published result: {counts}", file=sys.stderr)


if __name__ == "__main__":
    main()
