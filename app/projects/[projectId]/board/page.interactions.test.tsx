import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { DragEndEvent } from "@dnd-kit/core";
import BoardPage from "./page";
import { api } from "@/lib/api";
import { makeTask } from "@/lib/testFixtures";
import { Task } from "@/types/task";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: vi.fn() };
});
vi.mock("next/navigation", () => ({ useParams: () => ({ projectId: "project-1" }) }));
vi.mock("@/context/ProjectProvider", () => ({ useProject: () => ({ project: { members: [] } }) }));

// jsdom has no layout, so drops are simulated by calling the page's handler.
const dnd = vi.hoisted(() => ({ onDragEnd: undefined as ((e: DragEndEvent) => void) | undefined }));
vi.mock("@dnd-kit/core", async () => {
  const actual = await vi.importActual<typeof import("@dnd-kit/core")>("@dnd-kit/core");
  return {
    ...actual,
    DndContext: ({ children, onDragEnd }: { children: React.ReactNode; onDragEnd: (e: DragEndEvent) => void }) => {
      dnd.onDragEnd = onDragEnd;
      return <>{children}</>;
    },
    DragOverlay: () => null,
  };
});

const mockedApi = vi.mocked(api);
const patches = () => mockedApi.mock.calls.filter(([, method]) => method === "PATCH");

describe("BoardPage interactions", () => {
  let server: Task[];
  let todo: Task;
  let doing: Task;

  beforeEach(() => {
    todo = makeTask({ type: "STORY", title: "Todo card" });
    doing = makeTask({ type: "TASK", title: "Doing card", status: "IN_PROGRESS" });
    server = [todo, doing];
    mockedApi.mockReset();
    mockedApi.mockImplementation(async (endpoint, method, body) => {
      if (method === "PATCH") {
        server = server.map((t) => (endpoint.endsWith(t.id) ? { ...t, ...(body as Partial<Task>) } : t));
        return {};
      }
      return endpoint.endsWith("/tasks") ? server : [];
    });
  });

  const drop = (activeId: string, overId: string) =>
    act(async () => dnd.onDragEnd?.({ active: { id: activeId }, over: { id: overId } } as DragEndEvent));

  it("moves a card dropped on another card to that card's column (happy path)", async () => {
    render(<BoardPage />);
    await screen.findByText("Todo card");

    await drop(todo.id, doing.id);

    expect(patches()).toEqual([
      [`/projects/project-1/tasks/${todo.id}`, "PATCH", { status: "IN_PROGRESS" }],
    ]);
  });

  it("sends nothing when dropped on itself or on an unknown target", async () => {
    render(<BoardPage />);
    await screen.findByText("Todo card");

    await drop(todo.id, todo.id);
    await drop(todo.id, "gone");

    expect(patches()).toHaveLength(0);
  });

  it("keeps the details open, with unsaved edits, when the status changes column", async () => {
    render(<BoardPage />);
    await screen.findByText("Todo card");
    fireEvent.click(screen.getAllByText("Details")[0]);
    const criteria = document.querySelector("textarea")!;
    fireEvent.change(criteria, { target: { value: "Unsaved" } });

    fireEvent.change(screen.getByDisplayValue("TODO"), { target: { value: "DONE" } });

    await waitFor(() => expect(screen.getByDisplayValue("DONE")).toBeInTheDocument());
    expect(screen.getByDisplayValue("Unsaved")).toBeInTheDocument();
  });

  it("closes the details with the close button", async () => {
    render(<BoardPage />);
    await screen.findByText("Todo card");
    fireEvent.click(screen.getAllByText("Details")[0]);

    fireEvent.click(screen.getByLabelText("Close"));

    expect(screen.queryByLabelText("Close")).not.toBeInTheDocument();
  });
});
