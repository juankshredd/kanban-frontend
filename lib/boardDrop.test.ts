import { describe, expect, it } from "vitest";
import { ClientRect, DroppableContainer } from "@dnd-kit/core";
import { detectBoardCollision, getDropStatus } from "./boardDrop";
import { makeTask } from "./testFixtures";

describe("getDropStatus", () => {
  it("returns the column itself, or the column of the card dropped on (happy path)", () => {
    const card = makeTask({ type: "TASK", status: "IN_PROGRESS" });
    expect(getDropStatus("DONE", [card])).toBe("DONE");
    expect(getDropStatus(card.id, [card])).toBe("IN_PROGRESS");
  });

  it("returns null for an unknown target", () => {
    expect(getDropStatus("gone", [])).toBeNull();
  });
});

describe("detectBoardCollision", () => {
  const rect = (left: number, width: number, height: number): ClientRect => ({
    left, width, height, top: 0, right: left + width, bottom: height,
  });
  // Mostly over the empty DONE column, but still overlapping a card next door.
  const rects = new Map([
    ["IN_PROGRESS", rect(0, 100, 1000)],
    ["card", rect(0, 100, 50)],
    ["DONE", rect(110, 100, 1000)],
  ]);
  const detect = (pointer: { x: number; y: number } | null) =>
    detectBoardCollision({
      active: {} as never,
      collisionRect: rect(70, 100, 50),
      droppableRects: rects,
      droppableContainers: [...rects.keys()].map((id) => ({ id }) as DroppableContainer),
      pointerCoordinates: pointer,
    })[0]?.id;

  it("picks the column under the pointer over a card next door (happy path)", () => {
    expect(detect({ x: 150, y: 20 })).toBe("DONE");
  });

  it("falls back to overlap without a pointer or in the gap between columns", () => {
    expect(detect(null)).toBe("card");
    expect(detect({ x: 105, y: 20 })).toBe("card");
  });
});
