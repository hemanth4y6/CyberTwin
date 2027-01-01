import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  Boxes,
  ShieldCheck,
  FlaskConical,
  SlidersHorizontal,
  ChartNoAxesCombined,
  History as Clock,
  CircleHelp,
  Building2,
  ChevronDown,
  Download,
} from "lucide-react";
import "@xyflow/react/dist/style.css";
import "./styles/dashboard.css";
import "./styles/app.css";
import { useWorkspace, WorkspaceContext } from "./hooks/useWorkspace";
import { titles } from "./models";
import { Dialogs } from "./components/Dialogs";
import { Btn } from "./components/UI";
import { Overview } from "./pages/Overview";
import { Twin } from "./pages/Twin";
import { Policies } from "./pages/Policies";
import { Simulator } from "./pages/Simulator";
import { Optimiser } from "./pages/Optimiser";
import { Analytics } from "./pages/Analytics";
import { History } from "./pages/History";
import { Companies } from "./pages/Companies";
import "./styles/companies.css";
const pages = {
  companies: Companies,
  overview: Overview,
  twin: Twin,
  policies: Policies,
  simulate: Simulator,
  optimise: Optimiser,
  analytics: Analytics,
  history: History,
};
const nav = [
  ["overview", "Overview", LayoutDashboard],
  ["companies", "Companies", Building2],
  ["twin", "Digital twin", Boxes],
  ["policies", "Policies", ShieldCheck],
  ["simulate", "Simulator", FlaskConical],
  ["optimise", "Optimiser", SlidersHorizontal],
  ["analytics", "Analytics", ChartNoAxesCombined],
] as const;
const subtitles = {
  companies:
    "Add a company, import a snapshot or update the permissions behind a digital twin.",
  overview: "Access permissions, policy violations and workflow health.",
  twin: "Explore departments and select a role to inspect its permissions.",
  policies:
    "Compare current access with the approved matrix. Select a violation to set its priority.",
  simulate: "Test changes against business workflows before saving a plan.",
  optimise: "Find the best combination of controls within your budget.",
  analytics:
    "Compare the selected company’s plans or explore 450 independent benchmark cases.",
  history:
    "Saved simulations on this computer. Select two runs to compare them.",
};
function App() {
  const { workspace: w, error } = useWorkspace();
  if (!w)
    return (
      <main className="empty">
        {error ? (
          <>
            <p>{error}</p>
            <a href="/">Retry</a>
          </>
        ) : (
          "Loading the local simulation…"
        )}
      </main>
    );
  const { page, d, scenarios, change, open, go, busy, toast } = w;
  const Page = pages[page];
  return (
    <WorkspaceContext.Provider value={w}>
      <header>
        <div className="wrap navline">
          <a className="brand" href="#overview">
            <img alt="" width="36" src="/mark.svg" />
            CyberTwin
          </a>
          <nav>
            {nav.map(([key, name, Icon]) => (
              <a
                key={key}
                href={"#" + key}
                className={page === key ? "active" : ""}
              >
                <Icon size={17} />
                {name}
              </a>
            ))}
          </nav>
          <div className="tools">
            <Btn
              className="icon"
              title="Run history"
              aria-label="Run history"
              onClick={() => go("history")}
            >
              <Clock />
            </Btn>
            <Btn
              className="icon"
              title="Project guide"
              aria-label="Project guide"
              onClick={() => open({ kind: "help" })}
            >
              <CircleHelp />
            </Btn>
          </div>
        </div>
      </header>
      <main className="wrap" aria-busy={busy}>
        <div className="titlebar">
          <div>
            <h1>{titles[page]}</h1>
            <p>{subtitles[page]}</p>
          </div>
          <div className="actions">
            {page === "history" || page === "companies" ? null : (
              <>
                <label className="selectbox">
                  <Building2 size={17} />
                  <select
                    aria-label="Organisation"
                    disabled={busy}
                    value={d.id}
                    onChange={(e) => change(e.target.value)}
                  >
                    {scenarios.map((s) => (
                      <option value={s.id} key={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <ChevronDown size={15} />
                </label>
                <Btn
                  className="primary"
                  onClick={() => open({ kind: "export" })}
                >
                  <Download size={16} />
                  Export report
                </Btn>
              </>
            )}
          </div>
        </div>
        <Page
          key={page === "companies" ? "companies" : d.id + "-" + d.revision}
        />
      </main>
      <footer className="wrap">
        <span>
          <b className="led" /> Local simulator
        </span>
        <span>
          {d.id.startsWith("co_") ? "Company snapshot" : "Demo data"} &nbsp; /
          &nbsp; CyberTwin 2.0
        </span>
      </footer>
      <Dialogs />
      <div id="toast" className={toast ? "on" : ""} role="status">
        {toast}
      </div>
    </WorkspaceContext.Provider>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
