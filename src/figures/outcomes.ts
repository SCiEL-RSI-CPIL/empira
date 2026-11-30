import { url } from "../lib/url";
export interface SystemOutcome {
  id: string;
  label: string;
  model: string;
  source: string;
  runs: number;
  seed: number | null;
  best: number | null;
  best_run: string;
  program: string | null;
  curve: [number, number][];
  verified: string | null;
  outcome?: "above" | "matched" | "below";
}

export interface TaskOutcome {
  id: string;
  name: string;
  domain: string;
  metric: string;
  direction: "maximize" | "minimize";
  reference: { value: number; label: string; source: string | null; scope: string | null } | null;
  systems: SystemOutcome[];
}

export interface Outcomes {
  match_tolerance: number;
  generated_from: { runs: string; runs_generated_at: string | null };
  tasks: TaskOutcome[];
}

export const DOMAINS: Record<string, string> = {
  mathematics: "Mathematics",
  "operations-research": "Operations research",
  "machine-learning": "Machine learning",
  "software-engineering": "Software",
  "computer-systems": "Systems",
  "robotics-control": "Robotics",
  physics: "Physics",
  "chemistry-materials": "Chemistry",
  "biology-health": "Biology",
  "earth-environment": "Earth",
  "finance-economics": "Finance",
  unknown: "Other",
};

let cached: Promise<Outcomes> | null = null;

export function loadOutcomes(): Promise<Outcomes> {
  cached ??= fetch(url("/data/outcomes.json")).then((r) => {
    if (!r.ok) throw new Error(`outcomes ${r.status}`);
    return r.json() as Promise<Outcomes>;
  });
  return cached;
}

export const outcomeOf = (t: TaskOutcome) => t.systems.find((s) => s.outcome)?.outcome ?? "not_run";

export function fmt(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const m = Math.abs(value);
  if (m !== 0 && (m >= 1e6 || m < 1e-4)) return value.toExponential(5);
  return Number(value.toPrecision(10)).toString();
}

export const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
