# Backlog and sprints

## Summary

A Backlog page to plan sprints (create, edit, start, complete, delete, move cards between them), and a board that shows only the active sprint, or every card when there is none.

## Pages / components affected

- `app/projects/[projectId]/backlog/page.tsx` (new), with a "Backlog" entry in `PROJECT_NAV_SECTIONS`.
- `components/sprints/BacklogSection.tsx` (one list of cards), `SprintFormModal.tsx` (create/edit), `ConfirmModal.tsx` (start, complete, delete).
- `lib/sprints.ts`: `groupTasksBySprint`, `formatSprintDates`, `toDateInput`.
- Board page: filters its columns by the active sprint and shows its name, dates and goal.
- `CreateTaskModal`: new optional `sprintId` prop.

## Data flow

- Both pages fetch `GET /projects/:projectId/tasks` and `GET .../sprints` and group in the browser. `/board` and `/backlog` aren't used: `TaskDetailsModal` needs every project card for parents, children and links, and neither returns them all.
- `POST /sprints`, `PATCH`/`DELETE /sprints/:id`, `PATCH /sprints/:id/start`, `PATCH /sprints/:id/complete`; cards move with the task `PATCH { sprint_id }` (`null` = Backlog).
- `types/sprint.ts`: `Sprint`, `SprintStatus`. `types/task.ts`: `sprint_id`.

## Business rules & edge cases

- If the sprints can't be loaded, the board shows an error and keeps what it had, rather than silently showing every card.
- `POST /tasks` ignores `sprint_id`, so a card created on an active sprint's board is created and then moved. If the move fails, the form locks and Retry only repeats the move, never the creation.
- Start is disabled while another sprint is active; a race still surfaces the backend's `409`.
- Completing returns unfinished cards to the Backlog; the confirmation says how many. Only planned sprints can be deleted, and their cards return to the Backlog.
- The end date can't be before the start date (the backend doesn't check).
- Completed sprints aren't listed on the Backlog page. Their unfinished cards (reopened after completion) show under "Unassigned cards", so no card disappears once another sprint starts.
- Rows can change a card's type and delete it (TODO only), because the board, the only other place with those controls, hides cards outside the active sprint.

## Test plan

- Happy paths: grouping and order; create and edit a sprint; start, complete and delete; move a card; board shows only the active sprint; board shows everything without one; new card joins the active sprint.
- Negative / edge cases: load failure on both pages; `409` on start; failed card move; invalid dates; blank name; failed sprint assignment retried without creating a second card.

## Out of scope

- Dragging cards on the Backlog page or reordering them.
- Child issues and parents created from a card's details still start in the Backlog. Best fixed by the backend accepting `sprint_id` on create.
- Retrospectives and a list of completed sprints (next step).

## Open questions

None.
