# Task comments

## Summary

An "Activity" section in the task details modal to read, add and delete a task's comments.

## Pages / components affected

- `TaskComments` (new): takes `{ taskId, projectId }`; rendered at the bottom of `TaskDetailsModal`'s left column for every card type.
- `lib/currentUser.ts` (new): reads the signed-in user's id from the stored JWT. Display only; the backend enforces permissions.

## Data flow

- `GET`/`POST /projects/:projectId/tasks/:id/comments` (body `{ content }`), `DELETE .../comments/:commentId`.
- Comments are kept in the component, not in the board's task list, and are fetched when the modal opens.
- `types/task.ts`: `TaskComment`.

## Business rules & edge cases

- Delete is offered on your own comments, and on all of them for the project owner, matching the backend's rule.
- There is no editing; the backend doesn't support it.
- The list and form stay hidden until comments load. A failed load shows the error and a Retry button, so it can't be mistaken for "no comments".
- A failed post keeps the typed text. Blank comments can't be sent.
- A comment that is already gone when deleted (`404`) is removed from the list.

## Test plan

- Happy paths: list, add, delete own; owner can delete any.
- Negative / edge cases: load failure and retry; failed post keeps the text; blank comment not sent; no delete on others' comments for a member; delete rejected; delete of an already deleted comment; missing or malformed token.

## Out of scope

- Highlighting `@mentions`, live updates, comment counts on cards.

## Open questions

None.
