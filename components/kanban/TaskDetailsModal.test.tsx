import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import TaskDetailsModal from "./TaskDetailsModal";
import { makeTask } from "@/lib/testFixtures";
import { api, ApiError } from "@/lib/api";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: vi.fn() };
});

// These two fetch on mount; each is covered by its own test file.
vi.mock("./TaskRelations", () => ({
  default: ({ taskId }: { taskId: string }) => <div>Links for {taskId}</div>,
}));

vi.mock("./TaskComments", () => ({
  default: ({ taskId, draft, onDraftChange }: { taskId: string; draft: string; onDraftChange: (d: string) => void }) => (
    <div>
      Comments for {taskId}
      <input aria-label="New comment" value={draft} onChange={(e) => onDraftChange(e.target.value)} />
    </div>
  ),
}));

vi.mock("@/context/ProjectProvider", () => ({
  useProject: () => ({
    project: {
      members: [
        { id: "user-1", username: "leo" },
        { id: "user-2", username: "ana" },
      ],
    },
  }),
}));

const mockedApi = vi.mocked(api);

function renderDetails(task: ReturnType<typeof makeTask>, tasks: ReturnType<typeof makeTask>[] = []) {
  return render(
    <TaskDetailsModal
      task={task}
      projectId="project-1"
      tasks={tasks.length ? tasks : [task]}
      close={vi.fn()}
      refresh={vi.fn()}
    />
  );
}

describe("TaskDetailsModal", () => {
  beforeEach(() => {
    mockedApi.mockReset();
    mockedApi.mockResolvedValue({});
  });

  it("shows '+ Add related card' for a task that can gain a parent, and 'Create subtask' for a type with legal children (happy path)", () => {
    const story = makeTask({ type: "STORY", parent_id: null });
    renderDetails(story);

    expect(screen.getByText("+ Add related card")).toBeInTheDocument();
    expect(screen.getByText("Create subtask")).toBeInTheDocument();
  });

  // Negative: a leaf-type task (TASK) that already has a parent can neither
  // gain a new parent nor have children — neither action button renders.
  it("hides both action buttons for a leaf-type task that already has a parent", () => {
    const task = makeTask({ type: "TASK", parent_id: "existing-parent" });
    renderDetails(task);

    expect(screen.queryByText("+ Add related card")).not.toBeInTheDocument();
    expect(screen.queryByText("Create subtask")).not.toBeInTheDocument();
  });

  it("hides 'Create subtask' and the Child issues section for a leaf type (TASK)", () => {
    const task = makeTask({ type: "TASK", parent_id: null });
    renderDetails(task);

    expect(screen.queryByText("Create subtask")).not.toBeInTheDocument();
    expect(screen.queryByText("Child issues")).not.toBeInTheDocument();
  });

  it("opens CreateRelatedTaskModal (parent-only) when '+ Add related card' is clicked", () => {
    const story = makeTask({ type: "STORY", parent_id: null });
    renderDetails(story);

    fireEvent.click(screen.getByText("+ Add related card"));

    expect(screen.getByText("New parent card")).toBeInTheDocument();
  });

  it("renders the description when present, and omits the section when empty", () => {
    const withDescription = makeTask({ type: "STORY", description: "Some details here" });
    const { unmount } = renderDetails(withDescription);
    expect(screen.getByText("Some details here")).toBeInTheDocument();
    unmount();

    const withoutDescription = makeTask({ type: "STORY", description: "" });
    renderDetails(withoutDescription);
    expect(screen.queryByText("Description")).not.toBeInTheDocument();
  });

  it("shows the parent's ticket_id in the breadcrumb when the task has a parent", () => {
    const parent = makeTask({ type: "FEATURE" });
    const story = makeTask({ type: "STORY", parent_id: parent.id });
    renderDetails(story, [parent, story]);

    expect(screen.getByText(parent.ticket_id)).toBeInTheDocument();
  });

  it("shows the links and comments of the open task", () => {
    const task = makeTask({ type: "TASK" });
    renderDetails(task);

    expect(screen.getByText(`Links for ${task.id}`)).toBeInTheDocument();
    expect(screen.getByText(`Comments for ${task.id}`)).toBeInTheDocument();
  });

  it("changes status via the status select and refreshes", async () => {
    const story = makeTask({ type: "STORY", status: "TODO" });
    renderDetails(story);

    fireEvent.change(screen.getByDisplayValue("TODO"), { target: { value: "IN_PROGRESS" } });

    await waitFor(() =>
      expect(mockedApi).toHaveBeenCalledWith(
        `/projects/project-1/tasks/${story.id}`,
        "PATCH",
        { status: "IN_PROGRESS" }
      )
    );
  });
});

