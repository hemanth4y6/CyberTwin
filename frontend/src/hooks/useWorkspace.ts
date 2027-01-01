import { createContext, useContext, useEffect, useState, useRef } from "react";
import { api } from "../services/api";
import {
  defaults,
  titles,
  type Scenario,
  type Results,
  type Settings,
  type Page,
  type Benchmark,
  type Method,
  type Modal,
} from "../models";
function current(): Page {
  const key = location.hash.slice(1);
  return Object.hasOwn(titles, key) ? (key as Page) : "overview";
}
export function useWorkspace() {
  const [data, setData] = useState<{
    scenarios: Scenario[];
    bench: Benchmark;
    cfg: Settings;
    res: Results;
  }>();
  const [page, setPage] = useState(current);
  const [modal, open] = useState<Modal | null>(null);
  const [toast, notify] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [role, selectRole] = useState("");
  const [editTarget, setEditTarget] = useState<Scenario | null>(null);
  const [filter, setFilter] = useState("All violations");
  const seq = useRef(0);
  useEffect(() => {
    let alive = true;
    async function init() {
      const [scenarios, bench] = await Promise.all([
        api.scenarios(),
        api.benchmark(),
      ]);
      const cfg = defaults(
          scenarios.find(
            (s) => s.id === localStorage.getItem("cybertwin-company"),
          ) ?? scenarios[0],
        ),
        res = await api.evaluate(cfg);
      if (alive) setData({ scenarios, bench, cfg, res });
    }
    init().catch((e) => setError(e.message));
    const route = () => {
      open(null);
      setPage(current());
      if (current() !== "companies") setEditTarget(null);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", route);
    return () => {
      alive = false;
      window.removeEventListener("hashchange", route);
    };
  }, []);
  useEffect(() => {
    document.title = "CyberTwin · " + titles[page];
  }, [page]);
  useEffect(() => {
    if (toast) {
      const timer = setTimeout(() => notify(""), 3800);
      return () => clearTimeout(timer);
    }
  }, [toast]);
  if (!data) return { error };
  const { cfg, scenarios, res } = data;
  const d = scenarios.find((s) => s.id === cfg.id)!;
  function go(key: Page) {
    open(null);
    location.hash = key;
  }
  async function apply(patch: Partial<Settings>, next?: Page, reset = false) {
    const id = ++seq.current;
    const target = scenarios.find((s) => s.id === (patch.id ?? cfg.id));
    if (!target) {
      notify("Restore this company under Companies first.");
      return;
    }
    const updated = { ...(reset ? defaults(target) : cfg), ...patch };
    setBusy(true);
    try {
      const result = await api.evaluate(updated);
      if (id !== seq.current) return;
      if (reset) {
        localStorage.setItem("cybertwin-company", target.id);
        selectRole("");
        setFilter("All violations");
      }
      setData({ ...data!, cfg: updated, res: result });
      open(null);
      if (next) go(next);
      if (!result.solver.plan)
        notify("Solver status · " + result.solver.status);
    } catch (e) {
      notify(String(e));
    } finally {
      if (id === seq.current) setBusy(false);
    }
  }
  function change(id: string, next?: Page) {
    return apply(defaults(scenarios.find((s) => s.id === id)!), next, true);
  }
  async function refreshCompanies(
    selected: string,
    next?: Page,
    restore?: Settings,
  ) {
    const token = ++seq.current;
    setBusy(true);
    try {
      const list = await api.scenarios();
      const active = list.find((s) => s.id === selected) ?? list[0];
      const same = active.id === d.id && active.revision === d.revision;
      const settings = restore ?? (same ? cfg : defaults(active));
      const result = same ? res : await api.evaluate(settings);
      if (token !== seq.current) return;
      setData({ ...data!, scenarios: list, cfg: settings, res: result });
      localStorage.setItem("cybertwin-company", active.id);
      selectRole("");
      setFilter("All violations");
      setEditTarget(null);
      if (next) go(next);
    } finally {
      if (token === seq.current) setBusy(false);
    }
  }
  async function save(method: Method) {
    setBusy(true);
    try {
      const r = await api.save(cfg, method);
      notify("Run #" + r.id + " saved to local history");
    } catch (e) {
      notify(String(e));
    } finally {
      setBusy(false);
    }
  }
  const perm = (id: string) => d.permissions.find((p) => p.id === id)!;
  const ctrl = (id: string) => d.controls.find((c) => c.id === id)!;
  const weight = (id: string) => cfg.weights[id] ?? perm(id).weight;
  const issues = res.baseline.remaining.map(perm);
  const required = d.tasks.filter((t) => t.mandatory || cfg.protect).length;
  return {
    workspace: {
      ...data,
      d,
      change,
      refreshCompanies,
      editTarget,
      setEditTarget,
      go,
      apply,
      save,
      perm,
      ctrl,
      weight,
      issues,
      required,
      page,
      modal,
      open,
      toast,
      notify,
      busy,
      role,
      selectRole,
      filter,
      setFilter,
    },
  };
}
type Workspace = NonNullable<ReturnType<typeof useWorkspace>["workspace"]>;
export const WorkspaceContext = createContext<Workspace | null>(null);
export function useTwin() {
  return useContext(WorkspaceContext)!;
}
