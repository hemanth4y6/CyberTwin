# CyberTwin 2.0

A local access-policy simulator with a React dashboard, FastAPI REST service and SQLite storage for company snapshots and run history. It includes three fictional demos and can model companies you add. Simulations never change real accounts.

## Start on Windows

Open **Start CyberTwin.cmd** in this folder. Keep the terminal open while using [the dashboard](http://127.0.0.1:8765/). Ctrl+C stops the server. If port 8765 is already in use, stop the previous CyberTwin server first.

The first launch needs 64-bit Python 3.14 with the Windows py launcher. The included wheels in scripts/offline supply the Python packages without internet. A fresh environment is created at %LOCALAPPDATA%\CyberTwin\venv-314-v2. The compiled interface, fonts and icons are already included in frontend/dist. You do not need Node.js to run the finished application. If this folder is in OneDrive, make the whole folder available locally before going offline.

## Add and manage a company

Open [Companies](http://127.0.0.1:8765/#companies). Use **Add company** to enter roles, permissions, workflows and controls. **Customise** makes an editable copy of a demo. You can also download an Excel, CSV or JSON template. Upload the completed file, review all four tabs and choose **Save company**. The app opens the new digital twin automatically.

Use anonymised company data. Snapshots are stored in `backend/database/history.sqlite3` with saved runs. A synced project folder such as OneDrive may copy this database to cloud storage. Keep the database and downloaded reports private. Import previews are held in memory until you choose to save. There is no connection to a live identity provider.

### Excel and CSV

Use the exact header names in the template. Use one worksheet without formulas in an .xlsx workbook, or a UTF-8 CSV with commas. One row represents one permission. Columns can be reordered.

| Column | Meaning |
| --- | --- |
| company, budget | Required on the first data row. Repeat the same values or leave later cells blank. Budget is a whole amount from ₹0 to ₹10,000,000. |
| department, role | Enter both. A role belongs to one department. Give separate roles distinct names. Rename or merge departments in the Roles tab. |
| service, action | Enter the system and the operation, for example Invoices and read. |
| approved, current | Use yes or no. Approved is required. Current defaults to yes. Active access without approval is a violation. |
| priority, permission_id | Unapproved current access uses 1–100 points, default 5. Other rows count as zero. Omitted IDs are assigned in row order. |
| workflow, mandatory | Optional workflow name using this permission. Only approved, current access can be required. Mandatory defaults to yes for named workflows. Repeat the name for multiple required permissions. |
| control_id, control, cost | Optional group. Enter all three to describe a change that removes this permission. Repeat the same control ID, name and positive cost across multiple affected rows. It is charged once. |

Reuse a permission ID with identical details to associate it with another workflow or control. The sample shows a broad reset that affects both approved and unapproved permissions. Control and permission IDs can use letters, digits, hyphens and underscores, beginning with a letter or digit. For a file without controls, use **Controls → Create individual controls** after choosing a cost per fix, or enter grouped actions and costs by hand.

### JSON and limits

Use a downloaded company dataset, the JSON template, a complete run export or a saved run that contains a company snapshot. Imports create new drafts and ignore the old company ID. File limit is 2 MB. The editor supports 150 roles, 500 permissions, 150 workflows and 100 controls per company. Excel and CSV accept up to 2,000 data rows. Dates, personal records, passwords and other account details are unnecessary.

**Edit** saves a new revision and resets the plan settings. **Archive** hides a company from the selector and keeps its records. Restore it in the archived section. Earlier saved runs retain their results. **Restore copy** opens an earlier company revision as a separate company when the original changed or was archived.

### Workflow and analytics guide

* Open **Digital twin → Edit workflows** to choose Mandatory or Optional for each task and manage its required permissions. Turning on **Protect optional workflows too** in the optimiser temporarily protects all tasks. Simulator warnings identify the exact role, lost permission and controls. Use the suggested button to remove those changes from the simulation or rerun the optimiser with protection.
* Open **Analytics → Company analysis** to see the selected company at its current budget and at 0%, 10%, 25%, 50% and 100% of total catalogue cost, capped at ₹10,000,000. Duplicate budgets are combined. The chart uses the selected objective and priorities. Invalid plans leave gaps. Export the comparison as CSV.
* **Analytics → Benchmarks** keeps the 450 synthetic cases and the original raw CSV download. Hover, focus or tap the question marks for definitions of controls, Greedy, CP-SAT, priority points and timing statistics.

## Project map

| Folder | Contents |
| --- | --- |
| frontend/src/pages | Overview, companies, digital twin, policy editor, simulator, optimiser, analytics and history |
| frontend/src/components | React Flow graph, settings, comparisons, dialogs and reusable UI |
| frontend/src/hooks | State, navigation and request coordination |
| frontend/src/services | REST client and printable HTML, CSV and JSON export |
| frontend/src/styles | Dashboard styling and Tailwind CSS |
| frontend/public, frontend/dist | Local assets and compiled client |
| frontend/tests | Vitest and React Testing Library coverage |
| backend/api, backend/models | FastAPI routes and strict request schemas |
| backend/core | NetworkX digital twin, policy checks, simulation, greedy selection, enumeration and CP-SAT |
| backend/database | SQLite repository and history.sqlite3 with saved runs |
| backend/services | Company validation, templates and imports, data catalogue, analytics and evaluation |
| backend/tests | Regression, API, benchmark and migration tests |
| datasets | Snapshot JSON and deterministic generator |
| experiments | Reproducible benchmark, raw CSV and summary JSON |
| reports | Worked example of a printable payroll report |
| docs | Original review material, demo script and archived prototype |
| scripts/offline | Python 3.14 Windows x64 installation files |

The original PDF and implementation plan in docs describe the earlier project. The walkthrough, scoring and examples still apply. Use this README for current technology, file locations and commands. The backend now runs FastAPI and Uvicorn. The UI uses React, TypeScript, Tailwind CSS, React Flow, Recharts and Vite.

## Try a complete workflow

1. Select Aster Group. Open a department or role and preview the recommended changes. In Optimiser, try protecting optional workflows. At ₹25,000, the original weighted score of 108 falls to 26 with only required workflows protected. Protecting every workflow leaves 31.
2. Switch to Payroll demo. Select D in Simulator. Release payroll is blocked. Save the rejected example for reference.
3. Open Optimiser. With ₹6,000 and default weights, greedy chooses A and leaves 10 points. CP-SAT and enumeration choose B and C and leave 8. Expand the per-control explanations or transfer the plan to Simulator.
4. Save the solver result. Use the clock icon to compare, restore or export earlier runs. The saved history file is local. Restoring a run re-evaluates its settings against the current snapshot.
5. Make V01 compulsory in Policies. At ₹3,000 there is no feasible solution. Reset priorities to clear the requirement. Changing organisations or reloading resets unsaved settings.
6. Export report generates a printable HTML file, JSON or CSV. The Simulator exports the manual plan. Other scenario pages export the solver plan. Downloads go to your browser's download folder. Analytics provides the raw benchmark CSV.

## Development and testing

Run from the **project root** in PowerShell. The normal launcher serves the production frontend and REST endpoints on a single loopback port. Development uses a separate Vite server.

```powershell
# Backend tests, including an offline setup on first launch
& ".\Start CyberTwin.cmd" --test

# API and prebuilt dashboard, without opening a browser
& ".\Start CyberTwin.cmd" --serve
```

In a second terminal, use Node.js 22.12+ or 24 and npm for frontend development. The first npm ci requires network access or an appropriate npm cache. It is unnecessary for a normal demo.

```powershell
Set-Location frontend
npm.cmd ci
npm.cmd test
npm.cmd run dev
```

Open Vite's printed URL. It forwards /api to 127.0.0.1:8765. Run npm.cmd run build after editing the React source to type-check and regenerate frontend/dist. Refresh the launcher dashboard. The lockfile captures frontend dependencies. Source-only clones need a frontend build before the integration tests.

For Python development without using the launcher, from the project root run

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install --no-index --find-links scripts/offline -r backend/requirements.txt
.\.venv\Scripts\python.exe -m uvicorn backend.main:app --host 127.0.0.1 --port 8765 --reload
```

## API contract

GET /api/scenarios lists snapshots. POST /api/evaluate returns the baseline, manual selection, greedy result, CP-SAT and (for up to 16 controls) exhaustive search. POST /api/history stores a recalculated run. GET /api/history lists it. GET /api/data/{filename} serves only the named public datasets and experiment files. GET /api/openapi.json returns the machine-readable contract.

GET /api/templates/company.{fmt} supplies templates. POST /api/companies/preview/{fmt} reads raw bytes as application/octet-stream. Supported extensions are xlsx, csv and json. POST /api/companies creates or updates a snapshot. Updates require the current company ID and revision. GET /api/companies/archived and POST /api/companies/archive support reversible archival. POST /api/analytics accepts the evaluation settings and returns budget comparisons. GET /api/data/{id}.json also returns the corresponding active company snapshot.

Sample JSON body for evaluation or saving

```json
{"id":"demo","budget":6000,"plan":["B","C"],"weights":{},"required":[],"protect":false,"objective":"weighted","method":"solver"}
```

Select manual as the method to save the user's choices. Rejected manual combinations can be saved for comparison. For weighted scoring the solver maximises unique resolved points. The count goal maximises the number of unique fixes. Equal benefits favour lower cost and then fewer controls. The configured solver time limit is three seconds per solve. A feasible result is only a candidate until optimality is proven.

## Reproducing experiments

From the root, run & ".\Start CyberTwin.cmd" --experiments to replace experiments/runs.csv and experiments/benchmark.json. This is independent of the SQLite history. Reload after regenerating. To recreate the three original snapshots, run python -m datasets.generate using the configured environment. This overwrites any edits to the JSON files. Restart the server after changing the snapshots.

The recorded experiment uses 30 seeds, three control sizes and five budgets. CP-SAT reduced the remaining score relative to greedy in 53 of 450 cases, tying in 397. All 300 applicable small cases matched exhaustive search on score and spend. Runtime varies by computer. Scores represent fictional priorities, not real breach probabilities.

## Data and backups

Back up backend/database/history.sqlite3 with the server stopped before replacing your installation. This file includes company data and saved runs. Keep it out of shared project archives. The archived v1 folder is independent and will not receive future updates. Local assets include Inter and Lucide license notices in frontend/public.
