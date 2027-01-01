import { useId, useRef, useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { CircleHelp, ShieldCheck, Undo2 } from "lucide-react";
import { useTwin } from "../hooks/useWorkspace";
import type { Result } from "../models";

const terms: Record<string, string> = {
  Controls:
    "A control is a proposed change with a cost. It can remove one or more permissions. The catalogue size counts available changes, including ones you never select.",
  Baseline:
    "The starting score with no controls selected. It counts each active, unapproved permission once.",
  Greedy:
    "Chooses one affordable change at a time. It prioritises compulsory fixes, then chooses the highest additional benefit per rupee. Early choices can rule out better combinations.",
  "CP-SAT":
    "Google OR-Tools’ constraint solver searches combinations under the budget and workflow rules. Optimal means it proved the best result. Feasible means it found a valid plan within the time limit.",
  Exhaustive:
    "Checks every affordable combination against the rules and returns the best one. CyberTwin uses this independent check for up to 16 controls.",
  Manual:
    "The controls you checked in Simulator, evaluated using the current plan settings.",
  "Priority points":
    "Points sum the weights of unresolved excess permissions. Lower is better. They measure your priorities, not a breach probability.",
  Budget:
    "The most the plan can spend. A control is paid for once even if it removes several permissions.",
  Workflows:
    "A workflow is a task that needs specific permissions. Removing any of them interrupts it. Required tasks must keep working for a plan to be valid.",
  "Median / p95":
    "Median is the middle runtime. The 95th percentile is the time by which about 95% of measured runs finished. Times are in milliseconds.",
  "Median improvement":
    "The middle value of Greedy’s remaining score minus CP-SAT’s across all cases. Tied cases contribute zero.",
  Ties: "Both methods left the same number of priority points. The selected controls and costs may still differ.",
  "Budget share":
    "The benchmark budget is a percentage of the sum of all available control costs. Each chart point averages 30 generated companies.",
};
export function Tip({ term }: { term: string }) {
  const id = useId(),
    button = useRef<HTMLButtonElement>(null);
  const [pos, set] = useState<{ left: number; top: number }>(),
    [pinned, pin] = useState(false);
  function show() {
    const r = button.current!.getBoundingClientRect();
    set({
      left: Math.max(10, Math.min(window.innerWidth - 310, r.left - 130)),
      top:
        r.bottom + 173 < window.innerHeight
          ? r.bottom + 9
          : Math.max(8, r.top - 164),
    });
  }
  function hide() {
    set(undefined);
    pin(false);
  }
  useEffect(() => {
    if (!pos) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") hide();
    };
    const close = (e: Event) => {
      if (
        e.target !== button.current &&
        !button.current?.contains(e.target as Node)
      )
        hide();
    };
    window.addEventListener("keydown", key);
    window.addEventListener("pointerdown", close);
    window.addEventListener("scroll", hide, true);
    window.addEventListener("resize", hide);
    return () => {
      window.removeEventListener("keydown", key);
      window.removeEventListener("pointerdown", close);
      window.removeEventListener("scroll", hide, true);
      window.removeEventListener("resize", hide);
    };
  }, [pos]);
  return (
    <>
      <button
        type="button"
        className="term-tip"
        aria-label={"Explain " + term}
        aria-describedby={pos ? id : undefined}
        ref={button}
        onMouseEnter={show}
        onMouseLeave={() => {
          if (!pinned) set(undefined);
        }}
        onFocus={show}
        onBlur={hide}
        onClick={() => {
          if (pinned) hide();
          else {
            show();
            pin(true);
          }
        }}
      >
        <CircleHelp size={14} />
      </button>
      {pos &&
        createPortal(
          <div className="definition" role="tooltip" id={id} style={pos}>
            <strong>{term}</strong>
            {terms[term]}
          </div>,
          button.current?.closest("dialog") ?? document.body,
        )}
    </>
  );
}
export function WorkflowImpact({ result: r }: { result: Result }) {
  const { d, res, apply, ctrl, perm, busy, cfg } = useTwin();
  const manual = r === res.manual;
  return (
    <>
      {[...r.blocked, ...r.optional].map((name) => {
        const task = d.tasks.find((t) => t.name === name);
        if (!task) return null;
        const missing = task.needs.filter((id) => r.removed.includes(id));
        const causes = (r.plan ?? []).filter((id) =>
          ctrl(id).removes.some((key) => missing.includes(key)),
        );
        const optional = r.optional.includes(name);
        return (
          <div
            className={"impact-detail" + (optional ? "" : " required-impact")}
            key={name}
          >
            <b>
              {optional
                ? "Optional tasks interrupted"
                : "Required tasks blocked"}{" "}
              · {name}
            </b>
            {missing.map((id) => {
              const p = perm(id);
              return (
                <p key={id}>
                  {p.role} loses permission to{" "}
                  <strong>
                    {p.action} {p.service}
                  </strong>{" "}
                  ({id}) because of{" "}
                  {causes
                    .filter((c) => ctrl(c).removes.includes(id))
                    .map((c) => c + " · " + ctrl(c).name)
                    .join(", ")}
                  .
                </p>
              );
            })}
            <p>
              {optional
                ? "This task is optional. Protect it to keep it available, even if fewer violations can be resolved."
                : "This task is protected. The plan is invalid until its required permissions are restored."}
            </p>
            {manual ? (
              <button
                type="button"
                disabled={busy}
                className="link"
                onClick={() =>
                  apply({ plan: cfg.plan.filter((c) => !causes.includes(c)) })
                }
              >
                <Undo2 size={14} />
                Remove {causes.join(", ")} from simulation
              </button>
            ) : (
              optional && (
                <button
                  type="button"
                  disabled={busy}
                  className="link"
                  onClick={() => apply({ protect: true }, "optimise")}
                >
                  <ShieldCheck size={14} />
                  Protect all workflows and re-run
                </button>
              )
            )}
          </div>
        );
      })}
    </>
  );
}
