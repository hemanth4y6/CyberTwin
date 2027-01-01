import { useState, useEffect } from "react";
import { Columns2, Download, RotateCcw } from "lucide-react";
import { api } from "../services/api";
import { download } from "../services/exports";
import { Head, Grid, Badge, Btn, Jump } from "../components/UI";
import { useTwin } from "../hooks/useWorkspace";
import { money, methods, type Saved } from "../models";
export function History() {
  const { open, apply, notify, scenarios, refreshCompanies } = useTwin();
  const [runs, set] = useState<Saved[]>(),
    [ids, choose] = useState<number[]>([]);
  useEffect(() => {
    api
      .history()
      .then(set)
      .catch((e) => {
        set([]);
        notify(e.message);
      });
  }, []);
  if (!runs) return <p>Loading saved runs…</p>;
  if (!runs.length)
    return (
      <article className="empty">
        No runs saved yet. <Jump to="simulate">Create a simulation</Jump>
      </article>
    );
  return (
    <article>
      <Head title="Saved locally">
        <Btn
          className="primary"
          disabled={ids.length !== 2}
          onClick={() =>
            open({
              kind: "compare",
              runs: runs.filter((h) => ids.includes(h.id)),
            })
          }
        >
          <Columns2 size={16} />
          Compare selected
        </Btn>
      </Head>
      <Grid
        columns={[
          "",
          "Run",
          "Organisation",
          "Method",
          "Spend",
          "Points left",
          "Result",
          "",
        ]}
        rows={runs.map((h) => {
          const { method, ...settings } = h.config,
            r = h.results[method];
          const current = scenarios.find((s) => s.id === h.config.id);
          const old =
            !!h.snapshot && (!current || current.revision !== h.revision);
          return [
            <input
              aria-label={"Select run " + h.id}
              type="checkbox"
              checked={ids.includes(h.id)}
              disabled={!ids.includes(h.id) && ids.length === 2}
              onChange={(e) =>
                choose(
                  e.target.checked
                    ? [...ids, h.id]
                    : ids.filter((id) => id !== h.id),
                )
              }
            />,
            "#" + h.id + " · " + new Date(h.created).toLocaleString(),
            h.name,
            methods[method],
            r ? money(r.cost) : "—",
            r?.score ?? "—",
            !r ? (
              "Legacy"
            ) : r.valid ? (
              <Badge>Valid</Badge>
            ) : (
              <Badge tone="coral">Rejected</Badge>
            ),
            <div className="actions">
              <Btn
                onClick={async () => {
                  if (old && h.snapshot) {
                    const name = window.prompt(
                      "This saved company has changed or was archived. Restore this run as a separate company?",
                      h.name.slice(0, 75) + " · Run " + h.id,
                    );
                    if (!name) return;
                    try {
                      const copy = await api.store({
                        ...h.snapshot,
                        id: "",
                        revision: 0,
                        name,
                      });
                      await refreshCompanies(copy.id, undefined, {
                        ...settings,
                        id: copy.id,
                        revision: copy.revision,
                      });
                      location.hash =
                        method === "manual" ? "simulate" : "optimise";
                    } catch (e) {
                      notify((e as Error).message);
                    }
                    return;
                  }
                  await apply(
                    settings,
                    method === "manual" ? "simulate" : "optimise",
                    true,
                  );
                }}
              >
                <RotateCcw size={16} />
                {old ? "Restore copy" : "Restore"}
              </Btn>
              <Btn
                className="icon"
                aria-label={"Download run " + h.id}
                onClick={() =>
                  download(
                    "CyberTwin-run-" + h.id + ".json",
                    JSON.stringify(h, null, 2),
                  )
                }
              >
                <Download size={16} />
              </Btn>
            </div>,
          ];
        })}
      />
    </article>
  );
}
export function CompareRuns({ runs }: { runs: Saved[] }) {
  const rows = [
    "Organisation",
    "Method",
    "Budget",
    "Spend",
    "Points left",
    "Violations left",
    "Required blocked",
    "Optional blocked",
    "Controls",
  ];
  return (
    <>
      <Grid
        columns={["Measure", ...runs.map((h) => "Run #" + h.id)]}
        rows={rows.map((s, i) => [
          s,
          ...runs.map((h) => {
            const r = h.results[h.config.method];
            if (!r) return "—";
            return [
              h.name,
              methods[h.config.method],
              money(h.config.budget),
              money(r.cost),
              r.score,
              r.remaining.length,
              r.blocked.length,
              r.optional.length,
              r.plan?.join(", ") || "None",
            ][i];
          }),
        ])}
      />
      <p className="explain">
        Compare scores only when snapshots, priority weights and objectives
        match.
      </p>
    </>
  );
}
