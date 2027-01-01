"""Evaluate a set of proposed changes without mutating the snapshot."""
from .digital_twin import DigitalTwin


class Simulator(DigitalTwin):
    def simulate(self, plan, budget):
        keys = sorted(set(plan))
        if not set(keys)<=self.controls.keys() or type(budget) is not int or budget<0:
            raise ValueError("Invalid budget or control")
        cost = sum(self.controls[k]["cost"] for k in keys)
        after = self.current.difference(*(self.effects[k] for k in keys))
        left = after - self.approved
        blocked, optional = [], []
        for t in self.tasks:
            if set(t["needs"])-after:
                (blocked if t["mandatory"] else optional).append(t["name"])
        unmet = sorted(left & self.required)
        return dict(plan=keys, cost=cost, remaining=sorted(left), resolved=sorted(self.issues-left),
                    removed=sorted(self.current-after), missing=sorted(self.approved-after),
                    score=sum(self.weights[k] for k in left), value=sum(self.points[k] for k in left),
                    blocked=blocked, optional=optional, unmet=unmet,
                    valid=not blocked and not unmet and cost<=budget)

