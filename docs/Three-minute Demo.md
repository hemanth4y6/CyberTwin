# Three-minute review demonstration

## 0:00–0:35 · Show the enterprise

Open Aster Group on Overview. Point to the six departments and 24 roles. Explain that 18 permissions fall outside the approved matrix and add up to 108 priority points. Click a department, then a role. Show the current services and the proposed changes through Preview optimised.

## 0:35–1:10 · Demonstrate the business constraint

Select Payroll demo. Open Simulator and tick D, Broad payroll reset. Although it costs only ₹2,000, it also removes a payroll officer's approval permission. Release payroll stops. CyberTwin flags the plan as rejected. Save this run to demonstrate that rejected examples remain available for study.

## 1:10–1:55 · Compare decisions

Open Optimiser. At ₹6,000 the baseline is 18 points. A removes 8 points and costs ₹4,000. Greedy picks A and cannot spend the remaining ₹2,000 on another valid fix. B and C cost ₹3,000 each and remove 10 points together. The solver leaves 8 points and preserves both workflows. Exhaustive search independently checks all 32 subsets. Expand the explanation for B or C. Save the result.

## 1:55–2:25 · Change the policy

Open Policies, edit V01 and select Must resolve this violation. Return to Optimiser. At ₹6,000 the solver now selects A, leaving 10 points. Change the budget to ₹3,000 and run again. Explain that the affordable control D blocks required work and no permitted choice fixes V01. The correct result is infeasible.

## 2:25–3:00 · Present evidence

Open Analytics and switch between catalogue sizes. CP-SAT improved on greedy in 53 of 450 comparisons. All 300 smaller comparisons matched exhaustive search for both score and spend. Explain that 397 ties are part of the finding. Open Run history, select the two saved examples and compare them. Restore the valid run and export the HTML report.

## Questions to prepare for

**Why use a graph?** A role can hold different actions on the same service. The graph preserves those distinct permission edges. The access matrix remains the authority for approval.

**Why use a solver?** Individual choices can overlap, and the best ratio can leave too little budget to complete a better combination. The solver can prove optimality for the stated model.

**Why not claim a percentage reduction in breaches?** The project measures a weighted policy score on synthetic data. Real outcomes would require independently validated data and follow-up evidence.

**Where is the Data Science contribution?** The project designs controlled experiments with paired methods, explicit constraints, reproducible data generation and measured outcomes. It uses mathematical optimisation. It does not use a trained classifier.

**What could improve the model?** Validate weights with stakeholders, add versioned snapshots from an authorised source, model the cost of optional interruptions and test sensitivity to changing weights.