describe("TaskDetailsModal — assignee, points and labels", () => {
  beforeEach(() => {
    mockedApi.mockReset();
    mockedApi.mockResolvedValue({});
  });

  const sentBody = () => mockedApi.mock.calls[0][2];

  it("saves all three, including a label typed but not confirmed (happy path)", async () => {
    renderDetails(makeTask({ type: "EPIC", labels: ["ui"] }));

    fireEvent.change(screen.getByLabelText("Assignee"), { target: { value: "user-2" } });
    fireEvent.change(screen.getByLabelText("Points"), { target: { value: "5" } });
    fireEvent.change(screen.getByLabelText("Labels"), { target: { value: "backend" } });
    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(mockedApi).toHaveBeenCalledTimes(1));
    expect(sentBody()).toEqual({
      assignee_id: "user-2",
      points: 5,
      labels: ["ui", "backend"],
    });
  });

  it("clears all three", async () => {
    renderDetails(
      makeTask({ type: "EPIC", assignee_id: "user-2", assignee_name: "ana", points: 3, labels: ["ui"] })
    );

    fireEvent.change(screen.getByLabelText("Assignee"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Points"), { target: { value: "" } });
    fireEvent.click(screen.getByLabelText("Remove label ui"));
    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(mockedApi).toHaveBeenCalledTimes(1));
    expect(sentBody()).toEqual({ assignee_id: null, points: null, labels: [] });
  });

  it("rejects invalid points without calling the API", () => {
    renderDetails(makeTask({ type: "TASK" }));

    fireEvent.change(screen.getByLabelText("Points"), { target: { value: "1.5" } });
    fireEvent.click(screen.getByText("Save"));

    expect(screen.getByText(/Los puntos deben ser/)).toBeInTheDocument();
    expect(mockedApi).not.toHaveBeenCalled();
  });

  // The backend rejects a non-member assignee_id, so resending it untouched
  // would make every other edit on that task fail.
  it("keeps a former member listed and does not resend untouched fields", async () => {
    renderDetails(
      makeTask({ type: "EPIC", assignee_id: "gone", assignee_name: "pat", points: 3, labels: ["ui"] })
    );

    expect(screen.getByLabelText("Assignee")).toHaveDisplayValue("pat");
    fireEvent.change(screen.getByLabelText("Points"), { target: { value: "4" } });
    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(mockedApi).toHaveBeenCalledTimes(1));
    expect(sentBody()).toEqual({ points: 4 });
  });

  it("does not resend a former member who was deselected and picked again", async () => {
    renderDetails(makeTask({ type: "EPIC", assignee_id: "gone", assignee_name: "pat" }));

    fireEvent.change(screen.getByLabelText("Assignee"), { target: { value: "" } });
    fireEvent.change(screen.getByLabelText("Assignee"), { target: { value: "gone" } });
    fireEvent.change(screen.getByLabelText("Points"), { target: { value: "2" } });
    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(mockedApi).toHaveBeenCalledTimes(1));
    expect(sentBody()).toEqual({ points: 2 });
  });

  it("doesn't save or close over an unsent comment, until it is cleared", () => {
    const task = makeTask({ type: "EPIC" });
    const close = vi.fn();
    render(
      <TaskDetailsModal task={task} projectId="project-1" tasks={[task]} close={close} refresh={vi.fn()} />
    );
    const comment = screen.getByLabelText("New comment");

    fireEvent.change(comment, { target: { value: "Unsent" } });
    fireEvent.click(screen.getByText("Save"));
    expect(screen.getByText(/comentario sin publicar/)).toBeInTheDocument();
    expect(comment).toHaveValue("Unsent");
    expect(close).not.toHaveBeenCalled();
    expect(mockedApi).not.toHaveBeenCalled();

    fireEvent.change(comment, { target: { value: "  " } });
    fireEvent.click(screen.getByText("Save"));
    expect(close).toHaveBeenCalled();
  });

  it("just closes when nothing changed, since the backend rejects an empty update", () => {
    const task = makeTask({ type: "EPIC" });
    const close = vi.fn();
    render(
      <TaskDetailsModal task={task} projectId="project-1" tasks={[task]} close={close} refresh={vi.fn()} />
    );

    fireEvent.click(screen.getByText("Save"));

    expect(close).toHaveBeenCalled();
    expect(mockedApi).not.toHaveBeenCalled();
  });

  it("sends details only when edited, keeping other stored fields and dropping empty ones", async () => {
    const details = { steps_to_reproduce: "Click", expected_behavior: "Works" };
    const { container } = renderDetails(makeTask({ type: "BUG", details }));

    fireEvent.change(screen.getByDisplayValue("Works"), { target: { value: "" } });
    fireEvent.change(container.querySelectorAll("textarea")[2], { target: { value: "Crashes" } });
    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(mockedApi).toHaveBeenCalledTimes(1));
    expect(sentBody()).toEqual({
      details: { steps_to_reproduce: "Click", actual_behavior: "Crashes" },
      parent_id: null,
    });
  });

  it("does not resend details when only another field changed", async () => {
    renderDetails(makeTask({ type: "STORY", details: { acceptance_criteria: "Old text" } }));

    fireEvent.change(screen.getByLabelText("Points"), { target: { value: "3" } });
    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(mockedApi).toHaveBeenCalledTimes(1));
    expect(sentBody()).toEqual({ parent_id: null, points: 3 });
  });

  it("shows the backend message and stays open when the save is rejected", async () => {
    const message = "assignee_id must be a member of this project";
    mockedApi.mockReset();
    mockedApi.mockRejectedValueOnce(new ApiError(message, 400, { message }));
    const task = makeTask({ type: "EPIC" });
    const close = vi.fn();
    render(
      <TaskDetailsModal task={task} projectId="project-1" tasks={[task]} close={close} refresh={vi.fn()} />
    );

    fireEvent.change(screen.getByLabelText("Assignee"), { target: { value: "user-2" } });
    fireEvent.click(screen.getByText("Save"));

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(close).not.toHaveBeenCalled();
  });
});

