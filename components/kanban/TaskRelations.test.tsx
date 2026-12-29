import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import TaskRelations from "./TaskRelations";
import { api, ApiError } from "@/lib/api";
import { makeTask } from "@/lib/testFixtures";

vi.mock("@/lib/api", async () => {
  const actual = await vi.importActual<typeof import("@/lib/api")>("@/lib/api");
  return { ...actual, api: vi.fn() };
});

const mockedApi = vi.mocked(api);
const BASE = "/projects/project-1/tasks";

const open = makeTask({ type: "STORY", id: "open", ticket_id: "KAN-1", title: "Open card" });
const other = makeTask({ type: "BUG", id: "other", ticket_id: "KAN-2", title: "Other card" });
const link = { relation_id: "r1", related_since: "2026-01-01T00:00:00.000Z", type: "blocks", task: other };

const renderRelations = (tasks = [open, other]) =>
  render(<TaskRelations taskId="open" projectId="project-1" tasks={tasks} />);

const addLink = (label: string) => {
  const select = screen.getByLabelText("Link type");
  const option = screen.getByRole("option", { name: label }) as HTMLOptionElement;
  fireEvent.change(select, { target: { value: option.value } });
  fireEvent.change(screen.getByLabelText("Card to link"), { target: { value: "other" } });
  fireEvent.click(screen.getByText("Link"));
};

describe("TaskRelations", () => {
  beforeEach(() => {
    mockedApi.mockReset();
  });

  it("adds a link and shows it after reloading (happy path)", async () => {
    mockedApi.mockResolvedValueOnce([]).mockResolvedValueOnce({}).mockResolvedValueOnce([link]);
    renderRelations();
    await screen.findByText("No linked cards yet.");

    addLink("blocks");

    expect(await screen.findByLabelText("Remove link: blocks KAN-2")).toBeInTheDocument();
    expect(mockedApi).toHaveBeenNthCalledWith(2, `${BASE}/open/relations`, "POST", {
      related_task_id: "other",
      relation_type: "BLOCKS",
    });
    expect(screen.getByLabelText("Card to link")).toHaveValue("");
  });

  it("creates an inverse link from the other card's side", async () => {
    mockedApi.mockResolvedValue([]);
    renderRelations();
    await screen.findByText("No linked cards yet.");

    addLink("is blocked by");

    await waitFor(() => expect(mockedApi).toHaveBeenCalledTimes(3));
    expect(mockedApi).toHaveBeenNthCalledWith(2, `${BASE}/other/relations`, "POST", {
      related_task_id: "open",
      relation_type: "BLOCKS",
    });
  });

  it("follows a linked card's status, falling back to the loaded one", async () => {
    mockedApi.mockResolvedValue([link]);
    const { rerender } = renderRelations([open]);
    expect(await screen.findByText(other.status)).toBeInTheDocument();

    rerender(<TaskRelations taskId="open" projectId="project-1" tasks={[open, { ...other, status: "DONE" }]} />);

    expect(screen.getByText("DONE")).toBeInTheDocument();
  });

  it("removes a link", async () => {
    mockedApi.mockResolvedValueOnce([link]).mockResolvedValueOnce({});
    renderRelations();

    fireEvent.click(await screen.findByLabelText("Remove link: blocks KAN-2"));

    expect(await screen.findByText("No linked cards yet.")).toBeInTheDocument();
    expect(mockedApi).toHaveBeenLastCalledWith(`${BASE}/open/relations/r1`, "DELETE");
  });

  it("shows a duplicate link error and keeps the selection", async () => {
    const message = "This relation already exists";
    mockedApi.mockResolvedValueOnce([link]).mockRejectedValueOnce(new ApiError(message, 409, { message }));
    renderRelations();
    await screen.findByLabelText("Remove link: blocks KAN-2");

    addLink("blocks");

    expect(await screen.findByText(message)).toBeInTheDocument();
    expect(screen.getByLabelText("Card to link")).toHaveValue("other");
    expect(mockedApi).toHaveBeenCalledTimes(2);
  });

  it("shows a load failure instead of an empty list, and retries", async () => {
    mockedApi.mockRejectedValueOnce(new ApiError("Server error", 500, {})).mockResolvedValueOnce([link]);
    renderRelations();
    expect(await screen.findByText("Server error")).toBeInTheDocument();
    expect(screen.queryByText("No linked cards yet.")).not.toBeInTheDocument();

    fireEvent.click(screen.getByText("Retry"));

    expect(await screen.findByLabelText("Remove link: blocks KAN-2")).toBeInTheDocument();
    expect(screen.queryByText("Server error")).not.toBeInTheDocument();
  });

  it("only reloads on Retry when the link was added but the reload failed", async () => {
    mockedApi
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce(new ApiError("Server error", 500, {}))
      .mockResolvedValueOnce([link]);
    renderRelations();
    await screen.findByText("No linked cards yet.");
    addLink("blocks");

    fireEvent.click(await screen.findByText("Retry"));

    expect(await screen.findByLabelText("Remove link: blocks KAN-2")).toBeInTheDocument();
    expect(mockedApi.mock.calls.filter(([, method]) => method === "POST")).toHaveLength(1);
  });

  it("keeps a link whose removal was rejected, but drops one that is already gone", async () => {
    mockedApi
      .mockResolvedValueOnce([link])
      .mockRejectedValueOnce(new ApiError("Server error", 500, {}))
      .mockRejectedValueOnce(new ApiError("Relation not found", 404, {}));
    renderRelations();
    const button = await screen.findByLabelText("Remove link: blocks KAN-2");

    fireEvent.click(button);
    expect(await screen.findByText("Server error")).toBeInTheDocument();
    expect(button).toBeInTheDocument();

    fireEvent.click(button);
    expect(await screen.findByText("No linked cards yet.")).toBeInTheDocument();
  });

  it("does not offer the open card, and shows a hint when there is nothing to link", async () => {
    mockedApi.mockResolvedValueOnce([]);
    renderRelations([open]);

    expect(await screen.findByText("There are no other cards to link to.")).toBeInTheDocument();
    expect(screen.queryByLabelText("Card to link")).not.toBeInTheDocument();
  });
});
