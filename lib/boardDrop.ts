import { CollisionDetection, pointerWithin, rectIntersection } from "@dnd-kit/core";
import { Task, TaskStatus } from "@/types/task";
import { TASK_STATUSES } from "@/lib/taskType";

// Both columns (id = status) and cards (id = task id) are drop targets, so a
// drop on a card means the column that card is in.
export function getDropStatus(overId: string, tasks: Task[]): TaskStatus | null {
  const column = TASK_STATUSES.find((s) => s === overId);
  return column ?? tasks.find((t) => t.id === overId)?.status ?? null;
}

// dnd-kit's default compares areas, which lets a small card in a neighbouring
// column beat the tall column under the pointer. The fallback covers the gaps
// between columns and keyboard dragging, which has no pointer.
export const detectBoardCollision: CollisionDetection = (args) => {
  const underPointer = pointerWithin(args);
  return underPointer.length > 0 ? underPointer : rectIntersection(args);
};