describe("TaskDetailsModal — parentId resync (regression)", () => {
  beforeEach(() => {
    mockedApi.mockReset();
    mockedApi.mockResolvedValue({});
  });

  // Regression test for a bug found in code review: parentId state was only
  // seeded once at mount, so if CreateRelatedTaskModal (opened from this
  // same modal) linked a new parent and called refresh() while this modal
  // stayed open, a subsequent Save would send the modal's own stale
  // (pre-link) parentId and silently erase the link that was just created.
  it("picks up a parent_id change on the task prop and sends it on Save, instead of the stale initial value", async () => {
    const story = makeTask({ type: "STORY", parent_id: null });
    const { rerender } = renderDetails(story);

    // Simulate refresh() propagating an externally-created parent link
    // while the modal stays mounted (no unmount/remount in between).
    const relinkedStory = { ...story, parent_id: "new-parent-id" };
    rerender(
      <TaskDetailsModal
        task={relinkedStory}
        projectId="project-1"
        tasks={[relinkedStory]}
        close={vi.fn()}
        refresh={vi.fn()}
      />
    );

    fireEvent.click(screen.getByText("Save"));

    await waitFor(() => expect(mockedApi).toHaveBeenCalled());
    expect(mockedApi).toHaveBeenCalledWith(
      `/projects/project-1/tasks/${story.id}`,
      "PATCH",
      expect.objectContaining({ parent_id: "new-parent-id" })
    );
  });
});
