"""Run independent allocation algorithms on the same simulator."""
from itertools import combinations
from time import perf_counter
from ortools.sat.python import cp_model
from .simulator import Simulator


class Twin(Simulator):
    def greedy(self, budget):
        plan = []
        while True:
            base = self.simulate(plan,budget)
            choices = []
            for k,c in self.controls.items():
                if k in plan:
                    continue
                trial = self.simulate(plan+[k],budget)
                if trial["blocked"] or trial["cost"]>budget:
                    continue
                gain = base["value"]-trial["value"]
                needed = len(base["unmet"])-len(trial["unmet"])
                if gain or needed:
                    choices.append((-needed,-gain/c["cost"],c["cost"],k))
            if not choices:
                return dict(base,status="Heuristic" if base["valid"] else "Unmet requirements")
            plan.append(min(choices)[-1])

    def exhaustive(self, budget):
        if len(self.controls)>16:
            raise ValueError("Enumeration limited to 16 controls")
        best = None
        for n in range(len(self.controls)+1):
            for group in combinations(self.controls,n):
                cost = sum(self.controls[k]["cost"] for k in group)
                if cost>budget:
                    continue
                removed = set().union(*(self.effects[k] for k in group))
                if removed & self.protected or self.required-removed:
                    continue
                rank = (sum(self.points[k] for k in self.issues-removed),cost,n,group)
                if best is None or rank < best:
                    best = rank
        return dict(self.simulate(best[-1],budget),status="Optimal") if best else dict(status="Infeasible",valid=False)

    def solve(self, budget):
        model = cp_model.CpModel()
        x = {k:model.new_bool_var(k) for k in self.controls}
        cost = sum(x[k]*c["cost"] for k,c in self.controls.items())
        model.add(cost<=budget)
        for k in x:
            if self.effects[k]&self.protected:
                model.add(x[k]==0)
        y = {}
        for p in sorted(self.issues):
            y[p] = model.new_bool_var("fixed_"+p)
            covers = [x[k] for k in x if p in self.effects[k]]
            if covers:
                model.add_max_equality(y[p],covers)
            else:
                model.add(y[p]==0)
            if p in self.required:
                model.add(y[p]==1)
        # Integer lexicographic objective: one priority point outweighs all
        # possible costs, and one rupee outweighs all possible control counts.
        scale = len(x)+1
        cap = sum(c["cost"] for c in self.controls.values())
        gain = sum(self.points[k]*v for k,v in y.items())
        model.maximize((gain*(cap+1)-cost)*scale-sum(x.values()))
        solver = cp_model.CpSolver()
        solver.parameters.num_workers = 1
        solver.parameters.max_time_in_seconds = 3
        status = solver.solve(model)
        if status not in (cp_model.OPTIMAL,cp_model.FEASIBLE):
            return dict(status=solver.status_name(status).title(),valid=False)
        result = self.simulate([k for k in x if solver.value(x[k])],budget)
        if not result["valid"]:
            raise RuntimeError("Independent simulation rejected the solver result")
        return dict(result,status=solver.status_name(status).title())

    def compare(self,budget):
        methods = {"baseline":lambda b:self.simulate([],b),"greedy":self.greedy,"solver":self.solve}
        if len(self.controls)<=16:
            methods["exact"] = self.exhaustive
        results = {}
        for key,method in methods.items():
            start = perf_counter()
            results[key] = dict(method(budget),ms=round(1000*(perf_counter()-start),3))
        return results
