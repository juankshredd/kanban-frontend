# Task assignee, points and labels

## Summary

Show and edit a task's assignee, points and labels, which the backend already stores but the UI ignored.

## Pages / components affected

- `TaskDetailsModal`: Assignee, Points and Labels rows (plus a read-only Reporter) in the "Details" box. Same props. `Save` is now always shown, since every type has these fields.
- `LabelsInput` (new): chips plus a text input; controlled, including the text still being typed.
- `TaskCard`: label chips, points and assignee, each rendered only when set.
- `lib/taskFields.ts` (new): `parsePoints` and `addLabel`.

## Data flow

- Members come from `useProject().project.members`; no new fetch.
- Saved through the existing `PATCH /projects/:projectId/tasks/:id` with `assignee_id` (`null` unassigns), `points` (`null` clears) and `labels` (replaced wholesale). A `400` shows its message in the modal's error banner.
- `types/task.ts`: `assignee_id`, `assignee_name`, `points`, `labels`.

## Business rules & edge cases

- Only fields the user changed are sent, so saving something else neither overwrites a newer value nor fails when the current assignee has since left the project (the backend rejects non-members).
- The same goes for the per-type `details`: sent only when edited, without empty fields, because a stored key (even blank) makes the backend reject changing the card to a type that lacks it.
- Saving without changes just closes the modal.
- An assignee who is no longer a member is still listed, so the select doesn't misreport the task as unassigned.
- Points must be a whole number from 0 to 2147483647 (Postgres `integer`); anything else blocks the save.
- Labels are trimmed and de-duplicated ignoring case. Text typed but not yet added is included on save.

## Test plan

- Happy paths: save all three fields; clear them; card shows them; adding and removing labels.
- Negative / edge cases: invalid points send nothing; untouched fields are not sent; former member stays listed; duplicate or blank labels ignored; an unset card shows no extra row; backend rejection keeps the modal open.

## Out of scope

- Setting these fields in `CreateTaskModal`.
- Filtering the board by them.

## Open questions

None.
