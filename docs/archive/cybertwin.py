"""CyberTwin teaching example. Run python cybertwin.py 6000 or python cybertwin.py --test."""
from itertools import combinations
import argparse

# Each entry is a fictional role, service and action.
PAY = ("Payroll officer", "Payroll", "approve")
REPORT = ("Analyst", "Reports", "read")
A = ("Intern", "Payroll", "read")
B = ("Sales", "HR records", "export")
C = ("Intern", "Reports", "edit")
APPROVED = {PAY, REPORT}
TASKS = {"Release payroll": {PAY}, "Prepare monthly report": {REPORT}}
WEIGHTS = {A: 8, B: 5, C: 5}
CURRENT = APPROVED | set(WEIGHTS)
CONTROLS = {
    "A": (4000, {A}),
    "B": (3000, {B}),
    "C": (3000, {C}),
    "D": (2000, {A, PAY}),  # broad change interrupts payroll
    "E": (8000, {A, B}),   # overlaps A and B
}

def simulate(plan):
    changes = [CONTROLS[key] for key in set(plan)]
    cost = sum(price for price, _ in changes)
    after = CURRENT.difference(*(removed for _, removed in changes))
    blocked = sorted(name for name, needs in TASKS.items() if not needs <= after)
    left = after - APPROVED
    return cost, sum(WEIGHTS[p] for p in left), blocked, sorted(left)

def choose(budget, greedy=False):
    def feasible(plan):
        cost, _, blocked, _ = simulate(plan)
        return cost <= budget and not blocked
    def rank(plan):
        cost, score, _, _ = simulate(plan)
        return score, cost, len(plan), plan
    if not greedy:
        plans = (p for n in range(len(CONTROLS)+1) for p in combinations(CONTROLS, n))
        return min(filter(feasible, plans), key=rank)
    plan = ()
    while True:
        cost, score, _, _ = simulate(plan)
        options = []
        for key in CONTROLS:
            candidate = plan + (key,)
            if key in plan or not feasible(candidate):
                continue
            price, residual, _, _ = simulate(candidate)
            if residual < score:
                options.append((-(score-residual)/(price-cost), price, key))
        if not options:
            return plan
        plan += (min(options)[2],)

def test():
    assert simulate(())[1] == 18
    assert simulate(("D",))[2] == ["Release payroll"]
    assert choose(0) == ()
    assert choose(4000) == ("A",)
    assert choose(6000, True) == ("A",)
    assert choose(6000) == ("B", "C")
    assert simulate(("A","E"))[1] == 5
    assert simulate(choose(10000))[1] == 0
    for budget in range(0, 15001, 500):
        cost, score, blocked, _ = simulate(choose(budget))
        assert cost <= budget and not blocked
        assert score <= simulate(choose(budget, True))[1]
    print("All checks passed, including 31 budget comparisons.")

if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("budget", type=int, nargs="?", default=6000)
    parser.add_argument("--test", action="store_true")
    args = parser.parse_args()
    if args.budget < 0:
        parser.error("Budget must be nonnegative")
    if args.test:
        test()
    else:
        for label, plan in [("Baseline", ()), ("Greedy", choose(args.budget, True)),
                            ("Optimal", choose(args.budget)), ("Rejected example", ("D",))]:
            cost, score, blocked, left = simulate(plan)
            print(label, plan, "INR", cost, "remaining points", score,
                  "blocked tasks", blocked, "over budget", cost > args.budget)
            for p in left:
                print("  ", *p, sep=" / ")
