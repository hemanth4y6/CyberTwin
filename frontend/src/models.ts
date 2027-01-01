export type Role = { name: string; dept: string; icon: string };
export type Permission = {
  id: string;
  role: string;
  service: string;
  action: string;
  weight: number;
  current: boolean;
  approved: boolean;
};
export type Control = {
  id: string;
  name: string;
  cost: number;
  removes: string[];
};
export type Scenario = {
  id: string;
  name: string;
  budget: number;
  seed: number;
  revision: number;
  roles: Role[];
  services: string[];
  tasks: { name: string; needs: string[]; mandatory: boolean }[];
  permissions: Permission[];
  controls: Control[];
};
export type Method = "solver" | "manual";
export type Settings = {
  id: string;
  revision?: number;
  budget: number;
  weights: Record<string, number>;
  objective: "count" | "weighted";
  required: string[];
  plan: string[];
  protect: boolean;
};
export type Result = {
  plan?: string[];
  cost: number;
  score: number;
  remaining: string[];
  resolved: string[];
  removed: string[];
  blocked: string[];
  optional: string[];
  unmet: string[];
  valid: boolean;
  status?: string;
  ms?: number;
};
export type Results = Record<
  "solver" | "manual" | "baseline" | "greedy",
  Result
> & { exact?: Result };
export type Saved = {
  snapshot?: Scenario;
  id: number;
  created: string;
  name: string;
  config: Settings & { method: Method };
  results: Results;
  revision: number;
};
export type Benchmark = {
  python: string;
  ortools: string;
  sizes: {
    n: number;
    wins: number;
    ties: number;
    exact: number;
    median: number;
    series: Record<string, number[]>;
    time: Record<string, number[]>;
  }[];
};
export type Page =
  | "companies"
  | "overview"
  | "twin"
  | "policies"
  | "simulate"
  | "optimise"
  | "analytics"
  | "history";
export type Modal =
  | { kind: "priority" | "control"; id: string }
  | { kind: "budget" | "help" | "severity" | "export" }
  | { kind: "compare"; runs: Saved[] };
export const titles: Record<Page, string> = {
  companies: "Company management",
  overview: "Security overview",
  twin: "Digital twin",
  policies: "Access policies",
  simulate: "Simulation lab",
  optimise: "Budget optimiser",
  analytics: "Performance analytics",
  history: "Run history",
};
export const methods: Record<string, string> = {
  baseline: "Baseline",
  manual: "Manual",
  greedy: "Greedy",
  solver: "CP-SAT",
  exact: "Exhaustive",
};
export const levels = ["Critical", "High", "Medium", "Low"];
export const palette = ["#ff667e", "#ffad56", "#a08aff", "#54b5ff"];
export const severity = (w: number) =>
  w >= 10 ? 0 : w >= 8 ? 1 : w >= 5 ? 2 : 3;
export const money = (v: number) => "₹" + v.toLocaleString("en-IN");
export const pct = (n: number, d: number) =>
  d ? Number(((100 * n) / d).toFixed(1)) + "%" : "—";
export const describe = (p: Permission) =>
  [p.role, p.service, p.action].join(" · ");
export const toggle = (list: string[], id: string) =>
  list.includes(id) ? list.filter((k) => k !== id) : [...list, id];
export const defaults = (s: Scenario): Settings => ({
  id: s.id,
  ...(s.id.startsWith("co_") ? { revision: s.revision } : {}),
  budget: s.budget,
  plan: [],
  required: [],
  protect: false,
  objective: "weighted",
  weights: {},
});
export const problems = (r: Result, b: number) =>
  !r.plan
    ? []
    : [
        r.cost > b ? "Over budget by " + money(r.cost - b) : "",
        r.blocked.length
          ? "Required tasks blocked · " + r.blocked.join(", ")
          : "",
        r.optional.length
          ? "Optional tasks interrupted · " + r.optional.join(", ")
          : "",
        r.unmet.length ? "Unresolved requirements · " + r.unmet.join(", ") : "",
      ].filter(Boolean);
export function contribution(
  id: string,
  plan: string[],
  d: Scenario,
  cfg: Settings,
) {
  const others = new Set(
    d.controls
      .filter((c) => plan.includes(c.id) && c.id !== id)
      .flatMap((c) => c.removes),
  );
  const control = d.controls.find((c) => c.id === id)!;
  const unique = d.permissions.filter(
    (p) =>
      p.current &&
      !p.approved &&
      control.removes.includes(p.id) &&
      !others.has(p.id),
  );
  const points = unique.reduce(
    (v, p) => v + (cfg.weights[p.id] ?? p.weight),
    0,
  );
  const tasks = d.tasks.filter((t) =>
    t.needs.some((n) => control.removes.includes(n)),
  );
  return `Without this control, ${unique.length} additional violation${unique.length === 1 ? "" : "s"} would remain (${points} points). Removing it would save ${money(control.cost)}. ${tasks.length ? "Interrupts " + tasks.map((t) => t.name).join(", ") + "." : "No workflow interruptions."} ${unique.map((p) => p.id + " · " + describe(p) + (cfg.required.includes(p.id) ? " (required)" : "")).join(" / ")}`;
}
