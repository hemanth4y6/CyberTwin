import type { ReactNode, ButtonHTMLAttributes } from "react";
import { ArrowUpRight, TriangleAlert, ChevronRight, Play } from "lucide-react";
import { useState } from "react";
import { useTwin } from "../hooks/useWorkspace";
import { Tip, WorkflowImpact } from "./Explain";
import {
  levels,
  palette,
  methods,
  pct,
  money,
  problems,
  severity,
  type Result,
  type Results,
  type Settings,
} from "../models";

export function Btn({
  children,
  className = "secondary",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={className} {...props}>
      {children}
    </button>
  );
}
export function Head({
  title,
  children,
}: {
  title: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="panelhead">
      <h2>{title}</h2>
      {children}
    </div>
  );
}
export function Jump({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a href={"#" + to} className="link">
      {children}
      <ArrowUpRight size={15} />
    </a>
  );
}
export function Grid({
  columns,
  rows,
}: {
  columns: ReactNode[];
  rows: ReactNode[][];
}) {
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {columns.map((h, i) => (
              <th key={i}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {row.map((cell, j) => (
                <td key={j}>{cell}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export function Badge({
  children,
  tone = "mint",
}: {
  children: ReactNode;
  tone?: string;
}) {
  return <span className={"badge " + tone}>{children}</span>;
}
export function Dot({ color }: { color: string }) {
  return <b className="dot" style={{ background: color }} />;
}
export function Severity({ value }: { value: number }) {
  const i = severity(value);
  return (
    <span className="severity" style={{ color: palette[i] }}>
      <Dot color="currentColor" />
      {levels[i]}
    </span>
  );
}
export function BudgetSummary({ result: r }: { result: Result }) {
  const { cfg, required, res, issues } = useTwin();
  if (!r.plan)
    return (
      <p role="status">
        {r.status}.{" "}
        {r.status === "Infeasible"
          ? "Increase the budget or review the required fixes."
          : "Try solving again."}
      </p>
    );
  return (
    <>
      <p>
        Selected spend <Tip term="Budget" />
      </p>
      <h2 className="spend">
        {money(r.cost)} <small>of {money(cfg.budget)}</small>
      </h2>
      <div className="bar">
        <b
          style={{
            width: cfg.budget
              ? Math.min(100, (r.cost * 100) / cfg.budget) + "%"
              : "0%",
          }}
        />
      </div>
      <div className="entry">
        Available balance<b>{money(cfg.budget - r.cost)}</b>
      </div>
      <div className="entry">
        Priority reduction
        <b className="mint">
          {pct(res.baseline.score - r.score, res.baseline.score)}
        </b>
      </div>
      <div className="entry">
        Violations resolved
        <b>
          {r.resolved.length} / {issues.length}
        </b>
      </div>
      <div className="entry">
        <span>
          Required tasks protected <Tip term="Workflows" />
        </span>
        <b>
          {required - r.blocked.length} / {required}
        </b>
      </div>
      {problems({ ...r, optional: [], blocked: [] }, cfg.budget).map((s) => (
        <div key={s} className="warning">
          <TriangleAlert size={16} />
          {s}
        </div>
      ))}
      <WorkflowImpact result={r} />
    </>
  );
}
export function SettingsForm() {
  const { cfg, apply, d, busy } = useTwin();
  const [amount, setAmount] = useState(String(cfg.budget)),
    [objective, setObjective] = useState(cfg.objective),
    [protect, setProtect] = useState(cfg.protect);
  const max = Math.max(
    d.controls.reduce((s, c) => s + c.cost, 0),
    cfg.budget,
  );
  const dirty =
    Number(amount) !== cfg.budget ||
    objective !== cfg.objective ||
    protect !== cfg.protect;
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        apply({ budget: +amount, objective, protect });
      }}
    >
      <label>
        Available budget (₹)
        <input
          type="number"
          min="0"
          max="10000000"
          required
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
      </label>
      <input
        type="range"
        min="0"
        max={Math.max(1, Math.min(10000000, max))}
        step="100"
        value={amount || 0}
        onChange={(e) => setAmount(e.target.value)}
        aria-label="Available budget"
      />
      <label>
        Optimisation goal
        <select
          value={objective}
          onChange={(e) =>
            setObjective(e.target.value as Settings["objective"])
          }
        >
          <option value="weighted">Maximise priority points resolved</option>
          <option value="count">Maximise violations resolved</option>
        </select>
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={protect}
          onChange={(e) => setProtect(e.target.checked)}
        />
        Protect optional workflows too
      </label>
      {cfg.required.length > 0 && (
        <p>Required fixes · {cfg.required.join(", ")}</p>
      )}
      <button className="primary" disabled={busy}>
        <Play size={16} />
        Run optimiser
      </button>
      {dirty && (
        <p className="unsolved">
          Run the optimiser to apply these changes. Results show the previous
          settings.
        </p>
      )}
    </form>
  );
}
export function Controls({ plan }: { plan: string[] }) {
  const { ctrl, open, weight } = useTwin();
  return (
    <>
      <Grid
        columns={["Control", "Priority points¹", "Cost", ""]}
        rows={plan.map((id) => {
          const c = ctrl(id),
            inspect = () => open({ kind: "control", id });
          return [
            <Btn className="plain" onClick={inspect}>
              <span className="code">{id}</span>
              {c.name}
            </Btn>,
            c.removes.reduce((n, k) => n + weight(k), 0),
            money(c.cost),
            <Btn
              className="icon"
              aria-label={"Inspect " + id}
              onClick={inspect}
            >
              <ChevronRight size={16} />
            </Btn>,
          ];
        })}
      />
      <p className="footnote">
        ¹ Individual effects may overlap. Totals count each permission once.
      </p>
    </>
  );
}
export function Comparison({ results }: { results: Results }) {
  const pairs = Object.keys(methods).flatMap((k) => {
    const r = results[k as keyof Results];
    return r ? [{ k, r }] : [];
  });
  return (
    <>
      <div className="compareBars">
        {pairs.map(({ k, r }) => (
          <div key={k} className="compareRow">
            <span>
              {methods[k]} <Tip term={methods[k]} />
            </span>
            <div className="bar">
              <b
                style={{
                  width:
                    ((r.score ?? 0) * 100) /
                      Math.max(1, results.baseline.score) +
                    "%",
                  background: !r.valid
                    ? "#ab6977"
                    : k === "solver"
                      ? "#43e2cf"
                      : k === "greedy"
                        ? "#ffad56"
                        : "#7099c6",
                }}
              />
            </div>
            <b>
              {r.score ?? "—"}
              {r.valid ? "" : " *"}
            </b>
          </div>
        ))}
        <p>
          Weighted points left. Lower is better. * Invalid or unavailable plan.
        </p>
      </div>
      <Grid
        columns={[
          "Method",
          "Spend",
          "Points left",
          "Violations left",
          "Blocked¹",
          "Time (ms)",
          "Result",
        ]}
        rows={pairs.map(({ k, r }) => [
          methods[k],
          r.plan ? money(r.cost) : "—",
          r.score ?? "—",
          r.remaining?.length ?? "—",
          r.plan ? r.blocked.length + " / " + r.optional.length : "—",
          r.ms ?? "—",
          <Badge tone={!r.valid ? "amber" : k === "solver" ? "mint" : "blue"}>
            {!r.valid && r.plan ? "Invalid" : r.status || "Valid"}
          </Badge>,
        ])}
      />
      <p className="footnote">
        ¹ Required / optional tasks interrupted. Exhaustive search runs for up
        to 16 controls.
      </p>
    </>
  );
}
