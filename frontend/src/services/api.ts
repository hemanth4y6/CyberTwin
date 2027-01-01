import type {
  Benchmark,
  Scenario,
  Settings,
  Method,
  Results,
  Saved,
} from "../models";
async function request<T>(route: string, data?: unknown): Promise<T> {
  const response = await fetch(
    "/api/" + route,
    data
      ? data instanceof File
        ? {
            method: "POST",
            headers: { "Content-Type": "application/octet-stream" },
            body: data,
          }
        : {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(data),
          }
      : {},
  );
  if (!response.ok) {
    const info = await response.json().catch(() => ({}));
    throw Error(info.error || info.detail || "Cannot reach the CyberTwin API.");
  }
  return response.json();
}
export const api = {
  archived: () => request<Scenario[]>("companies/archived"),
  archive: (s: Scenario, archived: boolean) =>
    request("companies/archive", { id: s.id, revision: s.revision, archived }),
  store: (s: Scenario) => request<Scenario>("companies", s),
  preview: (file: File) =>
    request<Omit<Scenario, "id" | "revision">>(
      "companies/preview/" + file.name.split(".").pop()?.toLowerCase(),
      file,
    ),
  analytics: (cfg: Settings) => request<BudgetPoint[]>("analytics", cfg),
  scenarios: () => request<Scenario[]>("scenarios"),
  benchmark: () => request<Benchmark>("data/benchmark.json"),
  evaluate: (settings: Settings) => request<Results>("evaluate", settings),
  history: () => request<Saved[]>("history"),
  save: (settings: Settings, method: Method) =>
    request<{ id: number }>("history", { ...settings, method }),
};
type Outcome = {
  valid: boolean;
  status: string;
  score: number | null;
  remaining: number | null;
  cost: number | null;
  plan: string[] | null;
};
export type BudgetPoint = { budget: number; greedy: Outcome; solver: Outcome };
