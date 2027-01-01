# CyberTwin | Six-week build and evaluation plan

This is the original planning document. For the implemented Flask dashboard and current file names, see the faculty guide and the README in 01 - Application.

Build a simulator that answers one question. **Which changes to staff permissions remove the most unwanted access within a fixed budget while keeping payroll and reporting running?** Start with a fictional organisation and a reproducible snapshot of its permissions. The first milestone is a working comparison at ₹6,000.

# 1. Prove the idea with five choices

Run the accompanying cybertwin.py file from a terminal in its folder. Use `python cybertwin.py --test` and then `python cybertwin.py 6000`. It uses only the Python standard library. Try 4000 and 10000 next. The program makes no changes to any system.

The payroll officer must be able to approve payroll. The analyst must be able to read reports. Three other permissions fall outside the approved access matrix. Give them illustrative priority weights of 8, 5 and 5. All costs below are invented implementation costs.

| Choice | Simulated change | Cost | Consequence |
|---|---|---:|---|
| A | Remove intern payroll reading | ₹4,000 | Resolves 8 points |
| B | Remove sales access to export HR records | ₹3,000 | Resolves 5 points |
| C | Remove intern report editing | ₹3,000 | Resolves 5 points |
| D | Remove intern reading and officer approval from payroll | ₹2,000 | Blocks payroll, so reject it |
| E | Combine the changes in A and B | ₹8,000 | Resolves 13 points, with overlap if A or B is also selected |

At ₹6,000, picking the highest immediate benefit per rupee selects A. That leaves ₹2,000 and 10 unresolved points. B and C together leave 8 points and both required tasks work. The exhaustive search checks all 32 subsets, including doing nothing. At ₹10,000, A, B and C resolve all 18 points. These are outputs of the teaching example. The wider experiment must establish how often the difference matters.

**The most important review question** is whether leaving the 8-point payroll permission unresolved is acceptable. Add a “must resolve” flag to A’s underlying permission. With ₹6,000, A now wins. With ₹3,000, no valid plan exists. Explain the conflict to the user. Never silently relax a mandatory rule.

# 2. Choose a stack your team can finish

Use one local Python application. Keep the calculations independent of the interface so tests and experiments can call them directly. A CPU laptop is sufficient for the starter. Benchmark the larger cases on the laptop you will use for the review.

| Tool | Specific job |
|---|---|
| Python, VS Code and Git | Keep one repository, review each other’s changes and tag each working demo |
| JSON and pandas | Store versioned scenarios in JSON and turn results into tables |
| NetworkX MultiDiGraph | Draw roles and services with separate labelled edges for read, edit, export and approve |
| Google OR-Tools CP-SAT | Select a combination of changes subject to budget and task constraints |
| Streamlit and Plotly | Build controls, comparison tables, a permission graph and a budget curve |
| pytest | Check the simulator, solver and data against known answers |

For the full app, create a fresh environment in PowerShell. These are setup commands for the planned app. The starter runs without these packages.

```powershell
python -m venv .venv
.\.venv\Scripts\python.exe -m pip install streamlit pandas networkx plotly ortools pytest
.\.venv\Scripts\python.exe -m pip freeze > requirements.txt
```

After creating app.py, launch it with `.\.venv\Scripts\python.exe -m streamlit run app.py`. Run tests with `.\.venv\Scripts\python.exe -m pytest -q`. Have a second teammate reproduce the setup using the recorded requirements before the final review.

