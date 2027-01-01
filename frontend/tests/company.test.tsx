// @vitest-environment jsdom
import { it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, cleanup, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CompanyEditor } from "../src/components/CompanyEditor";
import { Tip } from "../src/components/Explain";
import { api } from "../src/services/api";
import { Companies } from "../src/pages/Companies";
import { useWorkspace, WorkspaceContext } from "../src/hooks/useWorkspace";
import { defaults } from "../src/models";
import { report } from "../src/services/exports";
import demo from "../../datasets/demo.json";
import data from "./result.json";

const company = {
  ...demo,
  id: "co_" + "1".repeat(32),
  name: "Birch Trading",
  revision: 2,
};
beforeEach(() => {
  window.scrollTo = () => {};
  localStorage.clear();
  vi.spyOn(api, "scenarios").mockResolvedValue([demo]);
  vi.spyOn(api, "archived").mockResolvedValue([]);
  vi.spyOn(api, "evaluate").mockResolvedValue(data);
  vi.spyOn(api, "benchmark").mockResolvedValue({
    sizes: [],
    python: "3",
    ortools: "9",
  });
  vi.spyOn(api, "store").mockResolvedValue(company);
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});
function Harness() {
  const { workspace } = useWorkspace();
  return workspace ? (
    <WorkspaceContext.Provider value={workspace}>
      <Companies />
    </WorkspaceContext.Provider>
  ) : null;
}
it("validates an upload before persisting and reports a row error", async () => {
  const u = userEvent.setup();
  const preview = vi
    .spyOn(api, "preview")
    .mockRejectedValueOnce(new Error("Row 2 — enter a valid cost."))
    .mockResolvedValue(company);
  render(<Harness />);
  const input = await screen.findByLabelText("Company data file");
  await u.upload(input, new File(["bad"], "bad.csv"));
  expect((await screen.findByRole("alert")).textContent).toContain("Row 2");
  await u.upload(input, new File(["x"], "company.xlsx"));
  await screen.findByText("Review import");
  expect(preview).toHaveBeenCalledTimes(2);
  expect(api.store).not.toHaveBeenCalled();
  expect(
    (screen.getByLabelText("Company name") as HTMLInputElement).value,
  ).toEqual("Birch Trading");
});
it("edits built-ins as independent copies", async () => {
  const u = userEvent.setup();
  render(<Harness />);
  await u.click(await screen.findByLabelText("Customise Payroll demo"));
  await u.click(screen.getByText("Save company"));
  expect(api.store).toHaveBeenCalledWith(
    expect.objectContaining({ id: "", name: "Payroll demo copy", revision: 0 }),
  );
});
it("preserves other role links when typing through an existing role name", async () => {
  const u = userEvent.setup();
  render(
    <CompanyEditor
      initial={company}
      workflows={false}
      source=""
      cancel={() => {}}
      saved={async () => {}}
    />,
  );
  const field = screen.getAllByLabelText("Role name")[0];
  await u.clear(field);
  await u.type(field, "Analyst manager");
  await u.click(screen.getByText("Save changes"));
  await waitFor(() => expect(api.store).toHaveBeenCalled());
  const snapshot = vi.mocked(api.store).mock.calls[0][0];
  expect(snapshot.permissions[0].role).toBe("Analyst manager");
  expect(snapshot.permissions[1].role).toBe("Analyst");
});
it("allows a single workflow to change independently", async () => {
  const u = userEvent.setup();
  render(
    <CompanyEditor
      initial={company}
      workflows
      source=""
      cancel={() => {}}
      saved={async () => {}}
    />,
  );
  await u.selectOptions(screen.getAllByLabelText("Protection")[0], "optional");
  await u.click(screen.getByText("Save changes"));
  const snapshot = vi.mocked(api.store).mock.calls[0][0];
  expect(snapshot.tasks.map((t) => t.mandatory)).toEqual([false, true]);
  expect(company.tasks[0].mandatory).toBe(true);
});
it("explains terms by keyboard and dismisses with Escape", async () => {
  const u = userEvent.setup();
  render(<Tip term="Greedy" />);
  await u.tab();
  expect(screen.getByRole("tooltip").textContent).toContain("per rupee");
  await u.keyboard("{Escape}");
  expect(screen.queryByRole("tooltip")).toBeNull();
});
it("uses the company revision and identifies custom reports", () => {
  const cfg = defaults(company);
  expect(cfg.revision).toEqual(2);
  expect(report(company, cfg, data, "solver")).toContain("Company snapshot");
  expect(report(company, cfg, data, "solver")).not.toContain(
    "Synthetic scenario",
  );
});
