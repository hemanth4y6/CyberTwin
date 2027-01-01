"""Access matrix and optimisation preferences."""
def violations(current, approved):
    return current - approved


def priorities(issues, permissions, weights, required, objective):
    weights = {} if weights is None else weights
    required_ids = set(required)
    if (not isinstance(weights,dict) or not (set(weights)|required_ids) <= issues
        or any(type(v) is not int or not 1<=v<=100 for v in weights.values())
        or objective not in ("weighted","count")):
        raise ValueError("Invalid priorities")
    resolved_weights = {k:weights.get(k,permissions[k]["weight"]) for k in sorted(issues)}
    points = resolved_weights if objective=="weighted" else dict.fromkeys(issues,1)

    return required_ids,resolved_weights,points
