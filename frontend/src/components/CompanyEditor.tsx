import { useState, useRef } from "react";
import { ArrowLeft, Check, Plus, Trash2, X } from "lucide-react";
import { describe, type Scenario, type Permission } from "../models";
import { api } from "../services/api";
import { Badge, Btn, Head } from "./UI";

const sections = ["Roles", "Permissions", "Workflows", "Controls"] as const;
type Section = (typeof sections)[number];
const nextCode = (entries: { id: string }[], prefix: string) => {
  const ids = new Set(entries.map((e) => e.id.toUpperCase()));
  let i = 1;
  while (ids.has(prefix + String(i).padStart(3, "0"))) i++;
  return prefix + String(i).padStart(3, "0");
};
function References({
  values,
  options,
  label,
  onChange,
}: {
  values: string[];
  options: Permission[];
  label: string;
  onChange: (v: string[]) => void;
}) {
  const unused = options.filter((p) => !values.includes(p.id));
  return (
    <div className="references">
      <select
        aria-label={label}
        value=""
        onChange={(e) => {
          if (e.target.value) onChange([...values, e.target.value]);
        }}
      >
        <option value="">
          {unused.length
            ? "Add a permission…"
            : values.length
              ? "All available permissions added"
              : "No eligible permissions"}
        </option>
        {unused.map((p) => (
          <option key={p.id} value={p.id}>
            {p.id} · {describe(p)}
          </option>
        ))}
      </select>
      {values.map((id) => {
        const p = options.find((p) => p.id === id);
        return (
          <button
            key={id}
            type="button"
            className={"refpill " + (p ? "" : "coral")}
            onClick={() => onChange(values.filter((v) => v !== id))}
            aria-label={"Remove " + id + " from " + label}
          >
            {id} · {p ? describe(p) : "Unavailable"}
            <X size={13} />
          </button>
        );
      })}
    </div>
  );
}

