import { RotateCcw, Bookmark, FlaskConical } from "lucide-react";
import {
  Head,
  Btn,
  Badge,
  Controls,
  Grid,
  Jump,
  BudgetSummary,
  SettingsForm,
  Comparison,
} from "../components/UI";
import { useTwin } from "../hooks/useWorkspace";
import { money, contribution, describe } from "../models";
import { useState } from "react";
import { Tip } from "../components/Explain";
export function Optimiser() {
  const { res, d, cfg, perm, ctrl, apply, weight, save, busy } = useTwin(),
    r = res.solver;
  const [version, set] = useState(0);
  return (
    <>
      <div className="split reverse">
        <article>
          <Head title="Plan settings">
            <Btn
              aria-label="Reset settings"
              className="icon"
              onClick={async () => {
                await apply({
                  budget: d.budget,
                  protect: false,
                  objective: "weighted",
                });
                set((v) => v + 1);
              }}
            >
              <RotateCcw size={16} />
            </Btn>
          </Head>
          <div className="pad">
            <SettingsForm key={version + "-" + String(cfg.protect)} />
          </div>
        </article>
        <article>
          <Head title="Recommended plan">
            <Badge tone={r.plan ? "mint" : "amber"}>{r.status}</Badge>
          </Head>
          <div className="pad">
            <BudgetSummary result={r} />
            {r.plan ? (
              <>
                <p className="explain">
                  {r.plan.length}{" "}
                  {r.plan.length === 1 ? "control removes" : "controls remove"}{" "}
                  {res.baseline.score - r.score} points.{" "}
                  {r.status === "Optimal"
                    ? "CP-SAT maximised " +
                      (cfg.objective === "weighted"
                        ? "priority points"
                        : "violation count") +
                      " within the budget, then minimised spend and the number of changes."
                    : "Best feasible result within the time limit."}{" "}
                  {res.greedy.valid
                    ? "Greedy leaves " + res.greedy.score + " points."
                    : "Greedy missed a required fix."}
                </p>
                <div className="actions">
                  <Btn
                    className="primary"
                    disabled={busy}
                    onClick={() => save("solver")}
                  >
                    <Bookmark size={16} />
                    Save run
                  </Btn>
                  <Btn onClick={() => apply({ plan: r.plan }, "simulate")}>
                    <FlaskConical size={16} />
                    Try in simulator
                  </Btn>
                </div>
              </>
            ) : (
              <Jump to="policies">Review priorities</Jump>
            )}
          </div>
        </article>
      </div>
      <article>
        <Head title="Algorithm comparison">
          <Jump to="analytics">View benchmarks</Jump>
        </Head>
        <Comparison results={res} />
      </article>
      {!!r.plan?.length && (
        <article>
          <Head
            title={
              <>
                Selected controls <Tip term="Controls" />
              </>
            }
          />
          <Controls plan={r.plan} />
          <div className="reasons">
            <h3>What does each control contribute?</h3>
            {r.plan.map((k) => (
              <details key={k}>
                <summary>
                  {k} · {ctrl(k).name}
                </summary>
                <p>{contribution(k, r.plan!, d, cfg)}</p>
              </details>
            ))}
          </div>
        </article>
      )}
      {!!r.remaining?.length && (
        <article>
          <Head title="Remaining violations" />
          <Grid
            columns={["Permission", "Points", "Controls covering this item"]}
            rows={r.remaining.map((id) => [
              describe(perm(id)),
              weight(id),
              d.controls
                .filter((c) => c.removes.includes(id))
                .map((c) => c.id + " · " + money(c.cost))
                .join(" / ") || "No matching control",
            ])}
          />
        </article>
      )}
    </>
  );
}
