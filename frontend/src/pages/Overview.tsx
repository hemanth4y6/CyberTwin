import {
  Users,
  ShieldAlert,
  Gauge,
  Workflow,
  Info,
  SlidersHorizontal,
} from "lucide-react";
import { PieChart, Pie, ResponsiveContainer } from "recharts";
import { levels, palette, pct, severity } from "../models";
import { useTwin } from "../hooks/useWorkspace";
import {
  Head,
  Btn,
  Controls,
  Dot,
  BudgetSummary,
  Jump,
} from "../components/UI";
import { Topology } from "../components/Topology";
import { Tip } from "../components/Explain";
export function Overview() {
  const { d, res, issues, required, weight, open, go, setFilter } = useTwin();
  const data = levels.map((name, i) => ({
    name,
    value: issues.filter((p) => severity(weight(p.id)) === i).length,
    fill: palette[i],
  }));
  const cards = [
    {
      name: "Access roles",
      val: d.roles.length,
      icon: Users,
      c: "blue",
      note: new Set(d.roles.map((r) => r.dept)).size + " departments",
    },
    {
      name: "Policy violations",
      val: issues.length,
      icon: ShieldAlert,
      c: "coral",
      note: data[0].value + " critical",
    },
    {
      name: "Priority score",
      val: res.baseline.score,
      icon: Gauge,
      c: "violet",
      note: "Weighted points",
    },
    {
      name: "Key workflows",
      val: (
        <>
          {required}
          <small> / {required}</small>
        </>
      ),
      icon: Workflow,
      c: "mint",
      note: "All operational",
    },
  ];
  const r = res.solver;
  return (
    <>
      <section className="stats">
        {cards.map(({ name, val, icon: Icon, c, note }) => (
          <article className="metric" key={name}>
            <div className="line">
              <span className={"ibox " + c}>
                <Icon size={18} />
              </span>
              {name}
              {name === "Priority score" && <Tip term="Priority points" />}
              {name === "Key workflows" && <Tip term="Workflows" />}
            </div>
            <div className="metricval">
              {val}
              <span className={["coral", "mint"].includes(c) ? c : ""}>
                {note}
              </span>
            </div>
          </article>
        ))}
      </section>
      <div className="split">
        <article>
          <Head title="Enterprise topology">
            <Jump to="twin">Open twin</Jump>
          </Head>
          <Topology />
        </article>
        <article className="breakdown">
          <Head title="Violation breakdown">
            <Btn
              className="icon"
              aria-label="Severity guide"
              onClick={() => open({ kind: "severity" })}
            >
              <Info size={17} />
            </Btn>
          </Head>
          <div className="severity-ring">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  isAnimationActive={false}
                  data={data}
                  startAngle={90}
                  endAngle={-270}
                  innerRadius="77%"
                  outerRadius="97%"
                  paddingAngle={3}
                  stroke="none"
                  dataKey="value"
                  onClick={(_, i) => {
                    setFilter(levels[i]);
                    go("policies");
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div>
              <strong>{issues.length}</strong>Violations
            </div>
          </div>
          <div className="legend">
            {data.map((v) => (
              <button
                key={v.name}
                onClick={() => {
                  setFilter(v.name);
                  go("policies");
                }}
              >
                <Dot color={v.fill} />
                {v.name}
                <b>{v.value}</b>
                <span>{pct(v.value, issues.length)}</span>
              </button>
            ))}
          </div>
        </article>
      </div>
      <div className="split">
        <article>
          <Head
            title={
              <>
                Recommended controls <Tip term="Controls" />
              </>
            }
          >
            <Jump to="optimise">View plan</Jump>
          </Head>
          {r.plan?.length ? (
            <Controls plan={r.plan.slice(0, 5)} />
          ) : (
            <div className="empty">
              {r.plan
                ? "No controls selected for this budget."
                : "No plan available. Review mandatory fixes."}
            </div>
          )}
        </article>
        <article>
          <Head title="Budget overview">
            <Btn
              className="icon"
              aria-label="Adjust budget"
              onClick={() => open({ kind: "budget" })}
            >
              <SlidersHorizontal size={17} />
            </Btn>
          </Head>
          <div className="pad">
            <BudgetSummary result={r} />
          </div>
        </article>
      </div>
    </>
  );
}
