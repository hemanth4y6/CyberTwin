import {
  methods,
  money,
  problems,
  contribution,
  type Method,
  type Results,
  type Settings,
  type Scenario,
} from "../models";
export function download(
  name: string,
  content: string,
  type = "application/json",
) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
export function csv(results: Results) {
  return [
    "method,cost_INR,remaining_points,remaining_violations,required_blocked,optional_blocked,valid,status,ms,controls",
    ...Object.entries(results).map(([k, r]) =>
      [
        k,
        r.cost,
        r.score,
        r.remaining?.length,
        r.blocked?.length,
        r.optional?.length,
        r.valid,
        r.status,
        r.ms,
        r.plan?.join(" "),
      ].join(","),
    ),
  ].join("\r\n");
}
const esc = (v: unknown) =>
  String(v)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const table = (cols: string[], rows: unknown[][]) =>
  "<table><thead><tr>" +
  cols.map((h) => "<th>" + esc(h) + "</th>").join("") +
  "</tr></thead><tbody>" +
  rows
    .map(
      (row) =>
        "<tr>" +
        row.map((cell) => "<td>" + esc(cell) + "</td>").join("") +
        "</tr>",
    )
    .join("") +
  "</tbody></table>";
export function report(
  d: Scenario,
  cfg: Settings,
  res: Results,
  method: Method,
) {
  const r = res[method],
    base = res.baseline;
  const controls =
    r.plan?.map((id) => d.controls.find((c) => c.id === id)!) ?? [];
  return `<!doctype html><html lang="en"><meta charset="utf-8"><title>CyberTwin · ${esc(d.name)}</title>
 <style>body{font:15px/1.55 system-ui;color:#172a40;max-width:980px;margin:40px auto;padding:0 24px}h1,h2{color:#006962}table{border-collapse:collapse;width:100%;font-size:13px}td,th{padding:8px;border-bottom:1px solid #dce5ea;text-align:left}th{background:#edf4f5}tr{break-inside:avoid}h2{break-after:avoid}p{color:#455968}</style>
 <h1>CyberTwin / ${esc(d.name)}</h1><p>${new Date().toLocaleString()} · Snapshot ${d.revision} · ${d.id.startsWith("co_") ? "Company snapshot" : "Synthetic scenario · Seed " + d.seed}</p>
 <h2>${methods[method]} · ${esc(r.status || (r.valid ? "Valid" : "Rejected"))}</h2>
 <p>Budget ${money(cfg.budget)} · Goal ${cfg.objective === "weighted" ? "priority points" : "violation count"} · ${d.tasks.filter((t) => t.mandatory || cfg.protect).length} protected workflows · Required fixes ${esc(cfg.required.join(", ") || "none")}</p>
 ${
   r.plan
     ? `<p>Spend ${money(r.cost)} · Remaining budget ${money(cfg.budget - r.cost)} · Priority points ${base.score} → ${r.score} · Violations ${base.remaining.length} → ${r.remaining.length}</p>
 ${problems(r, cfg.budget)
   .map((s) => "<p>" + esc(s) + "</p>")
   .join("")}
 <p>${method === "manual" ? "Manual selection evaluated against the snapshot." : "The solver prioritises the selected goal, then lower cost, then fewer controls. Permissions covered twice are counted once."}</p>
 <h2>Selected controls</h2>${table(
   ["ID", "Change", "Cost"],
   controls.map((c) => [c.id, c.name, money(c.cost)]),
 )}
 ${controls.map((c) => "<p>" + c.id + " · " + esc(contribution(c.id, r.plan!, d, cfg)) + "</p>").join("")}`
     : "No recommendation available."
 }
 <h2>Method comparison</h2>${table(
   [
     "Method",
     "Spend",
     "Points left",
     "Violations left",
     "Blocked (required / optional)",
     "Time (ms)",
     "Result",
   ],
   Object.entries(res).map(([k, v]) => [
     methods[k],
     v.plan ? money(v.cost) : "—",
     v.score ?? "—",
     v.remaining?.length ?? "—",
     v.plan ? v.blocked.length + " / " + v.optional.length : "—",
     v.ms ?? "—",
     !v.valid && v.plan ? "Invalid" : v.status || "Valid",
   ]),
 )}
 <h2>Access matrix</h2>${table(
   [
     "ID",
     "Role",
     "Service",
     "Action",
     "Approved",
     "Current",
     "After",
     "Points",
   ],
   d.permissions.map((p) => [
     p.id,
     p.role,
     p.service,
     p.action,
     p.approved ? "Yes" : "No",
     p.current ? "Yes" : "No",
     r.plan ? (r.removed.includes(p.id) || !p.current ? "No" : "Yes") : "—",
     cfg.weights[p.id] ?? p.weight,
   ]),
 )}
 <h2>Workflow check</h2>${table(
   ["Workflow", "Policy", "After"],
   d.tasks.map((t) => [
     t.name,
     t.mandatory || cfg.protect ? "Required" : "Optional",
     r.plan
       ? t.needs.some((k) => r.removed.includes(k))
         ? "Interrupted"
         : "Available"
       : "—",
   ]),
 )}
 <p>Scores represent illustrative priorities. This simulation does not modify any systems.</p></html>`;
}
