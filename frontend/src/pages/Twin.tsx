import { useState } from "react";
import { Layers } from "lucide-react";
import { Head, Badge, Jump, Severity, Grid, Btn } from "../components/UI";
import { Topology } from "../components/Topology";
import { useTwin } from "../hooks/useWorkspace";
export function Twin() {
  const { d, res, role, selectRole, weight, perm, cfg, setEditTarget, go } =
    useTwin();
  const chosen = d.roles.find((r) => r.name === role) || d.roles[0];
  const [preview, set] = useState(false);
  const after = preview && !!res.solver.plan,
    removed = after ? res.solver.removed : [];
  const permissions = d.permissions.filter((p) => p.role === chosen.name);
  return (
    <>
      <div className="split">
        <article>
          <Head title="Organisation map">
            {res.solver.plan && (
              <Btn onClick={() => set(!after)}>
                <Layers size={16} />
                {after ? "Show current" : "Preview optimised"}
              </Btn>
            )}
          </Head>
          <Topology large after={after} />
        </article>
        <article>
          <Head title="Role inspector">
            <Badge>{after ? "Optimised" : "Current"}</Badge>
          </Head>
          <div className="pad stack">
            <label>
              Department
              <select
                value={chosen.dept}
                onChange={(e) =>
                  selectRole(
                    d.roles.find((r) => r.dept === e.target.value)!.name,
                  )
                }
              >
                {[...new Set(d.roles.map((r) => r.dept))].map((n) => (
                  <option key={n}>{n}</option>
                ))}
              </select>
            </label>
            <label>
              Role
              <select
                value={chosen.name}
                onChange={(e) => selectRole(e.target.value)}
              >
                {d.roles
                  .filter((r) => r.dept === chosen.dept)
                  .map((r) => (
                    <option key={r.name}>{r.name}</option>
                  ))}
              </select>
            </label>
            <div>
              {permissions.map((p) => (
                <div key={p.id} className="entry">
                  <span>
                    {p.service}
                    <small>{p.action}</small>
                  </span>
                  {!p.current ? (
                    <Badge tone="blue">Not granted</Badge>
                  ) : removed.includes(p.id) ? (
                    <Badge tone="blue">Removed</Badge>
                  ) : p.approved ? (
                    <Badge>Approved</Badge>
                  ) : (
                    <Severity value={weight(p.id)} />
                  )}
                </div>
              ))}
            </div>
          </div>
        </article>
      </div>
      <article>
        <Head title="Workflow requirements">
          <div className="actions">
            <Btn
              onClick={() => {
                setEditTarget(d);
                go("companies");
              }}
            >
              Edit workflows
            </Btn>
            <Jump to="simulate">Test changes</Jump>
          </div>
        </Head>
        <Grid
          columns={["Business task", "Required access", "Rule", "Availability"]}
          rows={d.tasks.map((t) => [
            t.name,
            t.needs
              .map(
                (id) =>
                  perm(id).role +
                  " · " +
                  perm(id).service +
                  " · " +
                  perm(id).action,
              )
              .join(" / "),
            t.mandatory || cfg.protect ? "Mandatory" : "Optional",
            t.needs.some((k) => removed.includes(k)) ? (
              <Badge tone="coral">Interrupted</Badge>
            ) : (
              <Badge>Available</Badge>
            ),
          ])}
        />
      </article>
    </>
  );
}