type Props = {
  initial: Scenario;
  source: string;
  workflows: boolean;
  cancel: () => void;
  saved: (s: Scenario) => Promise<void>;
};
export function CompanyEditor({
  initial,
  source,
  workflows,
  cancel,
  saved,
}: Props) {
  const [s, set] = useState(initial);
  const [tab, show] = useState<Section>(workflows ? "Workflows" : "Roles");
  const [error, setError] = useState("");
  const [pending, wait] = useState(false);
  const [unit, price] = useState(1000);
  const [department, chooseDept] = useState("");
  const [to, rename] = useState("");
  const last = useRef<HTMLDivElement>(null);
  // Keep references attached to this role even if a partial edit matches another role's name.
  const roleEdit = useRef({ name: "", ids: new Set<string>() });
  function renameRole(index: number, name: string) {
    patch({
      roles: update(s.roles, index, { name }),
      permissions: s.permissions.map((p) =>
        roleEdit.current.ids.has(p.id) ? { ...p, role: name } : p,
      ),
    });
  }
  const patch = (change: Partial<Scenario>) => {
    set({ ...s, ...change });
    setError("");
  };
  const update = <T,>(list: T[], idx: number, change: Partial<T>) =>
    list.map((x, i) => (i === idx ? { ...x, ...change } : x));
  const without = <T,>(list: T[], idx: number) =>
    list.filter((_, i) => i !== idx);
  const departments = [...new Set(s.roles.map((r) => r.dept).filter(Boolean))];
  const eligible = s.permissions.filter((p) => p.current && p.approved);
  const missing = s.permissions.filter(
    (p) =>
      p.current &&
      !p.approved &&
      !s.controls.some((c) => c.removes.includes(p.id)),
  );
  const counts = [
    s.roles.length,
    s.permissions.length,
    s.tasks.length,
    s.controls.length,
  ];
  function add() {
    if (tab === "Roles")
      patch({
        roles: [
          ...s.roles,
          { name: "", dept: departments.at(-1) ?? "", icon: "users" },
        ],
      });
    if (tab === "Permissions")
      patch({
        permissions: [
          ...s.permissions,
          {
            id: nextCode(s.permissions, "P"),
            role: s.roles[0]?.name ?? "",
            service: "",
            action: "read",
            approved: true,
            current: true,
            weight: 0,
          },
        ],
      });
    if (tab === "Workflows")
      patch({ tasks: [...s.tasks, { name: "", mandatory: true, needs: [] }] });
    if (tab === "Controls")
      patch({
        controls: [
          ...s.controls,
          { id: nextCode(s.controls, "C"), name: "", cost: 1000, removes: [] },
        ],
      });
    requestAnimationFrame(() =>
      last.current?.scrollIntoView({ block: "nearest" }),
    );
  }
  function generate() {
    if (!Number.isInteger(unit) || unit < 1 || unit > 10000000)
      return setError("Enter a whole rupee cost from 1 to 10,000,000.");
    if (missing.length + s.controls.length > 100)
      return setError(
        "Group permissions manually to stay within 100 controls.",
      );
    const controls = [...s.controls];
    for (const p of missing)
      controls.push({
        id: nextCode(controls, "C"),
        name: ("Remove " + describe(p)).slice(0, 100),
        cost: unit,
        removes: [p.id],
      });
    patch({ controls });
  }
  async function commit() {
    if (pending) return;
    if (!s.name.trim()) return setError("Enter a company name.");
    if (!s.roles.length) {
      show("Roles");
      return setError("Add a role and department first.");
    }
    if (!s.permissions.length) {
      show("Permissions");
      return setError("Add at least one permission.");
    }
    if (s.roles.some((r) => !r.name.trim() || !r.dept.trim())) {
      show("Roles");
      return setError("Each role needs a name and department.");
    }
    if (
      s.permissions.some(
        (p) => !p.role || !p.service.trim() || !p.action.trim(),
      )
    ) {
      show("Permissions");
      return setError(
        "Complete the role, service and action for every permission.",
      );
    }
    if (
      s.tasks.some(
        (t) =>
          !t.name.trim() ||
          !t.needs.length ||
          t.needs.some((id) => !eligible.some((p) => p.id === id)),
      )
    ) {
      show("Workflows");
      return setError(
        "Every workflow needs a name and at least one current, approved permission. Remove unavailable references.",
      );
    }
    if (
      s.controls.some(
        (c) =>
          !c.name.trim() ||
          !c.removes.length ||
          c.removes.some(
            (id) => !s.permissions.some((p) => p.current && p.id === id),
          ),
      )
    ) {
      show("Controls");
      return setError(
        "Every control needs a name and at least one current permission. Remove unavailable references.",
      );
    }
    wait(true);
    try {
      const savedCompany = await api.store({
        ...s,
        services: [...new Set(s.permissions.map((p) => p.service))],
      });
      set(savedCompany);
      await saved(savedCompany);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      wait(false);
    }
  }
  const del = (label: string, onClick: () => void) => (
    <Btn className="icon" aria-label={"Remove " + label} onClick={onClick}>
      <Trash2 size={16} />
    </Btn>
  );
  function removePermission(i: number) {
    const id = s.permissions[i].id;
    if (
      s.tasks.some((t) => t.needs.includes(id)) ||
      s.controls.some((c) => c.removes.includes(id))
    )
      return setError(
        id + " is in use. Remove its links in Workflows and Controls first.",
      );
    patch({ permissions: without(s.permissions, i) });
  }
  return (
    <div className="company-editor">
      <article>
        <Head
          title={
            source ? "Review import" : s.id ? "Edit company" : "New company"
          }
        >
          <div className="actions">
            <Btn
              disabled={pending}
              onClick={() => {
                if (
                  s === initial ||
                  window.confirm("Discard these unsaved company edits?")
                )
                  cancel();
              }}
            >
              <ArrowLeft size={15} />
              Cancel
            </Btn>
            <Btn className="primary" disabled={pending} onClick={commit}>
              <Check size={16} />
              {pending ? "Saving…" : s.id ? "Save changes" : "Save company"}
            </Btn>
          </div>
        </Head>
        <div className="pad">
          {source && (
            <p className="review-title">
              <Badge>Validated</Badge> {source} · Check the details below, then
              save to build the twin.
            </p>
          )}
          {!source && !s.id && initial.roles.length > 0 && (
            <p className="review-title">
              You’re editing a new copy. The original stays available.
            </p>
          )}
          <div className="profile-fields">
            <label>
              Company name
              <input
                value={s.name}
                maxLength={100}
                placeholder="e.g. Lakeside Foods"
                onChange={(e) => patch({ name: e.target.value })}
              />
            </label>
            <label>
              Default budget (₹)
              <input
                type="number"
                min="0"
                max="10000000"
                value={s.budget}
                onChange={(e) => patch({ budget: +e.target.value })}
              />
            </label>
            <p>
              {departments.length} departments ·{" "}
              {s.permissions.filter((p) => p.current && !p.approved).length}{" "}
              violations
              <br />
              {s.tasks.filter((t) => t.mandatory).length} mandatory workflows
            </p>
          </div>
          {error && (
            <div className="warning" role="alert">
              {error}
            </div>
          )}
        </div>
      </article>
      <article>
        <div className="editor-nav">
          {sections.map((name, i) => (
            <button
              type="button"
              key={name}
              aria-pressed={tab === name}
              onClick={() => show(name)}
            >
              {name}
              <span>{counts[i]}</span>
            </button>
          ))}
        </div>
        <div className="editor-intro">
          <p>
            {
              {
                Roles:
                  "Add each job role and its department. Use a unique role name across the company.",
                Permissions:
                  "Each row represents one role, service and action. A current, unapproved permission is a violation.",
                Workflows:
                  "A mandatory workflow must remain usable. Optional interruptions trigger a warning unless you protect them too.",
                Controls:
                  "Select the permissions each change would remove. Use the same control for related changes that share a cost.",
              }[tab]
            }
          </p>
          <Btn onClick={add} disabled={pending}>
            <Plus size={15} />
            Add{" "}
            {
              {
                Roles: "role",
                Permissions: "permission",
                Workflows: "workflow",
                Controls: "control",
              }[tab]
            }
          </Btn>
        </div>
        {tab === "Roles" && departments.length > 0 && (
          <details className="dept-tools">
            <summary>Rename or merge a department</summary>
            <div className="actions">
              <select
                aria-label="Existing department"
                value={department}
                onChange={(e) => chooseDept(e.target.value)}
              >
                <option value="">Select department</option>
                {departments.map((d) => (
                  <option key={d}>{d}</option>
                ))}
              </select>
              <input
                aria-label="New department name"
                maxLength={100}
                placeholder="New department name"
                value={to}
                onChange={(e) => rename(e.target.value)}
              />
              <Btn
                disabled={!departments.includes(department) || !to.trim()}
                onClick={() => {
                  patch({
                    roles: s.roles.map((r) =>
                      r.dept === department ? { ...r, dept: to.trim() } : r,
                    ),
                  });
                  chooseDept("");
                  rename("");
                }}
              >
                Update roles
              </Btn>
            </div>
          </details>
        )}
        {tab === "Controls" && missing.length > 0 && (
          <div className="auto-controls">
            <span>{missing.length} violations have no control yet.</span>
            <label>
              Cost per fix (₹)
              <input
                type="number"
                value={unit}
                min={1}
                max={10000000}
                onChange={(e) => price(+e.target.value)}
              />
            </label>
            <Btn onClick={generate}>Create individual controls</Btn>
          </div>
        )}
        <div className="editor-list">
          {tab === "Roles" && (
            <>
              <datalist id="dept-names">
                {departments.map((dept) => (
                  <option key={dept} value={dept} />
                ))}
              </datalist>
              {s.roles.map((r, i) => (
                <div className="edit-row roles-line" key={i}>
                  <label>
                    Role name
                    <input
                      maxLength={100}
                      placeholder="e.g. Accountant"
                      value={r.name}
                      onFocus={() => {
                        roleEdit.current = {
                          name: r.name,
                          ids: new Set(
                            s.permissions
                              .filter((p) => p.role === r.name && r.name)
                              .map((p) => p.id),
                          ),
                        };
                      }}
                      onChange={(e) => {
                        renameRole(i, e.target.value);
                      }}
                      onBlur={() => {
                        if (
                          !r.name.trim() ||
                          s.roles.some(
                            (other, j) =>
                              j !== i &&
                              other.name.trim().toLowerCase() ===
                                r.name.trim().toLowerCase(),
                          )
                        ) {
                          renameRole(i, roleEdit.current.name);
                          setError(
                            "Choose a distinct, non-empty name for each role.",
                          );
                        }
                      }}
                    />
                  </label>
                  <label>
                    Department
                    <input
                      list="dept-names"
                      maxLength={100}
                      value={r.dept}
                      placeholder="e.g. Finance"
                      onChange={(e) =>
                        patch({
                          roles: update(s.roles, i, { dept: e.target.value }),
                        })
                      }
                    />
                  </label>
                  {del("role " + (r.name || i + 1), () =>
                    s.permissions.some((p) => p.role === r.name)
                      ? setError(
                          "Reassign this role’s permissions before removing it.",
                        )
                      : patch({ roles: without(s.roles, i) }),
                  )}
                </div>
              ))}
            </>
          )}
          {tab === "Permissions" && (
            <>
              <datalist id="service-names">
                {[...new Set(s.permissions.map((p) => p.service))].map((v) => (
                  <option key={v} value={v} />
                ))}
              </datalist>
              {s.permissions.map((p, i) => {
                const modify = (x: Partial<Permission>) => {
                  const v = { ...p, ...x };
                  v.weight =
                    v.current && !v.approved
                      ? (x.weight ?? (p.weight || 5))
                      : 0;
                  patch({ permissions: update(s.permissions, i, v) });
                };
                return (
                  <div key={p.id} className="edit-row permission-line">
                    <b className="code">{p.id}</b>
                    <label>
                      Role
                      <select
                        value={p.role}
                        onChange={(e) => modify({ role: e.target.value })}
                      >
                        <option value="">Choose role</option>
                        {s.roles.map((r, j) => (
                          <option key={j} value={r.name}>
                            {r.name}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Service
                      <input
                        maxLength={100}
                        list="service-names"
                        value={p.service}
                        placeholder="Invoices"
                        onChange={(e) => modify({ service: e.target.value })}
                      />
                    </label>
                    <label>
                      Action
                      <input
                        maxLength={100}
                        value={p.action}
                        placeholder="read"
                        onChange={(e) => modify({ action: e.target.value })}
                      />
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={p.current}
                        onChange={(e) => modify({ current: e.target.checked })}
                      />
                      Current
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={p.approved}
                        onChange={(e) => modify({ approved: e.target.checked })}
                      />
                      Approved
                    </label>
                    <label>
                      Points
                      <input
                        type="number"
                        min="1"
                        max="100"
                        value={p.weight}
                        disabled={!p.current || p.approved}
                        onChange={(e) => modify({ weight: +e.target.value })}
                      />
                    </label>
                    {del("permission " + p.id, () => removePermission(i))}
                  </div>
                );
              })}
            </>
          )}
          {tab === "Workflows" &&
            s.tasks.map((t, i) => {
              const modify = (a: Partial<typeof t>) =>
                patch({ tasks: update(s.tasks, i, a) });
              return (
                <div key={i} className="edit-row task-line">
                  <label>
                    Workflow name
                    <input
                      maxLength={100}
                      value={t.name}
                      placeholder="Review invoices"
                      onChange={(e) => modify({ name: e.target.value })}
                    />
                  </label>
                  <label>
                    Protection
                    <select
                      value={t.mandatory ? "mandatory" : "optional"}
                      onChange={(e) =>
                        modify({ mandatory: e.target.value === "mandatory" })
                      }
                    >
                      <option value="mandatory">Mandatory</option>
                      <option value="optional">Optional</option>
                    </select>
                  </label>
                  <div className="field-title">
                    Required access
                    <References
                      values={t.needs}
                      options={eligible}
                      label={"Required access " + (i + 1)}
                      onChange={(needs) => modify({ needs })}
                    />
                  </div>
                  {del("workflow " + (i + 1), () =>
                    patch({ tasks: without(s.tasks, i) }),
                  )}
                </div>
              );
            })}
          {tab === "Controls" &&
            s.controls.map((c, i) => {
              const modify = (a: Partial<typeof c>) =>
                patch({ controls: update(s.controls, i, a) });
              return (
                <div className="edit-row control-line" key={c.id}>
                  <b className="code">{c.id}</b>
                  <label>
                    Control name
                    <input
                      maxLength={100}
                      value={c.name}
                      placeholder="Limit exports"
                      onChange={(e) => modify({ name: e.target.value })}
                    />
                  </label>
                  <label>
                    Cost (₹)
                    <input
                      type="number"
                      value={c.cost}
                      min={1}
                      max={10000000}
                      onChange={(e) => modify({ cost: +e.target.value })}
                    />
                  </label>
                  <div className="field-title">
                    Access to remove
                    <References
                      values={c.removes}
                      options={s.permissions.filter((p) => p.current)}
                      label={"Access to remove " + c.id}
                      onChange={(removes) => modify({ removes })}
                    />
                  </div>
                  {del("control " + c.id, () =>
                    patch({ controls: without(s.controls, i) }),
                  )}
                </div>
              );
            })}
          {!counts[sections.indexOf(tab)] && (
            <div className="empty">
              No {tab.toLowerCase()} yet. Use the add button above to get
              started.
            </div>
          )}
          <div ref={last} />
        </div>
      </article>
      <div className="editor-bottom">
        <p>
          {missing.length
            ? missing.length +
              " unresolved permissions have no matching control. Add controls to make them fixable."
            : "Saving rebuilds the digital twin and resets plan settings."}
        </p>
        {tab !== "Controls" && (
          <Btn onClick={() => show(sections[sections.indexOf(tab) + 1])}>
            Next · {sections[sections.indexOf(tab) + 1]}
          </Btn>
        )}
      </div>
    </div>
  );
}
