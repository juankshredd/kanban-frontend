import { Sprint } from "@/types/sprint";
import { Task, TaskType } from "@/types/task";

let ticketCounter = 0;
let sprintCounter = 0;

export function makeSprint(overrides: Partial<Sprint> = {}): Sprint {
  sprintCounter += 1;

  return {
    id: `sprint-${sprintCounter}`,
    project_id: "project-1",
    name: `Sprint ${sprintCounter}`,
    goal: null,
    status: "PLANNED",
    start_date: null,
    end_date: null,
    created_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}

export function makeTask(overrides: Partial<Task> & { type: TaskType }): Task {
  ticketCounter += 1;

  return {
    id: `task-${ticketCounter}`,
    ticket_id: `TCK-${ticketCounter}`,
    ticket_number: ticketCounter,
    title: `Task ${ticketCounter}`,
    description: "",
    status: "TODO",
    project_id: "project-1",
    sprint_id: null,
    parent_id: null,
    details: {},
    user_id: "user-1",
    assignee_id: null,
    points: null,
    labels: [],
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
    ...overrides,
  };
}
