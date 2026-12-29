import { beforeEach, describe, expect, it, vi } from "vitest";
import { useState } from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import TaskComments from "./TaskComments";
import { api, ApiError } from "@/lib/api";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: vi.fn() };
});

const access = vi.hoisted(() => ({ role: "MEMBER" }));
vi.mock("@/context/ProjectProvider", () => ({ useProject: () => ({ project: access }) }));
vi.mock("@/lib/currentUser", () => ({ getCurrentUserId: () => "user-1" }));

const mockedApi = vi.mocked(api);
const ENDPOINT = "/projects/project-1/tasks/task-1/comments";

const comment = (id: string, author: string, content: string) => ({
  id,
  task_id: "task-1",
  content,
  author_id: author,
  author_name: author,
  created_at: "2026-01-01T00:00:00.000Z",
});
const mine = comment("c1", "user-1", "My comment");
const theirs = comment("c2", "user-2", "Their comment");

// Holds the draft like TaskDetailsModal does.
function Harness() {
  const [draft, setDraft] = useState("");
  return <TaskComments taskId="task-1" projectId="project-1" draft={draft} onDraftChange={setDraft} />;
}
const renderComments = () => render(<Harness />);

describe("TaskComments", () => {
  beforeEach(() => {
    mockedApi.mockReset();
    access.role = "MEMBER";
  });

  it("lists comments and adds a trimmed one (happy path)", async () => {
    mockedApi.mockResolvedValueOnce([theirs]).mockResolvedValueOnce(mine);
    renderComments();
    expect(await screen.findByText("Their comment")).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText("New comment"), { target: { value: " My comment " } });
    fireEvent.click(screen.getByText("Comment"));

    expect(await screen.findByText("My comment")).toBeInTheDocument();
    expect(mockedApi).toHaveBeenLastCalledWith(ENDPOINT, "POST", { content: "My comment" });
    expect(screen.getByLabelText("New comment")).toHaveValue("");
  });

  it("lets a member delete only their own comments", async () => {
    mockedApi.mockResolvedValueOnce([mine, theirs]).mockResolvedValueOnce({});
    renderComments();
    await screen.findByText("My comment");
    expect(screen.queryByLabelText("Delete comment by user-2")).not.toBeInTheDocument();

    fireEvent.click(screen.getByLabelText("Delete comment by user-1"));

    await waitFor(() => expect(screen.queryByText("My comment")).not.toBeInTheDocument());
    expect(mockedApi).toHaveBeenLastCalledWith(`${ENDPOINT}/c1`, "DELETE");
    expect(screen.getByText("Their comment")).toBeInTheDocument();
  });

  it("lets the project owner delete anyone's comment", async () => {
    access.role = "OWNER";
    mockedApi.mockResolvedValueOnce([theirs]);
    renderComments();

    expect(await screen.findByLabelText("Delete comment by user-2")).toBeInTheDocument();
  });

  it("shows a load failure instead of an empty list, and retries", async () => {
    mockedApi.mockRejectedValueOnce(new ApiError("Server error", 500, {})).mockResolvedValueOnce([]);
    renderComments();
    expect(await screen.findByText("Server error")).toBeInTheDocument();
    expect(screen.queryByText("No comments yet.")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Retry"));

    expect(await screen.findByText("No comments yet.")).toBeInTheDocument();
    expect(screen.queryByText("Server error")).not.toBeInTheDocument();
  });

  it("keeps the typed text when posting fails, and does not send blank comments", async () => {
    mockedApi.mockResolvedValueOnce([]).mockRejectedValueOnce(new ApiError("Server error", 500, {}));
    renderComments();
    const input = await screen.findByLabelText("New comment");

    fireEvent.change(input, { target: { value: "   " } });
    expect(screen.getByText("Comment")).toBeDisabled();

    fireEvent.change(input, { target: { value: "Keep me" } });
    fireEvent.click(screen.getByText("Comment"));

    expect(await screen.findByText("Server error")).toBeInTheDocument();
    expect(input).toHaveValue("Keep me");
  });

  it("keeps a comment whose delete was rejected, but drops one that is already gone", async () => {
    mockedApi
      .mockResolvedValueOnce([mine])
      .mockRejectedValueOnce(new ApiError("Not allowed", 403, {}))
      .mockRejectedValueOnce(new ApiError("Comment not found", 404, {}));
    renderComments();
    const button = await screen.findByLabelText("Delete comment by user-1");

    fireEvent.click(button);
    expect(await screen.findByText("Not allowed")).toBeInTheDocument();
    expect(screen.getByText("My comment")).toBeInTheDocument();

    fireEvent.click(button);
    await waitFor(() => expect(screen.queryByText("My comment")).not.toBeInTheDocument());
  });
});
