#!/usr/bin/env python3
"""Build the data behind the task, participant, experiment and result pages from a checkout of empira-rsi-arena."""
from __future__ import annotations

import argparse
import json
import re
from collections import Counter
from pathlib import Path

import build_origins

ROOT = Path(__file__).resolve().parents[1]
GEN = ROOT / "src" / "data" / "gen"
PUBLIC = ROOT / "public" / "data"

LINKS = [
    (r"https://github\.com/[\w-]+/arena/", "https://github.com/SCiEL-RSI-CPIL/empira-rsi-arena/"),
    (r"https://github\.com/[\w-]+/sciel\b", "https://github.com/SCiEL-RSI-CPIL/sciel-rsi-framework"),
]
PROTOCOLS = {
    "original": "Original",
    "recreated_verified": "Recreated, verified",
    "recreated": "Recreated",
}


def clean(value):
    text = json.dumps(value, ensure_ascii=False)
    for old, new in LINKS:
        text = re.sub(old, new, text)
    return json.loads(text)


def load(arena: Path, path: str):
    return json.loads((arena / path).read_text(encoding="utf-8"))


def short(value) -> str | None:
    if value is None:
        return None
    if isinstance(value, float):
        return f"{value:.10g}"
    return str(value)


def build(arena: Path) -> dict:
    build_origins.ARENA = arena
    tasks = load(arena, "tasks/catalog/tasks.json")
    corpus = load(arena, "tasks/catalog/corpus.json")
    papers = {p["id"]: p for p in load(arena, "tasks/catalog/papers.json")}
    corpus_ids = {p["id"] for p in corpus}
    insights = load(arena, "registry/insights.json")
    domains = {d["id"]: d["label"] for d in insights["domains"]}
    types = {d["id"]: d["label"] for d in insights["task_types"]}
    notes = insights["task_annotations"]
    references = {t["task_id"]: t for t in load(arena, "registry/references.json")["tasks"]}
    frontier = {r["id"]: r for r in json.loads((PUBLIC / "frontier.json").read_text())["rows"]}
    outcomes = {t["id"]: t for t in json.loads((PUBLIC / "outcomes.json").read_text())["tasks"]}

    detail, index = [], []
    for task in tasks:
        tid = task["id"]
        ev = task.get("evaluation") or {}
        suite = (task.get("execution") or {}).get("suite") or {}
        ref = references.get(tid) or {}
        anchors = {a["kind"]: a for a in ref.get("anchors", [])}
        published = anchors.get("published_reference")
        seed = anchors.get("recorded_seed_baseline")
        record = frontier.get(tid)
        runs = outcomes.get(tid, {}).get("systems", [])
        note = notes.get(tid, {})
        origin = build_origins.origin(task, corpus_ids)
        protocol = suite.get("protocol") or ("original" if task.get("kind") == "upstream" else "recreated")
        status = None
        for run in runs:
            status = run.get("outcome") or status
        reference = None
        if record:
            reference = {"value": short(record["record"]["value"]), "by": record["record"]["by"], "kind": "record"}
        elif published:
            first = (published.get("primary_sources") or [{}])[0]
            reference = {"value": short(published["value"]), "by": published.get("metric_label"), "kind": "published",
                         "url": first.get("url"), "locator": first.get("locator")}
        pids = [p for p in task.get("paper_ids", []) if p in papers]
        detail.append({
            "id": tid,
            "name": task["name"],
            "description": task["description"] if task["description"] != task["name"] else None,
            "field": note.get("domain_id", "unknown"),
            "type": types.get(note.get("task_type_id"), None),
            "origin": origin,
            "protocol": protocol,
            "ready": task.get("status") == "ready",
            "metric": ev.get("metric"),
            "paperMetric": ev.get("paper_metric"),
            "direction": ev.get("direction"),
            "contract": (task.get("source_specification") or {}).get("contract") or ev.get("benchmark"),
            "requires": suite.get("requires") or [],
            "timeout": suite.get("timeout"),
            "sources": task.get("sources", []),
            "papers": [{"title": papers[p]["title"], "year": papers[p].get("year"), "url": papers[p].get("paper_url")} for p in pids],
            "merged": [m["name"] for m in task.get("merged_from") or []],
            "problem": (task.get("science_relevance") or {}).get("scientific_problem"),
            "labels": {k: (task.get("labels") or {}).get(k) for k in ("verification", "data", "cost", "artifact")},
            "seed": short(seed["value"]) if seed else None,
            "reference": reference,
            "statement": record.get("statement") if record else None,
            "approaches": record.get("approaches", []) if record else [],
            "runs": runs,
        })
        index.append([tid, task["name"], note.get("domain_id", "unknown"), origin, protocol,
                      1 if reference else 0, status or ("" if not runs else "ran")])

    participants = load(arena, "registry/participants.json")["participants"]
    attributions = load(arena, "registry/participant-attributions.json")["entries"]
    papers_of = {t["id"]: t.get("paper_ids", []) for t in tasks}
    by_paper: dict[str, list[str]] = {}
    for task in detail:
        for p in papers_of[task["id"]]:
            by_paper.setdefault(p, []).append(task["id"])
    people = []
    for p in participants:
        mine = sorted({t for paper in p.get("papers", []) for t in by_paper.get(paper["id"], [])})
        people.append({
            "id": p["id"],
            "name": p["name"],
            "description": p["description"],
            "by": (attributions.get(p["id"]) or {}).get("display"),
            "family": (p.get("search_family") or {}).get("label"),
            "papers": [{"title": x["title"], "url": x.get("url"), "year": x.get("year"), "venue": x.get("venue")} for x in p.get("papers", [])],
            "code": [{"url": c["url"], "label": c.get("label") or "Code"} for c in p.get("code_links", [])],
            "registered": p["registration_status"] != "literature",
            "tasks": mine,
        })

    overview = load(arena, "registry/results-overview.json")
    experiments = {
        "summary": overview["summary"],
        "systems": overview["systems"],
        "native": overview["native_results"],
        "cohorts": overview["cohorts"],
        "notes": overview["notes"],
    }
    origins = {k: v[0] for k, v in build_origins.ORIGINS.items()}
    meta = {"fields": domains, "origins": origins, "protocols": PROTOCOLS, "tasks": len(detail),
            "published": sum(1 for t in detail if t["reference"]), "participants": len(people),
            "origin_counts": Counter(t["origin"] for t in detail), "field_counts": Counter(t["field"] for t in detail)}
    return clean({"tasks": detail, "index": index, "participants": people, "experiments": experiments, "meta": meta})


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arena", type=Path, default=ROOT.parent / "empira-rsi-arena")
    args = parser.parse_args()
    data = build(args.arena)
    GEN.mkdir(parents=True, exist_ok=True)
    for name in ("tasks", "participants", "experiments", "meta"):
        (GEN / f"{name}.json").write_text(json.dumps(data[name], ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    (PUBLIC / "tasks.json").write_text(json.dumps(data["index"], ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(data['tasks'])} tasks, {len(data['participants'])} participants")


if __name__ == "__main__":
    main()
