import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import BacklogPage from "./page";
import { api, ApiError } from "@/lib/api";
import { makeSprint, makeTask } from "@/lib/testFixtures";
import { Sprint } from "@/types/sprint";
import { Task } from "@/types/task";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: vi.fn() };
});
vi.mock("next/navigation", () => ({ useParams: () => ({ projectId: "project-1" }) }));
vi.mock("@/components/kanban/TaskDetailsModal", () => ({
  default: ({ task }: { task: Task }) => <div>Details of {task.title}</div>,
}));

const mockedApi = vi.mocked(api);

// GETs answer from here; writes succeed unless `rejectWrites` is set.
let server: { tasks: Task[]; sprints: Sprint[]; rejectWrites?: ApiError };

const writes = () => mockedApi.mock.calls.filter(([, method]) => method !== "GET");

describe("BacklogPage", () => {
  const active = makeSprint({ name: "Current", status: "ACTIVE" });
  const planned = makeSprint({ name: "Next" });
  const doing = makeTask({ type: "TASK", title: "Doing", sprint_id: active.id, points: 3 });
  const finished = makeTask({ type: "TASK", title: "Finished", status: "DONE", sprint_id: active.id });
  const loose = makeTask({ type: "BUG", title: "Loose", ticket_id: "KAN-9" });

  beforeEach(() => {
    server = { tasks: [doing, finished, loose], sprints: [planned, active] };
    mockedApi.mockReset();
    mockedApi.mockImplementation(async (endpoint, method) => {
      if (method === "GET") return endpoint.endsWith("/sprints") ? server.sprints : server.tasks;
      if (server.rejectWrites) throw server.rejectWrites;
      return {};
    });
  });

  it("shows each open sprint and the unassigned cards (happy path)", async () => {
    render(<BacklogPage />);

    const current = await screen.findByRole("region", { name: "Current" });
    expect(within(current).getByText("Doing")).toBeInTheDocument();
    expect(within(current).getByText("2 cards · 3 pts")).toBeInTheDocument();
    expect(within(screen.getByRole("region", { name: "Unassigned cards" })).getByText("Loose")).toBeInTheDocument();
    // Only one sprint can be active at a time.
    expect(screen.getByText("Start")).toBeDisabled();
  });

  it("moves a card into a sprint, and back to the Backlog with null", async () => {
    render(<BacklogPage />);

    fireEvent.change(await screen.findByLabelText("Sprint for KAN-9"), { target: { value: planned.id } });
    await waitFor(() => expect(screen.getByLabelText("Sprint for KAN-9")).toBeEnabled());
    fireEvent.change(screen.getByLabelText(`Sprint for ${doing.ticket_id}`), { target: { value: "" } });
    await waitFor(() => expect(writes()).toHaveLength(2));

    expect(writes()).toEqual([
      [`/projects/project-1/tasks/${loose.id}`, "PATCH", { sprint_id: planned.id }],
      [`/projects/project-1/tasks/${doing.id}`, "PATCH", { sprint_id: null }],
    ]);
  });

  it("completes a sprint after saying how many cards go back", async () => {
    render(<BacklogPage />);
    fireEvent.click(await screen.findByText("Complete"));
    expect(screen.getByText(/vuelven al Backlog: 1\./)).toBeInTheDocument();
    expect(writes()).toHaveLength(0);

    fireEvent.click(screen.getByText("Complete sprint"));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(writes()).toEqual([[`/projects/project-1/sprints/${active.id}/complete`, "PATCH"]]);
  });

  it("deletes a planned sprint after confirming", async () => {
    render(<BacklogPage />);
    const next = await screen.findByRole("region", { name: "Next" });
    fireEvent.click(within(next).getByText("Delete"));
    fireEvent.click(screen.getByText("Delete sprint"));

    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(writes()).toEqual([[`/projects/project-1/sprints/${planned.id}`, "DELETE"]]);
  });

  it("keeps the confirmation open with the backend's message when starting fails", async () => {
    server = {
      tasks: [],
      sprints: [planned],
      rejectWrites: new ApiError("Project already has an active sprint", 409, {}),
    };
    render(<BacklogPage />);
    fireEvent.click(await screen.findByText("Start"));
    fireEvent.click(screen.getByText("Start sprint"));

    expect(await screen.findByText("Project already has an active sprint")).toBeInTheDocument();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(writes()).toEqual([[`/projects/project-1/sprints/${planned.id}/start`, "PATCH"]]);
  });

  it("leaves a card where it was when moving it fails", async () => {
    server.rejectWrites = new ApiError("sprint_id no longer exists", 409, {});
    render(<BacklogPage />);
    fireEvent.change(await screen.findByLabelText("Sprint for KAN-9"), { target: { value: planned.id } });

    expect(await screen.findByText("sprint_id no longer exists")).toBeInTheDocument();
    expect(screen.getByLabelText("Sprint for KAN-9")).toHaveValue("");
  });

  it("shows a load failure instead of an empty backlog, and retries", async () => {
    mockedApi.mockRejectedValueOnce(new ApiError("Server error", 500, {}));
    render(<BacklogPage />);
    expect(await screen.findByText("Server error")).toBeInTheDocument();
    expect(screen.queryByText("Unassigned cards")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Retry"));
    expect(await screen.findByText("Loose")).toBeInTheDocument();
  });

  it("changes a card's type and deletes it, offering delete only for TODO cards", async () => {
    render(<BacklogPage />);
    fireEvent.change(await screen.findByLabelText("Type of KAN-9"), { target: { value: "TASK" } });
    await waitFor(() => expect(screen.getByLabelText("Delete KAN-9")).toBeEnabled());
    fireEvent.click(screen.getByLabelText("Delete KAN-9"));
    await waitFor(() => expect(writes()).toHaveLength(2));

    expect(writes()).toEqual([
      [`/projects/project-1/tasks/${loose.id}`, "PATCH", { type: "TASK" }],
      [`/projects/project-1/tasks/${loose.id}`, "DELETE"],
    ]);
    expect(screen.queryByLabelText(`Delete ${finished.ticket_id}`)).not.toBeInTheDocument();
  });

  it("shows why a card can't be deleted and keeps it", async () => {
    const message = "Cannot delete: task has child tasks";
    server.rejectWrites = new ApiError(message, 409, {});
    render(<BacklogPage />);
    fireEvent.click(await screen.findByLabelText("Delete KAN-9"));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByText("Loose")).toBeInTheDocument();
  });

  it("lists a reopened card of a completed sprint as Backlog, ready to plan again", async () => {
    const old = makeSprint({ status: "COMPLETED" });
    const reopened = makeTask({ type: "TASK", title: "Reopened", ticket_id: "KAN-10", sprint_id: old.id });
    server = { tasks: [reopened], sprints: [old, planned] };
    render(<BacklogPage />);

    const unassigned = await screen.findByRole("region", { name: "Unassigned cards" });
    expect(within(unassigned).getByText("Reopened")).toBeInTheDocument();
    expect(screen.getByLabelText("Sprint for KAN-10")).toHaveValue("");
  });

  it("opens a card's details", async () => {
    render(<BacklogPage />);
    fireEvent.click(await screen.findByText("Loose"));
    expect(screen.getByText("Details of Loose")).toBeInTheDocument();
  });
});
