import { describe, expect, it, vi } from "vitest";
import { fireEvent, render } from "@testing-library/react";
import { DndContext, useDndContext } from "@dnd-kit/core";
import TaskCard from "./TaskCard";
import { makeTask } from "@/lib/testFixtures";

function renderCard(props: Partial<React.ComponentProps<typeof TaskCard>> = {}) {
  const task = props.task ?? makeTask({ type: "STORY" });

  return render(
    <TaskCard
      task={task}
      onDelete={vi.fn()}
      onTypeChange={vi.fn()}
      onOpenDetails={vi.fn()}
      {...props}
    />
  );
}

describe("TaskCard", () => {
  it("renders at full size with no nested-content border by default (happy path)", () => {
    const task = makeTask({ type: "STORY" });
    const { container } = renderCard({ task });

    const card = container.querySelector(`#${task.id}`);
    expect(card).not.toBeNull();
    expect(card).toHaveClass("bg-slate-800");
    expect(card).not.toHaveClass("bg-slate-700");
    expect(card).not.toHaveClass("border");
  });

  it("renders in compact mode with a smaller background when compact is true", () => {
    const task = makeTask({ type: "TASK" });
    const { container } = renderCard({ task, compact: true });

    const card = container.querySelector(`#${task.id}`);
    expect(card).toHaveClass("bg-slate-700");
    expect(card).not.toHaveClass("bg-slate-800");
  });

  it("shows a bordered nested-content container when given children", () => {
    const task = makeTask({ type: "STORY" });
    const { container, getByText } = renderCard({
      task,
      children: <div>child card</div>,
    });

    const card = container.querySelector(`#${task.id}`);
    expect(card).toHaveClass("border");
    expect(getByText("child card")).toBeInTheDocument();
  });

  // Negative case: an empty array (what a "no children" tree node produces)
  // must NOT be treated as nested content — this guards against a real bug
  // where `Boolean([])` is `true` in JS, which previously made every card
  // render as if it had nested content.
  it("does not show a nested-content border when children is an empty array", () => {
    const task = makeTask({ type: "TASK" });
    const { container } = renderCard({ task, children: [] });

    const card = container.querySelector(`#${task.id}`);
    expect(card).not.toHaveClass("border");
  });

  it("shows labels, points (including 0) and the assignee when set (happy path)", () => {
    const task = makeTask({
      type: "TASK",
      labels: ["ui"],
      points: 0,
      assignee_id: "user-2",
      assignee_name: "ana",
    });
    const { getByText } = renderCard({ task });

    expect(getByText("ui")).toBeInTheDocument();
    expect(getByText("0 pts")).toBeInTheDocument();
    expect(getByText("ana")).toBeInTheDocument();
  });

  it("shows no points or assignee when they are unset", () => {
    const { queryByText } = renderCard({ task: makeTask({ type: "TASK" }) });

    expect(queryByText(/pts$/)).not.toBeInTheDocument();
    expect(queryByText("Assigned")).not.toBeInTheDocument();
  });

  it("asks to open its own details", () => {
    const task = makeTask({ type: "TASK" });
    const onOpenDetails = vi.fn();
    const { getByText } = renderCard({ task, onOpenDetails });

    fireEvent.click(getByText("Details"));
    expect(onOpenDetails).toHaveBeenCalledWith(task.id);
  });

  // The drag overlay used to register as a second drop target with the same
  // id as the card being dragged.
  it("is a drop target, unless it is the drag overlay", () => {
    const DropTargets = () => (
      <output>{useDndContext().droppableContainers.getEnabled().map((c) => c.id).join(",")}</output>
    );
    const task = makeTask({ type: "TASK" });
    const props = { task, onDelete: vi.fn(), onTypeChange: vi.fn(), onOpenDetails: vi.fn() };
    const { container } = render(
      <DndContext>
        <TaskCard {...props} />
        <TaskCard {...props} overlay />
        <DropTargets />
      </DndContext>
    );

    expect(container.querySelector("output")).toHaveTextContent(new RegExp(`^${task.id}$`));
  });

  it("does not show a nested-content border when children is false", () => {
    const task = makeTask({ type: "TASK" });
    const { container } = renderCard({ task, children: false });

    const card = container.querySelector(`#${task.id}`);
    expect(card).not.toHaveClass("border");
  });
});
