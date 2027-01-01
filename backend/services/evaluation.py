import json
from pathlib import Path
from ..models.settings import Settings
from ..core.optimizer import Twin

ROOT = Path(__file__).resolve().parents[2]
CATALOG = {name: json.loads((ROOT/"datasets"/f"{name}.json").read_text(encoding="utf8"))
           for name in ("aster","nova","demo")}


def make_twin(settings: Settings, snapshot):
    if settings.protect:
        snapshot = dict(snapshot,tasks=[dict(t,mandatory=True) for t in snapshot["tasks"]])
    return Twin(snapshot,settings.weights,settings.required,settings.objective)


def evaluate(settings: Settings, snapshot=None):
    twin = make_twin(settings, CATALOG[settings.id] if snapshot is None else snapshot)
    manual = twin.simulate(settings.plan,settings.budget)
    return {**twin.compare(settings.budget),"manual":manual}
