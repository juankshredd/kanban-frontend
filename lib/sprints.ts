import { Sprint } from "@/types/sprint";
import { Task } from "@/types/task";

export function getActiveSprint(sprints: Sprint[]): Sprint | null {
  return sprints.find((s) => s.status === "ACTIVE") ?? null;
}

// Same order as the backend's own backlog view: start date (undated last),
// then creation. ISO strings compare chronologically.
function comparePlanned(a: Sprint, b: Sprint): number {
  if (a.start_date !== b.start_date) {
    if (!a.start_date) return 1;
    if (!b.start_date) return -1;
    return a.start_date < b.start_date ? -1 : 1;
  }
  return a.created_at < b.created_at ? -1 : 1;
}

// Open sprints (active first) with their tasks, plus the unassigned Backlog.
// Tasks keep their incoming order, which is the project's rank.
// Unfinished tasks of a sprint that is no longer open (e.g. a DONE card that
// was reopened later) count as Backlog, or no page would show them.
export function groupTasksBySprint(tasks: Task[], sprints: Sprint[]) {
  const active = getActiveSprint(sprints);
  const planned = sprints.filter((s) => s.status === "PLANNED").sort(comparePlanned);
  const open = active ? [active, ...planned] : planned;
  const openIds = new Set(open.map((s) => s.id));

  return {
    sections: open.map((sprint) => ({
      sprint,
      tasks: tasks.filter((t) => t.sprint_id === sprint.id),
    })),
    backlog: tasks.filter(
      (t) => t.sprint_id === null || (t.status !== "DONE" && !openIds.has(t.sprint_id))
    ),
  };
}

// The backend serializes these calendar dates as timestamps. Using only the
// date part avoids showing the previous day west of UTC.
export function toDateInput(date: string | null): string {
  return date ? date.slice(0, 10) : "";
}

export function formatSprintDates(sprint: Sprint): string {
  const start = toDateInput(sprint.start_date);
  const end = toDateInput(sprint.end_date);
  if (start && end) return `${start} → ${end}`;
  if (start) return `From ${start}`;
  return end ? `Until ${end}` : "";
}
