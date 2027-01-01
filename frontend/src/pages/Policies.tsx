import { useState } from "react";
import { FileJson, Search, RotateCcw, Pencil } from "lucide-react";
import { Badge, Severity, Btn } from "../components/UI";
import { useTwin } from "../hooks/useWorkspace";
import { describe, levels, severity } from "../models";
export function Policies() {
  const { d, cfg, filter, setFilter, weight, open, apply } = useTwin();
  const [query, set] = useState("");
  const rows = d.permissions.filter(
    (p) =>
      describe(p).toLowerCase().includes(query.toLowerCase()) &&
      (filter === "All permissions" ||
        (filter === "Approved"
          ? p.approved
          : p.current &&
            !p.approved &&
            (filter === "All violations" ||
              filter === levels[severity(weight(p.id))]))),
  );
  return (
    <article>
      <div className="panelhead filters">
        <div className="search">
          <Search size={17} />
          <input
            id="search"
            placeholder="Find a role, service or action"
            aria-label="Search permissions"
            value={query}
            onChange={(e) => set(e.target.value)}
          />
        </div>
        <div className="actions">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            aria-label="Filter permissions"
          >
            {["All violations", ...levels, "Approved", "All permissions"].map(
              (v) => (
                <option key={v}>{v}</option>
              ),
            )}
          </select>
          <Btn onClick={() => apply({ weights: {}, required: [] })}>
            <RotateCcw size={16} />
            Reset priorities
          </Btn>
          <a
            className="secondary"
            href={"/api/data/" + d.id + ".json"}
            download
          >
            <FileJson size={16} />
            Dataset
          </a>
        </div>
      </div>
      {rows.length ? (
        <div className="scroll">
          <table className="policies">
            <thead>
              <tr>
                {[
                  "ID",
                  "Role",
                  "Service",
                  "Action",
                  "Approved",
                  "Current",
                  "Priority",
                  "Points",
                  "",
                ].map((n) => (
                  <th key={n}>{n}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => (
                <tr
                  key={p.id}
                  onClick={() =>
                    p.current &&
                    !p.approved &&
                    open({ kind: "priority", id: p.id })
                  }
                >
                  <td>{p.id}</td>
                  <td>{p.role}</td>
                  <td>{p.service}</td>
                  <td>{p.action}</td>
                  <td>{p.approved ? "Yes" : "No"}</td>
                  <td>{p.current ? "Yes" : "No"}</td>
                  <td>
                    {!p.current ? (
                      <Badge tone="blue">Not granted</Badge>
                    ) : p.approved ? (
                      <Badge>Compliant</Badge>
                    ) : (
                      <Severity value={weight(p.id)} />
                    )}
                  </td>
                  <td>
                    {p.approved || !p.current
                      ? "—"
                      : weight(p.id) +
                        (cfg.required.includes(p.id) ? " · Required" : "")}
                  </td>
                  <td>
                    {!p.approved && p.current && (
                      <Btn aria-label={"Edit " + p.id} className="icon">
                        <Pencil size={16} />
                      </Btn>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="empty">No matches. Try another role or filter.</div>
      )}
    </article>
  );
}
