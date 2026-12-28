import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import BoardPage from "./page";
import { api, ApiError } from "@/lib/api";
import { makeSprint, makeTask } from "@/lib/testFixtures";
import { Sprint } from "@/types/sprint";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: vi.fn() };
});
vi.mock("next/navigation", () => ({ useParams: () => ({ projectId: "project-1" }) }));

const mockedApi = vi.mocked(api);

describe("BoardPage", () => {
  const active = makeSprint({ name: "Current", goal: "Ship it", status: "ACTIVE" });
  const planned = makeSprint({ name: "Next" });
  const tasks = [
    makeTask({ type: "TASK", title: "In sprint", sprint_id: active.id }),
    makeTask({ type: "TASK", title: "Planned card", sprint_id: planned.id }),
    makeTask({ type: "TASK", title: "Loose card" }),
  ];

  const respond = (sprints: Sprint[] | ApiError) =>
    mockedApi.mockImplementation(async (endpoint) => {
      if (!endpoint.endsWith("/sprints")) return tasks;
      if (sprints instanceof ApiError) throw sprints;
      return sprints;
    });

  beforeEach(() => {
    mockedApi.mockReset();
  });

  it("shows only the active sprint's cards, with its name and goal (happy path)", async () => {
    respond([planned, active]);
    render(<BoardPage />);

    expect(await screen.findByText("In sprint")).toBeInTheDocument();
    expect(screen.getByText("Current")).toBeInTheDocument();
    expect(screen.getByText("Ship it")).toBeInTheDocument();
    expect(screen.queryByText("Planned card")).not.toBeInTheDocument();
    expect(screen.queryByText("Loose card")).not.toBeInTheDocument();
  });

  it("shows every card when no sprint is active", async () => {
    respond([planned]);
    render(<BoardPage />);

    expect(await screen.findByText("In sprint")).toBeInTheDocument();
    expect(screen.getByText("Planned card")).toBeInTheDocument();
    expect(screen.getByText("Loose card")).toBeInTheDocument();
  });

  it("shows an error rather than every card when the sprints can't be loaded", async () => {
    respond(new ApiError("Server error", 500, {}));
    render(<BoardPage />);

    expect(await screen.findByText("Server error")).toBeInTheDocument();
    expect(screen.queryByText("Loose card")).not.toBeInTheDocument();
  });
});
