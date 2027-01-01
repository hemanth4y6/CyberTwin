import {
  ReactFlow,
  Handle,
  Position,
  Controls,
  type Node,
  type Edge,
  type NodeProps,
} from "@xyflow/react";
import {
  Boxes,
  ChartNoAxesCombined,
  CodeXml,
  Headphones,
  Landmark,
  Users,
} from "lucide-react";
import { useTwin } from "../hooks/useWorkspace";
import { palette, severity } from "../models";
import { Dot } from "./UI";
const icons = {
  landmark: Landmark,
  boxes: Boxes,
  users: Users,
  "chart-no-axes-combined": ChartNoAxesCombined,
  "code-xml": CodeXml,
  headphones: Headphones,
};
type Item = Node<
  {
    name: string;
    kind: "root" | "dept" | "role";
    icon?: string;
    color?: string;
    count?: number;
    above?: boolean;
    picked?: boolean;
  },
  "item"
>;
function ItemNode({ data }: NodeProps<Item>) {
  const Icon =
    data.icon && Object.hasOwn(icons, data.icon)
      ? icons[data.icon as keyof typeof icons]
      : Boxes;
  return (
    <div
      className="nodebox"
      role={data.kind === "root" ? undefined : "button"}
      tabIndex={data.kind === "root" ? undefined : 0}
      aria-label={data.name}
      onKeyDown={(event) => {
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault();
          event.currentTarget.click();
        }
      }}
    >
      <Handle type="target" position={Position.Left} />
      {data.kind === "root" ? (
        <>
          <svg width="140" height="140" viewBox="-70 -70 140 140">
            <defs>
              <linearGradient id="surface" x2="1" y2="1">
                <stop stopColor="#bcfffa" />
                <stop offset=".6" stopColor="#3af5e4" />
                <stop offset="1" stopColor="#00b9bb" />
              </linearGradient>
            </defs>
            <circle r="66" stroke="#23707a" fill="none" strokeDasharray="3 6" />
            <circle r="58" fill="#0b2431" stroke="#1c5865" />
            <circle r="51" fill="#10323c" stroke="#21848b" />
            <g className="cube">
              {[16, 0, -16].map((y, i) => (
                <g
                  key={y}
                  transform={"translate(0 " + y + ")"}
                  stroke="#69fff1"
                  strokeLinejoin="round"
                >
                  <path d="M-32 -5 0 12 32 -5V3L0 20-32 3Z" fill="#087a86" />
                  <path d="M0 12V20L32 3V-5Z" fill="#05979a" />
                  <path
                    d="M-32 -5 0 -22 32 -5 0 12Z"
                    fill={i === 2 ? "url(#surface)" : "#0f9ca3"}
                  />
                </g>
              ))}
            </g>
          </svg>
          <span className="rootLabel" title={data.name}>
            {data.name}
          </span>
        </>
      ) : data.kind === "dept" ? (
        <div
          className={
            "dep " +
            (data.picked ? "picked " : "") +
            (data.above ? "bottom" : "")
          }
        >
          <Icon size={21} />
          <span title={data.name}>{data.name}</span>
        </div>
      ) : (
        <div
          className="roleDot"
          title={data.name + " · " + data.count + " violations"}
          style={{ color: data.color }}
        >
          <i />
        </div>
      )}
      <Handle type="source" position={Position.Right} />
    </div>
  );
}
const nodeTypes = { item: ItemNode };
export function Topology({
  large = false,
  after = false,
}: {
  large?: boolean;
  after?: boolean;
}) {
  const { d, res, weight, perm, selectRole, go, role } = useTwin();
  const remaining = after ? res.solver.remaining : res.baseline.remaining;
  const deps = [...new Set(d.roles.map((r) => r.dept))];
  const xy =
    deps.length === 6
      ? [
          [241, 85],
          [559, 85],
          [645, 174],
          [559, 267],
          [241, 267],
          [155, 174],
        ]
      : [
          [243, 92],
          [557, 92],
          [557, 254],
          [243, 254],
        ];
  const nodes: Item[] = [],
    edges: Edge[] = [];
  function add(
    id: string,
    x: number,
    y: number,
    w: number,
    data: Item["data"],
  ) {
    nodes.push({
      id,
      type: "item",
      position: { x: x - w / 2, y: y - w / 2 },
      width: w,
      height: w,
      data,
      ariaLabel: data.name,
      focusable: false,
    });
  }
  function connect(a: string, b: string, color?: string) {
    edges.push({
      id: a + "-" + b,
      source: a,
      target: b,
      type: color ? "straight" : "default",
      animated: !color,
      style: {
        stroke: color || "#46cfc4",
        strokeWidth: color ? 1.4 : 2,
        opacity: color ? 0.48 : 0.7,
      },
    });
  }
  add("org", 400, 174, 140, { kind: "root", name: d.name });
  const custom = d.id.startsWith("co_");
  const height = (dept: string) =>
    Math.max(
      106,
      Math.ceil(d.roles.filter((r) => r.dept === dept).length / 4) * 38 + 45,
    );
  const starts = [0, 1].map(
    (side) =>
      174 -
      deps.filter((_, i) => i % 2 === side).reduce((a, v) => a + height(v), 0) /
        2,
  );
  deps.forEach((dept, i) => {
    const side = i % 2;
    const [x, y] = custom
        ? [side ? 209 : 591, starts[side] + height(dept) / 2]
        : xy[i],
      left = x < 400,
      group = d.roles.filter((r) => r.dept === dept);
    starts[side] += height(dept);
    const depId = "dept" + i;
    add(depId, x, y, 42, {
      kind: "dept",
      name: dept,
      icon: group[0].icon,
      above: y > 174,
      picked: large && group.some((r) => r.name === role),
    });
    connect(left ? depId : "org", left ? "org" : depId);
    const offsets =
      y === 174
        ? [
            [77, -48],
            [105, -16],
            [105, 16],
            [77, 48],
          ]
        : [
            [111, -20],
            [66, -48],
            [5, -53],
            [-58, -37],
          ];
    group.forEach((r, j) => {
      const [dx, dy] = custom
        ? [
            94 + 38 * (j % 4),
            (Math.floor(j / 4) - (Math.ceil(group.length / 4) - 1) / 2) * 38,
          ]
        : group.length === 1
          ? [76, -28]
          : offsets[j];
      const ids = remaining.filter((id) => perm(id).role === r.name);
      const color = ids.length
        ? ids.some((id) => severity(weight(id)) === 0)
          ? palette[0]
          : palette[1]
        : "#37dfc4";
      const u = x + (left ? -dx : dx);
      const roleId = "role" + i + "_" + j;
      add(roleId, u, y + (custom ? dy : y > 174 ? -dy : dy), 26, {
        name: r.name,
        kind: "role",
        color,
        count: ids.length,
      });
      connect(u < x ? roleId : depId, u < x ? depId : roleId, color);
    });
  });
  return (
    <>
      <div className={"canvas graph " + (large ? "large" : "")}>
        <ReactFlow
          key={d.id}
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          nodesDraggable={false}
          nodesConnectable={false}
          elementsSelectable={false}
          fitView
          fitViewOptions={{ padding: 0.09 }}
          minZoom={custom ? 0.01 : 0.22}
          maxZoom={2.5}
          panOnDrag={large}
          zoomOnDoubleClick={large}
          zoomOnScroll={large}
          zoomOnPinch={large}
          deleteKeyCode={null}
          onNodeClick={(_, n) => {
            if (n.data.kind === "root") return;
            selectRole(
              n.data.kind === "dept"
                ? d.roles.find((r) => r.dept === n.data.name)!.name
                : n.data.name,
            );
            if (!large) go("twin");
          }}
        >
          {large && (
            <Controls
              position="top-right"
              showInteractive={false}
              fitViewOptions={{ padding: 0.09 }}
            />
          )}
        </ReactFlow>
      </div>
      <div className="graphkey">
        <span>
          <Dot color="#37dfc4" />
          Compliant
        </span>
        <span>
          <Dot color={palette[1]} />
          Violation
        </span>
        <span>
          <Dot color={palette[0]} />
          Critical
        </span>
      </div>
    </>
  );
}
