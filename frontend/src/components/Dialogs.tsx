import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  X,
  FileText,
  FileJson,
  Table2,
  Play,
  FlaskConical,
  Check,
} from "lucide-react";
import { useTwin } from "../hooks/useWorkspace";
import { Btn, Head, SettingsForm, Badge, Severity } from "./UI";
import { CompareRuns } from "../pages/History";
import { money, toggle, describe } from "../models";
import { csv, report, download } from "../services/exports";
function Priority({ id }: { id: string }) {
  const { cfg, d, apply, weight, perm, busy } = useTwin();
  const [val, setVal] = useState(String(weight(id))),
    [must, setMust] = useState(cfg.required.includes(id));
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        e.preventDefault();
        apply({
          weights: { ...cfg.weights, [id]: +val },
          required: must
            ? [...new Set([...cfg.required, id])]
            : cfg.required.filter((k) => k !== id),
        });
      }}
    >
      <h3>{describe(perm(id))}</h3>
      <p>
        This permission is present in the snapshot and absent from the approved
        matrix.
      </p>
      <label>
        Priority points (1–100)
        <input
          type="number"
          min="1"
          max="100"
          required
          value={val}
          onChange={(e) => setVal(e.target.value)}
        />
      </label>
      <label className="check">
        <input
          type="checkbox"
          checked={must}
          onChange={(e) => setMust(e.target.checked)}
        />
        Must resolve this violation
      </label>
      <div>
        <h3>Controls covering this permission</h3>
        {d.controls
          .filter((c) => c.removes.includes(id))
          .map((c) => (
            <div className="entry" key={c.id}>
              {c.name}
              <b>{money(c.cost)}</b>
            </div>
          ))}
      </div>
      <button disabled={busy} className="primary">
        <Check size={16} />
        Update priority
      </button>
    </form>
  );
}
function ControlInfo({ id }: { id: string }) {
  const { cfg, d, ctrl, weight, perm, apply } = useTwin(),
    c = ctrl(id);
  const tasks = d.tasks.filter((t) =>
    t.needs.some((k) => c.removes.includes(k)),
  );
  return (
    <div className="stack">
      <h3>
        {c.name} · {money(c.cost)}
      </h3>
      <div>
        <p>Permissions removed</p>
        {c.removes.map((k) => (
          <div key={k} className="entry">
            {describe(perm(k))}{" "}
            {perm(k).approved ? (
              <Badge tone="amber">Approved</Badge>
            ) : (
              <Severity value={weight(k)} />
            )}
          </div>
        ))}
      </div>
      <p>
        {tasks.length
          ? "Interrupts " +
            tasks
              .map(
                (t) =>
                  t.name +
                  (t.mandatory || cfg.protect ? " (required)" : " (optional)"),
              )
              .join(", ")
          : "All workflows remain available with this change alone."}
      </p>
      <Btn
        className="primary"
        onClick={() => apply({ plan: toggle(cfg.plan, id) }, "simulate")}
      >
        <FlaskConical size={16} />
        {cfg.plan.includes(id) ? "Remove from simulation" : "Add to simulation"}
      </Btn>
    </div>
  );
}
function Export() {
  const { page, d, cfg, res, open } = useTwin();
  const method = page === "simulate" ? "manual" : "solver";
  function send(name: string, content: string, type?: string) {
    download("CyberTwin-" + name, content, type);
    open(null);
  }
  return (
    <div className="stack">
      <p>
        {d.name} ·{" "}
        {method === "manual" ? "Manual simulation" : "Optimiser recommendation"}{" "}
        · {money(cfg.budget)} budget
      </p>
      <Btn
        className="primary"
        onClick={() =>
          send(
            d.id + "-" + method + ".html",
            report(d, cfg, res, method),
            "text/html;charset=utf-8",
          )
        }
      >
        <FileText size={16} />
        Download printable HTML
      </Btn>
      <Btn
        onClick={() =>
          send(
            d.id + ".json",
            JSON.stringify({ scenario: d, config: cfg, results: res }, null, 2),
          )
        }
      >
        <FileJson size={16} />
        Download complete run (JSON)
      </Btn>
      <Btn onClick={() => send("comparison.csv", csv(res), "text/csv")}>
        <Table2 size={16} />
        Download comparison (CSV)
      </Btn>
      <p>Open the HTML report in any browser and use Print to save a PDF.</p>
    </div>
  );
}
export function Dialogs() {
  const { modal: m, open, change } = useTwin();
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (m && !ref.current?.open) ref.current?.showModal();
  }, [m]);
  if (!m) return null;
  let title: string, body: ReactNode;
  switch (m.kind) {
    case "help":
      title = "Explore CyberTwin";
      body = (
        <div className="stack">
          <p>
            Open Companies to import Excel, CSV or JSON, add a company by hand
            or customise a demo. Simulations never change real accounts. Use
            anonymised snapshots and avoid entering personal data.
          </p>
          <h3>Try the payroll example</h3>
          <p>
            Choose Payroll demo, then open Simulator. Select D to see why
            payroll approval stops. Open Optimiser at ₹6,000 to compare A with B
            + C.
          </p>
          <p>
            In Policies, mark V01 as required. Set the budget to ₹3,000 in
            Optimiser to see an infeasible case.
          </p>
          <p>
            Save runs before switching organisations. The overview shows current
            access. Preview the proposed changes in Digital twin.
          </p>
          <Btn className="primary" onClick={() => change("demo", "simulate")}>
            <Play size={16} />
            Open payroll demo
          </Btn>
        </div>
      );
      break;
    case "severity":
      title = "Priority levels";
      body = (
        <p>
          Each unapproved permission contributes its priority points once.
          Critical is 10 or more, high is 8–9, medium is 5–7 and low is 1–4. The
          score is a weighted sum, not a probability.
        </p>
      );
      break;
    case "budget":
      title = "Plan settings";
      body = <SettingsForm />;
      break;
    case "control":
      title = "Control " + m.id;
      body = <ControlInfo id={m.id} />;
      break;
    case "priority":
      title = "Policy " + m.id;
      body = <Priority id={m.id} />;
      break;
    case "compare":
      title = "Saved runs";
      body = <CompareRuns runs={m.runs} />;
      break;
    case "export":
      title = "Export report";
      body = <Export />;
      break;
  }
  return (
    <dialog ref={ref} onCancel={() => open(null)}>
      <Head title={title}>
        <Btn aria-label="Close" className="icon" onClick={() => open(null)}>
          <X size={18} />
        </Btn>
      </Head>
      <div className="modalbody">{body}</div>
    </dialog>
  );
}
