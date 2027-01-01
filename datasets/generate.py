"""Deterministic, fictional role and permission snapshots. No external data sources."""
from pathlib import Path
import random
import json

DATA = Path(__file__).resolve().parent
DEPARTMENTS = [
    ("Finance", "landmark", ["Accountant", "Payroll officer", "Treasurer", "Controller"], ["Payroll", "Invoices"]),
    ("Engineering", "code-xml", ["Developer", "QA lead", "Designer", "Engineer"], ["Projects", "Releases"]),
    ("People", "users", ["HR manager", "Recruiter", "HR partner", "HR intern"], ["HR records", "Hiring"]),
    ("Operations", "boxes", ["Coordinator", "Planner", "Team lead", "Analyst"], ["Reports", "Inventory"]),
    ("Sales", "chart-no-axes-combined", ["Sales rep", "Sales lead", "Sales intern", "Sales analyst"], ["CRM", "Orders"]),
    ("Support", "headphones", ["Support lead", "Agent", "Trainee", "Specialist"], ["Tickets", "Knowledge base"]),
]


def enterprise(sid="aster", name="Aster Group", seed=42, departments=6, issues=18, count=24, budget=25000):
    rng = random.Random(seed)
    roles, tasks, permissions, controls = [], [], [], []
    services = [s for *_, pair in DEPARTMENTS[:departments] for s in pair]
    for dep, icon, people, pair in DEPARTMENTS[:departments]:
        for i, role in enumerate(people):
            roles.append(dict(name=role, dept=dep, icon=icon))
            needs = []
            for j, service in enumerate(pair):
                pid = f"P{len(permissions)+1:03}"
                action = ("approve" if i == 1 else "edit") if j == i % 2 and i < 3 else "read"
                permissions.append(dict(id=pid, role=role, service=service, action=action,
                                        approved=True, current=True, weight=0))
                needs.append(pid)
            tasks.append(dict(name=f"{role} · {pair[i%2]} review", needs=needs, mandatory=i < 3))
    # The approved matrix above is fixed before extra grants are sampled.
    extras = []
    order = [i for i in range(len(roles)) if i%4 != 0]
    rng.shuffle(order)
    for i in range(issues):
        person = roles[order[i % len(order)]]
        choices = [s for s in services if not any(p["role"] == person["name"] and p["service"] == s for p in permissions)]
        service = rng.choice(choices)
        action = rng.choice(["read", "edit", "export", "approve"])
        points = [10,8,5,2,5,8,5,2,10,8,5,5,8,2,10,8,5,2][i%18] if seed == 42 else rng.choice([2,5,5,8,10])
        extra = dict(id=f"V{i+1:02}", role=person["name"], service=service, action=action,
                     approved=False, current=True, weight=points)
        extras.append(extra)
        permissions.append(extra)
    for i in range(count):
        p = extras[i%issues]
        ids = [p["id"]]
        label = f'{p["service"]} · {p["role"]} {p["action"]}'
        cost = rng.randint(3, 12)*500
        if i >= issues:
            other = rng.choice([x for x in extras if x != p])
            ids.append(other["id"])
            label = f'{p["service"]} + {other["service"]} access review'
            cost += 1500
            if i == count-1 or i == count-2:
                task = tasks[0 if i == count-1 else 3]
                ids.append(task["needs"][0])
                label = f'Broad access reset · {task["name"].split(" · ")[0]}'
                cost = 1500
        controls.append(dict(id=f"C{i+1:02}", name=label, cost=cost, removes=ids))
    return dict(id=sid, name=name, seed=seed, revision=1, budget=budget, roles=roles,
                services=services, permissions=permissions, tasks=tasks, controls=controls)


def demo():
    roles = [dict(name=r, dept=d, icon=icon) for r,d,icon in [
        ("Payroll officer","Finance","landmark"),("Analyst","Operations","boxes"),
        ("Intern","People","users"),("Sales rep","Sales","chart-no-axes-combined")]]
    perms = [("P01","Payroll officer","Payroll","approve",0),("P02","Analyst","Reports","read",0),
             ("V01","Intern","Payroll","read",8),("V02","Sales rep","HR records","export",5),
             ("V03","Intern","Reports","edit",5)]
    controls = [("A","Limit intern payroll reading",4000,["V01"]),
                ("B","Limit sales exports of HR records",3000,["V02"]),
                ("C","Limit intern report editing",3000,["V03"]),
                ("D","Broad payroll reset",2000,["V01","P01"]),
                ("E","Combined payroll and HR review",8000,["V01","V02"])]
    return dict(id="demo", name="Payroll demo", revision=1, seed=0, budget=6000, roles=roles,
                services=["Payroll","Reports","HR records"],
                permissions=[dict(id=i,role=r,service=s,action=a,weight=w,current=True,approved=not w)
                             for i,r,s,a,w in perms],
                tasks=[dict(name="Release payroll", needs=["P01"], mandatory=True),
                       dict(name="Prepare monthly report", needs=["P02"], mandatory=True)],
                controls=[dict(id=i,name=n,cost=c,removes=p) for i,n,c,p in controls])


if __name__ == "__main__":
    for snapshot in [enterprise(), enterprise("nova","Nova Studio",17,4,8,12,12000), demo()]:
        (DATA / (snapshot["id"]+".json")).write_text(json.dumps(snapshot, indent=2, ensure_ascii=False), encoding="utf8")