Use the [NetworkX graph reference](https://networkx.org/documentation/stable/reference/classes/multidigraph.html), [OR-Tools solver guide](https://developers.google.com/optimization/cp/cp_solver) and [Streamlit session state guide](https://docs.streamlit.io/develop/api-reference/caching-and-state/st.session_state) when implementing those modules.

# 3. Create the fictional organisation

Start by transferring the example into data/demo.json. Use permanent IDs so labels can change without breaking references. A permission is a unique combination of role, service and action. For example, P01 represents Intern, Payroll, read. Keep the approved permissions separate from the current snapshot.

| Collection | Required fields | Example |
|---|---|---|
| Scenario | id, revision, seed, currency | demo, 1, 42, INR |
| Roles and services | id, name, department | R01, Intern, Operations |
| Permissions | id, role_id, service_id, action, current, approved, weight, must_resolve | P01, R01, S01, read, true, false, 8, false |
| Tasks | id, label, required_permission_ids, mandatory | T01, Release payroll, [P04], true |
| Controls | id, label, cost_inr, removes | A, Limit payroll reading, 4000, [P01] |

Reject duplicate IDs, unknown references, duplicate permission triples, zero or negative control costs and negative weights. Confirm every mandatory task is approved and currently possible before starting. If a required permission is missing, show the missing item and stop. This first version only removes access.

For a second scenario, use HR, Finance, Sales and Operations with 8 roles, 6 services, 4 actions, 5 tasks and 12 controls. Define the approved matrix first. Copy it into current access, then add a seeded sample of extra permissions. Include some overlapping controls, some harmless choices and some that interrupt work. Save the seed and expected differences. Use fictional names throughout.

# 4. Build the calculation engine

**model.py** loads and validates the scenario. **simulate.py** takes a snapshot and a set of control IDs and returns cost, remaining permissions, resolved and unresolved items, and blocked tasks. **optimize.py** implements the comparison methods. **app.py** renders results. **experiments.py** repeats trials and saves one row per run. Put regression tests in tests/.

1. Compute unwanted access as current permissions minus approved permissions. Record missing approved permissions separately.

2. Combine all permissions removed by selected controls using set union. Subtract this set from a fresh copy of current access. Charge each selected control once.

3. Check that each task’s complete set of required permissions still exists. Reject any plan that blocks a mandatory task. List other interrupted tasks for review.

4. Sum the weights of unique remaining unwanted permissions. Also report the raw count. Keep the original snapshot unchanged so every method starts from identical data.

5. Return a reason for every rejected plan. For example, “D removes payroll approval from the payroll officer, so Release payroll cannot run.”

Use the graph for explanation. Calculate policy compliance from the permission records. A visual connection between a role and service alone cannot distinguish reading from approving.

# 5. Implement the optimiser

Keep exhaustive search for small test cases. Add a greedy approach that repeatedly selects the affordable valid choice with the highest newly resolved weight per rupee. Recalculate gains after every selection. Use a stable ID to break ties. If a method fails to satisfy a must-resolve rule, report that failure separately.

For CP-SAT, create one Boolean x per control and one Boolean y per unwanted permission. A value of 1 means selected for x and resolved for y. Use integer costs and weights.

- Require the sum of cost × x to stay within budget. Force x to zero for every change that removes a mandatory task permission.

- For each permission, set y equal to the maximum x among controls that remove it. Use add_max_equality for nonempty groups and set y to zero for empty groups. This counts overlaps once.

- Require y = 1 for each must-resolve permission. Maximise the sum of weight × y. To reproduce the deck’s original count objective, set all weights to 1.

- Once the maximum is proven, fix that score and minimise cost in a second solve. If needed, minimise the number of changes among equal-cost solutions. Recheck every returned plan with the independent simulator.

Set a time limit and record solver status. Label FEASIBLE as the best plan found so far and OPTIMAL as proven for the stated objective. INFEASIBLE means the rules cannot all be met. UNKNOWN means the solver did not settle the question. With an ordinary valid baseline and no must-resolve rules, doing nothing is always feasible.

# 6. Design the review dashboard

**Overview.** Show the scenario revision, budget, current violation count, remaining priority points and mandatory tasks working. Keep the initial graph small. Use labels and line styles as well as colour, with a table for exact permissions.

**Try a change.** Let the reviewer select D. Show the payroll task that would stop, the exact permission removed and a reset button. Show invalid choices for learning but exclude them from recommendations.

**Compare plans.** Put baseline, manual, greedy and solver results side by side. Show spend, unused budget, violations remaining, weighted score, blocked tasks and solver status. Let the reviewer click a remaining item to see which controls cover it and what they cost.

**Budget experiment.** Plot remaining points against budget for each method. Highlight where the recommended combination changes. Include an export of the scenario ID, chosen controls, assumptions, before-and-after permissions and metrics. Clear stale results whenever the scenario, weights or budget change.

# 7. Make the Data Science contribution measurable

**Research question.** At equal budgets, how often does constrained optimisation improve on a greedy decision while preserving every mandatory workflow? Run the original count objective first. Then test how much the choice changes when some items receive higher priority.

Proposed experiment: generate 30 seeds at each of 3 sizes with 8, 12 and 30 controls. Test budgets at 0%, 10%, 25%, 50% and 100% of total catalogue cost, rounded down to rupees. This gives 450 scenario–budget pairs. Compare no change, greedy and CP-SAT on all pairs. Check the 8- and 12-control cases by enumeration. Keep must-resolve experiments separate so infeasible cases are easy to interpret.

Save seed, size, budget, method, objective, selected IDs, spend, remaining count, remaining weight, blocked tasks, elapsed milliseconds and status. Use the same machine and solver time limit. Report the median paired difference in remaining points, the share of wins and ties, median and 95th-percentile runtime, and the number of unproven or infeasible runs. Report zero-baseline cases separately when calculating percentages.

Change one assumption at a time. Compare equal weights with the proposed weights, vary the payroll weight from 8 to 12 and repeat with different amounts of overlap. At ₹6,000 the choice switches from B plus C to A when A is worth 12. That is a useful demonstration of why the team must justify its priorities.

A priority score expresses a fictional organisation’s preferences. It does not estimate breach probability or money saved. Synthetic scenarios support claims about algorithm behaviour under those assumptions. Validation in a real organisation would require approved workflows and independently reviewed costs.

# 8. Divide the work over six weeks

Assume three students and six weeks. A owns data and simulation, B owns optimisation and experiments, and C owns the dashboard and integration. Each member writes tests for their module and reviews one other module.

| Week | Member A | Member B | Member C | Finish when |
|---|---|---|---|---|
| 1 | Define IDs and demo JSON | Verify the five choices by hand | Set up repository and first screen | All three reproduce the ₹6,000 example |
| 2 | Build validation and task checks | Separate greedy and exhaustive methods | Add manual controls and reset | D shows a specific payroll failure |
| 3 | Generate seeded scenarios | Add CP-SAT and tie handling | Connect comparison table and graph | Small cases agree with enumeration on score and cost |
| 4 | Add multi-permission tasks | Add must-resolve rules and status handling | Add budget curve and export | The app explains an impossible request |
| 5 | Review scenario diversity | Run paired experiments | Prepare plots and evidence tables | Every reported number traces to a saved run |
| 6 | Verify setup on another laptop | Audit results and limitations | Rehearse demo and prepare backup | Team can reproduce the demo offline |

If time is short, preserve the simulator, two comparison methods, independent tests and one dashboard. Cut extra screens and larger datasets first. Add a second snapshot that changes staff roles only after the first version works. Comparing revisions makes the digital twin aspect easier to demonstrate.

# 9. Acceptance tests and final presentation

- Zero budget preserves the valid baseline. A change priced exactly at the budget is allowed. Negative budgets fail validation.

- A and E together leave only 5 points. D always blocks payroll. Running the same plan twice leaves the original snapshot intact.

- At ₹6,000 the small solver result leaves 8 points. At ₹10,000 it leaves zero. With a mandatory payroll fix and ₹3,000, the solver reports infeasibility.

- For a fixed scenario, proven minimum remaining weight cannot increase as the budget grows. Check this automatically. Compare score and cost when multiple equally good plans exist.

- A clean checkout reproduces the demo using the README. The downloadable report matches the screen. No real accounts or live infrastructure are required.

**Three-minute demo.** Spend 30 seconds explaining the fictional company, 30 seconds showing why D is rejected, 60 seconds comparing A with B plus C, 30 seconds making payroll mandatory and 30 seconds showing the measured results and limitations.

**Submission package.** Include the source code, setup instructions, data dictionary, sample scenarios, tests, experiment results, two charts, a short demo recording and a report. Describe the contribution as a reproducible comparison of access-policy decisions under cost and workflow constraints. Ask your guide in week one whether the rubric specifically requires a trained ML model. This design uses mathematical optimisation and controlled experiments.
