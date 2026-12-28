import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import CreateTaskModal from "./CreateTaskModal";
import { api, ApiError } from "@/lib/api";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: vi.fn() };
});

const mockedApi = vi.mocked(api);
const TASKS = "/projects/project-1/tasks";

function renderModal(sprintId?: string) {
  const close = vi.fn();
  const refresh = vi.fn();
  render(<CreateTaskModal projectId="project-1" tasks={[]} sprintId={sprintId} close={close} refresh={refresh} />);
  fireEvent.change(screen.getByPlaceholderText("Title"), { target: { value: "New card" } });
  return { close, refresh };
}

describe("CreateTaskModal", () => {
  beforeEach(() => {
    mockedApi.mockReset();
    mockedApi.mockResolvedValue({ id: "new-id" });
  });

  it("creates a card without touching sprints when none is given (happy path)", async () => {
    const { close } = renderModal();
    fireEvent.click(screen.getByText("Create"));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(mockedApi.mock.calls).toEqual([
      [TASKS, "POST", { title: "New card", description: "", type: "STORY" }],
    ]);
  });

  it("moves the new card into the given sprint", async () => {
    const { close } = renderModal("sprint-1");
    fireEvent.click(screen.getByText("Create"));

    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(mockedApi).toHaveBeenLastCalledWith(`${TASKS}/new-id`, "PATCH", { sprint_id: "sprint-1" });
  });

  it("retries only the sprint assignment when that is what failed", async () => {
    mockedApi
      .mockReset()
      .mockResolvedValueOnce({ id: "new-id" })
      .mockRejectedValueOnce(new ApiError("Server error", 500, {}))
      .mockResolvedValueOnce({});
    const { close, refresh } = renderModal("sprint-1");
    fireEvent.click(screen.getByText("Create"));

    expect(await screen.findByText(/quedó en el Backlog.*Server error/)).toBeInTheDocument();
    expect(refresh).toHaveBeenCalledTimes(1);
    expect(screen.getByPlaceholderText("Title")).toBeDisabled();

    fireEvent.click(screen.getByText("Retry"));
    await waitFor(() => expect(close).toHaveBeenCalled());
    expect(mockedApi.mock.calls.map(([, method]) => method)).toEqual(["POST", "PATCH", "PATCH"]);
  });

  it("keeps the form editable when the creation itself fails", async () => {
    mockedApi.mockReset();
    mockedApi.mockRejectedValueOnce(new ApiError("Title is required", 400, {}));
    const { close } = renderModal("sprint-1");
    fireEvent.click(screen.getByText("Create"));

    expect(await screen.findByText("Title is required")).toBeInTheDocument();
    expect(screen.getByPlaceholderText("Title")).toBeEnabled();
    expect(close).not.toHaveBeenCalled();
  });
});
