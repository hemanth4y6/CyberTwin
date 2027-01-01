"""Construct a validated role-to-service multigraph."""
import networkx as nx
from .policy_engine import violations, priorities


class DigitalTwin:
    def __init__(self, data, weights=None, required=(), objective="weighted"):
        self.data = data
        self.graph = nx.MultiDiGraph()
        roles = {r["name"] for r in data["roles"]}
        services = set(data["services"])
        self.perms = {p["id"]:p for p in data["permissions"]}
        self.controls = {c["id"]:c for c in data["controls"]}
        self.tasks = data["tasks"]
        if (len(roles)!=len(data["roles"]) or len(services)!=len(data["services"])
                or len(self.perms)!=len(data["permissions"]) or len(self.controls)!=len(data["controls"])
                or len({t["name"] for t in self.tasks})!=len(self.tasks)):
            raise ValueError("Duplicate identifiers")
        triples = set()
        for k,p in self.perms.items():
            triple = (p["role"],p["service"],p["action"])
            if (triple in triples or p["role"] not in roles or p["service"] not in services
                    or type(p["weight"]) is not int or p["weight"] < 0):
                raise ValueError("Invalid permission")
            triples.add(triple)
            if p["current"]:
                self.graph.add_edge(("role",p["role"]),("service",p["service"]),key=k,**p)
        self.current = {k for _,_,k in self.graph.edges(keys=True)}
        self.approved = {k for k,p in self.perms.items() if p["approved"]}
        self.issues = violations(self.current, self.approved)
        self.protected = set()
        for t in self.tasks:
            if not set(t["needs"]) <= self.approved or not t["needs"]:
                raise ValueError("Invalid workflow references")
            if t["mandatory"]:
                self.protected.update(t["needs"])
        if self.protected - self.current:
            raise ValueError("Missing mandatory access: "+str(sorted(self.protected-self.current)))
        self.effects = {}
        for k,c in self.controls.items():
            if type(c["cost"]) is not int or c["cost"]<=0 or not set(c["removes"]) <= self.perms.keys():
                raise ValueError("Invalid control")
            self.effects[k] = set(c["removes"])
        self.required,self.weights,self.points = priorities(self.issues,self.perms,weights,required,objective)
        self.objective = objective
