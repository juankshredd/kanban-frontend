import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import SprintFormModal from "./SprintFormModal";
import { api, ApiError } from "@/lib/api";
import { makeSprint } from "@/lib/testFixtures";
import { Sprint } from "@/types/sprint";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: vi.fn() };
});

const mockedApi = vi.mocked(api);

function renderForm(sprint?: Sprint) {
  const close = vi.fn();
  const onSaved = vi.fn();
  render(<SprintFormModal projectId="project-1" sprint={sprint} close={close} onSaved={onSaved} />);
  return { close, onSaved };
}

const type = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });

describe("SprintFormModal", () => {
  beforeEach(() => {
    mockedApi.mockReset();
    mockedApi.mockResolvedValue({});
  });

  it("creates a sprint, sending empty optional fields as null (happy path)", async () => {
    const { close, onSaved } = renderForm();
    type("Name", " Sprint 1 ");
    type("Start date", "2026-02-01");
    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(onSaved).toHaveBeenCalled();
    expect(mockedApi).toHaveBeenCalledWith("/projects/project-1/sprints", "POST", {
      name: "Sprint 1",
      goal: null,
      start_date: "2026-02-01",
      end_date: null,
    });
  });

  it("prefills and updates an existing sprint", async () => {
    const sprint = makeSprint({ name: "Old", goal: "Ship", end_date: "2026-02-14T00:00:00.000Z" });
    const { close } = renderForm(sprint);
    expect(screen.getByLabelText("End date")).toHaveValue("2026-02-14");
    type("Name", "New");
    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(mockedApi).toHaveBeenCalledWith(`/projects/project-1/sprints/${sprint.id}`, "PATCH", {
      name: "New",
      goal: "Ship",
      start_date: null,
      end_date: "2026-02-14",
    });
  });

  it("rejects a blank name and an end date before the start date without calling the API", () => {
    renderForm();
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByText("El nombre es obligatorio")).toBeInTheDocument();

    type("Name", "Sprint 1");
    type("Start date", "2026-02-14");
    type("End date", "2026-02-01");
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByText(/La fecha de fin/)).toBeInTheDocument();
    expect(mockedApi).not.toHaveBeenCalled();
  });

  it("stays open with the backend's message when saving fails", async () => {
    mockedApi.mockReset();
    mockedApi.mockRejectedValueOnce(new ApiError("Sprint not found", 404, {}));
    const { close } = renderForm(makeSprint());
    fireEvent.click(screen.getByText("Save"));

    expect(await screen.findByText("Sprint not found")).toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
  });
});
