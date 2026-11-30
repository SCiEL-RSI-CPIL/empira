#!/usr/bin/env python3
"""Build web/data/frontier.json: who holds the record on each open problem of the arena, and where the arena stands.

Inputs are the reviewed records of the task library (a checkout of autoresearch-tasks: catalog/sota-track.json and
catalog/state-of-the-art.json, read on their review date) and web/data/outcomes.json for the best value any system
reached in the arena. A problem is in the frontier when its optimum is open and a published record exists for exactly
the task's instance. Approaches named in a record's statement are read with their values; the record holder is the
approach whose value is the record.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import json
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
ARENA = ROOT.parent / "empira-rsi-arena"
OUTPUT = ROOT / "public" / "data" / "frontier.json"

APPROACHES = {
    "AlphaEvolve": {"kind": "ai", "about": "Google DeepMind; evolutionary coding agent with Gemini", "url": "https://arxiv.org/abs/2506.13131"},
    "AlphaTensor": {"kind": "ai", "about": "Google DeepMind; reinforcement learning on tensor games", "url": "https://www.nature.com/articles/s41586-022-05172-4"},
    "FunSearch": {"kind": "ai", "about": "Google DeepMind; program search with an LLM", "url": "https://www.nature.com/articles/s41586-023-06924-6"},
    "TTT-Discover": {"kind": "ai", "about": "test-time training of an open model during the search", "url": "https://arxiv.org/abs/2601.16175"},
    "ThetaEvolve": {"kind": "ai", "about": "test-time learning with RL on open problems", "url": "https://arxiv.org/abs/2511.23473"},
    "SimpleTES": {"kind": "ai", "about": "simple test-time evolutionary search", "url": ""},
    "TogetherAI": {"kind": "ai", "about": "Together AI research", "url": ""},
    "AgentDiscover": {"kind": "ai", "about": "agentic discovery on the EinsteinArena leaderboard", "url": ""},
    "OpenEvolve": {"kind": "ai", "about": "open-source evolutionary coding agent", "url": "https://github.com/codelion/openevolve"},
    "ShinkaEvolve": {"kind": "ai", "about": "Sakana AI; sample-efficient program evolution", "url": "https://arxiv.org/abs/2509.19349"},
}
HOLDERS = {
    "alphaevolve-circle-packing-in-unit-square": "Haowei Lin",
    "alphaevolve-heilbronn-convex-regions": "AlphaEvolve",
    "alphaevolve-heilbronn-convex-regions-n-14": "AlphaEvolve",
    "alphaevolve-heilbronn-triangles": "AlphaEvolve",
    "alphaevolve-kissing-number-in-dimension-11": "Bianchi, Kwon, Pappu, Zou",
    "alphaevolve-maximum-to-minimum-distance-ratio": "FICO Xpress solver",
    "alphaevolve-maximum-to-minimum-distance-ratio-n-14-d-3": "FICO Xpress solver",
    "alphaevolve-second-autocorrelation-inequality": "AlphaEvolve",
    "alphaevolve-unit-regular-hexagons-inside-a-regular-hexagon": "Johann Schellhorn",
    "alphaevolve-unit-regular-hexagons-inside-a-regular-hexagon-n-12": "AlphaEvolve",
    "funsearch-re-implementation-cap-set": "FunSearch",
    "science-materials-matbench-experimental-band-gap": "Matbench leaderboard",
    "science-materials-matbench-metal-classification": "Matbench leaderboard",
}
SCIEL_RECORDS = [
    {"name": "Autocorrelation constant C1d, upper bound", "direction": "minimize", "sciel": "1.457854885", "year": 2026,
     "before": [("AlphaEvolve", "1.459989047")], "record": "1.451304858", "by": "Kir2026", "holder": "human",
     "status": "merged in Tao's table, lowered since", "url": "https://github.com/teorth/optimizationproblems/pull/248"},
    {"name": "Ramsey multiplicity of K6 (89c), upper bound", "direction": "minimize", "sciel": "0.7422042116·2⁻¹⁴", "year": 2026,
     "before": [("Claude Code", "0.7422548616·2⁻¹⁴"), ("Franek 2002", "0.744513802·2⁻¹⁴")], "record": "0.7406983191·2⁻¹⁴",
     "by": "Jac2026", "holder": "mixed", "status": "merged in Tao's table, lowered since",
     "url": "https://github.com/teorth/optimizationproblems/pull/331"},
    {"name": "Maximal-function constant 47, lower bound", "direction": "maximize", "sciel": "1.7032090736", "year": 2026,
     "before": [("GPT-6 Astra and Claude", "1.70311")], "record": "1.7069150840", "by": "Weill 2026", "holder": "mixed",
     "status": "merged in Tao's table, raised since", "url": "https://github.com/teorth/optimizationproblems/pull/468"},
    {"name": "Thick knot 22b, upper bound", "direction": "minimize", "sciel": "7.087662112", "year": 2026,
     "before": [("a researcher", "7.090412")], "record": "7.087559024", "by": "Pinho 2026", "holder": "mixed",
     "status": "merged in Tao's table, lowered since", "url": "https://github.com/teorth/optimizationproblems/pull/342"},
    {"name": "Circles in rectangles, seven aspect ratios", "direction": "maximize", "sciel": "700+ sizes", "year": 2026,
     "before": [("Packomania 2010", "")], "record": "700+ sizes", "by": "SCiEL", "holder": "sciel",
     "status": "verified in exact arithmetic", "url": "http://www.packomania.com/"},
    {"name": "Circles in an isosceles right triangle", "direction": "maximize", "sciel": "101 of 150 sizes", "year": 2026,
     "before": [("Packomania 2011", "")], "record": "101 of 150 sizes", "by": "SCiEL", "holder": "sciel",
     "status": "verified in exact arithmetic", "url": "http://www.packomania.com/"},
    {"name": "Circles in a quarter disc", "direction": "maximize", "sciel": "392 sizes", "year": 2026,
     "before": [("Packomania 2011", "")], "record": "392 sizes", "by": "SCiEL", "holder": "sciel",
     "status": "verified in exact arithmetic", "url": "https://www.packomania.com/ccq/ccq.html"},
    {"name": "Circles in a semicircle", "direction": "maximize", "sciel": "116 of 151 sizes", "year": 2026,
     "before": [("Packomania 2026, with S. Hogan", "")], "record": "116 of 151 sizes", "by": "SCiEL", "holder": "sciel",
     "status": "verified in exact arithmetic", "url": "https://www.packomania.com/csc/csc.html"},
    {"name": "Circles in a pentagon", "direction": "maximize", "sciel": "85 of 101 sizes", "year": 2026,
     "before": [("Packomania 2026", "")], "record": "85 of 101 sizes", "by": "SCiEL", "holder": "sciel",
     "status": "verified in exact arithmetic", "url": "https://www.packomania.com/cpt/cpt.html"},
    {"name": "Spherical codes, dimensions 8 to 14", "direction": "maximize", "sciel": "42 of 49 codes", "year": 2026,
     "before": [("H. Cohn's table 2026", "")], "record": "42 of 49 codes", "by": "SCiEL", "holder": "sciel",
     "status": "verified in exact arithmetic", "url": "https://cohn.mit.edu/spherical-codes/"},
]
NUMBER = r"(\d[\d,]*(?:\.\d+)?)\+?"


def numeric(value) -> float | None:
    if isinstance(value, (int, float)):
        return float(value)
    if isinstance(value, str):
        match = re.search(r"-?\d[\d,]*(?:\.\d+)?", value)
        return float(match.group().replace(",", "")) if match else None
    return None


def named_values(statement: str) -> list[tuple[str, float]]:
    """(approach, value) pairs stated as "X's 1.23", "1.23 (X" or "X ... gives 1.23"."""
    found = []
    for name in APPROACHES:
        for pattern in (rf"{re.escape(name)}'s(?: [a-z\- ]{{0,40}}?)? {NUMBER}", rf"{NUMBER} \({re.escape(name)}",
                        rf"{re.escape(name)}[^.;]{{0,40}}?gives {NUMBER}", rf"{re.escape(name)}[^.;]{{0,30}}?\({NUMBER}"):
            for match in re.finditer(pattern, statement):
                value = numeric(match.group(1))
                if value is not None:
                    found.append((name, value))
    return found


def plausible(values: list[tuple[str, float]], record: float | None) -> list[tuple[str, float]]:
    """Drop numbers that are not values of the objective (point counts, years) by their distance to the record."""
    if record is None:
        return values
    return [(n, v) for n, v in values if abs(v - record) <= 0.25 * max(abs(record), 1e-9)]


def holder_name(statement: str, record: float | None, holder: str) -> str:
    if record is not None:
        for name, value in plausible(named_values(statement), record):
            if abs(value - record) <= max(1e-9, abs(record) * 1e-6):
                return name
    named = [n for n in APPROACHES if n in statement]
    if holder == "ai" and len(named) == 1:
        return named[0]
    return "People" if holder == "human" else "Other AI systems" if holder == "ai" else "People with AI"


def build(checkout: Path) -> dict:
    track = json.loads((checkout / "catalog" / "sota-track.json").read_text(encoding="utf-8"))
    records = json.loads((checkout / "catalog" / "state-of-the-art.json").read_text(encoding="utf-8"))
    catalog = {t["id"]: t for t in json.loads((ARENA / "registry" / "catalog.json").read_text(encoding="utf-8"))["tasks"]}
    outcomes = {t["id"]: t for t in json.loads((ROOT / "public" / "data" / "outcomes.json").read_text(encoding="utf-8"))["tasks"]}

    rows = []
    for item in track["tasks"]:
        task = catalog.get(item["id"])
        if not task:
            continue
        statement = (records["records"].get(item["id"]) or {}).get("statement", "")
        record = item["record"]
        value = numeric(record["value"])
        maximize = task["direction"].startswith("max")
        human = item.get("human_best") or {}
        approaches = {}
        for name, v in plausible(named_values(statement), value):
            approaches.setdefault(name, v)
        holder_by = HOLDERS.get(item["id"]) or holder_name(statement, value, record["holder"])
        if holder_by in APPROACHES and value is not None:
            approaches.setdefault(holder_by, value)
        arena = None
        outcome = outcomes.get(item["id"])
        if outcome and outcome["systems"]:
            best = outcome["systems"][0]
            status = None
            if value is not None and best["best"] is not None:
                margin = (best["best"] - value) if maximize else (value - best["best"])
                scale = max(1.0, abs(value)) * 1e-6
                status = "above" if margin > scale and not str(record["value"]).endswith("+") else (
                    "matched" if margin >= -scale or (str(record["value"]).endswith("+") and margin >= -abs(value) * 1e-5) else "below")
            arena = {"system": best["label"], "model": best.get("model") or "", "value": best["best"],
                     "status": status, "verified": best.get("verified")}
        rows.append({
            "id": item["id"],
            "problem": item.get("problem") or item["id"],
            "name": task["name"],
            "area": item.get("area"),
            "direction": "maximize" if maximize else "minimize",
            "record": {"value": record["value"], "holder": record["holder"],
                       "by": holder_by},
            "human": {"value": human.get("value"), "by": human.get("by"), "year": human.get("year")},
            "approaches": [{"name": n, "value": v} for n, v in approaches.items()],
            "statement": statement,
            "arena": arena,
        })

    for rec in SCIEL_RECORDS:
        holds = rec["holder"] == "sciel"
        rows.append({
            "id": "", "problem": rec["name"], "name": rec["name"], "area": "mathematics", "direction": rec["direction"],
            "record": {"value": rec["record"], "holder": "ai" if holds else rec["holder"], "by": rec["by"]},
            "human": {"value": None, "by": None, "year": None},
            "approaches": [{"name": n, "value": v} for n, v in rec["before"]] + ([] if holds else [{"name": "SCiEL", "value": rec["sciel"]}]),
            "statement": rec["status"], "url": rec["url"],
            "arena": {"system": "SCiEL", "model": "Qwen3.8-27B", "value": rec["sciel"], "status": "above" if holds else "set",
                      "verified": rec["status"]},
        })

    tally: dict[str, dict] = defaultdict(lambda: {"records": 0, "reached": 0, "problems": set()})
    for row in rows:
        holder = row["record"]["by"]
        tally[holder]["records"] += 1
        tally[holder]["problems"].add(row["problem"])
        for a in row["approaches"]:
            if a["name"] in APPROACHES or a["name"] == "SCiEL":
                tally[a["name"]]["reached"] += 1
        if row["arena"] and row["arena"]["status"] in ("above", "matched", "set"):
            name = row["arena"]["system"]
            tally[name]["reached"] += 1
            if row["arena"]["status"] == "above" and holder != name:
                tally[name]["records"] += 1
    approaches = []
    for name, t in tally.items():
        arena_names = {r["arena"]["system"] for r in rows if r["arena"]}
        held = [r["record"]["holder"] for r in rows if r["record"]["by"] == name]
        kind = ("arena" if name in arena_names else "solver" if "solver" in name or "leaderboard" in name
                else "ai" if held and held[0] == "ai" and name != "Other AI systems" or name in APPROACHES else "people")
        meta = APPROACHES.get(name, {"kind": kind, "about": "", "url": ""})
        approaches.append({"name": name, **meta, "records": t["records"], "reached": max(t["reached"], t["records"]),
                           "problems": len(t["problems"])})
    approaches.sort(key=lambda a: (-a["records"], -a["reached"], a["name"]))
    return {"schema": "empira.frontier/1", "as_of": records.get("as_of"), "tasks": len(rows),
            "problems": len({r["problem"] for r in rows}), "approaches": approaches, "rows": rows}


def main() -> None:
    global ARENA
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--arena", type=Path, default=ARENA, help="checkout of empira-rsi-arena")
    parser.add_argument("checkout", type=Path, help="checkout of the autoresearch-tasks library")
    parser.add_argument("--output", type=Path, default=OUTPUT)
    args = parser.parse_args()
    ARENA = args.arena
    data = build(args.checkout)
    args.output.write_text(json.dumps(data, ensure_ascii=False, indent=1) + "\n", encoding="utf-8")
    print(f"{data['tasks']} tasks, {data['problems']} problems, as of {data['as_of']}")
    for a in data["approaches"][:12]:
        print(f"  {a['name']:<14} records {a['records']:>3}  reached {a['reached']:>3}")


if __name__ == "__main__":
    main()
