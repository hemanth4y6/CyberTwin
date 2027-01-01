import { RotateCcw, Info, Bookmark, SlidersHorizontal } from "lucide-react";
import { Btn, Badge, Head, BudgetSummary, Grid, Jump } from "../components/UI";
import { useTwin } from "../hooks/useWorkspace";
import { money, toggle } from "../models";
import { Tip } from "../components/Explain";
export function Simulator() {
  const { cfg, d, res, open, save, apply, perm, busy } = useTwin(),
    r = res.manual;
  return (
    <>
      <div className="split">
        <article>
          <Head
            title={
              <>
                Control catalogue <Tip term="Controls" />
              </>
            }
          >
            <Btn onClick={() => apply({ plan: [] })}>
              <RotateCcw size={16} />
              Clear selection
            </Btn>
          </Head>
          <div className="catalogue">
            {!d.controls.length && (
              <p className="empty">
                No controls yet. <Jump to="companies">Edit company</Jump>
              </p>
            )}
            {d.controls.map((c) => (
              <div key={c.id} className="choice">
                <label className="check">
                  <input
                    type="checkbox"
                    disabled={busy}
                    checked={cfg.plan.includes(c.id)}
                    onChange={() => apply({ plan: toggle(cfg.plan, c.id) })}
                  />
                  <span className="code">{c.id}</span>
                  {c.name}
                </label>
                <b>{money(c.cost)}</b>
                <Btn
                  className="icon"
                  aria-label={"Inspect " + c.id}
                  onClick={() => open({ kind: "control", id: c.id })}
                >
                  <Info size={16} />
                </Btn>
              </div>
            ))}
          </div>
        </article>
        <article>
          <Head title="Simulation impact">
            <Badge tone={r.valid ? "mint" : "coral"}>
              {r.valid ? "Valid" : "Rejected"}
            </Badge>
          </Head>
          <div className="pad">
            <BudgetSummary result={r} />
            <div className="entry">
              Priority score{" "}
              <b>
                {res.baseline.score} → {r.score}
              </b>
            </div>
            <div className="actions top">
              <Btn
                className="primary"
                disabled={busy}
                onClick={() => save("manual")}
              >
                <Bookmark size={16} />
                Save run
              </Btn>
              <Btn onClick={() => open({ kind: "budget" })}>
                <SlidersHorizontal size={16} />
                Budget
              </Btn>
            </div>
          </div>
        </article>
      </div>
      <article>
        <Head title="Permission changes">
          <Jump to="optimise">Compare algorithms</Jump>
        </Head>
        {r.removed.length ? (
          <Grid
            columns={["Role", "Service", "Action", "Before", "After", "Impact"]}
            rows={r.removed.map((k) => {
              const p = perm(k);
              return [
                p.role,
                p.service,
                p.action,
                "Granted",
                "Removed",
                p.approved ? (
                  <Badge tone="amber">Approved access lost</Badge>
                ) : (
                  <Badge>Violation resolved</Badge>
                ),
              ];
            })}
          />
        ) : (
          <div className="empty">Select a control to preview its effects.</div>
        )}
      </article>
    </>
  );
}
