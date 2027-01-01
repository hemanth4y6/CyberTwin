import { useState, useEffect } from "react";
import { Download } from "lucide-react";
import { api, type BudgetPoint } from "../services/api";
import { download } from "../services/exports";
import { Tip } from "../components/Explain";
import {
  LineChart,
  Line,
  ResponsiveContainer,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
} from "recharts";
import { Head, Grid, Dot, Comparison, Jump, Btn } from "../components/UI";
import { useTwin } from "../hooks/useWorkspace";
import { methods, pct, money } from "../models";
export function Analytics() {
  const { d } = useTwin();
  const [company, choose] = useState(true);
  return (
    <>
      <div className="analysis-tools">
        <div className="switcher">
          <button aria-pressed={company} onClick={() => choose(true)}>
            Company analysis
          </button>
          <button aria-pressed={!company} onClick={() => choose(false)}>
            Benchmarks
          </button>
        </div>
        {company ? (
          <p>
            {d.name} · Revision {d.revision}
          </p>
        ) : (
          <a className="secondary" download href="/api/data/runs.csv">
            <Download size={16} />
            Export results
          </a>
        )}
      </div>
      <div className="term-strip">
        {[
          "Controls",
          "Baseline",
          "Greedy",
          "CP-SAT",
          "Exhaustive",
          "Priority points",
        ].map((t) => (
          <span key={t}>
            {t} <Tip term={t} />
          </span>
        ))}
      </div>
      {company ? <CompanyAnalysis /> : <Benchmarks />}
    </>
  );
}
function CompanyAnalysis() {
  const { d, cfg, res, required } = useTwin();
  const [series, setSeries] = useState<BudgetPoint[]>();
  const [error, setError] = useState("");
  const [retry, again] = useState(0);
  useEffect(() => {
    let active = true;
    setSeries(undefined);
    setError("");
    api
      .analytics(cfg)
      .then((points) => {
        if (active) setSeries(points);
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [cfg, retry]);
  const metric = cfg.objective === "weighted" ? "score" : "remaining";
  const label = metric === "score" ? "Priority points left" : "Violations left";
  const rows = series?.map((r) => ({
    budget: r.budget,
    baseline:
      metric === "score" ? res.baseline.score : res.baseline.remaining.length,
    greedy: r.greedy.valid ? r.greedy[metric] : null,
    solver: r.solver.valid ? r.solver[metric] : null,
  }));
  function exportData() {
    if (!series) return;
    const text = [
      "budget_INR,method,valid,status,spend_INR,points_left,violations_left,controls",
      ...series.flatMap((row) =>
        (["greedy", "solver"] as const).map((key) => {
          const r = row[key];
          return [
            row.budget,
            key,
            r.valid,
            r.status,
            r.cost,
            r.score,
            r.remaining,
            r.plan?.join(" "),
          ].join(",");
        }),
      ),
    ].join("\r\n");
    download("CyberTwin-" + d.id + "-budgets.csv", text, "text/csv");
  }
  return (
    <>
      <div className="split">
        <article>
          <Head title={label + " by budget"}>
            <Btn onClick={exportData} disabled={!series}>
              <Download size={15} />
              Export analysis
            </Btn>
          </Head>
          <div className="pad">
            {error ? (
              <div className="warning" role="alert">
                {error}
                <Btn onClick={() => again(retry + 1)}>Retry</Btn>
              </div>
            ) : !rows ? (
              <p>Calculating the company’s budget options…</p>
            ) : (
              <>
                <div className="company-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart
                      data={rows}
                      margin={{ top: 12, right: 32, left: -15, bottom: 8 }}
                    >
                      <CartesianGrid vertical={false} stroke="#26394a" />
                      <XAxis
                        dataKey="budget"
                        type="number"
                        domain={[0, (n: number) => Math.max(1, n)]}
                        tickFormatter={(v) => money(v)}
                        minTickGap={32}
                        fontSize={11}
                        stroke="#95a9bd"
                      />
                      <YAxis
                        allowDecimals={false}
                        fontSize={12}
                        stroke="#95a9bd"
                      />
                      <Tooltip
                        labelFormatter={(v) => "Budget " + money(Number(v))}
                        contentStyle={{
                          background: "#101b29",
                          border: "1px solid #355367",
                          borderRadius: 8,
                        }}
                      />
                      {Object.entries({
                        baseline: "#8396b1",
                        greedy: "#ffad56",
                        solver: "#39dfc9",
                      }).map(([key, color]) => (
                        <Line
                          key={key}
                          name={methods[key]}
                          dataKey={key}
                          stroke={color}
                          strokeDasharray={key === "greedy" ? "5 4" : undefined}
                          dot={{ r: key === "greedy" ? 5 : 3, fill: color }}
                          strokeWidth={2.5}
                          isAnimationActive={false}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
                <div className="graphkey">
                  <span>
                    <Dot color="#8396b1" />
                    Baseline
                  </span>
                  <span>
                    <Dot color="#ffad56" />
                    Greedy
                  </span>
                  <span>
                    <Dot color="#39dfc9" />
                    CP-SAT
                  </span>
                </div>
                <p className="footnote">
                  Lower is better. Gaps indicate an invalid or unavailable plan.
                  Each point uses the current priorities and workflow rules.
                </p>
              </>
            )}
          </div>
        </article>
        <article>
          <Head title="Current plan">
            <Jump to="optimise">Adjust plan</Jump>
          </Head>
          <div className="pad">
            <p>Available budget</p>
            <h2 className="spend">{money(cfg.budget)}</h2>
            <div className="entry">
              Controls available<b>{d.controls.length}</b>
            </div>
            <div className="entry">
              Protected workflows
              <b>
                {required} / {d.tasks.length}
              </b>
            </div>
            <div className="entry">
              Required fixes<b>{cfg.required.length}</b>
            </div>
            <div className="entry">
              Solver result<b>{res.solver.status}</b>
            </div>
            <div className="entry">
              Points remaining<b>{res.solver.score ?? "—"}</b>
            </div>
            <div className="entry">
              Optional interruptions<b>{res.solver.optional?.length ?? "—"}</b>
            </div>
            <p className="explain">
              {cfg.objective === "count"
                ? "Maximise the number of violations resolved."
                : "Maximise priority points resolved."}{" "}
              When plans tie, the solver prefers lower spending and fewer
              controls.
            </p>
          </div>
        </article>
      </div>
      <article>
        <Head title="At the selected budget" />
        <Comparison results={res} />
      </article>
      {rows && (
        <article>
          <Head title="Budget comparison" />
          <Grid
            columns={[
              "Budget",
              label + " · Greedy",
              label + " · CP-SAT",
              "Solver spend",
              "Solver result",
            ]}
            rows={rows.map((r, i) => {
              const v = series![i].solver;
              return [
                <span className={r.budget === cfg.budget ? "mint" : ""}>
                  {money(r.budget)}
                  {r.budget === cfg.budget ? " · Current" : ""}
                </span>,
                r.greedy ?? "—",
                r.solver ?? "—",
                v.cost === null ? "—" : money(v.cost),
                v.status,
              ];
            })}
          />
        </article>
      )}
    </>
  );
}
function Benchmarks() {
  const { bench } = useTwin();
  const [size, set] = useState(30);
  const item = bench.sizes.find((s) => s.n === size)!;
  const steps = [0, 10, 25, 50, 100];
  const rows = steps.map((x, i) => ({
    x,
    ...Object.fromEntries(
      Object.entries(item.series).map(([k, s]) => [k, s[i]]),
    ),
  }));
  const colors = { baseline: "#8396b1", greedy: "#ffad56", solver: "#39dfc9" };
  return (
    <>
      <div className="split">
        <article>
          <Head
            title={
              <>
                Mean remaining priority points <Tip term="Budget share" />
              </>
            }
          >
            <select
              aria-label="Control count"
              value={size}
              onChange={(e) => set(+e.target.value)}
            >
              {bench.sizes.map((s) => (
                <option value={s.n} key={s.n}>
                  {s.n} controls
                </option>
              ))}
            </select>
          </Head>
          <div className="pad">
            <div className="h-[285px] w-full">
              <ResponsiveContainer>
                <LineChart
                  data={rows}
                  margin={{ top: 14, right: 22, left: -18, bottom: 6 }}
                >
                  <CartesianGrid vertical={false} stroke="#26394a" />
                  <XAxis
                    type="number"
                    dataKey="x"
                    domain={[0, 100]}
                    ticks={steps}
                    unit="%"
                    stroke="#95a9bd"
                    fontSize={12}
                  />
                  <YAxis stroke="#95a9bd" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      background: "#101b29",
                      border: "1px solid #355367",
                      borderRadius: 8,
                    }}
                    labelFormatter={(x) => "Budget " + x + "%"}
                  />
                  {Object.entries(colors).map(([k, c]) => (
                    <Line
                      key={k}
                      name={methods[k]}
                      dataKey={k}
                      stroke={c}
                      strokeWidth={2.5}
                      strokeDasharray={k === "greedy" ? "5 4" : undefined}
                      dot={{ r: k === "greedy" ? 5 : 3, fill: c }}
                      isAnimationActive={false}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>
            </div>
            <div className="graphkey">
              {Object.entries(colors).map(([k, c]) => (
                <span key={k}>
                  <Dot color={c} />
                  {methods[k]}
                </span>
              ))}
            </div>
            <p className="footnote">
              Horizontal axis · budget as a share of all control costs. Lower
              scores are better.
            </p>
          </div>
        </article>
        <article>
          <Head title="CP-SAT vs greedy" />
          <div className="pad">
            <p>Lower score in</p>
            <h2 className="spend">
              {item.wins}
              <small> / 150 cases</small>
            </h2>
            <div className="bar">
              <b style={{ width: pct(item.wins, 150) }} />
            </div>
            <div className="entry">
              <span>
                Ties <Tip term="Ties" />
              </span>
              <b>{item.ties}</b>
            </div>
            <div className="entry">
              <span>
                Median improvement <Tip term="Median improvement" />
              </span>
              <b>{item.median} points</b>
            </div>
            <div className="entry">
              Exhaustive checks
              <b>{item.exact ? item.exact + " matched" : "Skipped"}</b>
            </div>
            <p className="explain">
              Each size uses 30 seeds and five budgets. Zero and full budgets
              often produce ties. All {size}-control cases reached a proven
              optimum.
            </p>
          </div>
        </article>
      </div>
      <article>
        <Head
          title={
            <>
              Runtime by algorithm · milliseconds <Tip term="Median / p95" />
            </>
          }
        />
        <Grid
          columns={[
            "Method",
            ...bench.sizes.map((s) => s.n + " controls · median / p95"),
          ]}
          rows={["baseline", "greedy", "solver", "exact"].map((k) => [
            methods[k],
            ...bench.sizes.map((s) => s.time[k]?.join(" / ") || "—"),
          ])}
        />
        <p className="footnote">
          Elapsed time includes model construction for CP-SAT. Python{" "}
          {bench.python} · OR-Tools {bench.ortools}. Run python -m
          experiments.run to regenerate.
        </p>
      </article>
      <article>
        <Head title={"Score by budget · " + size + " controls"} />
        <Grid
          columns={["Method", ...steps.map((x) => x + "%")]}
          rows={Object.entries(item.series).map(([k, v]) => [methods[k], ...v])}
        />
      </article>
    </>
  );
}
