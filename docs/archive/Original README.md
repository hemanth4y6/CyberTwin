# CyberTwin

**Which access changes fit our budget and still let staff do their jobs?** CyberTwin is a local, interactive decision-support project for comparing access policies in fictional organisations. It runs on a CPU and uses no cloud APIs.

## Start on Windows

1. If using the ZIP, extract the entire CyberTwin folder to a writable location. Do not run it from inside the ZIP.
2. Use 64-bit Python 3.14 with the Windows Python launcher. The project was tested on Python 3.14.4. Confirm with `py -3.14 --version`.
3. Double-click **Start CyberTwin.cmd**. The first launch of a fresh copy installs the pinned dependencies in a project-specific virtual environment and needs internet access. Subsequent launches use local dependencies and bundled assets.
4. The browser opens [the dashboard](http://127.0.0.1:8765/). Keep the terminal open. Stop with Ctrl+C. The same project may also be previewed on another port.

To run the installed project manually from PowerShell in this directory, use the following commands. Activation is unnecessary.

```powershell
py -3.14 -m venv .venv
.\.venv\Scripts\python.exe -m pip install -r requirements.txt
.\.venv\Scripts\python.exe app.py --open
```

For a different port, use `.\.venv\Scripts\python.exe app.py --port 8777 --open`. If the Python launcher is unavailable, substitute `python` for `py -3.14` after checking its version. The pinned packages target this Windows environment. On a different OS, use a matching Python version with a compatible OR-Tools wheel. No browser extension, GPU, Node.js or database server is required.

## First five minutes

| Screen | What to try |
|---|---|
| Overview | Review current counts and click a severity in the ring legend to filter Policies. The budget and recommendations below the graph describe the proposed plan. |
| Digital twin | Select a department tile or coloured role node. Use the inspector to review services and actions. Preview the solver's changes and check workflow availability below the graph. |
| Policies | Search the access matrix. Edit a violation's priority or require its removal. Changes recalculate the plan. Download the fictional dataset here. |
| Simulator | Toggle controls and inspect the permissions they remove. A rejected combination can still be saved for comparison. Clearing the selection restores the baseline. |
| Optimiser | Enter a budget, pick a goal and click Run optimiser. Try protecting optional workflows. Compare methods, expand individual explanations and transfer the plan to the simulator. |
| Analytics | Change the catalogue size and inspect the chart and exact values. This is a reproducible experiment separate from the interactive snapshot. Export the raw benchmark CSV here. |
| History | Use the clock icon. Select two saved results, compare them, restore a configuration or download its stored JSON. |
| Reports | Export printable HTML, JSON or CSV. The simulator exports the manual selection. Other scenario pages export the solver plan. Open HTML in a browser and print to PDF if desired. |

Selecting another organisation or reloading resets unsaved settings. Save runs before switching. Settings on the optimiser form apply when you click Run optimiser. History is in `data/history.sqlite3`, created automatically on first use. The source archive excludes personal run history and the virtual environment.

## Scenarios

| Snapshot | Roles | Departments | Services | Violations | Controls | Starting budget |
|---|---:|---:|---:|---:|---:|---:|
| Aster Group | 24 | 6 | 12 | 18 | 24 | ₹25,000 |
| Nova Studio | 16 | 4 | 8 | 8 | 12 | ₹12,000 |
| Payroll demo | 4 | 4 | 3 | 3 | 5 | ₹6,000 |

The graph summarises the organisation, departments and roles. Green indicates no remaining violation, orange indicates at least one non-critical violation and red indicates a critical one. The inspector distinguishes read, edit, export and approve. The NetworkX model stores individual role–service edges keyed by permission ID. Multiple actions can coexist between a role and service.

## How the calculation works

Each snapshot contains roles, services, permissions, tasks and controls. A permission has a stable ID, a role, a service, an action, current and approved flags, and a nonnegative integer weight. Every workflow requires all its permission IDs. A control has a positive integer cost in rupees and a list of permission IDs to remove. Only fictional, local snapshots are supported.

1. Compute the set of current permissions outside the approved matrix. Its cardinality is the violation count. Its weighted sum is the priority score. The default bands are critical ≥10, high 8–9, medium 5–7 and low 1–4. The score is not a percentage.
2. Apply a plan by removing the union of its specified permissions from a copy of the original snapshot. Count each control cost and each resolved item once. Keep lost approved permissions separate from remaining violations.
3. Reject plans above budget, plans missing a required fix, or plans blocking a mandatory workflow. Optional interruptions are flagged. The stricter setting protects all workflows.
4. Compare no change, the manual selection, a greedy method and OR-Tools CP-SAT. Up to 16 controls, independently enumerate all subsets as a reference. Greedy prioritises required fixes and then newly covered benefit per rupee. It can miss a feasible or better combination.
5. For each control use a Boolean selection variable x. Each unwanted permission has a Boolean y equal to the maximum x over covering controls, or 0 if none cover it. Enforce budget, force controls that remove protected access to zero and set y to one for required fixes.
6. Maximise G, the sum of resolved weights or the number of unique fixes. Among equal results minimise spend, then control count. For total catalogue cost C, selected spend S, total controls N and number selected K, the integer objective is `(G × (C + 1) − S) × (N + 1) − K`. This preserves the stated priority order. Each returned plan is simulated again independently.
7. Only an Optimal status proves the best result under these model assumptions. Feasible means that a candidate was found before the time limit. Infeasible means no plan meets the rules. Unknown means the search was inconclusive. The solver uses one worker and a three-second limit per case.

## Reproduce the research

Run these commands from the project directory.

```powershell
.\.venv\Scripts\python.exe -m pytest -q
.\.venv\Scripts\python.exe experiments.py
```

The second command overwrites the two benchmark files. Reload the dashboard after it finishes. To regenerate the three bundled snapshots, run `.\.venv\Scripts\python.exe scenarios.py` and restart the server. This replaces edits to the bundled JSON files. Keep scenario revisions and IDs stable when comparing history.

The benchmark uses 30 seeds (100–129), 3 catalogue sizes (8, 12, 30) and 5 budgets (0%, 10%, 25%, 50%, 100% of catalogue cost). It compares methods on identical snapshots with weighted priorities, mandatory task protection and no compulsory fixes. Every solver result must be optimal and at least as good as greedy. On small cases the score and spend must also match enumeration. Timings include method computation, excluding browser and network overhead.

| Controls | Cases | CP-SAT lower score | Ties | Exhaustive matches |
|---|---:|---:|---:|---:|
| 8 | 150 | 7 | 143 | 150 |
| 12 | 150 | 9 | 141 | 150 |
| 30 | 150 | 37 | 113 | Skipped |
| Total | 450 | 53 | 397 | 300 |

The median paired improvement was zero at each size. Ties include zero-budget and full-budget cases. These results support a limited conclusion. Exact optimisation sometimes yields a better score, especially in the largest tested catalogue. The experiment does not establish effectiveness in a real company. Timings depend on hardware and software versions.

## Source map

- `app.py` serves the Flask API and static client on loopback through Waitress. A SQLite database stores immutable run records. Restore recalculates the saved settings on the bundled scenario.
- `engine.py` contains the graph, input checks, simulator, greedy method, enumeration and CP-SAT model.
- `scenarios.py` builds deterministic fictional examples. `data/*.json` holds the snapshots and benchmark summary.
- `experiments.py` generates `data/runs.csv` (1,650 method rows) and `data/benchmark.json`.
- `static/index.html`, `static/app.js` and `static/style.css` implement the interface, SVG graphs, chart, explanations and downloadable reports.
- `tests/test_cybertwin.py` covers the solver, workflow constraints, input validation, reproducibility, benchmark consistency, API and isolated history storage.
- `DEMO.md` provides the review script and expected values.

## Boundaries and attribution

This is a single-user academic simulator. Run it on loopback. It does not discover live infrastructure, make permission changes, estimate attack probabilities or train a machine learning model. The snapshots have no live synchronisation. Costs, rules and priorities are illustrative. The model can remove permissions but cannot add missing ones. A change that blocks an optional task may be selected unless protection is enabled.

The custom frontend uses locally bundled [Inter](https://rsms.me/inter/) and [Lucide](https://lucide.dev/) under the notices in `static/INTER-LICENSE.txt` and `static/LUCIDE-LICENSE.txt`. Implementation references include [OR-Tools CP-SAT](https://developers.google.com/optimization/cp/cp_solver), [NetworkX MultiDiGraph](https://networkx.org/documentation/stable/reference/classes/multidigraph.html) and [Flask](https://flask.palletsprojects.com/).
