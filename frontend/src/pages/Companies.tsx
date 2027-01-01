import { useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowUpRight,
  Building2,
  CloudUpload,
  Copy,
  Download,
  FileJson,
  FileSpreadsheet,
  Pencil,
  Plus,
  RotateCcw,
  Table2,
} from "lucide-react";
import { api } from "../services/api";
import { useTwin } from "../hooks/useWorkspace";
import { Badge, Btn, Head } from "../components/UI";
import { money, type Scenario } from "../models";
import { CompanyEditor } from "../components/CompanyEditor";

const blank = (): Scenario => ({
  id: "",
  revision: 0,
  seed: 0,
  name: "",
  budget: 25000,
  roles: [],
  permissions: [],
  controls: [],
  tasks: [],
  services: [],
});
const editable = (s: Scenario, copy = false): Scenario =>
  copy || !s.id.startsWith("co_")
    ? { ...s, id: "", revision: 0, name: s.name.slice(0, 95) + " copy" }
    : s;
export function Companies() {
  const {
    scenarios,
    d,
    change,
    busy,
    notify,
    refreshCompanies,
    editTarget,
    setEditTarget,
  } = useTwin();
  const [draft, setDraft] = useState<Scenario | null>(() =>
    editTarget ? editable(editTarget) : null,
  );
  const [archived, setArchived] = useState<Scenario[]>([]);
  const [source, setSource] = useState("");
  const [reading, setReading] = useState(false);
  const [error, setError] = useState("");
  const [drag, dragging] = useState(false);
  const file = useRef<HTMLInputElement>(null);
  const locked = reading || busy;
  useEffect(() => {
    api
      .archived()
      .then(setArchived)
      .catch((e) => setError(e.message));
  }, []);
  function begin(s: Scenario, name = "") {
    setError("");
    setSource(name);
    setDraft(s);
    window.scrollTo(0, 0);
  }
  async function upload(f?: File) {
    if (!f || locked) return;
    setError("");
    if (!/\.(csv|xlsx|json)$/i.test(f.name))
      return setError("Choose an Excel (.xlsx), CSV or JSON file.");
    if (f.size > 2097152) return setError("Choose a file smaller than 2 MB.");
    setReading(true);
    try {
      const parsed = await api.preview(f);
      const duplicate = [...scenarios, ...archived].some(
        (s) => s.name.toLowerCase() === parsed.name.toLowerCase(),
      );
      begin(
        {
          ...parsed,
          name: duplicate ? parsed.name.slice(0, 93) + " import" : parsed.name,
          id: "",
          revision: 0,
        },
        f.name,
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReading(false);
    }
  }
  async function archive(s: Scenario, flag: boolean) {
    if (
      flag &&
      !window.confirm(
        "Archive " +
          s.name +
          "? Saved runs will stay available. You can restore the company here.",
      )
    )
      return;
    setReading(true);
    setError("");
    try {
      await api.archive(s, flag);
      await refreshCompanies(d.id);
      setArchived(await api.archived());
      notify(flag ? "Company archived" : "Company restored");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReading(false);
    }
  }
  if (draft)
    return (
      <CompanyEditor
        initial={draft}
        source={source}
        workflows={!!editTarget}
        cancel={() => {
          setDraft(null);
          setEditTarget(null);
        }}
        saved={async (s) => {
          await refreshCompanies(s.id, "twin");
          setDraft(null);
          notify(s.name + " saved · Digital twin ready");
        }}
      />
    );
  const card = (s: Scenario, isArchived = false) => {
    const custom = s.id.startsWith("co_");
    return (
      <div className="company-row" key={s.id}>
        <div className="company-logo">
          <Building2 size={20} />
        </div>
        <div className="company-meta">
          <div className="actions">
            <h3>{s.name}</h3>
            {s.id === d.id && <Badge>Selected</Badge>}
            {!custom && <Badge tone="blue">Demo</Badge>}
          </div>
          <p>
            {new Set(s.roles.map((r) => r.dept)).size} departments ·{" "}
            {s.roles.length} roles · {s.permissions.length} permissions ·{" "}
            {s.tasks.length} workflows · {money(s.budget)}
          </p>
        </div>
        <div className="actions">
          {isArchived ? (
            <Btn disabled={locked} onClick={() => archive(s, false)}>
              <RotateCcw size={15} />
              Restore company
            </Btn>
          ) : (
            <>
              <Btn
                aria-label={"Open " + s.name}
                disabled={locked}
                onClick={() =>
                  s.id === d.id
                    ? (location.hash = "twin")
                    : change(s.id, "twin")
                }
              >
                Open twin
                <ArrowUpRight size={15} />
              </Btn>
              <Btn
                disabled={locked}
                aria-label={(custom ? "Edit " : "Customise ") + s.name}
                onClick={() => begin(editable(s))}
              >
                {custom ? <Pencil size={15} /> : <Copy size={15} />}
                {custom ? "Edit" : "Customise"}
              </Btn>
              {custom && (
                <>
                  <Btn
                    disabled={locked}
                    className="icon"
                    aria-label={"Duplicate " + s.name}
                    title="Duplicate company"
                    onClick={() => begin(editable(s, true))}
                  >
                    <Copy size={16} />
                  </Btn>
                  <Btn
                    disabled={locked}
                    className="icon"
                    aria-label={"Archive " + s.name}
                    title="Archive company"
                    onClick={() => archive(s, true)}
                  >
                    <Archive size={16} />
                  </Btn>
                </>
              )}
              <a
                className="icon"
                title="Download company JSON"
                aria-label={"Download " + s.name}
                href={"/api/data/" + s.id + ".json"}
                download
              >
                <Download size={16} />
              </a>
            </>
          )}
        </div>
      </div>
    );
  };
  return (
    <>
      <div className="company-intro">
        <article>
          <Head title="Import company data">
            <Badge tone="blue">Up to 2 MB</Badge>
          </Head>
          <div className="pad">
            <input
              hidden
              type="file"
              aria-label="Company data file"
              ref={file}
              accept=".csv,.xlsx,.json"
              onChange={(e) => {
                upload(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            <button
              type="button"
              className={"drop-area" + (drag ? " dragging" : "")}
              disabled={locked}
              onClick={() => file.current?.click()}
              onDragOver={(e) => {
                e.preventDefault();
                dragging(true);
              }}
              onDragLeave={() => dragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                dragging(false);
                upload(e.dataTransfer.files[0]);
              }}
            >
              <CloudUpload size={28} />
              <b>
                {reading
                  ? "Reading company data…"
                  : "Choose a file or drop it here"}
              </b>
              <span>Excel (.xlsx), CSV or JSON · Review before saving</span>
            </button>
            {error && (
              <p role="alert" className="warning">
                {error}
              </p>
            )}
            <p className="company-note">
              Use anonymised data. Saved snapshots and run history share the
              project’s SQLite file. OneDrive may sync this folder.
            </p>
          </div>
        </article>
        <article>
          <Head title="Start with a template" />
          <div className="pad stack">
            <p>
              Use one row per permission. Repeat a permission ID to link it to
              additional controls or workflows.
            </p>
            <div className="actions template-actions">
              {(
                [
                  ["xlsx", "Excel", FileSpreadsheet],
                  ["csv", "CSV", Table2],
                  ["json", "JSON", FileJson],
                ] as const
              ).map(([ext, label, Icon]) => (
                <a
                  key={ext}
                  href={"/api/templates/company." + ext}
                  download
                  className="secondary"
                >
                  <Icon size={16} />
                  {label}
                  <Download size={13} />
                </a>
              ))}
            </div>
            <details className="format-guide">
              <summary>File format and limits</summary>
              <p>
                Use the seven required columns from the template. Enter company
                and budget on the first row, then department, role, service,
                action and approved on every row. Use yes or no for flags.
                Current defaults to yes. Active violations default to 5 points.
              </p>
              <p>
                Use the same control ID and cost across all rows it removes.
                Workflows use approved, current permissions. Repeat a workflow
                name for multiple requirements. A blank mandatory flag defaults
                to yes for named workflows.
              </p>
              <p>
                Use one worksheet without formulas or a UTF-8 CSV. JSON accepts
                a dataset or complete run export. Limits per company are 2,000
                rows, 150 roles, 500 permissions, 150 workflows and 100
                controls.
              </p>
            </details>
          </div>
        </article>
      </div>
      <article>
        <Head title={"Companies · " + scenarios.length}>
          <Btn
            disabled={locked}
            className="primary"
            onClick={() => begin(blank())}
          >
            <Plus size={16} />
            Add company
          </Btn>
        </Head>
        {[...scenarios]
          .sort(
            (a, b) =>
              Number(b.id.startsWith("co_")) - Number(a.id.startsWith("co_")),
          )
          .map((s) => card(s))}
        <p className="footnote">
          Customising a demo creates your own editable copy. Save a run before
          switching companies to keep your settings.
        </p>
      </article>
      {archived.length > 0 && (
        <article>
          <Head title={"Archived companies · " + archived.length} />
          {archived.map((s) => card(s, true))}
        </article>
      )}
    </>
  );
}
